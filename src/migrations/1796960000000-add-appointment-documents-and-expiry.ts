import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAppointmentDocumentsAndExpiry1796960000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE appointments
      DROP CONSTRAINT IF EXISTS appointments_status_check
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      ADD CONSTRAINT chk_appointments_status
      CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'EXPIRED'))
    `);
    await queryRunner.query(`
      CREATE TABLE appointment_documents (
        id SERIAL PRIMARY KEY,
        appointment_id INTEGER NOT NULL
          REFERENCES appointments(id) ON DELETE CASCADE,
        uploaded_by_id INTEGER NOT NULL
          REFERENCES "user"(id) ON DELETE RESTRICT,
        original_name VARCHAR(255) NOT NULL,
        mime_type VARCHAR(100) NOT NULL,
        file_size INTEGER NOT NULL CHECK (file_size > 0),
        content BYTEA NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX idx_appointment_documents_appointment
      ON appointment_documents (appointment_id, created_at)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE appointment_documents');
    await queryRunner.query(`
      UPDATE appointments SET status = 'COMPLETED' WHERE status = 'EXPIRED'
    `);
    await queryRunner.query(`
      ALTER TABLE appointments DROP CONSTRAINT IF EXISTS chk_appointments_status
    `);
    await queryRunner.query(`
      ALTER TABLE appointments
      ADD CONSTRAINT appointments_status_check
      CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'))
    `);
  }
}
