import { randomBytes } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AvailabilityBlockType,
  ListingStatus,
  Prisma,
} from '@prisma/client';
import { BookingStatus } from '@rentup/shared';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.module';
import {
  DEFAULT_CANCELLATION_PERCENTAGES,
  assertValidBookingTransition,
  calculateBookingPricing,
  calculateCancellationOutcome,
  calculateRentalDays,
  canRevealExactPickupAddress,
} from './booking-rules';
import { CreateBookingDto } from './dto/bookings.dto';

function generateBookingCode(): string {
  return `BRW-${randomBytes(4).toString('hex').toUpperCase()}`;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService
  ) {}

  async requestBooking(renterId: string, dto: CreateBookingDto) {
    await this.prisma.assertConnected();

    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    const rentalDays = calculateRentalDays(startDate, endDate);

    const booking = await this.prisma.$transaction(async (tx) => {
      // Concurrency-safe row lock on the listing during overlap check + booking creation
      await tx.$executeRaw`SELECT id FROM "listings" WHERE id = ${dto.listingId}::uuid FOR UPDATE`;

      const listing = await tx.listing.findFirst({
        where: { id: dto.listingId, status: ListingStatus.APPROVED, deletedAt: null },
        include: { category: true },
      });

      if (!listing) {
        throw new NotFoundException({
          code: 'LISTING_NOT_FOUND',
          message: 'Listing is not available for booking.',
        });
      }

      if (listing.ownerId === renterId) {
        throw new BadRequestException({
          code: 'CANNOT_BOOK_OWN_LISTING',
          message: 'Owners cannot book their own listings.',
        });
      }

      if (rentalDays < listing.minRentalDays || rentalDays > listing.maxRentalDays) {
        throw new BadRequestException({
          code: 'INVALID_RENTAL_DURATION',
          message: `Rental duration must be between ${listing.minRentalDays} and ${listing.maxRentalDays} days.`,
        });
      }

      const overlap = await tx.listingAvailability.findFirst({
        where: {
          listingId: listing.id,
          blockType: {
            in: [AvailabilityBlockType.OWNER_BLOCK, AvailabilityBlockType.BOOKING_CONFIRMED],
          },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
      });

      if (overlap) {
        throw new ConflictException({
          code: 'DATES_UNAVAILABLE',
          message: 'Selected rental dates overlap with an existing booking or blocked period.',
        });
      }

      const pricing = calculateBookingPricing({
        dailyRatePaise: listing.dailyRatePaise,
        rentalDays,
        securityDepositPaise: listing.securityDepositPaise,
        commissionRateBps: listing.category.commissionRateBps,
      });

      const created = await tx.booking.create({
        data: {
          bookingCode: generateBookingCode(),
          listingId: listing.id,
          renterId,
          ownerId: listing.ownerId,
          startDate,
          endDate,
          rentalDays,
          status: BookingStatus.REQUESTED,
          ...pricing,
          cancellationPolicySnapshotJson: {
            ...DEFAULT_CANCELLATION_PERCENTAGES,
          } as Prisma.InputJsonValue,
          events: {
            create: {
              actorId: renterId,
              fromStatus: null,
              toStatus: BookingStatus.REQUESTED,
              note: dto.note || 'Booking requested by renter.',
            },
          },
        },
      });

      return created;
    });

    await this.notifications.createInApp({
      userId: booking.ownerId,
      title: 'New rental request',
      body: `You received a new request (${booking.bookingCode}) for ${booking.rentalDays} day(s).`,
      data: { bookingId: booking.id, bookingCode: booking.bookingCode },
    });

    return { booking };
  }

  async listMine(userId: string) {
    await this.prisma.assertConnected();
    const [asRenter, asOwner] = await Promise.all([
      this.prisma.booking.findMany({
        where: { renterId: userId },
        orderBy: { createdAt: 'desc' },
        include: {
          listing: { select: { id: true, title: true, city: true, localityArea: true } },
        },
      }),
      this.prisma.booking.findMany({
        where: { ownerId: userId },
        orderBy: { createdAt: 'desc' },
        include: {
          listing: { select: { id: true, title: true, city: true, localityArea: true } },
        },
      }),
    ]);

    return { asRenter, asOwner };
  }

  async getBookingDetail(userId: string, bookingId: string, isStaff = false) {
    await this.prisma.assertConnected();
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        listing: {
          include: {
            address: true,
            images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          },
        },
        events: { orderBy: { createdAt: 'asc' } },
        securityDeposit: true,
        handoverRecords: true,
      },
    });

    if (!booking) {
      throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });
    }
    if (!isStaff && booking.renterId !== userId && booking.ownerId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You are not authorized to view this booking.',
      });
    }

    const revealExact =
      isStaff ||
      booking.ownerId === userId ||
      canRevealExactPickupAddress(booking.status as BookingStatus);

    return {
      booking: {
        ...booking,
        listing: {
          id: booking.listing.id,
          title: booking.listing.title,
          city: booking.listing.city,
          localityArea: booking.listing.localityArea,
          imageUrl: booking.listing.images[0]?.url ?? null,
          pickupAddress: revealExact
            ? {
                addressLine1: booking.listing.address.addressLine1,
                addressLine2: booking.listing.address.addressLine2,
                pincode: booking.listing.address.pincode,
                city: booking.listing.address.city,
                localityArea: booking.listing.address.localityArea,
              }
            : null,
          pickupAddressHiddenReason: revealExact
            ? null
            : 'Exact pickup address becomes visible only after confirmed payment.',
        },
      },
    };
  }

  async acceptBooking(ownerId: string, bookingId: string) {
    await this.prisma.assertConnected();
    const updated = await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });
      if (booking.ownerId !== ownerId) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only the listing owner can accept.' });
      }
      assertValidBookingTransition(booking.status as BookingStatus, BookingStatus.ACCEPTED);

      const next = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: BookingStatus.ACCEPTED,
          events: {
            create: {
              actorId: ownerId,
              fromStatus: booking.status,
              toStatus: BookingStatus.ACCEPTED,
              note: 'Owner accepted booking request. Awaiting renter payment.',
            },
          },
        },
      });
      return next;
    });

    await this.notifications.createInApp({
      userId: updated.renterId,
      title: 'Booking accepted',
      body: `Your request ${updated.bookingCode} was accepted. Complete UPI payment to confirm.`,
      data: { bookingId: updated.id },
    });

    return { booking: updated };
  }

  async rejectBooking(ownerId: string, bookingId: string, reason?: string) {
    await this.prisma.assertConnected();
    const updated = await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });
      if (booking.ownerId !== ownerId) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only the listing owner can reject.' });
      }
      assertValidBookingTransition(booking.status as BookingStatus, BookingStatus.REJECTED);

      return tx.booking.update({
        where: { id: bookingId },
        data: {
          status: BookingStatus.REJECTED,
          cancellationReason: reason,
          events: {
            create: {
              actorId: ownerId,
              fromStatus: booking.status,
              toStatus: BookingStatus.REJECTED,
              note: reason || 'Owner rejected booking request.',
            },
          },
        },
      });
    });

    await this.notifications.createInApp({
      userId: updated.renterId,
      title: 'Booking declined',
      body: `Your request ${updated.bookingCode} was declined by the owner.`,
      data: { bookingId: updated.id },
    });

    return { booking: updated };
  }

  async cancelBooking(userId: string, bookingId: string, reason?: string) {
    await this.prisma.assertConnected();
    const result = await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });
      if (booking.renterId !== userId && booking.ownerId !== userId) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not authorized to cancel.' });
      }

      assertValidBookingTransition(booking.status as BookingStatus, BookingStatus.CANCELLED);

      const cancelledByRole = booking.ownerId === userId ? 'OWNER' : 'RENTER';
      const outcome = calculateCancellationOutcome({
        rentalAmountPaise: booking.rentalAmountPaise,
        securityDepositPaise: booking.securityDepositPaise,
        rentalStartDate: booking.startDate,
        cancelledAt: new Date(),
        cancelledByRole,
      });

      const updated = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledBy: userId,
          cancelledAt: new Date(),
          cancellationReason: reason,
          cancellationFeePaise: outcome.cancellationFeePaise,
          events: {
            create: {
              actorId: userId,
              fromStatus: booking.status,
              toStatus: BookingStatus.CANCELLED,
              note: reason || `Cancelled by ${cancelledByRole.toLowerCase()}.`,
              metadataJson: outcome as unknown as Prisma.InputJsonValue,
            },
          },
        },
      });

      // Release availability lock if it was held/confirmed
      await tx.listingAvailability.deleteMany({
        where: { bookingId: booking.id },
      });

      return { booking: updated, cancellationOutcome: outcome };
    });

    const otherUserId =
      result.booking.renterId === userId ? result.booking.ownerId : result.booking.renterId;
    await this.notifications.createInApp({
      userId: otherUserId,
      title: 'Booking cancelled',
      body: `Booking ${result.booking.bookingCode} has been cancelled.`,
      data: { bookingId: result.booking.id },
    });

    return result;
  }
}
