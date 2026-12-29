import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ObjectLiteral,
  QueryFailedError,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { Doctor } from '../doctor/entity/doctor.entity';
import { User } from '../user/entity/user.entity';
import { AppointmentStatus } from './appointment-status';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { AppointmentDocumentResponseDto } from './dto/appointment-document-response.dto';
import { Appointment } from './entity/appointment.entity';
import { AppointmentDocument } from './entity/appointment-document.entity';
import { AppointmentStatusRecord } from './entity/appointment-status.entity';
import {
  AppointmentQueryDto,
  AppointmentSortBy,
  AppointmentSortOrder,
} from './dto/appointment-query.dto';
import { AppointmentStatusResponseDto } from './dto/appointment-status-response.dto';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const APPOINTMENT_EXPIRY_INTERVAL_MS = 60 * 1000;

export interface AppointmentDocumentUpload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
  fileType: string;
}

interface AppointmentDocumentRow {
  id: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  createdAt: Date;
  appointmentId: number;
  fileType: string;
}

export interface AppointmentFilters {
  doctorId?: string;
  patientId?: string;
}

export type AppointmentListItem = Omit<Appointment, 'statusRecord'> & {
  status: string;
  documents?: AppointmentDocumentResponseDto[];
};

export interface PatientAppointmentSummary {
  upcomingCount: number;
  pastCount: number;
  documentCount: number;
  nextAppointment: AppointmentListItem | null;
}

export interface DoctorAppointmentSummary {
  totalCount: number;
  todayCount: number;
  pendingCount: number;
}

export interface AppointmentPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

@Injectable()
export class AppointmentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AppointmentService.name);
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
    @Optional()
    @InjectRepository(AppointmentDocument)
    private readonly appointmentDocumentRepository?: Repository<AppointmentDocument>,
  ) {}

  onModuleInit() {
    this.expirePastAppointments().catch((error: unknown) =>
      this.logExpiryError(error),
    );
    this.expiryTimer = setInterval(() => {
      this.expirePastAppointments().catch((error: unknown) =>
        this.logExpiryError(error),
      );
    }, APPOINTMENT_EXPIRY_INTERVAL_MS);
    this.expiryTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.expiryTimer) {
      clearInterval(this.expiryTimer);
    }
  }

  async create(patientId: number, dto: CreateAppointmentDto) {
    const doctor = await this.doctorRepository.findOne({
      where: {
        id: dto.doctorId,
        isActive: true,
        department: { isActive: true },
      },
      relations: { department: true },
    });
    if (!doctor) {
      throw new NotFoundException('Active doctor not found');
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
    if (!patient) {
      throw new NotFoundException('Patient account not found');
    }

    const pendingStatus = await this.requireStatus(AppointmentStatus.PENDING);
    const appointment = this.appointmentRepository.create({
      patient,
      doctor,
      appointmentDate: dto.appointmentDate,
      appointmentTime: dto.appointmentTime,
      reason: dto.reason?.trim() || null,
      statusRecord: pendingStatus,
    });

    try {
      const saved = await this.appointmentRepository.save(appointment);
      return this.findById(saved.id);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { driverError?: { code?: string } })
          .driverError?.code === '23505'
      ) {
        throw new ConflictException(
          'This doctor already has an appointment at that date and time',
        );
      }
      throw error;
    }
  }

  async findMine(patientId: number, filters: AppointmentQueryDto = {}) {
    this.validateQueryRanges(filters);
    await this.validateAppointmentStatus(filters.status);
    await this.expirePastAppointments();
    const baseQuery = this.createAppointmentQuery().andWhere(
      'patient.id = :patientId',
      { patientId },
    );
    const query = baseQuery.clone();
    this.applyAppointmentFilters(query, filters);
    const { data: appointments, pagination } = await this.getAppointmentPage(
      query,
      filters,
    );

    const documentsByAppointment = new Map<
      number,
      AppointmentDocumentResponseDto[]
    >();
    if (appointments.length) {
      const rows = await this.documentRepository()
        .createQueryBuilder('document')
        .innerJoin('document.appointment', 'appointment')
        .innerJoin('appointment.patient', 'patient')
        .select('document.id', 'id')
        .addSelect('document.originalName', 'originalName')
        .addSelect('document.mimeType', 'mimeType')
        .addSelect('document.fileSize', 'fileSize')
        .addSelect('document.createdAt', 'createdAt')
        .addSelect('document.fileType', 'fileType')
        .addSelect('appointment.id', 'appointmentId')
        .where('patient.id = :patientId', { patientId })
        .andWhere('appointment.id IN (:...appointmentIds)', {
          appointmentIds: appointments.map(({ id }) => id),
        })
        .orderBy('document.createdAt', 'ASC')
        .getRawMany<AppointmentDocumentRow>();

      for (const row of rows) {
        const appointmentId = Number(row.appointmentId);
        const documents = documentsByAppointment.get(appointmentId) ?? [];
        documents.push({
          id: Number(row.id),
          originalName: row.originalName,
          mimeType: row.mimeType,
          fileSize: Number(row.fileSize),
          createdAt: row.createdAt,
          fileType: row.fileType,
        });
        documentsByAppointment.set(appointmentId, documents);
      }

    }

    const summary = await this.getPatientAppointmentSummary(
      baseQuery,
      patientId,
      {},
    );
    const data = appointments.map((appointment) => ({
      ...this.toAppointmentListItem(appointment),
      documents: documentsByAppointment.get(appointment.id) ?? [],
    }));
    return { data, pagination, summary };
  }

  async uploadDocument(
    patientId: number,
    appointmentId: number,
    file: AppointmentDocumentUpload,
    fileType: string,
  ) {
    this.validateDocument(file);
    const appointment = await this.findPatientAppointment(
      patientId,
      appointmentId,
    );
    const patient = await this.userRepository.findOneBy({ id: patientId });
    if (!patient) {
      throw new NotFoundException('Patient account not found');
    }

    const document = this.documentRepository().create({
      appointment,
      uploadedBy: patient,
      originalName: this.sanitizeFilename(file.originalname),
      mimeType: file.mimetype,
      fileSize: file.size,
      content: file.buffer,
      fileType: file.fileType,
    });
    console.log(document)
    const saved = await this.documentRepository().save(document);
    return this.toDocumentResponse(saved);
  }

  async findAppointmentDocuments(patientId: number, appointmentId: number) {
    await this.findPatientAppointment(patientId, appointmentId);
    const rows = await this.documentRepository()
      .createQueryBuilder('document')
      .innerJoin('document.appointment', 'appointment')
      .where('appointment.id = :appointmentId', { appointmentId })
      .orderBy('document.createdAt', 'ASC')
      .getMany();

    return rows.map((document) => this.toDocumentResponse(document));
  }

  async findAppointmentDocument(
    patientId: number,
    appointmentId: number,
    documentId: number,
  ) {
    const document = await this.documentRepository()
      .createQueryBuilder('document')
      .innerJoin('document.appointment', 'appointment')
      .innerJoin('appointment.patient', 'patient')
      .addSelect('document.content')
      .where('patient.id = :patientId', { patientId })
      .andWhere('appointment.id = :appointmentId', { appointmentId })
      .andWhere('document.id = :documentId', { documentId })
      .getOne();

    if (!document) {
      throw new NotFoundException('Appointment document not found');
    }
    return document;
  }

  async findAll(filters: AppointmentFilters = {}) {
    await this.expirePastAppointments();
    const query = this.createAppointmentQuery();
    const doctorId = this.parseFilterId(filters.doctorId, 'doctorId');
    const patientId = this.parseFilterId(filters.patientId, 'patientId');

    if (doctorId !== undefined) {
      query.andWhere('doctor.id = :doctorId', { doctorId });
    }
    if (patientId !== undefined) {
      query.andWhere('patient.id = :patientId', { patientId });
    }

    const appointments = await query.getMany();
    return appointments.map((appointment) =>
      this.toAppointmentListItem(appointment),
    );
  }

  async findForDoctorUser(
    userId: number,
    filters: AppointmentQueryDto = {},
  ) {
    this.validateQueryRanges(filters);
    await this.validateAppointmentStatus(filters.status);
    await this.expirePastAppointments();
    const doctor = await this.doctorRepository.findOne({
      where: { user: { id: userId } },
    });
    if (!doctor) {
      throw new NotFoundException(
        'No doctor profile is linked to this account',
      );
    }

    const baseQuery = this.createAppointmentQuery().andWhere(
      'doctor.id = :doctorId',
      { doctorId: doctor.id },
    );
    const query = baseQuery.clone();
    this.applyAppointmentFilters(query, filters);
    const { data, pagination } = await this.getAppointmentPage(query, filters);
    const summary: DoctorAppointmentSummary = {
      totalCount: await baseQuery.clone().getCount(),
      todayCount: await baseQuery
        .clone()
        .andWhere('appointment.appointmentDate = CURRENT_DATE')
        .getCount(),
      pendingCount: await baseQuery
        .clone()
        .andWhere('appointmentStatus.code = :pendingStatus', {
          pendingStatus: AppointmentStatus.PENDING,
        })
        .getCount(),
    };
    return {
      data: data.map((appointment) =>
        this.toAppointmentListItem(appointment),
      ),
      pagination,
      summary,
    };
  }

  async findStatuses(): Promise<AppointmentStatusResponseDto[]> {
    const rows = await this.appointmentStatusRepository.find({
      order: { displayOrder: 'ASC', code: 'ASC' },
    });
    return rows.map(({ code, label }) => ({ code, label }));
  }

  count(): Promise<number> {
    return this.appointmentRepository.count();
  }

  private async findById(id: number) {
    const appointment = await this.createAppointmentQuery()
      .andWhere('appointment.id = :id', { id })
      .getOneOrFail();
    return { ...this.toAppointmentListItem(appointment), documents: [] };
  }

  private async findPatientAppointment(
    patientId: number,
    appointmentId: number,
  ) {
    const appointment = await this.appointmentRepository.findOne({
      where: { id: appointmentId, patient: { id: patientId } },
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    return appointment;
  }

  private documentRepository() {
    if (!this.appointmentDocumentRepository) {
      throw new Error('Appointment document repository is not configured');
    }
    return this.appointmentDocumentRepository;
  }

  private validateDocument(file: AppointmentDocumentUpload) {
    if (
      !file.buffer?.length ||
      file.size <= 0 ||
      file.size > MAX_DOCUMENT_SIZE
    ) {
      throw new BadRequestException(
        'Document must be between 1 byte and 10 MB',
      );
    }

    const validSignature =
      (file.mimetype === 'application/pdf' &&
        file.buffer.subarray(0, 5).toString('ascii') === '%PDF-') ||
      (file.mimetype === 'image/png' &&
        file.buffer
          .subarray(0, 8)
          .equals(
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          )) ||
      (file.mimetype === 'image/jpeg' &&
        file.buffer[0] === 0xff &&
        file.buffer[1] === 0xd8 &&
        file.buffer[2] === 0xff);

    if (!validSignature) {
      throw new BadRequestException(
        'Only valid PDF, PNG, and JPEG reports are supported',
      );
    }
    this.sanitizeFilename(file.originalname);
  }

  private sanitizeFilename(filename: string) {
    const sanitized = filename
      .split(/[\\/]/)
      .pop()
      ?.replace(/[\u0000-\u001f\u007f]/g, '')
      .trim()
      .slice(0, 255);
    if (!sanitized) {
      throw new BadRequestException('A valid document filename is required');
    }
    return sanitized;
  }

  private toDocumentResponse(
    document: AppointmentDocument,
  ): AppointmentDocumentResponseDto {
    return {
      id: document.id,
      originalName: document.originalName,
      mimeType: document.mimeType,
      fileSize: document.fileSize,
      createdAt: document.createdAt,
      fileType: document.fileType,
    };
  }

  private async expirePastAppointments() {
    await this.appointmentRepository
      .createQueryBuilder()
      .update(Appointment)
      .set({ statusRecord: { code: AppointmentStatus.EXPIRED } })
      .where('appointment_date + appointment_time < LOCALTIMESTAMP')
      .andWhere('status_code IN (:...statuses)', {
        statuses: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
      })
      .execute();
  }

  private logExpiryError(error: unknown) {
    this.logger.error(
      'Unable to update expired appointment statuses',
      error instanceof Error ? error.stack : String(error),
    );
  }

  private createAppointmentQuery() {
    return this.appointmentRepository
      .createQueryBuilder('appointment')
      .innerJoin('appointment.patient', 'patient')
      .addSelect(['patient.id', 'patient.username', 'patient.useremail'])
      .innerJoinAndSelect('appointment.doctor', 'doctor')
      .innerJoinAndSelect('doctor.department', 'department')
      .innerJoinAndSelect('appointment.statusRecord', 'appointmentStatus')
      .orderBy('appointment.appointmentDate', 'DESC')
      .addOrderBy('appointment.appointmentTime', 'DESC');
  }

  private applyAppointmentFilters<Entity extends ObjectLiteral>(
    query: SelectQueryBuilder<Entity>,
    filters: AppointmentQueryDto,
  ) {
    if (filters.dateFrom) {
      query.andWhere('appointment.appointmentDate >= :dateFrom', {
        dateFrom: filters.dateFrom,
      });
    }
    if (filters.dateTo) {
      query.andWhere('appointment.appointmentDate <= :dateTo', {
        dateTo: filters.dateTo,
      });
    }
    if (filters.timeFrom) {
      query.andWhere('appointment.appointmentTime >= :timeFrom', {
        timeFrom: filters.timeFrom,
      });
    }
    if (filters.timeTo) {
      query.andWhere('appointment.appointmentTime <= :timeTo', {
        timeTo: filters.timeTo,
      });
    }
    if (filters.doctorName?.trim()) {
      query.andWhere('doctor.name ILIKE :doctorName', {
        doctorName: `%${this.escapeLikePattern(filters.doctorName.trim())}%`,
      });
    }
    if (filters.departmentName?.trim()) {
      query.andWhere('department.departmentName ILIKE :departmentName', {
        departmentName: `%${this.escapeLikePattern(filters.departmentName.trim())}%`,
      });
    }
    if (filters.status) {
      query.andWhere('appointmentStatus.code = :status', {
        status: filters.status,
      });
    }
    return query;
  }

  private async getAppointmentPage(
    query: SelectQueryBuilder<Appointment>,
    filters: AppointmentQueryDto,
  ) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 10;
    const sortColumns: Record<AppointmentSortBy, string> = {
      [AppointmentSortBy.APPOINTMENT_DATE]: 'appointment.appointmentDate',
      [AppointmentSortBy.APPOINTMENT_TIME]: 'appointment.appointmentTime',
      [AppointmentSortBy.DOCTOR_NAME]: 'doctor.name',
      [AppointmentSortBy.DEPARTMENT_NAME]: 'department.departmentName',
      [AppointmentSortBy.STATUS]: 'appointmentStatus.displayOrder',
    };
    const sortBy = filters.sortBy ?? AppointmentSortBy.APPOINTMENT_DATE;
    const sortOrder = filters.sortOrder ?? AppointmentSortOrder.DESC;
    const pageQuery = query
      .clone()
      .orderBy(sortColumns[sortBy], sortOrder);
    if (sortBy === AppointmentSortBy.APPOINTMENT_DATE) {
      pageQuery.addOrderBy('appointment.appointmentTime', sortOrder);
    } else if (sortBy === AppointmentSortBy.APPOINTMENT_TIME) {
      pageQuery.addOrderBy('appointment.appointmentDate', sortOrder);
    }
    pageQuery.addOrderBy('appointment.id', 'ASC');
    const [data, total] = await pageQuery
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const pagination: AppointmentPagination = {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
    return { data, pagination };
  }

  private async getPatientAppointmentSummary(
    query: SelectQueryBuilder<Appointment>,
    patientId: number,
    filters: AppointmentQueryDto,
  ): Promise<PatientAppointmentSummary> {
    const terminalStatuses = [
      AppointmentStatus.COMPLETED,
      AppointmentStatus.CANCELLED,
      AppointmentStatus.EXPIRED,
    ];
    const [upcomingCount, pastCount, documentCount, nextAppointment] =
      await Promise.all([
        query
          .clone()
          .andWhere('appointment.appointmentDate >= CURRENT_DATE')
          .andWhere('appointmentStatus.code NOT IN (:...terminalStatuses)', {
            terminalStatuses,
          })
          .getCount(),
        query
          .clone()
          .andWhere(
            '(appointment.appointmentDate < CURRENT_DATE OR appointmentStatus.code IN (:...terminalStatuses))',
            { terminalStatuses },
          )
          .getCount(),
        this.countPatientDocuments(patientId, filters),
        query
          .clone()
          .andWhere('appointment.appointmentDate >= CURRENT_DATE')
          .andWhere('appointmentStatus.code NOT IN (:...terminalStatuses)', {
            terminalStatuses,
          })
          .orderBy('appointment.appointmentDate', 'ASC')
          .addOrderBy('appointment.appointmentTime', 'ASC')
          .addOrderBy('appointment.id', 'ASC')
          .getOne(),
      ]);

    return {
      upcomingCount,
      pastCount,
      documentCount,
      nextAppointment: nextAppointment
        ? this.toAppointmentListItem(nextAppointment)
        : null,
    };
  }

  private countPatientDocuments(patientId: number, filters: AppointmentQueryDto) {
    const query = this.documentRepository()
      .createQueryBuilder('document')
      .innerJoin('document.appointment', 'appointment')
      .innerJoin('appointment.patient', 'patient')
      .innerJoin('appointment.doctor', 'doctor')
      .innerJoin('doctor.department', 'department')
      .innerJoin('appointment.statusRecord', 'appointmentStatus')
      .where('patient.id = :patientId', { patientId });
    this.applyAppointmentFilters(query, filters);
    return query.getCount();
  }

  private validateQueryRanges(filters: AppointmentQueryDto) {
    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
      throw new BadRequestException('dateFrom must be on or before dateTo');
    }
    const timeFrom = this.normalizeTime(filters.timeFrom);
    const timeTo = this.normalizeTime(filters.timeTo);
    if (timeFrom && timeTo && timeFrom > timeTo) {
      throw new BadRequestException('timeFrom must be on or before timeTo');
    }
  }

  private normalizeTime(value?: string) {
    if (!value) return undefined;
    return value.length === 5 ? `${value}:00` : value;
  }

  private escapeLikePattern(value: string) {
    return value.replace(/[\\%_]/g, '\\$&');
  }

  private parseFilterId(value: string | undefined, fieldName: string) {
    if (value === undefined) return undefined;
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(`${fieldName} must be a positive integer`);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
      throw new BadRequestException(`${fieldName} must be a positive integer`);
    }
    return parsed;
  }

  private async validateAppointmentStatus(status?: string) {
    if (!status) return;
    const found = await this.appointmentStatusRepository.findOneBy({
      code: status,
    });
    if (!found) {
      throw new BadRequestException('status must be a recognized appointment status');
    }
  }

  private async requireStatus(code: string) {
    const status = await this.appointmentStatusRepository.findOneBy({ code });
    if (!status) {
      throw new InternalServerErrorException(
        `Appointment status ${code} is missing from the status lookup`,
      );
    }
    return status;
  }

  private toAppointmentListItem(
    appointment: Appointment,
  ): AppointmentListItem {
    if (!appointment.statusRecord) {
      throw new InternalServerErrorException(
        `Appointment ${appointment.id} has no status lookup record`,
      );
    }
    const { statusRecord, ...appointmentData } = appointment;
    return { ...appointmentData, status: statusRecord.code };
  }
}
