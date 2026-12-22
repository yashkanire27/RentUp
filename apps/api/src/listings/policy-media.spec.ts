import { validateCategoryPolicyBps } from '../categories/categories.controller';
import { validateUploadMetadata } from '../media/media.module';

describe('Category policy & media upload validation', () => {
  it('validates ordered deposit BPS policy', () => {
    expect(() =>
      validateCategoryPolicyBps({
        depositMinBps: 1500,
        depositRecommendedBps: 2500,
        depositMaxBps: 5000,
      })
    ).not.toThrow();

    expect(() =>
      validateCategoryPolicyBps({
        depositMinBps: 3000,
        depositRecommendedBps: 2000,
        depositMaxBps: 5000,
      })
    ).toThrow();
  });

  it('allows JPEG/PNG/WEBP on public uploads and blocks PDF/executable', () => {
    expect(() => validateUploadMetadata('public', 'image/jpeg', 1024)).not.toThrow();
    expect(() => validateUploadMetadata('public', 'application/pdf', 1024)).toThrow();
    expect(() => validateUploadMetadata('public', 'text/html', 1024)).toThrow();
  });

  it('allows PDF on private KYC uploads and blocks oversized files', () => {
    expect(() => validateUploadMetadata('private', 'application/pdf', 1024)).not.toThrow();
    expect(() => validateUploadMetadata('private', 'image/png', 6 * 1024 * 1024)).toThrow();
  });
});
