'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Phone, ShieldCheck } from 'lucide-react';
import { OtpPurpose, normalizeIndianPhoneE164 } from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ApiError, apiRequest } from '@/lib/api-client';
import { brand } from '@/lib/brand';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = React.useState('');
  const [otp, setOtp] = React.useState('');
  const [step, setStep] = React.useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [infoMessage, setInfoMessage] = React.useState('');

  async function handleSendOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const normalized = normalizeIndianPhoneE164(phone);
    if (!normalized) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        sent: boolean;
        provider: string;
        devNotice?: string;
        expiresInSeconds: number;
      }>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone: normalized, purpose: OtpPurpose.LOGIN }),
      });

      setStep('otp');
      setInfoMessage(
        res.devNotice
          ? `${res.devNotice} Code expires in ${Math.round(res.expiresInSeconds / 60)} minutes.`
          : `OTP sent to ${normalized}.`
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not request OTP right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const digits = otp.replace(/\D/g, '');
    if (digits.length !== 6) {
      setError('Enter the 6-digit OTP code.');
      return;
    }

    const normalized = normalizeIndianPhoneE164(phone);
    if (!normalized) {
      setError('Invalid phone number.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await apiRequest('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phone: normalized,
          purpose: OtpPurpose.LOGIN,
          code: digits,
          deviceInfo: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 100) : 'web',
        }),
      });
      router.push('/account');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Verification failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container-app flex items-center justify-center py-14">
      <Card className="w-full max-w-md p-7 space-y-6">
        <div className="space-y-2">
          <Badge variant="brand">Mobile OTP Sign In</Badge>
          <h1 className="text-2xl font-bold text-ink">Welcome back to {brand.name}</h1>
          <p className="text-sm text-ink-muted">
            One account lets you both rent items and earn as a verified owner.
          </p>
        </div>

        <Alert variant="warning" title="Development OTP mode">
          In local development, a clearly labelled mock OTP provider is used until an Indian SMS
          (DLT) provider is configured. Live mock OTP is blocked in production.
        </Alert>

        {infoMessage ? <Alert variant="info">{infoMessage}</Alert> : null}
        {error ? <Alert variant="danger">{error}</Alert> : null}

        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <Input
              label="Mobile number (+91)"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
              leftIcon={<Phone className="h-4 w-4" />}
              helperText="We never share your number with other users."
            />
            <Button type="submit" size="lg" fullWidth disabled={loading}>
              {loading ? 'Sending OTP...' : 'Continue with OTP'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <Input
              label="Enter 6-digit OTP"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="••••••"
              helperText={`Check API logs in dev mode for +91 ${phone.replace(/\D/g, '')}`}
            />
            <Button type="submit" size="lg" fullWidth disabled={loading}>
              {loading ? 'Verifying...' : 'Verify & sign in'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              fullWidth
              onClick={() => {
                setStep('phone');
                setOtp('');
                setError('');
                setInfoMessage('');
              }}
            >
              Change mobile number
            </Button>
          </form>
        )}

        <div className="flex items-center justify-center gap-1.5 text-xs text-ink-subtle">
          <ShieldCheck className="h-3.5 w-3.5 text-brand" />
          Protected with hashed OTPs, rate limiting &amp; HttpOnly sessions
        </div>

        <p className="border-t border-line pt-4 text-center text-sm text-ink-muted">
          New to {brand.name}?{' '}
          <Link href="/register" className="font-semibold text-brand hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
