'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, LogOut, ShieldCheck, Wallet } from 'lucide-react';
import {
  IdDocumentType,
  PayoutAccountType,
  VerificationStatus,
} from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { DashboardNav } from '@/components/dashboard/dashboard-nav';
import { ApiError, apiRequest } from '@/lib/api-client';

interface UserMeResponse {
  id: string;
  phoneE164: string;
  email: string | null;
  role: string;
  profile: { fullName: string; city: string | null; avatarUrl: string | null } | null;
  ownerVerification: {
    status: VerificationStatus;
    idDocumentType: string | null;
    maskedIdRef: string | null;
    rejectionReason: string | null;
  } | null;
  payoutAccounts: Array<{
    id: string;
    accountType: string;
    maskedIdentifier: string;
    beneficiaryName: string;
    verificationStatus: string;
  }>;
}

export default function AccountPage() {
  const [user, setUser] = React.useState<UserMeResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState('');

  // Owner verification form
  const [docType, setDocType] = React.useState<IdDocumentType>(IdDocumentType.PAN);
  const [docNumber, setDocNumber] = React.useState('');
  const [acceptOwnerPolicy, setAcceptOwnerPolicy] = React.useState(false);

  // Payout form
  const [payoutType, setPayoutType] = React.useState<PayoutAccountType>(PayoutAccountType.UPI);
  const [payoutId, setPayoutId] = React.useState('');
  const [beneficiaryName, setBeneficiaryName] = React.useState('');

  const loadAccount = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<UserMeResponse>('/users/me');
      setUser(data);
    } catch (err) {
      setUser(null);
      setError(
        err instanceof ApiError
          ? err.message
          : 'Please sign in to view your account.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  async function handleSubmitVerification(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiRequest('/verification/owner/submit', {
        method: 'POST',
        body: JSON.stringify({
          idDocumentType: docType,
          documentNumber: docNumber,
          privateDocKey: `sandbox-kyc/${Date.now()}.pdf`,
          acceptOwnerPolicies: acceptOwnerPolicy,
        }),
      });
      setDocNumber('');
      setSuccess('Owner verification submitted for review.');
      await loadAccount();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to submit verification.');
    }
  }

  async function handleAddPayout(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiRequest('/verification/owner/payout-account', {
        method: 'POST',
        body: JSON.stringify({
          accountType: payoutType,
          identifier: payoutId,
          beneficiaryName,
        }),
      });
      setPayoutId('');
      setSuccess('Payout account saved (masked for security) and queued for verification.');
      await loadAccount();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save payout account.');
    }
  }

  async function handleLogout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setUser(null);
  }

  if (loading) {
    return (
      <div className="container-app py-12">
        <p className="text-sm text-ink-muted">Loading account...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-app py-14 flex justify-center">
        <Card className="w-full max-w-md p-7 space-y-5 text-center">
          <h1 className="text-2xl font-bold text-ink">Account &amp; Verification</h1>
          {error ? <Alert variant="warning">{error}</Alert> : null}
          <p className="text-sm text-ink-muted">
            Sign in with your mobile OTP to manage your profile, owner KYC verification, and
            payout accounts.
          </p>
          <div className="flex flex-col gap-2.5">
            <Link href="/login" className={buttonStyles({ variant: 'primary', fullWidth: true })}>
              Sign in with OTP
            </Link>
            <Link href="/register" className={buttonStyles({ variant: 'outline', fullWidth: true })}>
              Create account
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="container-app py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">
            {user.profile?.fullName || 'Your Account'}
          </h1>
          <p className="text-sm text-ink-muted">
            {user.phoneE164} • {user.profile?.city || 'India'} • Role: {user.role}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>

      <DashboardNav />

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Owner Verification */}
        <Card className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-brand">
              <ShieldCheck className="h-5 w-5" />
              <h2 className="text-lg font-bold text-ink">Owner identity verification</h2>
            </div>
            <Badge
              variant={
                user.ownerVerification?.status === VerificationStatus.VERIFIED
                  ? 'success'
                  : user.ownerVerification?.status === VerificationStatus.PENDING
                    ? 'warning'
                    : 'neutral'
              }
            >
              {user.ownerVerification?.status || VerificationStatus.UNVERIFIED}
            </Badge>
          </div>

          <p className="text-xs text-ink-muted">
            Not required to rent items. Required before publishing your first listing. Multiple ID
            types supported (Aadhaar is never mandatory as the sole option).
          </p>

          <form onSubmit={handleSubmitVerification} className="space-y-4">
            <Select
              label="Identity document type"
              value={docType}
              onChange={(e) => setDocType(e.target.value as IdDocumentType)}
              options={[
                { label: 'PAN Card', value: IdDocumentType.PAN },
                { label: 'Passport', value: IdDocumentType.PASSPORT },
                { label: 'Driving Licence', value: IdDocumentType.DRIVING_LICENCE },
                { label: 'Voter ID', value: IdDocumentType.VOTER_ID },
                {
                  label: 'Masked Aadhaar / DigiLocker',
                  value: IdDocumentType.AADHAAR_MASKED_DIGILOCKER,
                },
              ]}
            />
            <Input
              label="Document reference number"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
              placeholder="Masked before storage"
              required
            />
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink-muted">
              <input
                type="checkbox"
                checked={acceptOwnerPolicy}
                onChange={(e) => setAcceptOwnerPolicy(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line-strong text-brand"
                required
              />
              <span>
                I accept the owner listing policies, the ₹15,000 hard item cap, and mandatory
                platform-only payments.
              </span>
            </label>
            <Button type="submit" fullWidth>
              Submit verification
            </Button>
          </form>
        </Card>

        {/* Payout Account */}
        <Card className="p-6 space-y-5">
          <div className="flex items-center gap-2 text-accent">
            <Wallet className="h-5 w-5" />
            <h2 className="text-lg font-bold text-ink">Payout accounts</h2>
          </div>

          {user.payoutAccounts.length > 0 ? (
            <ul className="space-y-2">
              {user.payoutAccounts.map((acc) => (
                <li
                  key={acc.id}
                  className="flex items-center justify-between rounded-xl border border-line bg-canvas p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {acc.accountType} • {acc.maskedIdentifier}
                    </p>
                    <p className="text-xs text-ink-muted">{acc.beneficiaryName}</p>
                  </div>
                  <Badge variant={acc.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>
                    {acc.verificationStatus}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-muted">No payout account added yet.</p>
          )}

          <form onSubmit={handleAddPayout} className="space-y-4 border-t border-line pt-4">
            <Select
              label="Account type"
              value={payoutType}
              onChange={(e) => setPayoutType(e.target.value as PayoutAccountType)}
              options={[
                { label: 'UPI ID (recommended)', value: PayoutAccountType.UPI },
                { label: 'Bank Account', value: PayoutAccountType.BANK_ACCOUNT },
              ]}
            />
            <Input
              label={payoutType === PayoutAccountType.UPI ? 'UPI ID' : 'Bank account number'}
              value={payoutId}
              onChange={(e) => setPayoutId(e.target.value)}
              placeholder={payoutType === PayoutAccountType.UPI ? 'name@okaxis' : 'Account number'}
              required
            />
            <Input
              label="Account holder name"
              value={beneficiaryName}
              onChange={(e) => setBeneficiaryName(e.target.value)}
              placeholder="As on bank/UPI account"
              required
            />
            <Button type="submit" variant="secondary" fullWidth>
              <CheckCircle2 className="h-4 w-4" />
              Save payout details
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
