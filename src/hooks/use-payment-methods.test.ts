import { describe, expect, it } from 'vitest';
import { hasPaymentMethodDetails, validateOptionalPaymentMethod } from './use-payment-methods';

describe('optional onboarding payment details', () => {
  it('lets users finish setup without entering payment instructions', () => {
    expect(hasPaymentMethodDetails('', {})).toBe(false);
    expect(validateOptionalPaymentMethod('', {}, [
      { key: 'account_number', label: 'Account Number', required: true },
    ])).toEqual({});
  });

  it('validates required fields once a user starts adding payment details', () => {
    expect(validateOptionalPaymentMethod('Bank transfer', {}, [
      { key: 'account_number', label: 'Account Number', required: true },
    ])).toEqual({ 'payment.account_number': 'Account Number is required.' });
  });

  it('accepts a complete payment method when users choose to add one', () => {
    expect(validateOptionalPaymentMethod('Business account', { account_number: '12345678' }, [
      { key: 'account_number', label: 'Account Number', required: true },
    ])).toEqual({});
  });
});