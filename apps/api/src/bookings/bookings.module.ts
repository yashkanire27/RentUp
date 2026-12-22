import { Body, Controller, Get, Module, Param, Post } from '@nestjs/common';
import { UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { NotificationsModule } from '../notifications/notifications.module';
import { BookingsService } from './bookings.service';
import {
  CancelBookingDto,
  CreateBookingDto,
  RejectBookingDto,
} from './dto/bookings.dto';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  requestBooking(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBookingDto) {
    return this.bookingsService.requestBooking(user.id, dto);
  }

  @Get('mine')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.bookingsService.listMine(user.id);
  }

  @Get(':id')
  getDetail(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    const isStaff = user.role === UserRole.ADMIN || user.role === UserRole.SUPPORT_MODERATOR;
    return this.bookingsService.getBookingDetail(user.id, id, isStaff);
  }

  @Post(':id/accept')
  accept(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.acceptBooking(user.id, id);
  }

  @Post(':id/reject')
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectBookingDto
  ) {
    return this.bookingsService.rejectBooking(user.id, id, dto.reason);
  }

  @Post(':id/cancel')
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CancelBookingDto
  ) {
    return this.bookingsService.cancelBooking(user.id, id, dto.reason);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
