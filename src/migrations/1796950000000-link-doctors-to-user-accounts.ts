import { MigrationInterface, QueryRunner } from 'typeorm';

export class LinkDoctorsToUserAccounts1796950000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE doctors
      ADD COLUMN user_id INTEGER NULL
      REFERENCES "user"(id) ON DELETE SET NULL
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX uq_doctors_user_id ON doctors (user_id)',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX uq_doctors_user_id');
    await queryRunner.query('ALTER TABLE doctors DROP COLUMN user_id');
  }
}
