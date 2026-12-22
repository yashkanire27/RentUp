import {
  VerificationStatus,
  maskIdentifier,
  normalizeIndianPhoneE164,
} from '@rentup/shared';
import { evaluateOwnerPublishReadiness } from './verification.service';

describe('evaluateOwnerPublishReadiness', () => {
  it('allows publishing only when every owner verification requirement is met', () => {
    const res = evaluateOwnerPublishReadiness({
      verificationStatus: VerificationStatus.VERIFIED,
      hasAddressVerified: true,
      hasProfilePhoto: true,
      hasVerifiedPayoutAccount: true,
      hasAcceptedOwnerPolicies: true,
    });
    expect(res.canPublish).toBe(true);
    expect(res.missingRequirements).toHaveLength(0);
  });

  it('blocks publishing and lists all missing requirements for unverified owner', () => {
    const res = evaluateOwnerPublishReadiness({
      verificationStatus: VerificationStatus.PENDING,
      hasAddressVerified: false,
      hasProfilePhoto: false,
      hasVerifiedPayoutAccount: false,
      hasAcceptedOwnerPolicies: false,
    });
    expect(res.canPublish).toBe(false);
    expect(res.missingRequirements).toHaveLength(5);
  });

  it('normalizes valid Indian phone numbers and rejects invalid ones', () => {
    expect(normalizeIndianPhoneE164('9876543210')).toBe('+919876543210');
    expect(normalizeIndianPhoneE164('+91 98765 43210')).toBe('+919876543210');
    expect(normalizeIndianPhoneE164('1234567890')).toBeNull();
    expect(normalizeIndianPhoneE164('98765')).toBeNull();
  });

  it('masks sensitive ID numbers and UPI handles', () => {
    expect(maskIdentifier('ABCDE1234F', 4)).toBe('XXXXXX234F');
    expect(maskIdentifier('aarav.sharma@okaxis')).toBe('aa**********@okaxis');
  });
});
