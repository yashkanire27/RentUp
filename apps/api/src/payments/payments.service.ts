import { randomUUID } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AvailabilityBlockType,
  DepositStatus,
  LedgerBucket,
  LedgerEntryType,
  PaymentMethod,
  PaymentProviderName,
  PaymentStatus,
  PaymentType,
  PayoutStatus,
  Prisma,
  RefundStatus,
  RefundTarget,
} from '@prisma/client';
import { BookingStatus } from '@rentup/shared';
import { PrismaService } from '../prisma/prisma.service';
import { assertValidBookingTransition } from '../bookings/booking-rules';
import { NotificationsService } from '../notifications/notifications.module';
import {
  LedgerService,
  buildBookingConfirmationLedgerEntries,
  buildDepositRefundLedgerEntry,
  reconcileOwnerTotals,
} from './ledger.service';
import {
  PAYMENT_PROVIDER_TOKEN,
  PaymentProvider,
} from './payment-provider.interface';

export interface ParsedWebhookEvent {
  providerEventId: string;
  eventType: 'payment.captured' | 'payment.failed';
  providerOrderId: string;
  providerPaymentId: string;
  failureReason?: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly notifications: NotificationsService,
    @Inject(PAYMENT_PROVIDER_TOKEN) private readonly provider: PaymentProvider
  ) {}

  async initiateBookingPayment(renterId: string, bookingId: string, idempotencyKey?: string) {
    await this.prisma.assertConnected();

    const key = idempotencyKey?.trim() || `bk_pay_${bookingId}`;
    const existingPayment = await this.prisma.payment.findUnique({
      where: { idempotencyKey: key },
    });
    if (existingPayment) {
      return { payment: existingPayment, idempotentReplay: true };
    }

    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });
    }
    if (booking.renterId !== renterId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Only the renter can pay for this booking.',
      });
    }
    if (booking.status !== BookingStatus.ACCEPTED && booking.status !== BookingStatus.PAYMENT_PENDING) {
      throw new BadRequestException({
        code: 'BOOKING_NOT_PAYABLE',
        message: `Booking in status ${booking.status} cannot be paid right now.`,
      });
    }

    const order = await this.provider.createOrder({
      amountPaise: booking.totalPayablePaise,
      currency: 'INR',
      receipt: booking.bookingCode,
      idempotencyKey: key,
      notes: { bookingId: booking.id, bookingCode: booking.bookingCode },
    });

    const payment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          idempotencyKey: key,
          paymentType: PaymentType.BOOKING_CHECKOUT,
          bookingId: booking.id,
          payerId: renterId,
          provider: order.provider,
          providerOrderId: order.providerOrderId,
          method: order.isSandbox ? PaymentMethod.SANDBOX : PaymentMethod.UPI_INTENT,
          amountPaise: booking.totalPayablePaise,
          status: PaymentStatus.INITIATED,
        },
      });

      if (booking.status === BookingStatus.ACCEPTED) {
        assertValidBookingTransition(booking.status as BookingStatus, BookingStatus.PAYMENT_PENDING);
        await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: BookingStatus.PAYMENT_PENDING,
            events: {
              create: {
                actorId: renterId,
                fromStatus: booking.status,
                toStatus: BookingStatus.PAYMENT_PENDING,
                note: 'UPI-first payment order initiated.',
              },
            },
          },
        });
      }

      return created;
    });

    return {
      payment,
      order,
      breakdown: {
        rentalAmountPaise: booking.rentalAmountPaise,
        renterPlatformFeePaise: 0,
        securityDepositPaise: booking.securityDepositPaise,
        totalPayablePaise: booking.totalPayablePaise,
      },
      idempotentReplay: false,
    };
  }

  async handleWebhook(params: {
    providerParam: string;
    rawBody: string;
    signature: string;
    payload: ParsedWebhookEvent;
  }) {
    await this.prisma.assertConnected();

    const webhookSecret =
      params.providerParam === 'razorpay'
        ? process.env.RAZORPAY_WEBHOOK_SECRET || ''
        : params.providerParam === 'cashfree'
          ? process.env.CASHFREE_WEBHOOK_SECRET || ''
          : process.env.SANDBOX_WEBHOOK_SECRET || 'dev-sandbox-webhook-secret';

    const valid = this.provider.verifyWebhookSignature(
      params.rawBody,
      params.signature,
      webhookSecret
    );
    if (!valid) {
      throw new UnauthorizedException({
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Webhook HMAC signature verification failed.',
      });
    }

    const providerEnum =
      params.providerParam === 'razorpay'
        ? PaymentProviderName.RAZORPAY
        : params.providerParam === 'cashfree'
          ? PaymentProviderName.CASHFREE
          : PaymentProviderName.SANDBOX_MOCK;

    // Idempotency check: UNIQUE(provider, providerEventId) prevents double-posting money
    const duplicate = await this.prisma.paymentWebhookEvent.findUnique({
      where: {
        provider_providerEventId: {
          provider: providerEnum,
          providerEventId: params.payload.providerEventId,
        },
      },
    });
    if (duplicate) {
      return { processed: true, duplicateIgnored: true };
    }

    const outcome = await this.prisma.$transaction(async (tx) => {
      await tx.paymentWebhookEvent.create({
        data: {
          provider: providerEnum,
          providerEventId: params.payload.providerEventId,
          eventType: params.payload.eventType,
          signatureValid: true,
          payloadJson: params.payload as unknown as Prisma.InputJsonValue,
          processedAt: new Date(),
        },
      });

      const payment = await tx.payment.findFirst({
        where: { providerOrderId: params.payload.providerOrderId },
      });
      if (!payment) {
        return { processed: false, reason: 'PAYMENT_NOT_FOUND' };
      }

      if (params.payload.eventType === 'payment.failed') {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.FAILED,
            failureReason: params.payload.failureReason || 'Payment failed at provider.',
          },
        });
        return { processed: true, status: 'FAILED' };
      }

      if (payment.status === PaymentStatus.CAPTURED) {
        return { processed: true, duplicateIgnored: true };
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.CAPTURED,
          providerPaymentId: params.payload.providerPaymentId,
          verifiedAt: new Date(),
        },
      });

      if (payment.paymentType === PaymentType.BOOKING_CHECKOUT && payment.bookingId) {
        const booking = await tx.booking.findUnique({
          where: { id: payment.bookingId },
          include: { listing: true },
        });
        if (!booking) return { processed: false, reason: 'BOOKING_NOT_FOUND' };

        // Ensure no overlapping confirmed booking snuck in (DB exclusion constraint also enforces!)
        const overlap = await tx.listingAvailability.findFirst({
          where: {
            listingId: booking.listingId,
            blockType: AvailabilityBlockType.BOOKING_CONFIRMED,
            startDate: { lte: booking.endDate },
            endDate: { gte: booking.startDate },
          },
        });
        if (overlap) {
          throw new ConflictException({
            code: 'BOOKING_OVERLAP_CONFLICT',
            message: 'Dates were confirmed by another booking. Manual refund required.',
          });
        }

        await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: BookingStatus.CONFIRMED,
            confirmedAt: new Date(),
            events: {
              create: {
                fromStatus: booking.status,
                toStatus: BookingStatus.CONFIRMED,
                note: 'Payment verified via webhook. Exact pickup address unlocked.',
              },
            },
          },
        });

        await tx.listingAvailability.create({
          data: {
            listingId: booking.listingId,
            startDate: booking.startDate,
            endDate: booking.endDate,
            blockType: AvailabilityBlockType.BOOKING_CONFIRMED,
            bookingId: booking.id,
          },
        });

        await tx.securityDeposit.create({
          data: {
            bookingId: booking.id,
            paymentId: payment.id,
            amountPaise: booking.securityDepositPaise,
            status: DepositStatus.HELD,
          },
        });

        await tx.commission.create({
          data: {
            bookingId: booking.id,
            categoryId: booking.listing.categoryId,
            commissionRateBps: booking.commissionRateBpsSnapshot,
            rentalAmountPaise: booking.rentalAmountPaise, // NEVER includes deposit
            commissionAmountPaise: booking.commissionAmountPaise,
          },
        });

        const payoutAccount = await tx.payoutAccount.findFirst({
          where: { userId: booking.ownerId, isPrimary: true },
        });
        if (payoutAccount) {
          await tx.ownerPayout.create({
            data: {
              idempotencyKey: `payout_${booking.id}`,
              bookingId: booking.id,
              ownerId: booking.ownerId,
              payoutAccountId: payoutAccount.id,
              grossRentalPaise: booking.rentalAmountPaise,
              commissionPaise: booking.commissionAmountPaise,
              netAmountPaise: booking.ownerNetEarningsPaise,
              status: PayoutStatus.PENDING_INSPECTION,
            },
          });
        }

        const ledgerEntries = buildBookingConfirmationLedgerEntries({
          bookingId: booking.id,
          paymentId: payment.id,
          renterId: booking.renterId,
          ownerId: booking.ownerId,
          rentalAmountPaise: booking.rentalAmountPaise,
          securityDepositPaise: booking.securityDepositPaise,
          commissionAmountPaise: booking.commissionAmountPaise,
          ownerNetEarningsPaise: booking.ownerNetEarningsPaise,
        });
        await this.ledger.appendMany(tx, ledgerEntries);

        return {
          processed: true,
          status: 'CONFIRMED',
          notify: {
            bookingId: booking.id,
            bookingCode: booking.bookingCode,
            renterId: booking.renterId,
            ownerId: booking.ownerId,
          },
        };
      }

      return { processed: true, status: 'CAPTURED' };
    });

    if ('notify' in outcome && outcome.notify) {
      await Promise.all([
        this.notifications.createInApp({
          userId: outcome.notify.renterId,
          title: 'Booking confirmed!',
          body: `Payment verified for ${outcome.notify.bookingCode}. Exact pickup address is now unlocked.`,
          data: { bookingId: outcome.notify.bookingId },
        }),
        this.notifications.createInApp({
          userId: outcome.notify.ownerId,
          title: 'Booking confirmed!',
          body: `Renter paid for ${outcome.notify.bookingCode}. Prepare the item for handover.`,
          data: { bookingId: outcome.notify.bookingId },
        }),
      ]);
    }

    return outcome;
  }

  async initiateDepositRefund(params: {
    bookingId: string;
    amountPaise: number;
    reason: string;
    initiatedBy?: string;
    idempotencyKey?: string;
  }) {
    await this.prisma.assertConnected();
    const key = params.idempotencyKey || `dep_rfnd_${params.bookingId}_${params.amountPaise}`;
    const existing = await this.prisma.refund.findUnique({ where: { idempotencyKey: key } });
    if (existing) {
      return { refund: existing, idempotentReplay: true };
    }

    const deposit = await this.prisma.securityDeposit.findUnique({
      where: { bookingId: params.bookingId },
      include: { payment: true, booking: true },
    });
    if (!deposit) {
      throw new NotFoundException({ code: 'DEPOSIT_NOT_FOUND', message: 'Security deposit not found.' });
    }
    if (params.amountPaise <= 0 || params.amountPaise > deposit.amountPaise - deposit.refundedPaise) {
      throw new BadRequestException({
        code: 'INVALID_REFUND_AMOUNT',
        message: 'Refund amount exceeds remaining held deposit.',
      });
    }

    const providerRes = await this.provider.createRefund({
      providerPaymentId: deposit.payment.providerPaymentId || deposit.paymentId,
      amountPaise: params.amountPaise,
      idempotencyKey: key,
      reason: params.reason,
    });

    const refund = await this.prisma.$transaction(async (tx) => {
      const created = await tx.refund.create({
        data: {
          idempotencyKey: key,
          paymentId: deposit.paymentId,
          bookingId: deposit.bookingId,
          refundTarget: RefundTarget.SECURITY_DEPOSIT,
          amountPaise: params.amountPaise,
          reason: params.reason,
          status: RefundStatus.INITIATED,
          providerRefundId: providerRes.providerRefundId,
          initiatedBy: params.initiatedBy,
        },
      });

      const nextRefunded = deposit.refundedPaise + params.amountPaise;
      const isFull = nextRefunded >= deposit.amountPaise;

      await tx.securityDeposit.update({
        where: { id: deposit.id },
        data: {
          refundedPaise: nextRefunded,
          status: isFull ? DepositStatus.REFUND_INITIATED : DepositStatus.PARTIALLY_REFUNDED,
          refundInitiatedAt: new Date(),
        },
      });

      await this.ledger.appendMany(tx, [
        buildDepositRefundLedgerEntry({
          bookingId: deposit.bookingId,
          paymentId: deposit.paymentId,
          refundId: created.id,
          renterId: deposit.booking.renterId,
          amountPaise: params.amountPaise,
          reason: params.reason,
        }),
      ]);

      return created;
    });

    await this.notifications.createInApp({
      userId: deposit.booking.renterId,
      title: 'Security deposit refund initiated',
      body: `Refund of ₹${(params.amountPaise / 100).toFixed(0)} initiated for ${deposit.booking.bookingCode}.`,
      data: { bookingId: deposit.bookingId, refundId: refund.id },
    });

    return { refund, idempotentReplay: false };
  }

  async getOwnerFinanceSummary(ownerId: string) {
    await this.prisma.assertConnected();
    const [ledgerEntries, payouts] = await Promise.all([
      this.prisma.financialLedger.findMany({
        where: { userId: ownerId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.ownerPayout.findMany({
        where: { ownerId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    const totals = reconcileOwnerTotals(ledgerEntries);
    return { totals, payouts, ledgerEntries };
  }

  async getRenterFinance(renterId: string) {
    await this.prisma.assertConnected();
    const [payments, deposits] = await Promise.all([
      this.prisma.payment.findMany({
        where: { payerId: renterId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.securityDeposit.findMany({
        where: { booking: { renterId } },
        orderBy: { updatedAt: 'desc' },
        include: { booking: { select: { bookingCode: true, status: true } } },
        take: 50,
      }),
    ]);
    return { payments, deposits };
  }

  // Helper kept for Phase 9 automatic payout eligibility updates
  async markPayoutEligible(bookingId: string) {
    const oneBusinessDay = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.prisma.ownerPayout.updateMany({
      where: { bookingId, status: PayoutStatus.PENDING_INSPECTION },
      data: { status: PayoutStatus.ELIGIBLE, targetInitiationAt: oneBusinessDay },
    });
  }

  async recordRentalRefundLedger(params: {
    tx: Prisma.TransactionClient;
    bookingId: string;
    paymentId: string;
    refundId: string;
    renterId: string;
    amountPaise: number;
    reason: string;
  }) {
    await this.ledger.appendMany(params.tx, [
      {
        entryGroupId: randomUUID(),
        entryType: LedgerEntryType.DEBIT,
        bucket: LedgerBucket.REFUND_RENTAL,
        amountPaise: params.amountPaise,
        bookingId: params.bookingId,
        paymentId: params.paymentId,
        refundId: params.refundId,
        userId: params.renterId,
        description: `Rental fee refund: ${params.reason}`,
      },
    ]);
  }
}
