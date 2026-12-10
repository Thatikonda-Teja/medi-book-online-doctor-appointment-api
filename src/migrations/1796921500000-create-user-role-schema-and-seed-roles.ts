import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUserRoleSchemaAndSeedRoles1796921500000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "role" (
        "id" SERIAL NOT NULL,
        "name" character varying NOT NULL,
        CONSTRAINT "PK_role" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "UQ_role_name" ON "role" ("name")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user" (
        "id" SERIAL NOT NULL,
        "username" character varying NOT NULL,
        "useremail" character varying NOT NULL,
        "userpassword" character varying NOT NULL,
        CONSTRAINT "PK_user" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "UQ_user_useremail" ON "user" ("useremail")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_roles_role" (
        "userId" integer NOT NULL,
        "roleId" integer NOT NULL,
        CONSTRAINT "PK_user_roles_role" PRIMARY KEY ("userId", "roleId"),
        CONSTRAINT "FK_user_roles_role_user"
          FOREIGN KEY ("userId") REFERENCES "user"("id")
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_user_roles_role_role"
          FOREIGN KEY ("roleId") REFERENCES "role"("id")
          ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_user_roles_role_userId" ON "user_roles_role" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_user_roles_role_roleId" ON "user_roles_role" ("roleId")',
    );

    await queryRunner.query(`
      INSERT INTO "role" ("name")
      VALUES ('ADMIN'), ('DOCTOR'), ('PATIENT')
      ON CONFLICT ("name") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "user_roles_role"');
    await queryRunner.query('DROP TABLE IF EXISTS "user"');
    await queryRunner.query('DROP TABLE IF EXISTS "role"');
  }
}
