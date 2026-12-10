import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedDepartmentsAndDoctors1796919970000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE departments (
        id SERIAL PRIMARY KEY,
        department_name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE doctors (
        id SERIAL PRIMARY KEY,
        doctor_name VARCHAR(120) NOT NULL UNIQUE,
        specialization VARCHAR(120) NOT NULL,
        department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_doctors_department_id ON doctors (department_id)',
    );

    const departmentRows: Array<{ id: number; department_name: string }> =
      await queryRunner.query(
        `INSERT INTO departments (department_name, description) VALUES
          ($1, $2), ($3, $4), ($5, $6), ($7, $8), ($9, $10)
         RETURNING id, department_name`,
        [
          'Cardiology',
          'Heart and cardiovascular care',
          'Dermatology',
          'Skin, hair, and nail care',
          'Pediatrics',
          'Medical care for children',
          'Surgery',
          'Surgical consultations',
          'Gynecology',
          "Women's reproductive health care",
        ],
      );
    const departmentIds = new Map(
      departmentRows.map((department) => [
        department.department_name,
        department.id,
      ]),
    );

    const doctors = [
      { name: 'Dr.Smith', specialization: 'Cardiologist', department: 'Cardiology' },
      { name: 'Dr.John', specialization: 'Dermatologist', department: 'Dermatology' },
      { name: 'Dr.Robert', specialization: 'Pediatrician', department: 'Pediatrics' },
      { name: 'Dr.Travis', specialization: 'Surgeon', department: 'Surgery' },
      { name: 'Dr.Monalisa', specialization: 'Gynecologist', department: 'Gynecology' },
    ];

    for (const doctor of doctors) {
      const departmentId = departmentIds.get(doctor.department);
      if (departmentId === undefined) {
        throw new Error(`Seed department not found: ${doctor.department}`);
      }

      await queryRunner.query(
        `INSERT INTO doctors (doctor_name, specialization, department_id)
         VALUES ($1, $2, $3)`,
        [doctor.name, doctor.specialization, departmentId],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE doctors');
    await queryRunner.query('DROP TABLE departments');
  }
}
