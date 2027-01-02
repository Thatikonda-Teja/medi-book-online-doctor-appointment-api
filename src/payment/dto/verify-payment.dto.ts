import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Matches, MaxLength, Min } from 'class-validator';

export class VerifyPaymentDto {
  @ApiProperty({ example: 42 })
  @IsInt()
  @Min(1)
  appointmentId!: number;

  @ApiProperty({ example: 'order_RB58MiP5SPFYyM' })
  @IsString()
  @MaxLength(64)
  razorpayOrderId!: string;

  @ApiProperty({ example: 'pay_RB58x7u1K9bYVq' })
  @IsString()
  @MaxLength(64)
  razorpayPaymentId!: string;

  @ApiProperty({ example: 'signature' })
  @Matches(/^[a-fA-F0-9]{64}$/)
  razorpaySignature!: string;
}
