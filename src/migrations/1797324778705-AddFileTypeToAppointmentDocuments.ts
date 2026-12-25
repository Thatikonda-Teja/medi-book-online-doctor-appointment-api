import { MigrationInterface, QueryRunner } from "typeorm";

export class AddFileTypeToAppointmentDocuments1797324778705 implements MigrationInterface {
    name = 'AddFileTypeToAppointmentDocuments1797324778705'

    public async up(queryRunner: QueryRunner): Promise<void> {
     
        await queryRunner.query(`ALTER TABLE "appointment_documents" ADD "file_type" character varying(50) NOT NULL DEFAULT 'OTHER'`);
       
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "appointment_documents" DROP COLUMN "file_type"`);
    }

}

