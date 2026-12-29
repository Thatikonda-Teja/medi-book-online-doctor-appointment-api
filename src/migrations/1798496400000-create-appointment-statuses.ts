import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAppointmentStatuses1798496400000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE appointment_statuses (
        code VARCHAR(20) PRIMARY KEY,
        label VARCHAR(40) NOT NULL,
        display_order INTEGER NOT NULL
      )
    `);
    await queryRunner.query(`
      INSERT INTO appointment_statuses (code, label, display_order) VALUES
        ('PENDING', 'Pending', 1),
        ('CONFIRMED', 'Confirmed', 2),
        ('COMPLETED', 'Completed', 3),
        ('CANCELLED', 'Cancelled', 4),
        ('EXPIRED', 'Expired', 5)
    `);
    await queryRunner.query(`
      INSERT INTO appointment_statuses (code, label, display_order)
      SELECT legacy.status,
             INITCAP(REPLACE(LOWER(legacy.status), '_', ' ')),
             100 + ROW_NUMBER() OVER (ORDER BY legacy.status)::INTEGER
      FROM (SELECT DISTINCT status FROM appointments) AS legacy
      WHERE legacy.status NOT IN (
        'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'EXPIRED'
      )
      ON CONFLICT (code) DO NOTHING
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      ADD COLUMN status_code VARCHAR(20)
    `);
    await queryRunner.query(`
      UPDATE appointments SET status_code = status
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      ALTER COLUMN status_code SET NOT NULL,
      ALTER COLUMN status_code SET DEFAULT 'PENDING'
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      DROP CONSTRAINT IF EXISTS appointments_status_check,
      DROP CONSTRAINT IF EXISTS chk_appointments_status
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      ADD CONSTRAINT fk_appointments_status_code
      FOREIGN KEY (status_code) REFERENCES appointment_statuses(code)
      ON UPDATE CASCADE ON DELETE RESTRICT
    `);
    await queryRunner.query(`
      ALTER TABLE appointments DROP COLUMN status
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE appointments
      ADD COLUMN status VARCHAR(20)
    `);
    await queryRunner.query(`
      UPDATE appointments SET status = status_code
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      ALTER COLUMN status SET NOT NULL,
      ALTER COLUMN status SET DEFAULT 'PENDING'
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      DROP CONSTRAINT fk_appointments_status_code,
      DROP COLUMN status_code
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      ADD CONSTRAINT chk_appointments_status
      CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'EXPIRED'))
    `);
    await queryRunner.query(`
      DROP TABLE appointment_statuses
    `);
  }
}
