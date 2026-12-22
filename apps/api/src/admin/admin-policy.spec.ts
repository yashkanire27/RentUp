import { assertAdminSettingMutable } from './admin.module';

describe('Admin hard-limit immutability', () => {
  it('blocks admin overrides of the ₹15,000 replacement-value ceiling', () => {
    expect(() => assertAdminSettingMutable('policy.hard_limits')).toThrow(/cannot be overridden/);
    expect(() => assertAdminSettingMutable('maxReplacementValuePaise')).toThrow(/cannot be overridden/);
    expect(() => assertAdminSettingMutable('maxReplacementValueInr')).toThrow(/cannot be overridden/);
  });

  it('permits updating editable policy settings like cancellation defaults', () => {
    expect(() => assertAdminSettingMutable('policy.cancellation')).not.toThrow();
    expect(() => assertAdminSettingMutable('policy.inspection')).not.toThrow();
  });
});
