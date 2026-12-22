'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Mail, Phone, User } from 'lucide-react';
import { INITIAL_CITIES, OtpPurpose, normalizeIndianPhoneE164 } from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ApiError, apiRequest } from '@/lib/api-client';
import { brand } from '@/lib/brand';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [city, setCity] = React.useState('Mumbai');
  const [accepted, setAccepted] = React.useState(false);
  const [otp, setOtp] = React.useState('');
  const [step, setStep] = React.useState<'details' | 'otp'>('details');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [infoMessage, setInfoMessage] = React.useState('');

  async function handleRequestOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const normalized = normalizeIndianPhoneE164(phone);
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!normalized) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!accepted) {
      setError('Please accept the Terms and Conditions to continue.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ devNotice?: string; expiresInSeconds: number }>(
        '/auth/otp/request',
        {
          method: 'POST',
          body: JSON.stringify({ phone: normalized, purpose: OtpPurpose.REGISTER }),
        }
      );
      setStep('otp');
      setInfoMessage(
        res.devNotice
          ? `${res.devNotice} Enter the 6-digit dev code to complete signup.`
          : `OTP sent to ${normalized}.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send OTP right now.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyAndRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const normalized = normalizeIndianPhoneE164(phone);
    const digits = otp.replace(/\D/g, '');
    if (!normalized || digits.length !== 6) {
      setError('Enter the 6-digit OTP code.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await apiRequest('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phone: normalized,
          purpose: OtpPurpose.REGISTER,
          code: digits,
          fullName: name.trim(),
          email: email.trim() || undefined,
          city,
          acceptTerms: true,
        }),
      });
      router.push('/account');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container-app flex items-center justify-center py-12">
      <Card className="w-full max-w-lg p-7 space-y-6">
        <div className="space-y-2">
          <Badge variant="brand">Create account</Badge>
          <h1 className="text-2xl font-bold text-ink">Join {brand.name}</h1>
          <p className="text-sm text-ink-muted">
            One account works as both a <strong>renter</strong> and an <strong>owner</strong>. No
            government ID is required for initial renter onboarding.
          </p>
        </div>

        {infoMessage ? <Alert variant="info">{infoMessage}</Alert> : null}
        {error ? <Alert variant="danger">{error}</Alert> : null}

        {step === 'details' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <Input
              label="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              leftIcon={<User className="h-4 w-4" />}
              required
            />
            <Input
              label="Mobile number (+91)"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
              leftIcon={<Phone className="h-4 w-4" />}
              required
            />
            <Input
              label="Email address (optional)"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              leftIcon={<Mail className="h-4 w-4" />}
            />
            <Select
              label="Primary city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              options={INITIAL_CITIES.map((c) => ({ label: c, value: c }))}
            />

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink-muted">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line-strong text-brand focus:ring-brand"
              />
              <span>
                I accept the Terms &amp; Conditions and understand all payments must stay inside the
                platform with no direct owner transfers.
              </span>
            </label>

            <Button type="submit" size="lg" fullWidth disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send OTP & continue'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyAndRegister} className="space-y-4">
            <Input
              label="Enter 6-digit OTP"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="••••••"
            />
            <Button type="submit" size="lg" fullWidth disabled={loading}>
              {loading ? 'Creating account...' : 'Verify OTP & create account'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              fullWidth
              onClick={() => {
                setStep('details');
                setOtp('');
                setError('');
              }}
            >
              Back to details
            </Button>
          </form>
        )}

        <div className="rounded-xl bg-brand-soft/60 p-3.5 text-xs text-ink-muted space-y-1">
          <p className="flex items-center gap-1.5 font-semibold text-brand">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Want to lend items too?
          </p>
          <p>
            After signing in, visit your <Link href="/account" className="font-semibold underline">Account</Link> page to submit owner verification (PAN, Passport, Driving Licence, Voter ID, or DigiLocker — never Aadhaar-only) and payout details.
          </p>
        </div>

        <p className="border-t border-line pt-4 text-center text-sm text-ink-muted">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
