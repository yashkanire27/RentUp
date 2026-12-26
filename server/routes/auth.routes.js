import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RefreshToken, User } from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { otpLimiter } from '../middleware/rateLimiter.js';
import { dispatchSmsOtp, issueOtp, verifyStoredOtp } from '../services/otpService.js';
import { sendEmail } from '../services/emailService.js';
import { ApiError } from '../utils/apiError.js';
import {
  generateOpaqueToken,
  hashSecretValue,
  normalizeIndianPhone,
} from '../utils/crypto.js';

const router = express.Router();

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

async function issueAuthSession(res, user) {
  const accessToken = jwt.sign(
    { sub: user._id.toString(), role: user.role, type: 'access' },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
  const rawRefresh = generateOpaqueToken();
  const tokenHash = hashSecretValue('refresh', user._id.toString(), rawRefresh);

  await RefreshToken.create({
    user: user._id,
    tokenHash,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });

  res.cookie('access_token', accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('refresh_token', rawRefresh, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: '/api/auth',
    maxAge: REFRESH_TTL_MS,
  });

  return { accessToken, user: user.toSafeJSON() };
}

// POST /api/auth/register — Simple signup (Name, Email, Phone, optional Password; NO Aadhaar/PAN/KYC)
router.post(
  '/register',
  otpLimiter,
  asyncHandler(async (req, res) => {
    const { name, email, phone, password, city } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      throw new ApiError(400, 'NAME_REQUIRED', 'Full name is required.');
    }
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new ApiError(400, 'INVALID_EMAIL', 'Please enter a valid email address.');
    }
    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      throw new ApiError(400, 'INVALID_PHONE', 'Please enter a valid 10-digit Indian mobile number.');
    }

    const exists = await User.findOne({ $or: [{ email: normalizedEmail }, { phone: normalizedPhone }] });
    if (exists) {
      throw new ApiError(409, 'ACCOUNT_EXISTS', 'An account with this email or mobile number already exists.');
    }

    let passwordHash;
    if (password) {
      if (String(password).length < 6) {
        throw new ApiError(400, 'WEAK_PASSWORD', 'Password must be at least 6 characters.');
      }
      passwordHash = await bcrypt.hash(String(password), 10);
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash,
      city: city || 'Mumbai',
      isEmailVerified: false,
      isPhoneVerified: false,
    });

    // Dispatch phone OTP & email OTP right after registration
    const phoneOtp = await issueOtp('phone', normalizedPhone, 'verify');
    const smsRes = await dispatchSmsOtp(normalizedPhone, phoneOtp.code);

    const emailOtp = await issueOtp('email', normalizedEmail, 'verify');
    const mailRes = await sendEmail({
      to: normalizedEmail,
      subject: `Verify your ${env.brandName} email`,
      text: `Your ${env.brandName} email verification OTP is ${emailOtp.code}. It expires in 5 minutes.`,
    });

    const session = await issueAuthSession(res, user);
    res.status(201).json({
      success: true,
      data: {
        ...session,
        phoneVerification: { sent: smsRes.sent, devNotice: smsRes.devNotice },
        emailVerification: { sent: mailRes.sent, devNotice: mailRes.devNotice },
      },
    });
  })
);

// POST /api/auth/login — Password login (email or phone)
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      throw new ApiError(400, 'CREDENTIALS_REQUIRED', 'Email/mobile and password are required.');
    }

    const maybePhone = normalizeIndianPhone(identifier);
    const query = maybePhone
      ? { phone: maybePhone }
      : { email: String(identifier).trim().toLowerCase() };

    const user = await User.findOne(query).select('+passwordHash');
    if (!user || !user.passwordHash) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid credentials or account uses OTP login.');
    }
    if (user.isSuspended) {
      throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.');
    }
    const ok = await bcrypt.compare(String(password), user.passwordHash);
    if (!ok) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email/mobile or password.');
    }

    const session = await issueAuthSession(res, user);
    res.json({ success: true, data: session });
  })
);

// POST /api/auth/otp/send — Request mobile OTP (login or verify)
router.post(
  '/otp/send',
  otpLimiter,
  asyncHandler(async (req, res) => {
    const { phone, purpose = 'login' } = req.body || {};
    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      throw new ApiError(400, 'INVALID_PHONE', 'Enter a valid 10-digit Indian mobile number.');
    }
    const otp = await issueOtp('phone', normalizedPhone, purpose);
    const dispatch = await dispatchSmsOtp(normalizedPhone, otp.code);
    res.json({
      success: true,
      data: {
        sent: dispatch.sent,
        expiresInSeconds: otp.expiresInSeconds,
        cooldownSeconds: otp.cooldownSeconds,
        ...(dispatch.devNotice ? { devNotice: dispatch.devNotice } : {}),
      },
    });
  })
);

// POST /api/auth/otp/login — Passwordless mobile OTP login
router.post(
  '/otp/login',
  asyncHandler(async (req, res) => {
    const { phone, code } = req.body || {};
    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone || !/^\d{6}$/.test(String(code || ''))) {
      throw new ApiError(400, 'INVALID_INPUT', 'Valid mobile number and 6-digit OTP are required.');
    }
    await verifyStoredOtp('phone', normalizedPhone, 'login', code);
    const user = await User.findOne({ phone: normalizedPhone });
    if (!user) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'No account found for this number. Please register first.');
    }
    if (user.isSuspended) {
      throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.');
    }
    if (!user.isPhoneVerified) {
      user.isPhoneVerified = true;
      await user.save();
    }
    const session = await issueAuthSession(res, user);
    res.json({ success: true, data: session });
  })
);

// POST /api/auth/verify-phone — Verify logged-in user's mobile OTP
router.post(
  '/verify-phone',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { code } = req.body || {};
    if (!/^\d{6}$/.test(String(code || ''))) {
      throw new ApiError(400, 'INVALID_OTP', 'Enter the 6-digit OTP code.');
    }
    await verifyStoredOtp('phone', req.user.phone, 'verify', code);
    req.user.isPhoneVerified = true;
    await req.user.save();
    res.json({ success: true, data: { user: req.user.toSafeJSON() } });
  })
);

// POST /api/auth/email-otp/send — Resend email verification OTP
router.post(
  '/email-otp/send',
  requireAuth,
  otpLimiter,
  asyncHandler(async (req, res) => {
    const otp = await issueOtp('email', req.user.email, 'verify');
    const mail = await sendEmail({
      to: req.user.email,
      subject: `Verify your ${env.brandName} email`,
      text: `Your ${env.brandName} email verification OTP is ${otp.code}. It expires in 5 minutes.`,
    });
    res.json({
      success: true,
      data: {
        sent: mail.sent,
        expiresInSeconds: otp.expiresInSeconds,
        ...(mail.devNotice ? { devNotice: mail.devNotice } : {}),
      },
    });
  })
);

// POST /api/auth/verify-email — Verify logged-in user's email OTP
router.post(
  '/verify-email',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { code } = req.body || {};
    if (!/^\d{6}$/.test(String(code || ''))) {
      throw new ApiError(400, 'INVALID_OTP', 'Enter the 6-digit email verification code.');
    }
    await verifyStoredOtp('email', req.user.email, 'verify', code);
    req.user.isEmailVerified = true;
    await req.user.save();
    res.json({ success: true, data: { user: req.user.toSafeJSON() } });
  })
);

// POST /api/auth/refresh — Rotate HttpOnly refresh token
router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.refresh_token;
    if (!rawRefresh) throw new ApiError(401, 'NO_REFRESH_TOKEN', 'Refresh token missing.');

    // Find matching non-revoked token by hashing per user candidate? Better: store SHA256 without per-user salt lookup bottleneck — query by hash directly
    const matches = await RefreshToken.find({ revokedAt: null }).populate('user');
    let found = null;
    for (const row of matches) {
      if (!row.user) continue;
      const expected = hashSecretValue('refresh', row.user._id.toString(), rawRefresh);
      if (expected === row.tokenHash) {
        found = row;
        break;
      }
    }
    if (!found || found.expiresAt.getTime() < Date.now()) {
      throw new ApiError(401, 'INVALID_REFRESH', 'Refresh token expired or revoked.');
    }
    found.revokedAt = new Date();
    await found.save();
    const session = await issueAuthSession(res, found.user);
    res.json({ success: true, data: session });
  })
);

// POST /api/auth/logout
router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.refresh_token;
    if (rawRefresh) {
      const active = await RefreshToken.find({ revokedAt: null });
      for (const row of active) {
        if (hashSecretValue('refresh', row.user.toString(), rawRefresh) === row.tokenHash) {
          row.revokedAt = new Date();
          await row.save();
          break;
        }
      }
    }
    res.clearCookie('access_token');
    res.clearCookie('refresh_token', { path: '/api/auth' });
    res.json({ success: true, data: { loggedOut: true } });
  })
);

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, data: { user: req.user.toSafeJSON() } });
});

export default router;
