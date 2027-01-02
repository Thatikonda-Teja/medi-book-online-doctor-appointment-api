import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { QueryFailedError, Repository } from 'typeorm';
import { Appointment } from '../appointment/entity/appointment.entity';
import { AppointmentStatus } from '../appointment/appointment-status';
import { AppointmentStatusRecord } from '../appointment/entity/appointment-status.entity';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { Doctor } from '../doctor/entity/doctor.entity';
import { User } from '../user/entity/user.entity';

const CURRENCY = 'INR';
const RESERVATION_HOLD_MS = 5 * 60 * 1000;
const EXPIRY_CHECK_INTERVAL_MS = 30 * 1000;
const RAZORPAY_API_URL = 'https://api.razorpay.com/v1';

interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  status: string;
}

interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
}

interface RazorpayRefund {
  id: string;
  status: string;
}

export interface CheckoutResponse {
  appointmentId: number;
  doctorName: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  orderId: string;
  expiresAt: Date;
}

interface WebhookPayload {
  event?: string;
  payload?: {
    payment?: { entity?: RazorpayPayment };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        status?: string;
      };
    };
  };
}

@Injectable()
export class PaymentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentService.name);
  private expiryTimer: ReturnType<typeof setInterval> | undefined;

  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(Doctor)
    private readonly doctorRepository: Repository<Doctor>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(AppointmentStatusRecord)
    private readonly appointmentStatusRepository: Repository<AppointmentStatusRecord>,
  ) {}

  onModuleInit() {
    this.expirePendingReservations().catch((error: unknown) =>
      this.logExpiryError(error),
    );
    this.expiryTimer = setInterval(() => {
      this.expirePendingReservations().catch((error: unknown) =>
        this.logExpiryError(error),
      );
    }, EXPIRY_CHECK_INTERVAL_MS);
    this.expiryTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  async createCheckout(patientId: number, dto: CreateCheckoutDto) {
    const credentials = this.getCredentials();
    await this.expirePendingReservations();

    const existing = await this.appointmentRepository.findOne({
      where: { checkoutRequestId: dto.checkoutRequestId },
      relations: { patient: true, doctor: true },
    });
    if (existing) {
      if (existing.patient.id !== patientId) {
        throw new NotFoundException('Checkout request not found');
      }
      return this.toCheckoutResponse(existing, credentials.keyId);
    }

    const doctor = await this.doctorRepository.findOne({
      where: {
        id: dto.doctorId,
        isActive: true,
        department: { isActive: true },
      },
      relations: { department: true },
    });
    if (!doctor) throw new NotFoundException('Active doctor not found');
    if (doctor.consultationFeePaise === null) {
      throw new BadRequestException(
        'The selected doctor does not have a consultation fee configured',
      );
    }

    const appointmentTime =
      dto.appointmentTime.length === 5
        ? `${dto.appointmentTime}:00`
        : dto.appointmentTime;
    const appointmentDateTime = new Date(
      `${dto.appointmentDate}T${appointmentTime}`,
    );
    if (
      Number.isNaN(appointmentDateTime.getTime()) ||
      appointmentDateTime <= new Date()
    ) {
      throw new BadRequestException('Appointment must be in the future');
    }

    const patient = await this.userRepository.findOneBy({ id: patientId });
    if (!patient) throw new NotFoundException('Patient account not found');
    const pendingStatus = await this.appointmentStatusRepository.findOneBy({
      code: AppointmentStatus.PENDING,
    });
    if (!pendingStatus) {
      throw new ServiceUnavailableException(
        'Appointment status configuration is unavailable',
      );
    }

    const appointment = this.appointmentRepository.create({
      patient,
      doctor,
      appointmentDate: dto.appointmentDate,
      appointmentTime: dto.appointmentTime,
      reason: dto.reason?.trim() || null,
      statusRecord: pendingStatus,
      consultationFeePaise: doctor.consultationFeePaise,
      paymentStatus: 'PENDING',
      paymentCurrency: CURRENCY,
      checkoutRequestId: dto.checkoutRequestId,
      paymentExpiresAt: new Date(Date.now() + RESERVATION_HOLD_MS),
    });

    let saved: Appointment;
    try {
      saved = await this.appointmentRepository.save(appointment);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { driverError?: { code?: string } })
          .driverError?.code === '23505'
      ) {
        const duplicateRequest = await this.appointmentRepository.findOne({
          where: { checkoutRequestId: dto.checkoutRequestId },
          relations: { patient: true, doctor: true },
        });
        if (duplicateRequest?.patient.id === patientId) {
          return this.toCheckoutResponse(duplicateRequest, credentials.keyId);
        }
        throw new ConflictException(
          'This doctor already has an appointment at that date and time',
        );
      }
      throw error;
    }

    let order: RazorpayOrder;
    try {
      order = await this.createRazorpayOrder(
        credentials,
        saved.id,
        saved.consultationFeePaise,
      );
      if (
        !order.id ||
        order.amount !== saved.consultationFeePaise ||
        order.currency !== CURRENCY ||
        order.status !== 'created'
      ) {
        throw new BadGatewayException(
          'Payment provider returned an invalid checkout order',
        );
      }
    } catch (error) {
      await this.cancelFailedCheckout(saved.id);
      throw error;
    }

    await this.appointmentRepository.update(saved.id, {
      razorpayOrderId: order.id,
    });
    const checkout = await this.appointmentRepository.findOneOrFail({
      where: { id: saved.id },
      relations: { doctor: true },
    });
    return this.toCheckoutResponse(checkout, credentials.keyId);
  }

  async verifyPayment(patientId: number, dto: VerifyPaymentDto) {
    const appointment = await this.appointmentRepository.findOne({
      where: { id: dto.appointmentId, patient: { id: patientId } },
      relations: { doctor: true },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.razorpayOrderId !== dto.razorpayOrderId) {
      throw new BadRequestException('Payment order does not match the appointment');
    }

    this.verifyCheckoutSignature(
      dto.razorpayOrderId,
      dto.razorpayPaymentId,
      dto.razorpaySignature,
    );
    const payment = await this.fetchRazorpayPayment(
      this.getCredentials(),
      dto.razorpayPaymentId,
    );
    await this.validateCapturedPayment(appointment, payment);
    await this.recordCapturedPayment(appointment, payment);

    const updated = await this.appointmentRepository.findOneOrFail({
      where: { id: appointment.id },
      relations: {
        patient: true,
        doctor: { department: true },
        statusRecord: true,
      },
    });
    return {
      id: updated.id,
      patient: {
        id: updated.patient.id,
        username: updated.patient.username,
        useremail: updated.patient.useremail,
      },
      doctor: updated.doctor,
      appointmentDate: updated.appointmentDate,
      appointmentTime: updated.appointmentTime,
      reason: updated.reason,
      status: updated.statusRecord.code,
      consultationFeePaise: updated.consultationFeePaise,
      paymentStatus: updated.paymentStatus,
      paymentCurrency: updated.paymentCurrency,
      createdAt: updated.createdAt,
    };
  }

  async getPaymentStatus(patientId: number, appointmentId: number) {
    const appointment = await this.appointmentRepository.findOne({
      where: { id: appointmentId, patient: { id: patientId } },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');

    return {
      appointmentId: appointment.id,
      paymentStatus: appointment.paymentStatus,
      amountPaise: appointment.consultationFeePaise,
      currency: appointment.paymentCurrency,
      expiresAt: appointment.paymentExpiresAt,
    };
  }

  async handleWebhook(
    rawBody: Buffer | undefined,
    signature: string | undefined,
    payload: WebhookPayload,
  ) {
    if (!rawBody?.length || !signature) {
      throw new BadRequestException('Webhook signature and body are required');
    }
    this.verifyWebhookSignature(rawBody, signature);

    if (payload.event === 'payment.captured') {
      const payment = payload.payload?.payment?.entity;
      if (
        !payment?.id ||
        !payment.order_id ||
        !Number.isInteger(payment.amount) ||
        !payment.currency ||
        payment.status !== 'captured'
      ) {
        throw new BadRequestException('Invalid captured payment webhook');
      }
      await this.recordCapturedPaymentByOrder(payment);
    } else if (
      payload.event === 'refund.processed' ||
      payload.event === 'refund.failed'
    ) {
      const refund = payload.payload?.refund?.entity;
      if (!refund?.payment_id || !refund.id) {
        throw new BadRequestException('Invalid refund webhook');
      }
      await this.recordRefundEvent(
        refund.payment_id,
        refund.id,
        payload.event === 'refund.processed' ? 'REFUNDED' : 'REFUND_REQUIRED',
      );
    }

    return { received: true };
  }

  async findRefundAttentionItems() {
    return this.appointmentRepository
      .createQueryBuilder('appointment')
      .innerJoinAndSelect('appointment.patient', 'patient')
      .innerJoinAndSelect('appointment.doctor', 'doctor')
      .where('appointment.payment_status IN (:...statuses)', {
        statuses: ['REFUND_PENDING', 'REFUND_REQUIRED'],
      })
      .orderBy('appointment.updated_at', 'ASC')
      .getMany();
  }

  private async createRazorpayOrder(
    credentials: { keyId: string; keySecret: string },
    appointmentId: number,
    amountPaise: number | null,
  ) {
    if (amountPaise === null) {
      throw new BadRequestException('Consultation fee is not configured');
    }
    return this.razorpayRequest<RazorpayOrder>(
      credentials,
      '/orders',
      {
        method: 'POST',
        body: JSON.stringify({
          amount: amountPaise,
          currency: CURRENCY,
          receipt: `appt-${appointmentId}`,
          notes: { appointmentId: String(appointmentId) },
        }),
      },
    );
  }

  private async fetchRazorpayPayment(
    credentials: { keyId: string; keySecret: string },
    paymentId: string,
  ) {
    return this.razorpayRequest<RazorpayPayment>(
      credentials,
      `/payments/${encodeURIComponent(paymentId)}`,
      { method: 'GET' },
    );
  }

  private async validateCapturedPayment(
    appointment: Appointment,
    payment: RazorpayPayment,
  ) {
    if (
      payment.order_id !== appointment.razorpayOrderId ||
      payment.amount !== appointment.consultationFeePaise ||
      payment.currency !== appointment.paymentCurrency ||
      payment.status !== 'captured'
    ) {
      throw new BadRequestException(
        'Payment is not captured for the expected amount and currency',
      );
    }
  }

  private async recordCapturedPaymentByOrder(payment: RazorpayPayment) {
    const appointment = await this.appointmentRepository.findOne({
      where: { razorpayOrderId: payment.order_id },
    });
    if (!appointment) {
      throw new NotFoundException('Appointment for payment order not found');
    }
    await this.validateCapturedPayment(appointment, payment);
    await this.recordCapturedPayment(appointment, payment);
  }

  private async recordCapturedPayment(
    appointment: Appointment,
    payment: RazorpayPayment,
  ) {
    if (appointment.paymentStatus === 'PAID') {
      if (appointment.razorpayPaymentId !== payment.id) {
        throw new ConflictException('A different payment is already recorded');
      }
      return;
    }
    if (
      appointment.paymentStatus === 'REFUND_PENDING' ||
      appointment.paymentStatus === 'REFUND_REQUIRED' ||
      appointment.paymentStatus === 'REFUNDED'
    ) {
      return;
    }

    const isExpired =
      !appointment.paymentExpiresAt ||
      appointment.paymentExpiresAt.getTime() <= Date.now() ||
      appointment.paymentStatus === 'EXPIRED';
    if (isExpired) {
      const result = await this.appointmentRepository
        .createQueryBuilder()
        .update(Appointment)
        .set({
          statusRecord: { code: AppointmentStatus.CANCELLED },
          paymentStatus: 'REFUND_PENDING',
          razorpayPaymentId: payment.id,
        })
        .where('id = :appointmentId', { appointmentId: appointment.id })
        .andWhere("payment_status IN ('PENDING', 'EXPIRED')")
        .andWhere(
          "(payment_status = 'EXPIRED' OR payment_expires_at <= NOW())",
        )
        .execute();
      if (result.affected) {
        await this.refundLatePayment(appointment, payment);
      }
      return;
    }

    const result = await this.appointmentRepository.update(
      {
        id: appointment.id,
        paymentStatus: 'PENDING',
        razorpayOrderId: payment.order_id,
      },
      {
        paymentStatus: 'PAID',
        razorpayPaymentId: payment.id,
        paymentExpiresAt: null,
      },
    );
    if (!result.affected) {
      const current = await this.appointmentRepository.findOneBy({
        id: appointment.id,
      });
      if (
        current?.paymentStatus !== 'PAID' ||
        current.razorpayPaymentId !== payment.id
      ) {
        throw new ConflictException('Appointment payment state has changed');
      }
    }
  }

  private async refundLatePayment(
    appointment: Appointment,
    payment: RazorpayPayment,
  ) {
    if (appointment.paymentStatus === 'REFUND_PENDING') return;
    try {
      const refund = await this.razorpayRequest<RazorpayRefund>(
        this.getCredentials(),
        `/payments/${encodeURIComponent(payment.id)}/refund`,
        {
          method: 'POST',
          body: JSON.stringify({
            amount: payment.amount,
            notes: {
              appointmentId: String(appointment.id),
              reason: 'Appointment reservation expired before payment capture',
            },
          }),
        },
      );
      await this.appointmentRepository.update(
        { id: appointment.id, paymentStatus: 'REFUND_PENDING' },
        {
          paymentStatus:
            refund.status === 'processed' ? 'REFUNDED' : 'REFUND_PENDING',
          razorpayRefundId: refund.id,
        },
      );
    } catch (error) {
      await this.appointmentRepository.update(
        { id: appointment.id, paymentStatus: 'REFUND_PENDING' },
        { paymentStatus: 'REFUND_REQUIRED' },
      );
      this.logger.error(
        `Automatic refund failed for appointment ${appointment.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async recordRefundEvent(
    paymentId: string,
    refundId: string,
    status: 'REFUNDED' | 'REFUND_REQUIRED',
  ) {
    const appointment = await this.appointmentRepository.findOne({
      where: { razorpayPaymentId: paymentId },
    });
    if (
      !appointment ||
      (appointment.razorpayRefundId &&
        appointment.razorpayRefundId !== refundId)
    ) {
      return;
    }
    await this.appointmentRepository.update(appointment.id, {
      paymentStatus: status,
      razorpayRefundId: refundId,
    });
  }

  private async expirePendingReservations() {
    await this.appointmentRepository
      .createQueryBuilder()
      .update(Appointment)
      .set({
        statusRecord: { code: AppointmentStatus.CANCELLED },
        paymentStatus: 'EXPIRED',
      })
      .where('payment_status = :pending', { pending: 'PENDING' })
      .andWhere('payment_expires_at <= NOW()')
      .execute();
  }

  private toCheckoutResponse(
    appointment: Appointment,
    keyId: string,
  ): CheckoutResponse {
    if (
      appointment.paymentStatus !== 'PENDING' ||
      !appointment.razorpayOrderId ||
      !appointment.consultationFeePaise ||
      !appointment.paymentExpiresAt ||
      appointment.paymentExpiresAt.getTime() <= Date.now()
    ) {
      throw new ConflictException(
        'This checkout has expired or is no longer payable. Please start again.',
      );
    }
    return {
      appointmentId: appointment.id,
      doctorName: appointment.doctor.name,
      amountPaise: appointment.consultationFeePaise,
      currency: appointment.paymentCurrency,
      keyId,
      orderId: appointment.razorpayOrderId,
      expiresAt: appointment.paymentExpiresAt,
    };
  }

  private verifyCheckoutSignature(
    orderId: string,
    paymentId: string,
    signature: string,
  ) {
    const { keySecret } = this.getCredentials();
    this.assertSignature(
      createHmac('sha256', keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest(),
      signature,
      'Invalid Razorpay payment signature',
    );
  }

  private verifyWebhookSignature(rawBody: Buffer, signature: string) {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new ServiceUnavailableException(
        'Razorpay webhook secret is not configured on the API server',
      );
    }
    this.assertSignature(
      createHmac('sha256', webhookSecret).update(rawBody).digest(),
      signature,
      'Invalid Razorpay webhook signature',
    );
  }

  private assertSignature(
    expectedDigest: Buffer,
    signature: string,
    errorMessage: string,
  ) {
    if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
      throw new BadRequestException(errorMessage);
    }
    const receivedDigest = Buffer.from(signature, 'hex');
    if (
      receivedDigest.length !== expectedDigest.length ||
      !timingSafeEqual(expectedDigest, receivedDigest)
    ) {
      throw new BadRequestException(errorMessage);
    }
  }

  private async razorpayRequest<T>(
    credentials: { keyId: string; keySecret: string },
    path: string,
    init: RequestInit,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${RAZORPAY_API_URL}${path}`, {
        ...init,
        headers: {
          Authorization: `Basic ${Buffer.from(
            `${credentials.keyId}:${credentials.keySecret}`,
          ).toString('base64')}`,
          'Content-Type': 'application/json',
          ...init.headers,
        },
        signal: AbortSignal.timeout(10000),
      });
    } catch (error) {
      this.logger.error(
        `Razorpay request failed for ${path}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(
        'Payment provider is temporarily unavailable',
      );
    }

    if (!response.ok) {
      this.logger.error(`Razorpay request for ${path} returned ${response.status}`);
      throw new ServiceUnavailableException(
        'Payment provider could not complete the request',
      );
    }
    return (await response.json()) as T;
  }

  private getCredentials() {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new ServiceUnavailableException(
        'Razorpay test credentials are not configured on the API server',
      );
    }
    return { keyId, keySecret };
  }

  private async cancelFailedCheckout(appointmentId: number) {
    await this.appointmentRepository
      .createQueryBuilder()
      .update(Appointment)
      .set({
        statusRecord: { code: AppointmentStatus.CANCELLED },
        paymentStatus: 'FAILED',
      })
      .where('id = :appointmentId', { appointmentId })
      .execute();
  }

  private logExpiryError(error: unknown) {
    this.logger.error(
      'Unable to expire unpaid appointment reservations',
      error instanceof Error ? error.stack : String(error),
    );
  }
}
