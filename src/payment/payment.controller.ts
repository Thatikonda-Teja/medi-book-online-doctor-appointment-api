import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  RawBodyRequest,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Roles } from '../role/roles.decorator';
import { RolesGuard } from '../role/roles.guard';
import { RoleName } from '../role/role-name.enum';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { PaymentService } from './payment.service';

interface AuthenticatedRequest {
  user: { userId: number };
}

@ApiTags('Payments')
@Controller('payments')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post('checkout')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.PATIENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Reserve an appointment and create a Razorpay order',
  })
  createCheckout(
    @Request() request: AuthenticatedRequest,
    @Body() dto: CreateCheckoutDto,
  ) {
    return this.paymentService.createCheckout(request.user.userId, dto);
  }

  @Post('verify')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.PATIENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Verify a Razorpay payment against the authenticated patient appointment',
  })
  verifyPayment(
    @Request() request: AuthenticatedRequest,
    @Body() dto: VerifyPaymentDto,
  ) {
    return this.paymentService.verifyPayment(request.user.userId, dto);
  }

  @Get('appointments/:appointmentId/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.PATIENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get payment status for the patient appointment' })
  @ApiOkResponse()
  getPaymentStatus(
    @Request() request: AuthenticatedRequest,
    @Param('appointmentId', ParseIntPipe) appointmentId: number,
  ) {
    return this.paymentService.getPaymentStatus(
      request.user.userId,
      appointmentId,
    );
  }

  @Get('admin/refund-attention')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleName.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List payments requiring refund follow-up' })
  @ApiOkResponse()
  @ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  findRefundAttentionItems() {
    return this.paymentService.findRefundAttentionItems();
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Receive signed Razorpay payment and refund events' })
  handleWebhook(
    @Request() request: RawBodyRequest<ExpressRequest>,
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Body() payload: Parameters<PaymentService['handleWebhook']>[2],
  ) {
    return this.paymentService.handleWebhook(
      request.rawBody,
      signature,
      payload,
    );
  }
}
