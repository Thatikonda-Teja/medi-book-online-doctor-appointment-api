import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../user/entity/user.entity';
import { Doctor } from '../../doctor/entity/doctor.entity';
import { AppointmentStatusRecord } from './appointment-status.entity';

@Entity('appointments')
export class Appointment {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'patient_id' })
  patient!: User;

  @ManyToOne(() => Doctor, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'doctor_id' })
  doctor!: Doctor;

  @Column({ name: 'appointment_date', type: 'date' })
  appointmentDate!: string;

  @Column({ name: 'appointment_time', type: 'time' })
  appointmentTime!: string;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ name: 'consultation_fee_paise', type: 'integer', nullable: true })
  consultationFeePaise!: number | null;

  @Column({
    name: 'payment_status',
    type: 'varchar',
    length: 20,
    default: 'PENDING',
  })
  paymentStatus!: string;

  @Column({
    name: 'payment_currency',
    type: 'varchar',
    length: 3,
    default: 'INR',
  })
  paymentCurrency!: string;

  @Column({
    name: 'razorpay_order_id',
    type: 'varchar',
    length: 64,
    nullable: true,
    unique: true,
  })
  razorpayOrderId!: string | null;

  @Column({
    name: 'razorpay_payment_id',
    type: 'varchar',
    length: 64,
    nullable: true,
    unique: true,
  })
  razorpayPaymentId!: string | null;

  @Column({
    name: 'razorpay_refund_id',
    type: 'varchar',
    length: 64,
    nullable: true,
    unique: true,
  })
  razorpayRefundId!: string | null;

  @Column({
    name: 'checkout_request_id',
    type: 'uuid',
    nullable: true,
    unique: true,
  })
  checkoutRequestId!: string | null;

  @Column({ name: 'payment_expires_at', type: 'timestamptz', nullable: true })
  paymentExpiresAt!: Date | null;

  @ManyToOne(() => AppointmentStatusRecord, { nullable: false })
  @JoinColumn({ name: 'status_code', referencedColumnName: 'code' })
  statusRecord!: AppointmentStatusRecord;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
