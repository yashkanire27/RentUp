import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { DepositStatus, HandoverEventType, Prisma } from '@prisma/client';
import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';
import { BookingStatus } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService, NotificationsModule } from '../notifications/notifications.module';
import { computeInspectionDeadlineUtc } from './inspection-timer';

export class HandoverReturnDto {
  @IsOptional()
  @IsArray()
  accessoriesChecklist?: Array<{ item: string; present: boolean }>;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  conditionNotes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoKeys?: string[];
}

@Injectable()
export class HandoverService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService
  ) {}

  async confirmHandover(userId: string, bookingId: string, dto: HandoverReturnDto) {
    await this.prisma.assertConnected();
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });

      const isOwner = booking.ownerId === userId;
      const isRenter = booking.renterId === userId;
      if (!isOwner && !isRenter) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not a participant.' });
      }
      if (
        booking.status !== BookingStatus.CONFIRMED &&
        booking.status !== BookingStatus.READY_FOR_HANDOVER
      ) {
        throw new BadRequestException({
          code: 'HANDOVER_NOT_ALLOWED',
          message: `Cannot confirm handover for booking in status ${booking.status}.`,
        });
      }

      const existing = await tx.handoverReturnRecord.findUnique({
        where: { bookingId_eventType: { bookingId, eventType: HandoverEventType.HANDOVER } },
      });

      const ownerConfirmedAt = isOwner ? now : existing?.ownerConfirmedAt ?? null;
      const renterConfirmedAt = isRenter ? now : existing?.renterConfirmedAt ?? null;
      const bothConfirmed = Boolean(ownerConfirmedAt && renterConfirmedAt);

      const record = await tx.handoverReturnRecord.upsert({
        where: { bookingId_eventType: { bookingId, eventType: HandoverEventType.HANDOVER } },
        update: {
          ownerConfirmedAt,
          renterConfirmedAt,
          ...(dto.accessoriesChecklist
            ? { accessoriesChecklistJson: dto.accessoriesChecklist as Prisma.InputJsonValue }
            : {}),
          ...(dto.conditionNotes ? { conditionNotes: dto.conditionNotes } : {}),
          ...(dto.photoKeys?.length ? { photoKeysJson: dto.photoKeys as Prisma.InputJsonValue } : {}),
        },
        create: {
          bookingId,
          eventType: HandoverEventType.HANDOVER,
          ownerConfirmedAt,
          renterConfirmedAt,
          accessoriesChecklistJson: (dto.accessoriesChecklist ?? []) as Prisma.InputJsonValue,
          conditionNotes: dto.conditionNotes,
          photoKeysJson: (dto.photoKeys ?? []) as Prisma.InputJsonValue,
          recordedBy: userId,
        },
      });

      const nextStatus = bothConfirmed
        ? BookingStatus.ACTIVE
        : BookingStatus.READY_FOR_HANDOVER;

      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: nextStatus,
          ...(bothConfirmed ? { handoverAt: now } : {}),
          events: {
            create: {
              actorId: userId,
              fromStatus: booking.status,
              toStatus: nextStatus,
              note: bothConfirmed
                ? 'Both owner and renter confirmed handover. Rental is now ACTIVE.'
                : `${isOwner ? 'Owner' : 'Renter'} confirmed handover; awaiting counterparty confirmation.`,
            },
          },
        },
      });

      return { booking: updatedBooking, handover: record, bothConfirmed };
    });

    const otherId =
      result.booking.ownerId === userId ? result.booking.renterId : result.booking.ownerId;
    await this.notifications.createInApp({
      userId: otherId,
      title: result.bothConfirmed ? 'Rental is now active!' : 'Handover confirmation needed',
      body: result.bothConfirmed
        ? `Handover complete for ${result.booking.bookingCode}.`
        : `Counterparty confirmed handover for ${result.booking.bookingCode}. Please confirm yours.`,
      data: { bookingId },
    });

    return result;
  }

  async confirmReturn(userId: string, bookingId: string, dto: HandoverReturnDto) {
    await this.prisma.assertConnected();
    // Server-authoritative UTC timestamp starts the 12-hour inspection countdown
    const returnedAt = new Date();
    const inspectionDeadlineAt = computeInspectionDeadlineUtc(returnedAt);

    const result = await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });

      const isOwner = booking.ownerId === userId;
      const isRenter = booking.renterId === userId;
      if (!isOwner && !isRenter) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not a participant.' });
      }
      if (
        booking.status !== BookingStatus.ACTIVE &&
        booking.status !== BookingStatus.RETURN_PENDING
      ) {
        throw new BadRequestException({
          code: 'RETURN_NOT_ALLOWED',
          message: `Cannot confirm return for booking in status ${booking.status}.`,
        });
      }

      const existing = await tx.handoverReturnRecord.findUnique({
        where: { bookingId_eventType: { bookingId, eventType: HandoverEventType.RETURN } },
      });

      const ownerConfirmedAt = isOwner ? returnedAt : existing?.ownerConfirmedAt ?? null;
      const renterConfirmedAt = isRenter ? returnedAt : existing?.renterConfirmedAt ?? null;

      const record = await tx.handoverReturnRecord.upsert({
        where: { bookingId_eventType: { bookingId, eventType: HandoverEventType.RETURN } },
        update: {
          ownerConfirmedAt,
          renterConfirmedAt,
          ...(dto.accessoriesChecklist
            ? { accessoriesChecklistJson: dto.accessoriesChecklist as Prisma.InputJsonValue }
            : {}),
          ...(dto.conditionNotes ? { conditionNotes: dto.conditionNotes } : {}),
          ...(dto.photoKeys?.length ? { photoKeysJson: dto.photoKeys as Prisma.InputJsonValue } : {}),
        },
        create: {
          bookingId,
          eventType: HandoverEventType.RETURN,
          ownerConfirmedAt,
          renterConfirmedAt,
          accessoriesChecklistJson: (dto.accessoriesChecklist ?? []) as Prisma.InputJsonValue,
          conditionNotes: dto.conditionNotes,
          photoKeysJson: (dto.photoKeys ?? []) as Prisma.InputJsonValue,
          recordedBy: userId,
        },
      });

      const startTimer = isOwner; // Countdown starts from owner-recorded return confirmation
      const nextStatus = startTimer
        ? BookingStatus.INSPECTION_PENDING
        : BookingStatus.RETURN_PENDING;

      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: nextStatus,
          ...(startTimer ? { returnedAt, inspectionDeadlineAt } : {}),
          events: {
            create: {
              actorId: userId,
              fromStatus: booking.status,
              toStatus: nextStatus,
              note: startTimer
                ? `Owner confirmed return. 12-hour inspection countdown started (deadline: ${inspectionDeadlineAt.toISOString()}).`
                : 'Renter initiated return confirmation. Awaiting owner confirmation.',
            },
          },
        },
      });

      if (startTimer) {
        await tx.securityDeposit.updateMany({
          where: { bookingId },
          data: {
            status: DepositStatus.INSPECTION_PENDING,
            autoRefundDueAt: inspectionDeadlineAt,
          },
        });
      }

      return { booking: updatedBooking, returnRecord: record, timerStarted: startTimer };
    });

    const otherId =
      result.booking.ownerId === userId ? result.booking.renterId : result.booking.ownerId;
    await this.notifications.createInApp({
      userId: otherId,
      title: result.timerStarted ? '12-hour inspection started' : 'Item return initiated',
      body: result.timerStarted
        ? `Return confirmed for ${result.booking.bookingCode}. Auto-refund initiates if no claim is filed within 12 hours.`
        : `Renter marked ${result.booking.bookingCode} as returned. Please confirm receipt.`,
      data: { bookingId },
    });

    return result;
  }
}

@Controller('bookings')
export class HandoverController {
  constructor(private readonly handover: HandoverService) {}

  @Post(':id/handover/confirm')
  confirmHandover(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: HandoverReturnDto
  ) {
    return this.handover.confirmHandover(user.id, id, dto);
  }

  @Post(':id/return/confirm')
  confirmReturn(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: HandoverReturnDto
  ) {
    return this.handover.confirmReturn(user.id, id, dto);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [HandoverController],
  providers: [HandoverService],
  exports: [HandoverService],
})
export class HandoverModule {}
