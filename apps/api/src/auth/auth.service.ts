import { createHash, randomBytes } from 'crypto';
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  AccountStatus,
  OtpPurpose,
  UserRole,
  normalizeIndianPhoneE164,
} from '@rentup/shared';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from './otp/otp.service';
import { RequestOtpDto, VerifyOtpDto } from './dto/auth.dto';

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function hashRefreshToken(token: string, secret: string): string {
  return createHash('sha256').update(`${secret}:${token}`).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otpService: OtpService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService
  ) {}

  private getRefreshSecret(): string {
    return this.config.get<string>('jwtRefreshSecret') || 'dev-refresh-secret';
  }

  private normalizeOrThrow(rawPhone: string): string {
    const normalized = normalizeIndianPhoneE164(rawPhone);
    if (!normalized) {
      throw new BadRequestException({
        code: 'INVALID_INDIAN_PHONE',
        message: 'Please provide a valid 10-digit Indian mobile number.',
      });
    }
    return normalized;
  }

  async requestOtp(dto: RequestOtpDto, clientIp?: string) {
    const phoneE164 = this.normalizeOrThrow(dto.phone);
    return this.otpService.requestOtp(phoneE164, dto.purpose, clientIp);
  }

  private async issueSession(
    user: { id: string; phoneE164: string; role: UserRole },
    deviceInfo?: string
  ) {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      phoneE164: user.phoneE164,
      role: user.role,
      type: 'access',
    });

    const rawRefreshToken = randomBytes(48).toString('base64url');
    const tokenHash = hashRefreshToken(rawRefreshToken, this.getRefreshSecret());

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        deviceInfo: deviceInfo?.slice(0, 120),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }

  async verifyOtpAndAuthenticate(dto: VerifyOtpDto) {
    const phoneE164 = this.normalizeOrThrow(dto.phone);
    await this.otpService.verifyOtp(phoneE164, dto.purpose, dto.code);

    let user = await this.prisma.user.findUnique({
      where: { phoneE164 },
      include: { profile: true, ownerVerification: true },
    });

    if (!user) {
      if (dto.purpose === OtpPurpose.LOGIN) {
        // Still allow smooth first-time onboarding if name & terms provided
        if (!dto.fullName || !dto.acceptTerms) {
          throw new BadRequestException({
            code: 'ACCOUNT_NOT_FOUND',
            message: 'No account found for this number. Please register first.',
          });
        }
      } else {
        if (!dto.fullName || dto.fullName.trim().length < 2) {
          throw new BadRequestException({
            code: 'FULL_NAME_REQUIRED',
            message: 'Full name is required to create an account.',
          });
        }
        if (!dto.acceptTerms) {
          throw new BadRequestException({
            code: 'TERMS_REQUIRED',
            message: 'You must accept the Terms and Conditions to register.',
          });
        }
      }

      // Government ID is intentionally NOT required for initial renter onboarding.
      user = await this.prisma.user.create({
        data: {
          phoneE164,
          email: dto.email?.toLowerCase().trim() || null,
          role: UserRole.USER,
          status: AccountStatus.ACTIVE,
          termsAcceptedAt: new Date(),
          lastLoginAt: new Date(),
          profile: {
            create: {
              fullName: dto.fullName!.trim(),
              city: dto.city || 'Mumbai',
            },
          },
        },
        include: { profile: true, ownerVerification: true },
      });
    } else {
      if (user.status === AccountStatus.SUSPENDED || user.status === AccountStatus.DELETED) {
        throw new UnauthorizedException({
          code: 'ACCOUNT_UNAVAILABLE',
          message: 'This account is suspended or deactivated.',
        });
      }

      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
        include: { profile: true, ownerVerification: true },
      });
    }

    const tokens = await this.issueSession(
      { id: user.id, phoneE164: user.phoneE164, role: user.role as UserRole },
      dto.deviceInfo
    );

    return {
      ...tokens,
      user: {
        id: user.id,
        phoneE164: user.phoneE164,
        email: user.email,
        role: user.role,
        isOwnerEnabled: user.isOwnerEnabled,
        fullName: user.profile?.fullName ?? null,
        city: user.profile?.city ?? null,
        avatarUrl: user.profile?.avatarUrl ?? null,
        ownerVerificationStatus: user.ownerVerification?.status ?? 'UNVERIFIED',
      },
    };
  }

  async refreshSession(rawRefreshToken: string, deviceInfo?: string) {
    await this.prisma.assertConnected();
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REQUIRED',
        message: 'Refresh token is required.',
      });
    }

    const tokenHash = hashRefreshToken(rawRefreshToken, this.getRefreshSecret());
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token is invalid or expired.',
      });
    }

    // Rotate refresh token: revoke previous token and issue a fresh pair
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueSession(
      {
        id: stored.user.id,
        phoneE164: stored.user.phoneE164,
        role: stored.user.role as UserRole,
      },
      deviceInfo
    );
  }

  async logout(rawRefreshToken?: string) {
    await this.prisma.assertConnected();
    if (rawRefreshToken) {
      const tokenHash = hashRefreshToken(rawRefreshToken, this.getRefreshSecret());
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { loggedOut: true };
  }
}
