import { OtpPurpose } from '@rentup/shared';

export interface OtpDispatchResult {
  provider: string;
  accepted: boolean;
  devNotice?: string;
}

export interface OtpProvider {
  readonly name: string;
  sendOtp(phoneE164: string, code: string, purpose: OtpPurpose): Promise<OtpDispatchResult>;
}

export const OTP_PROVIDER_TOKEN = 'OTP_PROVIDER_TOKEN';
