import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, extractErrorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, Input, Select } from '../components/ui.jsx';
import { VerificationBadges } from '../components/VerificationBadges.jsx';

export function LoginPage() {
  const { setSession } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('otp'); // 'otp' | 'password'
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function sendOtp(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/otp/send', { phone, purpose: 'login' });
      setOtpSent(true);
      setNotice(data.data.devNotice || 'OTP sent to your mobile number.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtpLogin(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/otp/login', { phone, code: otp });
      setSession(data.data.accessToken, data.data.user);
      toast('Signed in successfully!');
      navigate('/dashboard/renter');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function passwordLogin(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { identifier, password });
      setSession(data.data.accessToken, data.data.user);
      toast('Signed in successfully!');
      navigate(data.data.user.role === 'ADMIN' ? '/admin' : '/dashboard/renter');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-app flex justify-center py-14">
      <Card className="w-full max-w-md p-7 space-y-5">
        <div className="space-y-1.5">
          <Badge variant="brand">Simple Login</Badge>
          <h1 className="text-2xl font-bold">Welcome back to RentUp</h1>
          <p className="text-sm text-ink-muted">No Aadhaar or PAN required — just phone or password.</p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-canvas p-1 border border-line">
          <button
            type="button"
            onClick={() => { setMode('otp'); setError(''); }}
            className={`rounded-lg py-2 text-sm font-medium ${mode === 'otp' ? 'bg-surface shadow-sm text-brand' : 'text-ink-muted'}`}
          >
            Mobile OTP
          </button>
          <button
            type="button"
            onClick={() => { setMode('password'); setError(''); }}
            className={`rounded-lg py-2 text-sm font-medium ${mode === 'password' ? 'bg-surface shadow-sm text-brand' : 'text-ink-muted'}`}
          >
            Password
          </button>
        </div>

        {error ? <Alert variant="danger">{error}</Alert> : null}
        {notice ? <Alert variant="info">{notice}</Alert> : null}

        {mode === 'otp' ? (
          !otpSent ? (
            <form onSubmit={sendOtp} className="space-y-4">
              <Input label="Mobile number (+91)" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" required />
              <Button type="submit" fullWidth disabled={busy}>{busy ? 'Sending...' : 'Send OTP'}</Button>
            </form>
          ) : (
            <form onSubmit={verifyOtpLogin} className="space-y-4">
              <Input label="Enter 6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} placeholder="123456" required />
              <Button type="submit" fullWidth disabled={busy}>{busy ? 'Verifying...' : 'Verify & Sign In'}</Button>
              <Button type="button" variant="ghost" fullWidth onClick={() => setOtpSent(false)}>Change number</Button>
            </form>
          )
        ) : (
          <form onSubmit={passwordLogin} className="space-y-4">
            <Input label="Email or Mobile" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com" required />
            <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <Button type="submit" fullWidth disabled={busy}>{busy ? 'Signing in...' : 'Sign In'}</Button>
          </form>
        )}

        <p className="border-t border-line pt-4 text-center text-sm text-ink-muted">
          New here? <Link to="/register" className="font-semibold text-brand hover:underline">Create an account</Link>
        </p>
      </Card>
    </div>
  );
}

export function RegisterPage() {
  const { setSession } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Mumbai');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/register', { name, email, phone, password: password || undefined, city });
      setSession(data.data.accessToken, data.data.user);
      toast('Account created! Please verify your phone & email.');
      navigate('/verify');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-app flex justify-center py-12">
      <Card className="w-full max-w-md p-7 space-y-5">
        <div className="space-y-1.5">
          <Badge variant="brand">Fast Registration</Badge>
          <h1 className="text-2xl font-bold">Join RentUp</h1>
          <p className="text-sm text-ink-muted">Just verify your phone &amp; email to start listing — no government ID needed.</p>
        </div>

        {error ? <Alert variant="danger">{error}</Alert> : null}

        <form onSubmit={onSubmit} className="space-y-4">
          <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input label="Mobile number (+91)" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" required />
          <Input label="Password (optional — or use OTP login)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Select label="City" value={city} onChange={(e) => setCity(e.target.value)} options={['Mumbai', 'Pune', 'Bengaluru'].map((c) => ({ label: c, value: c }))} />
          <Button type="submit" fullWidth disabled={busy}>{busy ? 'Creating account...' : 'Create Account'}</Button>
        </form>

        <p className="border-t border-line pt-4 text-center text-sm text-ink-muted">
          Already registered? <Link to="/login" className="font-semibold text-brand hover:underline">Sign in</Link>
        </p>
      </Card>
    </div>
  );
}

export function VerifyPage() {
  const { user, refreshMe } = useAuth();
  const { toast } = useToast();
  const [phoneCode, setPhoneCode] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <div className="container-app py-14 flex justify-center">
        <Card className="p-7 text-center max-w-md space-y-4">
          <h1 className="text-xl font-bold">Verify your contact details</h1>
          <p className="text-sm text-ink-muted">Please sign in first to verify your phone number and email.</p>
          <Link to="/login"><Button>Sign in</Button></Link>
        </Card>
      </div>
    );
  }

  async function verifyPhone(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/verify-phone', { code: phoneCode });
      await refreshMe();
      toast('Phone verified!');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function verifyEmail(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/verify-email', { code: emailCode });
      await refreshMe();
      toast('Email verified!');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-app py-10 max-w-2xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Phone &amp; Email Verification</h1>
        <p className="text-sm text-ink-muted">
          Both Phone and Email must be verified before publishing listings. No Aadhaar or PAN is ever required.
        </p>
        <VerificationBadges isPhoneVerified={user.isPhoneVerified} isEmailVerified={user.isEmailVerified} />
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-6 space-y-4">
          <h2 className="font-bold">Mobile OTP ({user.phone})</h2>
          {user.isPhoneVerified ? (
            <Alert variant="success">Phone Verified!</Alert>
          ) : (
            <form onSubmit={verifyPhone} className="space-y-3">
              <Input label="6-digit SMS OTP" value={phoneCode} onChange={(e) => setPhoneCode(e.target.value)} maxLength={6} placeholder="123456" required />
              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>Verify Phone</Button>
                <Button type="button" variant="outline" onClick={async () => {
                  try { await api.post('/auth/otp/send', { phone: user.phone, purpose: 'verify' }); toast('OTP resent!'); }
                  catch (err) { setError(extractErrorMessage(err)); }
                }}>Resend</Button>
              </div>
            </form>
          )}
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-bold">Email OTP ({user.email})</h2>
          {user.isEmailVerified ? (
            <Alert variant="success">Email Verified!</Alert>
          ) : (
            <form onSubmit={verifyEmail} className="space-y-3">
              <Input label="6-digit Email OTP" value={emailCode} onChange={(e) => setEmailCode(e.target.value)} maxLength={6} placeholder="123456" required />
              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>Verify Email</Button>
                <Button type="button" variant="outline" onClick={async () => {
                  try { await api.post('/auth/email-otp/send'); toast('Email OTP resent!'); }
                  catch (err) { setError(extractErrorMessage(err)); }
                }}>Resend</Button>
              </div>
            </form>
          )}
        </Card>
      </div>

      {user.isPhoneVerified && user.isEmailVerified ? (
        <Link to="/list-item"><Button size="lg">Publish your first listing</Button></Link>
      ) : null}
    </div>
  );
}
