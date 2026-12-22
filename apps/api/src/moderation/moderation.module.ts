import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { MessageReportStatus, ModerationAction } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AntiBypassService } from './anti-bypass.service';

export class ResolveReportDto {
  @IsEnum(MessageReportStatus)
  status!: MessageReportStatus;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  resolutionNote?: string;
}

@Controller('moderation')
export class ModerationController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(UserRole.ADMIN, UserRole.SUPPORT_MODERATOR)
  @Get('messages')
  async listFlaggedAndReported() {
    await this.prisma.assertConnected();
    const [flaggedMessages, openReports] = await Promise.all([
      this.prisma.message.findMany({
        where: {
          moderationAction: {
            in: [ModerationAction.FLAG_FOR_REVIEW, ModerationAction.BLOCK_AND_LOG],
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.messageReport.findMany({
        where: { status: MessageReportStatus.OPEN },
        orderBy: { createdAt: 'desc' },
        include: {
          message: {
            select: {
              id: true,
              conversationId: true,
              senderId: true,
              body: true,
              moderationAction: true,
              riskScore: true,
              flaggedReasonsJson: true,
            },
          },
        },
        take: 50,
      }),
    ]);

    return { flaggedMessages, openReports };
  }

  @Roles(UserRole.ADMIN, UserRole.SUPPORT_MODERATOR)
  @Post('reports/:id/resolve')
  async resolveReport(
    @Param('id') id: string,
    @CurrentUser() staff: AuthenticatedUser,
    @Body() dto: ResolveReportDto
  ) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.messageReport.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'REPORT_NOT_FOUND', message: 'Report not found.' });
    }
    if (dto.status === MessageReportStatus.OPEN) {
      throw new BadRequestException({
        code: 'INVALID_RESOLUTION_STATUS',
        message: 'Resolution status cannot remain OPEN.',
      });
    }

    const [report] = await this.prisma.$transaction([
      this.prisma.messageReport.update({
        where: { id },
        data: {
          status: dto.status,
          reviewedBy: staff.id,
          reviewedAt: new Date(),
          resolutionNote: dto.resolutionNote?.trim(),
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: staff.id,
          actorRole: staff.role,
          action: `MESSAGE_REPORT_${dto.status}`,
          entityType: 'message_report',
          entityId: id,
          beforeJson: { status: existing.status },
          afterJson: { status: dto.status, resolutionNote: dto.resolutionNote ?? null },
        },
      }),
    ]);

    return { report };
  }
}

@Module({
  controllers: [ModerationController],
  providers: [AntiBypassService],
  exports: [AntiBypassService],
})
export class ModerationModule {}
