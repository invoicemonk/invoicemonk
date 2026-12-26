import { describe, it, expect } from 'vitest';
import { validateClient, validateClientName, isClientTaxIdRequired } from './client-validation';

describe('validateClientName', () => {
  it.each([
    ['Nathan Okafor', 'individual'],
    ['Nadia Bello', 'individual'],
    ['Testimony Adeyemi', 'individual'],
    ['Ada Obi', 'individual'],
    ['Google', 'company'],
    ['Amazon', 'company'],
    ['Dangote', 'company'],
    ['Abcon Ltd', 'company'],
  ] as const)('accepts the real name %s', (name, type) => {
    expect(validateClientName(name, type).valid).toBe(true);
  });

  it.each([
    ['test', 'company'],
    ['Test Client', 'company'],
    ['N/A', 'company'],
    ['none', 'company'],
    ['sdfg', 'company'],
    ['aaa', 'company'],
    ['12345', 'company'],
  ] as const)('rejects the placeholder %s', (name, type) => {
    expect(validateClientName(name, type).valid).toBe(false);
  });

  it('still asks individuals for a first and last name', () => {
    expect(validateClientName('Nathan', 'individual').valid).toBe(false);
  });
});

describe('client tax ID requirement', () => {
  it('applies to companies only', () => {
    expect(isClientTaxIdRequired(true, 'company')).toBe(true);
    expect(isClientTaxIdRequired(true, 'individual')).toBe(false);
    expect(isClientTaxIdRequired(false, 'company')).toBe(false);
  });

  it('lets a Nigerian individual client be saved without a TIN', () => {
    const base = { name: 'Nadia Bello', email: 'nadia@example.com', phone: '', tax_id: '' };
    expect(validateClient({ ...base, client_type: 'individual' }, 'NG').errors.tax_id).toBeUndefined();
    expect(validateClient({ ...base, client_type: 'company', name: 'Bello Foods Ltd' }, 'NG').errors.tax_id).toBeDefined();
  });
});
