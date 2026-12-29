import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('appointment_statuses')
export class AppointmentStatusRecord {
  @PrimaryColumn({ type: 'varchar', length: 20 })
  code!: string;

  @Column({ type: 'varchar', length: 40 })
  label!: string;

  @Column({ name: 'display_order', type: 'integer' })
  displayOrder!: number;
}
