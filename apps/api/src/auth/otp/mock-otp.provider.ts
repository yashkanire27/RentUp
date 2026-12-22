import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OtpPurpose } from '@rentup/shared';
import { OtpDispatchResult, OtpProvider } from './otp-provider.interface';

/**
 * DEVELOPMENT-ONLY mock OTP provider.
 * Never active in production (hard-blocked by validateAndBuildConfig).
 * Swap with MSG91 / Exotel / Twilio adapter implementing OtpProvider when credentials are configured.
 */
@Injectable()
export class MockOtpProvider implements OtpProvider {
  readonly name = 'mock_dev_only';
  private readonly logger = new Logger(MockOtpProvider.name);

  constructor(private readonly config: ConfigService) {}

  async sendOtp(phoneE164: string, code: string, purpose: OtpPurpose): Promise<OtpDispatchResult> {
    const isProd = this.config.get<string>('nodeEnv') === 'production';
    const mockEnabled = this.config.get<boolean>('devMockOtpEnabled');

    if (isProd || !mockEnabled) {
      throw new Error(
        'OTP_PROVIDER is not configured for live SMS delivery. Configure an Indian DLT OTP provider.'
      );
    }

    const maskedPhone = `${phoneE164.slice(0, 5)}XXXX${phoneE164.slice(-2)}`;
    this.logger.warn(
      `[DEV-ONLY MOCK OTP] purpose=${purpose} phone=${maskedPhone} code=${code} (never enabled in production)`
    );

    return {
      provider: this.name,
      accepted: true,
      devNotice: 'DEVELOPMENT-ONLY mock OTP active. No real SMS was sent.',
    };
  }
}
