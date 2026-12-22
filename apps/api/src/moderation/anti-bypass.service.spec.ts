import { ModerationAction } from '@prisma/client';
import { analyzeMessageForBypass } from './anti-bypass.service';

describe('Anti-bypass chat moderation pipeline', () => {
  it('allows normal rental conversations without false positives', () => {
    const res1 = analyzeMessageForBypass(
      'Hi! Is the ivory sherwani size L (chest 40 inches) available from 25-27 December? Is dry-clean included?'
    );
    expect(res1.action).toBe(ModerationAction.ALLOW);
    expect(res1.riskScore).toBe(0);

    const res2 = analyzeMessageForBypass(
      'Yes, it is freshly cleaned and ₹650 per day works. Pickup near Bandra West.'
    );
    expect(res2.action).toBe(ModerationAction.ALLOW);
  });

  it('blocks plain and spaced/dashed Indian phone numbers', () => {
    expect(analyzeMessageForBypass('Reach me at 9876543210').action).toBe(
      ModerationAction.BLOCK_AND_LOG
    );
    expect(analyzeMessageForBypass('My digits +91 98765-43210').action).toBe(
      ModerationAction.BLOCK_AND_LOG
    );
  });

  it('blocks spelled-out word-encoded phone numbers', () => {
    const res = analyzeMessageForBypass(
      'nine eight seven six five four three two one zero'
    );
    expect(res.action).toBe(ModerationAction.BLOCK_AND_LOG);
    expect(res.reasons).toContain('PHONE_NUMBER_DETECTED');
  });

  it('blocks UPI IDs and direct payment requests', () => {
    const upi = analyzeMessageForBypass('Send advance to rohan.d@okaxis');
    expect(upi.action).toBe(ModerationAction.BLOCK_AND_LOG);
    expect(upi.reasons).toContain('UPI_HANDLE_DETECTED');

    const direct = analyzeMessageForBypass('Please pay directly outside the app to avoid commission');
    expect(direct.action).toBe(ModerationAction.BLOCK_AND_LOG);
    expect(direct.reasons).toContain('DIRECT_PAYMENT_ATTEMPT');
  });

  it('blocks obfuscated email addresses and external links', () => {
    const email = analyzeMessageForBypass('Mail me at rohan [at] example [dot] com');
    expect(email.action).toBe(ModerationAction.BLOCK_AND_LOG);
    expect(email.reasons).toContain('EMAIL_ADDRESS_DETECTED');

    const link = analyzeMessageForBypass('Ping me on wa.me/919876543210');
    expect(link.action).toBe(ModerationAction.BLOCK_AND_LOG);
  });

  it('flags ambiguous off-platform contact phrases for human review', () => {
    const res = analyzeMessageForBypass('Can you share your whatsapp after we talk?');
    expect(res.action).toBe(ModerationAction.FLAG_FOR_REVIEW);
    expect(res.reasons).toContain('OFF_PLATFORM_CONTACT_PHRASE');
  });
});
