import { ApiProperty } from '@nestjs/swagger';

export class AppointmentDocumentResponseDto {
  @ApiProperty({ example: 7 })
  id!: number;

  @ApiProperty({ example: 'lab-report.pdf' })
  originalName!: string;

  @ApiProperty({ example: 'application/pdf' })
  mimeType!: string;

  @ApiProperty({ example: 245760 })
  fileSize!: number;

  @ApiProperty({ example: '2026-12-11T08:00:00.000Z', format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ example: 'medical-report' })
  fileType!: string;
}
