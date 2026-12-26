import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { validateAndBuildConfig } from './config/app-config';
import { PrismaModule } from './prisma/prisma.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { VerificationModule } from './verification/verification.module';
import { HealthModule } from './health/health.controller';
import { PublicConfigModule } from './public-config/public-config.controller';
import { CategoriesModule } from './categories/categories.controller';
import { MediaModule } from './media/media.module';
import { ListingsModule } from './listings/listings.module';
import { SearchModule } from './search/search.module';
import { NotificationsModule } from './notifications/notifications.module';
import { BookingsModule } from './bookings/bookings.module';
import { ModerationModule } from './moderation/moderation.module';
import { ChatModule } from './chat/chat.module';
import { PaymentsModule } from './payments/payments.module';
import { HandoverModule } from './handover/handover.module';
import { DisputesModule } from './disputes/disputes.module';
import { ReviewsModule } from './reviews/reviews.module';
import { PromotionsModule } from './promotions/promotions.module';
import { AdsModule } from './ads/ads.module';
import { AdminModule } from './admin/admin.module';
import { ScheduledJobsModule } from './jobs/scheduled-jobs.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
      load: [() => validateAndBuildConfig(process.env)],
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    VerificationModule,
    HealthModule,
    PublicConfigModule,
    CategoriesModule,
    MediaModule,
    ListingsModule,
    SearchModule,
    NotificationsModule,
    BookingsModule,
    ModerationModule,
    ChatModule,
    PaymentsModule,
    HandoverModule,
    DisputesModule,
    ReviewsModule,
    PromotionsModule,
    AdsModule,
    AdminModule,
    ScheduledJobsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
  ],
})
export class AppModule {}
