import { ApiProperty } from '@nestjs/swagger';
import { DepartmentResponseDto } from '../../department/dto/department-response.dto';

export class DoctorResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Dr. Anil Kumar' })
  name!: string;

  @ApiProperty({ example: 'Cardiology' })
  specialization!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({
    example: 75000,
    nullable: true,
    description: 'Consultation fee in the smallest currency unit (paise for INR)',
  })
  consultationFeePaise!: number | null;

  @ApiProperty({ type: () => DepartmentResponseDto })
  department!: DepartmentResponseDto;
}
