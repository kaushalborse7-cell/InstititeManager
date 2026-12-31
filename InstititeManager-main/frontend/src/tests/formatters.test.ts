import { describe, expect, it } from 'vitest';
import {
  formatCurrencyINR,
  formatNumberIN,
  formatPercentage,
  formatValueOrDash,
  getInitials,
  getTimeGreeting,
} from '@/utils/formatters';

describe('formatters', () => {
  it('formats Indian currency and handles nullish values with em dash', () => {
    expect(formatCurrencyINR(125000)).toBe('₹1,25,000');
    expect(formatCurrencyINR(0)).toBe('₹0');
    expect(formatCurrencyINR(null)).toBe('—');
    expect(formatCurrencyINR(undefined)).toBe('—');
  });

  it('formats numbers and percentages safely', () => {
    expect(formatNumberIN(null)).toBe('—');
    expect(formatNumberIN(1250)).toBe('1,250');
    expect(formatPercentage(null)).toBe('—');
    expect(formatPercentage(95)).toBe('95%');
    expect(formatPercentage(84.3)).toBe('84.3%');
  });

  it('returns em dash for empty values', () => {
    expect(formatValueOrDash('')).toBe('—');
    expect(formatValueOrDash(null)).toBe('—');
    expect(formatValueOrDash('OK')).toBe('OK');
  });

  it('generates initials and time-based greeting', () => {
    expect(getInitials('Admin Preview')).toBe('AP');
    expect(getInitials('Student')).toBe('ST');
    expect(getTimeGreeting(new Date('2026-12-27T04:00:00Z'), 'Asia/Kolkata')).toBe('Good morning');
    expect(getTimeGreeting(new Date('2026-12-27T08:00:00Z'), 'Asia/Kolkata')).toBe('Good afternoon');
    expect(getTimeGreeting(new Date('2026-12-27T14:00:00Z'), 'Asia/Kolkata')).toBe('Good evening');
  });
});
