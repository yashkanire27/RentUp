import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';

export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const token = bearer || req.cookies?.access_token;

    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Please log in to continue.');
    }

    const decoded = jwt.verify(token, env.jwtAccessSecret);
    if (!decoded?.sub || decoded.type !== 'access') {
      throw new ApiError(401, 'INVALID_TOKEN', 'Invalid access token.');
    }

    const user = await User.findById(decoded.sub);
    if (!user) throw new ApiError(401, 'USER_NOT_FOUND', 'User account not found.');
    if (user.isSuspended) {
      throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.');
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    return next(new ApiError(401, 'TOKEN_EXPIRED', 'Session expired. Please refresh or log in again.'));
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action.'));
    }
    return next();
  };
}

export function requireBothVerified(req, _res, next) {
  if (!req.user?.isPhoneVerified || !req.user?.isEmailVerified) {
    const missing = [];
    if (!req.user?.isPhoneVerified) missing.push('mobile number');
    if (!req.user?.isEmailVerified) missing.push('email address');
    return next(
      new ApiError(
        403,
        'VERIFICATION_REQUIRED',
        `Please verify your ${missing.join(' and ')} before publishing listings.`
      )
    );
  }
  return next();
}
