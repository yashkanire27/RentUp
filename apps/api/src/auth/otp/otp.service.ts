import { createHash, randomInt, timingSafeEqual } from 'crypto';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OtpPurpose } from '@rentup/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { OTP_PROVIDER_TOKEN, OtpProvider } from './otp-provider.interface';

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_MAX_ATTEMPTS = 5;

export function hashOtp(phoneE164: string, purpose: string, code: string, secret: string): string {
  return createHash('sha256')
    .update(`${secret}:${phoneE164}:${purpose}:${code}`)
    .digest('hex');
}

export function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Inject(OTP_PROVIDER_TOKEN) private readonly provider: OtpProvider
  ) {}

  private getSecret(): string {
    return this.config.get<string>('jwtAccessSecret') || 'dev-otp-salt';
  }

  private hashIp(ip?: string): string | null {
    if (!ip) return null;
    return createHash('sha256').update(`${this.getSecret()}:${ip}`).digest('hex');
  }

  private generateCode(): string {
    const devMock = this.config.get<boolean>('devMockOtpEnabled');
    const isProd = this.config.get<string>('nodeEnv') === 'production';
    if (!isProd && devMock && process.env.DEV_MOCK_OTP_CODE) {
      return process.env.DEV_MOCK_OTP_CODE.replace(/\D/g, '').padStart(6, '0').slice(0, 6);
    }
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  async requestOtp(phoneE164: string, purpose: OtpPurpose, clientIp?: string) {
    await this.prisma.assertConnected();

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const maxPerPhone = Number(process.env.OTP_RATE_LIMIT_PER_PHONE_PER_HOUR || 5);
    const ipHash = this.hashIp(clientIp);

    const recentPhoneCount = await this.prisma.otpVerification.count({
      where: {
        phoneE164,
        createdAt: { gte: oneHourAgo },
      },
    });

    if (recentPhoneCount >= maxPerPhone) {
      throw new HttpException(
        {
          code: 'OTP_RATE_LIMIT_EXCEEDED',
          message: 'Too many OTP requests for this number. Please try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    if (ipHash) {
      const recentIpCount = await this.prisma.otpVerification.count({
        where: {
          ipHash,
          createdAt: { gte: oneHourAgo },
        },
      });
      if (recentIpCount >= 20) {
        throw new HttpException(
          {
            code: 'OTP_IP_RATE_LIMIT_EXCEEDED',
            message: 'Too many OTP requests from this network. Please try again later.',
          },
          HttpStatus.TOO_MANY_REQUESTS
        );
      }
    }

    const code = this.generateCode();
    const codeHash = hashOtp(phoneE164, purpose, code, this.getSecret());
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await this.prisma.otpVerification.create({
      data: {
        phoneE164,
        purpose,
        codeHash,
        maxAttempts: OTP_MAX_ATTEMPTS,
        expiresAt,
        ipHash,
      },
    });

    const dispatch = await this.provider.sendOtp(phoneE164, code, purpose);

    return {
      sent: dispatch.accepted,
      expiresInSeconds: OTP_TTL_MS / 1000,
      provider: dispatch.provider,
      ...(dispatch.devNotice ? { devNotice: dispatch.devNotice } : {}),
    };
  }

  async verifyOtp(phoneE164: string, purpose: OtpPurpose, code: string): Promise<void> {
    await this.prisma.assertConnected();

    const record = await this.prisma.otpVerification.findFirst({
      where: {
        phoneE164,
        purpose,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestException({
        code: 'OTP_NOT_FOUND',
        message: 'No active OTP found. Please request a new code.',
      });
    }

    if (record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException({
        code: 'OTP_EXPIRED',
        message: 'OTP has expired. Please request a new code.',
      });
    }

    if (record.attempts >= record.maxAttempts) {
      throw new HttpException(
        {
          code: 'OTP_MAX_ATTEMPTS',
          message: 'Maximum verification attempts reached. Request a new OTP.',
        },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const candidateHash = hashOtp(phoneE164, purpose, code, this.getSecret());
    if (!safeCompareHex(candidateHash, record.codeHash)) {
      await this.prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException({
        code: 'OTP_INVALID',
        message: 'Incorrect OTP code.',
      });
    }

    await this.prisma.otpVerification.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
  }
}
