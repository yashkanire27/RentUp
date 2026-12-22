import {
  Body,
  Controller,
  Get,
  Headers,
  Module,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Request } from 'express';
import { UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { NotificationsModule } from '../notifications/notifications.module';
import { LedgerService } from './ledger.service';
import {
  PAYMENT_PROVIDER_TOKEN,
  SandboxMockPaymentProvider,
} from './payment-provider.interface';
import { ParsedWebhookEvent, PaymentsService } from './payments.service';

export class ManualDepositRefundDto {
  @IsInt()
  @Min(100)
  amountPaise!: number;

  @IsString()
  reason!: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('payments/bookings/:bookingId/initiate')
  initiateBookingPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId') bookingId: string,
    @Headers('idempotency-key') idempotencyKey?: string
  ) {
    return this.payments.initiateBookingPayment(user.id, bookingId, idempotencyKey);
  }

  @Public()
  @Post('webhooks/payments/:provider')
  handleWebhook(
    @Param('provider') provider: string,
    @Headers('x-webhook-signature') signature: string,
    @Req() req: Request & { rawBody?: Buffer },
    @Body() payload: ParsedWebhookEvent
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(payload);
    return this.payments.handleWebhook({
      providerParam: provider,
      rawBody,
      signature: signature || '',
      payload,
    });
  }

  @Roles(UserRole.ADMIN)
  @Post('payments/bookings/:bookingId/deposit-refund')
  initiateDepositRefund(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('bookingId') bookingId: string,
    @Body() dto: ManualDepositRefundDto
  ) {
    return this.payments.initiateDepositRefund({
      bookingId,
      amountPaise: dto.amountPaise,
      reason: dto.reason,
      initiatedBy: admin.id,
      idempotencyKey: dto.idempotencyKey,
    });
  }

  @Get('finance/owner/summary')
  getOwnerFinance(@CurrentUser() user: AuthenticatedUser) {
    return this.payments.getOwnerFinanceSummary(user.id);
  }

  @Get('finance/renter/summary')
  getRenterFinance(@CurrentUser() user: AuthenticatedUser) {
    return this.payments.getRenterFinance(user.id);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    LedgerService,
    {
      provide: PAYMENT_PROVIDER_TOKEN,
      useClass: SandboxMockPaymentProvider,
    },
  ],
  exports: [PaymentsService, LedgerService],
})
export class PaymentsModule {}
