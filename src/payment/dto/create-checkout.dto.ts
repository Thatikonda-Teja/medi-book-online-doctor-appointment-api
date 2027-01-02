import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreateAppointmentDto } from '../../appointment/dto/create-appointment.dto';

export class CreateCheckoutDto extends CreateAppointmentDto {
  @ApiProperty({
    example: '94fa52bb-94ef-44a4-aea5-eeb095f67d1b',
    description: 'Client-generated idempotency key for this checkout request',
  })
  @IsUUID()
  checkoutRequestId!: string;
}
