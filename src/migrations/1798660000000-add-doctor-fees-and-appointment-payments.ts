import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDoctorFeesAndAppointmentPayments1798660000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE doctors
      ADD COLUMN consultation_fee_paise INTEGER,
      ADD CONSTRAINT chk_doctors_consultation_fee
        CHECK (consultation_fee_paise IS NULL OR consultation_fee_paise >= 100)
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      ADD COLUMN consultation_fee_paise INTEGER,
      ADD COLUMN payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
      ADD COLUMN payment_currency VARCHAR(3) NOT NULL DEFAULT 'INR',
      ADD COLUMN razorpay_order_id VARCHAR(64),
      ADD COLUMN razorpay_payment_id VARCHAR(64),
      ADD COLUMN razorpay_refund_id VARCHAR(64),
      ADD COLUMN checkout_request_id UUID,
      ADD COLUMN payment_expires_at TIMESTAMPTZ,
      ADD CONSTRAINT chk_appointments_consultation_fee
        CHECK (consultation_fee_paise IS NULL OR consultation_fee_paise >= 100),
      ADD CONSTRAINT chk_appointments_payment_status
        CHECK (payment_status IN (
          'PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REFUND_PENDING',
          'REFUND_REQUIRED', 'REFUNDED'
        )),
      ADD CONSTRAINT uq_appointments_razorpay_order UNIQUE (razorpay_order_id),
      ADD CONSTRAINT uq_appointments_razorpay_payment UNIQUE (razorpay_payment_id),
      ADD CONSTRAINT uq_appointments_razorpay_refund UNIQUE (razorpay_refund_id),
      ADD CONSTRAINT uq_appointments_checkout_request UNIQUE (checkout_request_id)
    `);
    await queryRunner.query(`
      UPDATE appointments SET payment_status = 'PAID'
    `);
    await queryRunner.query(`
      CREATE INDEX idx_appointments_payment_status
      ON appointments (payment_status)
    `);

    const slotIndexes = await queryRunner.query(`
      SELECT
        i.indisunique AS is_unique,
        pg_get_indexdef(i.indexrelid) AS index_definition
      FROM pg_index i
      JOIN pg_class table_relation ON table_relation.oid = i.indrelid
      JOIN pg_class index_relation ON index_relation.oid = i.indexrelid
      WHERE table_relation.relname = 'appointments'
        AND index_relation.relname = 'uq_appointments_doctor_slot'
    `);
    if (slotIndexes.length !== 1) {
      throw new Error(
        'Expected existing unique index uq_appointments_doctor_slot on appointments',
      );
    }
    const originalSlotIndex = slotIndexes[0] as {
      is_unique: boolean;
      index_definition: string;
    };
    if (
      !originalSlotIndex.is_unique ||
      !originalSlotIndex.index_definition.includes(
        '(doctor_id, appointment_date, appointment_time)',
      ) ||
      originalSlotIndex.index_definition.includes(' WHERE ')
    ) {
      throw new Error(
        'Unexpected definition for uq_appointments_doctor_slot; refusing to replace it',
      );
    }

    await queryRunner.query(`
      DROP INDEX uq_appointments_doctor_slot
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_appointments_doctor_slot
      ON appointments (doctor_id, appointment_date, appointment_time)
      WHERE status_code NOT IN ('CANCELLED', 'EXPIRED')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS idx_appointments_payment_status',
    );

    const slotIndexes = await queryRunner.query(`
      SELECT
        i.indisunique AS is_unique,
        pg_get_indexdef(i.indexrelid) AS index_definition
      FROM pg_index i
      JOIN pg_class table_relation ON table_relation.oid = i.indrelid
      JOIN pg_class index_relation ON index_relation.oid = i.indexrelid
      WHERE table_relation.relname = 'appointments'
        AND index_relation.relname = 'uq_appointments_doctor_slot'
    `);
    if (slotIndexes.length !== 1) {
      throw new Error(
        'Expected uq_appointments_doctor_slot to exist during rollback',
      );
    }
    const slotIndex = slotIndexes[0] as {
      is_unique: boolean;
      index_definition: string;
    };
    if (
      !slotIndex.is_unique ||
      !slotIndex.index_definition.includes(
        '(doctor_id, appointment_date, appointment_time)',
      ) ||
      !slotIndex.index_definition.includes('status_code')
    ) {
      throw new Error(
        'Unexpected uq_appointments_doctor_slot definition; refusing to roll back the slot index',
      );
    }

    await queryRunner.query('DROP INDEX uq_appointments_doctor_slot');
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_appointments_doctor_slot
      ON appointments (doctor_id, appointment_date, appointment_time)
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      DROP CONSTRAINT uq_appointments_checkout_request,
      DROP CONSTRAINT uq_appointments_razorpay_refund,
      DROP CONSTRAINT uq_appointments_razorpay_payment,
      DROP CONSTRAINT uq_appointments_razorpay_order,
      DROP CONSTRAINT chk_appointments_payment_status,
      DROP CONSTRAINT chk_appointments_consultation_fee,
      DROP COLUMN payment_expires_at,
      DROP COLUMN checkout_request_id,
      DROP COLUMN razorpay_refund_id,
      DROP COLUMN razorpay_payment_id,
      DROP COLUMN razorpay_order_id,
      DROP COLUMN payment_currency,
      DROP COLUMN payment_status,
      DROP COLUMN consultation_fee_paise
    `);
    await queryRunner.query(`
      ALTER TABLE doctors
      DROP CONSTRAINT chk_doctors_consultation_fee,
      DROP COLUMN consultation_fee_paise
    `);
  }
}
