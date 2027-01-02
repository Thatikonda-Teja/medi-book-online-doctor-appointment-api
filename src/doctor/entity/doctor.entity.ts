import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Department } from '../../department/entity/department.entity';
import { User } from '../../user/entity/user.entity';

@Entity('doctors')
@Index('idx_doctors_department_id', ['department'])
export class Doctor {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'doctor_name', type: 'varchar', length: 120, unique: true })
  name: string;

  @Column({ type: 'varchar', length: 120 })
  specialization: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'consultation_fee_paise', type: 'integer', nullable: true })
  consultationFeePaise: number | null;

  @ManyToOne(() => Department, (department) => department.doctors, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'department_id' })
  department: Department;

  @OneToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user: User | null;
}
