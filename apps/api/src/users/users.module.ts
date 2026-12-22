import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAddressDto, UpdateProfileDto } from './dto/users.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    await this.prisma.assertConnected();
    const record = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        profile: true,
        ownerVerification: {
          select: {
            status: true,
            idDocumentType: true,
            maskedIdRef: true,
            addressVerifiedAt: true,
            rejectionReason: true,
            submittedAt: true,
            verifiedAt: true,
          },
        },
        payoutAccounts: {
          select: {
            id: true,
            accountType: true,
            maskedIdentifier: true,
            beneficiaryName: true,
            verificationStatus: true,
            isPrimary: true,
            createdAt: true,
          },
        },
      },
    });

    if (!record) {
      throw new BadRequestException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    }

    return {
      id: record.id,
      phoneE164: record.phoneE164,
      email: record.email,
      emailVerifiedAt: record.emailVerifiedAt,
      role: record.role,
      isOwnerEnabled: record.isOwnerEnabled,
      ownerPolicyAcceptedAt: record.ownerPolicyAcceptedAt,
      profile: record.profile,
      ownerVerification: record.ownerVerification,
      payoutAccounts: record.payoutAccounts,
    };
  }

  @Patch('me')
  async updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    await this.prisma.assertConnected();

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        ...(dto.email !== undefined ? { email: dto.email.toLowerCase().trim(), emailVerifiedAt: null } : {}),
        profile: {
          upsert: {
            create: {
              fullName: dto.fullName?.trim() || 'User',
              displayName: dto.displayName?.trim(),
              bio: dto.bio?.trim(),
              city: dto.city?.trim(),
              avatarUrl: dto.avatarUrl?.trim(),
            },
            update: {
              ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
              ...(dto.displayName !== undefined ? { displayName: dto.displayName.trim() } : {}),
              ...(dto.bio !== undefined ? { bio: dto.bio.trim() } : {}),
              ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
              ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl.trim() } : {}),
            },
          },
        },
      },
      include: { profile: true },
    });

    return {
      id: updated.id,
      email: updated.email,
      profile: updated.profile,
    };
  }

  @Get('me/addresses')
  async listAddresses(@CurrentUser() user: AuthenticatedUser) {
    await this.prisma.assertConnected();
    const addresses = await this.prisma.address.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    return { addresses };
  }

  @Post('me/addresses')
  async createAddress(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAddressDto) {
    await this.prisma.assertConnected();
    if (dto.isDefault) {
      await this.prisma.address.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });
    }
    const address = await this.prisma.address.create({
      data: {
        userId: user.id,
        label: dto.label || 'Home',
        city: dto.city.trim(),
        localityArea: dto.localityArea.trim(),
        addressLine1: dto.addressLine1.trim(),
        addressLine2: dto.addressLine2?.trim(),
        pincode: dto.pincode,
        isDefault: dto.isDefault ?? false,
        isPickupLocation: dto.isPickupLocation ?? true,
      },
    });
    return { address };
  }

  @Patch('me/addresses/:id')
  async updateAddress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: Partial<CreateAddressDto>
  ) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.address.findFirst({
      where: { id, userId: user.id, deletedAt: null },
    });
    if (!existing) {
      throw new BadRequestException({ code: 'ADDRESS_NOT_FOUND', message: 'Address not found.' });
    }
    if (dto.isDefault) {
      await this.prisma.address.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });
    }
    const address = await this.prisma.address.update({
      where: { id },
      data: {
        ...(dto.label !== undefined ? { label: dto.label } : {}),
        ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
        ...(dto.localityArea !== undefined ? { localityArea: dto.localityArea.trim() } : {}),
        ...(dto.addressLine1 !== undefined ? { addressLine1: dto.addressLine1.trim() } : {}),
        ...(dto.addressLine2 !== undefined ? { addressLine2: dto.addressLine2?.trim() } : {}),
        ...(dto.pincode !== undefined ? { pincode: dto.pincode } : {}),
        ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        ...(dto.isPickupLocation !== undefined ? { isPickupLocation: dto.isPickupLocation } : {}),
      },
    });
    return { address };
  }
}

@Module({
  controllers: [UsersController],
})
export class UsersModule {}
