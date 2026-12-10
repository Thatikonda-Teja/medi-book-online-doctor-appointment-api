import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRevokedTokensTable1796940000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE revoked_tokens (
        jti UUID PRIMARY KEY,
        expires_at TIMESTAMPTZ NOT NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_revoked_tokens_expires_at ON revoked_tokens (expires_at)',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE revoked_tokens');
  }
}
