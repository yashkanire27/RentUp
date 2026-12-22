import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ReviewRoleContext } from '@prisma/client';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { BookingStatus } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';

export class CreateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  comment?: string;
}

@Controller('bookings')
export class ReviewsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post(':id/reviews')
  async submitReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') bookingId: string,
    @Body() dto: CreateReviewDto
  ) {
    await this.prisma.assertConnected();
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });
    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException({
        code: 'REVIEW_NOT_ALLOWED',
        message: 'Reviews can only be submitted for COMPLETED bookings.',
      });
    }

    const isRenter = booking.renterId === user.id;
    const isOwner = booking.ownerId === user.id;
    if (!isRenter && !isOwner) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not a participant.' });
    }

    const revieweeId = isRenter ? booking.ownerId : booking.renterId;
    const roleContext = isRenter
      ? ReviewRoleContext.RENTER_TO_OWNER
      : ReviewRoleContext.OWNER_TO_RENTER;

    const review = await this.prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          bookingId,
          reviewerId: user.id,
          revieweeId,
          listingId: isRenter ? booking.listingId : null,
          roleContext,
          rating: dto.rating,
          comment: dto.comment?.trim(),
        },
      });

      if (isRenter) {
        const agg = await tx.review.aggregate({
          where: { listingId: booking.listingId, isHidden: false },
          _avg: { rating: true },
          _count: { id: true },
        });
        await tx.listing.update({
          where: { id: booking.listingId },
          data: {
            avgRating: agg._avg.rating ?? 0,
            reviewCount: agg._count.id,
          },
        });
      }

      return created;
    });

    return { review };
  }
}

@Module({
  controllers: [ReviewsController],
})
export class ReviewsModule {}
