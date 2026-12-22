import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { ModerationAction, Prisma } from '@prisma/client';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { Server, Socket } from 'socket.io';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AntiBypassService } from '../moderation/anti-bypass.service';
import { ModerationModule } from '../moderation/moderation.module';

export class CreateConversationDto {
  @IsUUID()
  listingId!: string;
}

export class SendMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  attachmentKey?: string;
}

export class ReportMessageDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

export class BlockUserDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

@WebSocketGateway({
  namespace: '/chat',
  cors: { origin: true, credentials: true },
})
export class ChatGateway {
  @WebSocketServer()
  server?: Server;

  @SubscribeMessage('conversation:join')
  handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string }
  ) {
    if (payload?.conversationId) {
      void client.join(`conv:${payload.conversationId}`);
    }
    return { joined: Boolean(payload?.conversationId) };
  }

  emitMessage(conversationId: string, event: 'message:new' | 'message:flagged', data: unknown) {
    this.server?.to(`conv:${conversationId}`).emit(event, data);
  }
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly antiBypass: AntiBypassService,
    private readonly gateway: ChatGateway
  ) {}

  async startOrGetConversation(userId: string, listingId: string) {
    await this.prisma.assertConnected();
    const listing = await this.prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null },
      select: { id: true, ownerId: true },
    });
    if (!listing) {
      throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    }
    if (listing.ownerId === userId) {
      throw new BadRequestException({
        code: 'CANNOT_CHAT_WITH_SELF',
        message: 'You cannot start a chat on your own listing.',
      });
    }

    const blocked = await this.prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: userId, blockedId: listing.ownerId },
          { blockerId: listing.ownerId, blockedId: userId },
        ],
      },
    });
    if (blocked) {
      throw new ForbiddenException({
        code: 'USER_BLOCKED',
        message: 'Messaging is unavailable because one user has blocked the other.',
      });
    }

    const conversation = await this.prisma.conversation.upsert({
      where: {
        listingId_renterId_ownerId: {
          listingId: listing.id,
          renterId: userId,
          ownerId: listing.ownerId,
        },
      },
      update: {},
      create: {
        listingId: listing.id,
        renterId: userId,
        ownerId: listing.ownerId,
      },
    });

    return { conversation };
  }

  async listConversations(userId: string) {
    await this.prisma.assertConnected();
    const conversations = await this.prisma.conversation.findMany({
      where: { OR: [{ renterId: userId }, { ownerId: userId }] },
      orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
      include: {
        listing: { select: { id: true, title: true, city: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    return { conversations };
  }

  async getMessages(userId: string, conversationId: string) {
    await this.prisma.assertConnected();
    const conv = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conv) {
      throw new NotFoundException({
        code: 'CONVERSATION_NOT_FOUND',
        message: 'Conversation not found.',
      });
    }
    if (conv.renterId !== userId && conv.ownerId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You are not a participant in this conversation.',
      });
    }

    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return { messages };
  }

  async sendMessage(userId: string, conversationId: string, dto: SendMessageDto) {
    await this.prisma.assertConnected();
    const conv = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conv) {
      throw new NotFoundException({
        code: 'CONVERSATION_NOT_FOUND',
        message: 'Conversation not found.',
      });
    }
    if (conv.renterId !== userId && conv.ownerId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You are not a participant in this conversation.',
      });
    }
    if (conv.isBlocked) {
      throw new ForbiddenException({
        code: 'CONVERSATION_BLOCKED',
        message: 'This conversation is blocked.',
      });
    }

    const analysis = this.antiBypass.analyze(dto.body);
    const isBlockedMsg = analysis.action === ModerationAction.BLOCK_AND_LOG;

    const message = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.message.create({
        data: {
          conversationId,
          senderId: userId,
          body: isBlockedMsg
            ? '[Message removed: sharing contact details or external payment info is not allowed.]'
            : dto.body.trim(),
          attachmentKey: dto.attachmentKey,
          moderationAction: analysis.action,
          riskScore: analysis.riskScore,
          flaggedReasonsJson: analysis.reasons as Prisma.InputJsonValue,
          isRedacted: isBlockedMsg,
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      });

      if (isBlockedMsg) {
        await tx.adminAuditLog.create({
          data: {
            actorId: userId,
            actorRole: 'USER',
            action: 'CHAT_ANTI_BYPASS_BLOCKED',
            entityType: 'message',
            entityId: saved.id,
            afterJson: {
              conversationId,
              riskScore: analysis.riskScore,
              reasons: analysis.reasons,
            },
          },
        });
      }

      return saved;
    });

    if (isBlockedMsg) {
      throw new BadRequestException({
        code: 'MESSAGE_BLOCKED_ANTI_BYPASS',
        message:
          'For your safety, sharing phone numbers, emails, UPI IDs, external links, or direct payment requests is not permitted. Please keep communication and payments inside the platform.',
        details: analysis.reasons,
      });
    }

    this.gateway.emitMessage(
      conversationId,
      analysis.action === ModerationAction.FLAG_FOR_REVIEW ? 'message:flagged' : 'message:new',
      message
    );

    return {
      message,
      moderationNotice:
        analysis.action === ModerationAction.FLAG_FOR_REVIEW
          ? 'Keep all bookings and payments on-platform for deposit protection.'
          : null,
    };
  }

  async markConversationRead(userId: string, conversationId: string) {
    await this.prisma.assertConnected();
    const conv = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conv || (conv.renterId !== userId && conv.ownerId !== userId)) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Unauthorized conversation.' });
    }
    await this.prisma.message.updateMany({
      where: {
        conversationId,
        senderId: { not: userId },
        readAt: null,
      },
      data: { readAt: new Date() },
    });
    return { read: true };
  }

  async reportMessage(reporterId: string, messageId: string, reason: string) {
    await this.prisma.assertConnected();
    const msg = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { conversation: true },
    });
    if (!msg) {
      throw new NotFoundException({ code: 'MESSAGE_NOT_FOUND', message: 'Message not found.' });
    }
    if (msg.conversation.renterId !== reporterId && msg.conversation.ownerId !== reporterId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Unauthorized.' });
    }
    const report = await this.prisma.messageReport.create({
      data: { messageId, reporterId, reason: reason.trim() },
    });
    return { report };
  }

  async blockUser(blockerId: string, blockedId: string, reason?: string) {
    await this.prisma.assertConnected();
    if (blockerId === blockedId) {
      throw new BadRequestException({ code: 'CANNOT_BLOCK_SELF', message: 'Cannot block yourself.' });
    }
    await this.prisma.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      update: { reason },
      create: { blockerId, blockedId, reason },
    });
    return { blocked: true };
  }

  async unblockUser(blockerId: string, blockedId: string) {
    await this.prisma.assertConnected();
    await this.prisma.userBlock.deleteMany({
      where: { blockerId, blockedId },
    });
    return { blocked: false };
  }
}

@Controller()
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post('chat/conversations')
  startConversation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateConversationDto
  ) {
    return this.chat.startOrGetConversation(user.id, dto.listingId);
  }

  @Get('chat/conversations')
  listConversations(@CurrentUser() user: AuthenticatedUser) {
    return this.chat.listConversations(user.id);
  }

  @Get('chat/conversations/:id/messages')
  getMessages(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.chat.getMessages(user.id, id);
  }

  @Post('chat/conversations/:id/messages')
  sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SendMessageDto
  ) {
    return this.chat.sendMessage(user.id, id, dto);
  }

  @Post('chat/conversations/:id/read')
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.chat.markConversationRead(user.id, id);
  }

  @Post('chat/messages/:id/report')
  reportMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ReportMessageDto
  ) {
    return this.chat.reportMessage(user.id, id, dto.reason);
  }

  @Post('users/:id/block')
  blockUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') targetId: string,
    @Body() dto: BlockUserDto
  ) {
    return this.chat.blockUser(user.id, targetId, dto.reason);
  }

  @Delete('users/:id/block')
  unblockUser(@CurrentUser() user: AuthenticatedUser, @Param('id') targetId: string) {
    return this.chat.unblockUser(user.id, targetId);
  }
}

@Module({
  imports: [ModerationModule],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway],
  exports: [ChatService],
})
export class ChatModule {}
