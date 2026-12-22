import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryPolicyDto } from './dto/categories.dto';

export function validateCategoryPolicyBps(policy: {
  depositMinBps: number;
  depositRecommendedBps: number;
  depositMaxBps: number;
}): void {
  if (
    policy.depositMinBps <= 0 ||
    policy.depositMinBps > policy.depositRecommendedBps ||
    policy.depositRecommendedBps > policy.depositMaxBps ||
    policy.depositMaxBps > 10000
  ) {
    throw new BadRequestException({
      code: 'INVALID_DEPOSIT_POLICY',
      message:
        'Deposit policy basis points must satisfy 0 < min <= recommended <= max <= 10000.',
    });
  }
}

@Controller('categories')
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async listActive() {
    await this.prisma.assertConnected();
    const categories = await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        subcategories: {
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    return { categories };
  }

  @Roles(UserRole.ADMIN)
  @Post('admin')
  async createCategory(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: CreateCategoryDto
  ) {
    await this.prisma.assertConnected();
    const minBps = dto.depositMinBps ?? 1500;
    const recBps = dto.depositRecommendedBps ?? 2500;
    const maxBps = dto.depositMaxBps ?? 5000;
    validateCategoryPolicyBps({
      depositMinBps: minBps,
      depositRecommendedBps: recBps,
      depositMaxBps: maxBps,
    });

    const [category] = await this.prisma.$transaction([
      this.prisma.category.create({
        data: {
          slug: dto.slug.toLowerCase().trim(),
          name: dto.name.trim(),
          description: dto.description?.trim(),
          iconName: dto.iconName || 'Package',
          commissionRateBps: dto.commissionRateBps ?? 1500,
          depositMinBps: minBps,
          depositRecommendedBps: recBps,
          depositMaxBps: maxBps,
          attributeSchemaJson: (dto.attributeSchema ?? []) as Prisma.InputJsonValue,
          restrictedKeywordsJson: (dto.restrictedKeywords ?? []) as Prisma.InputJsonValue,
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: 'CATEGORY_CREATED',
          entityType: 'category',
          entityId: dto.slug.toLowerCase().trim(),
          afterJson: { name: dto.name, commissionRateBps: dto.commissionRateBps ?? 1500 },
        },
      }),
    ]);

    return { category };
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/:id/policy')
  async updatePolicy(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateCategoryPolicyDto
  ) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' });
    }

    const nextPolicy = {
      depositMinBps: dto.depositMinBps ?? existing.depositMinBps,
      depositRecommendedBps: dto.depositRecommendedBps ?? existing.depositRecommendedBps,
      depositMaxBps: dto.depositMaxBps ?? existing.depositMaxBps,
    };
    validateCategoryPolicyBps(nextPolicy);

    const [category] = await this.prisma.$transaction([
      this.prisma.category.update({
        where: { id },
        data: {
          ...(dto.commissionRateBps !== undefined
            ? { commissionRateBps: dto.commissionRateBps }
            : {}),
          ...nextPolicy,
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: 'CATEGORY_POLICY_UPDATED',
          entityType: 'category',
          entityId: id,
          beforeJson: {
            commissionRateBps: existing.commissionRateBps,
            depositMinBps: existing.depositMinBps,
            depositRecommendedBps: existing.depositRecommendedBps,
            depositMaxBps: existing.depositMaxBps,
            isActive: existing.isActive,
          },
          afterJson: {
            commissionRateBps: dto.commissionRateBps ?? existing.commissionRateBps,
            ...nextPolicy,
            isActive: dto.isActive ?? existing.isActive,
          },
        },
      }),
    ]);

    return { category };
  }
}

@Module({
  controllers: [CategoriesController],
})
export class CategoriesModule {}
