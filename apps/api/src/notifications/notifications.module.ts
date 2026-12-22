import {
  Controller,
  Get,
  Injectable,
  Logger,
  Module,
  Param,
  Post,
} from '@nestjs/common';
import { NotificationChannel, Prisma } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createInApp(params: {
    userId: string;
    title: string;
    body: string;
    data?: Record<string, unknown>;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: params.userId,
        channel: NotificationChannel.IN_APP,
        title: params.title,
        body: params.body,
        dataJson: (params.data ?? {}) as Prisma.InputJsonValue,
        sentAt: new Date(),
      },
    });

    // FCM push delivery hook for future Android/iOS apps (env-gated)
    if (process.env.FCM_ENABLED === 'true') {
      this.logger.log(`[FCM Hook] Queued push notification for user=${params.userId}`);
    }

    return notification;
  }

  async listMine(userId: string) {
    await this.prisma.assertConnected();
    const notifications = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { notifications };
  }

  async markRead(userId: string, id: string) {
    await this.prisma.assertConnected();
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { read: true };
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.listMine(user.id);
  }

  @Post(':id/read')
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.notifications.markRead(user.id, id);
  }
}

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
