// Pure WhatsApp Click-to-Chat phone normalisation, masking, and URL generation helpers.
// Strictly uses official https://wa.me/<international-digits>?text=<encoded-message>.
// No WhatsApp Business API, no Meta Cloud API, no automated sending.

import type { PhoneNormalizationResult, WhatsAppLinkResult } from './types';

export const WA_ME_ORIGIN = 'https://wa.me/';
export const MAX_RECOMMENDED_MESSAGE_LENGTH = 1500;
export const MAX_HARD_MESSAGE_LENGTH = 4096;

/**
 * Normalise a guardian phone number to digits-only international format (no "+", spaces, or hyphens).
 *
 * Rules:
 * - Rejects null, empty, or strings containing letters/unexpected punctuation.
 * - Accepts legitimate Indian formats: "9876543210", "09876543210", "919876543210",
 *   "+91 98765 43210", "+91-98765-43210", "(+91) 98765 43210".
 * - Preserves explicitly prefixed non-Indian international numbers (e.g. "+1 415 555 0199" -> "14155550199",
 *   "+44 7700 900077" -> "447700900077").
 * - Rejects ambiguous local numbers outside 10 digits and ITU-T E.164 bounds (8..15 digits).
 */
export function normalizePhoneNumber(
  rawPhone: string | null | undefined,
  defaultCountryCode = '91',
): PhoneNormalizationResult {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return { valid: false, normalized: null, masked: null, reason: 'Phone number is missing' };
  }

  const trimmed = rawPhone.trim();
  if (!trimmed) {
    return { valid: false, normalized: null, masked: null, reason: 'Phone number is empty' };
  }

  // Reject unexpected characters (letters, semicolons, slashes, quotes, etc.)
  if (!/^[+\d\s\-()]+$/.test(trimmed)) {
    return { valid: false, normalized: null, masked: null, reason: 'Phone number contains invalid characters' };
  }

  // "+" may only appear at the start (optionally inside leading "(+")
  const plusCount = (trimmed.match(/\+/g) ?? []).length;
  const hasLeadingPlus = trimmed.startsWith('+') || trimmed.startsWith('(+');
  if (plusCount > 1 || (plusCount === 1 && !hasLeadingPlus)) {
    return { valid: false, normalized: null, masked: null, reason: 'Invalid placement of "+" country code prefix' };
  }

  const ccDigits = defaultCountryCode.replace(/\D/g, '') || '91';
  let digits = trimmed.replace(/\D/g, '');

  if (!digits) {
    return { valid: false, normalized: null, masked: null, reason: 'Phone number has no digits' };
  }

  // Reject all-zero or obviously fake repeated single digit numbers
  if (/^0+$/.test(digits)) {
    return { valid: false, normalized: null, masked: null, reason: 'Phone number cannot be all zeros' };
  }

  if (hasLeadingPlus) {
    // Explicit international prefix — preserve the supplied country code
    if (digits.length < 8 || digits.length > 15) {
      return { valid: false, normalized: null, masked: null, reason: 'International phone number must be 8 to 15 digits' };
    }
    if (digits.startsWith('0')) {
      return { valid: false, normalized: null, masked: null, reason: 'International phone number cannot start with 0' };
    }
    // Indian +91 numbers must be exactly 12 digits with mobile prefix 6-9
    if (digits.startsWith('91') && ccDigits === '91' && digits.length !== 12) {
      return { valid: false, normalized: null, masked: null, reason: 'Indian (+91) phone number must have 10 subscriber digits' };
    }
    if (digits.startsWith('91') && digits.length === 12 && !/^[6-9]/.test(digits.slice(2))) {
      return { valid: false, normalized: null, masked: null, reason: 'Indian mobile number must start with 6, 7, 8, or 9' };
    }
    return { valid: true, normalized: digits, masked: maskPhoneNumber(digits), reason: null };
  }

  // Handle "00" international access prefix (e.g. 00919876543210 or 00447700900077)
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
    if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) {
      return { valid: false, normalized: null, masked: null, reason: 'International phone number after 00 prefix is invalid' };
    }
    return { valid: true, normalized: digits, masked: maskPhoneNumber(digits), reason: null };
  }

  // Single leading trunk zero on 11-digit Indian mobile (09876543210)
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  // Local 10-digit number -> prepend configured institute country code
  if (digits.length === 10) {
    if (ccDigits === '91' && !/^[6-9]/.test(digits)) {
      return { valid: false, normalized: null, masked: null, reason: 'Indian mobile number must start with 6, 7, 8, or 9' };
    }
    const full = `${ccDigits}${digits}`;
    return { valid: true, normalized: full, masked: maskPhoneNumber(full), reason: null };
  }

  // 12-digit Indian number starting with 91
  if (digits.length === 12 && digits.startsWith(ccDigits)) {
    if (ccDigits === '91' && !/^[6-9]/.test(digits.slice(ccDigits.length))) {
      return { valid: false, normalized: null, masked: null, reason: 'Indian mobile number must start with 6, 7, 8, or 9' };
    }
    return { valid: true, normalized: digits, masked: maskPhoneNumber(digits), reason: null };
  }

  // Reject ambiguous lengths (e.g. 9-digit, 11-digit non-0, 13+ without "+")
  return {
    valid: false,
    normalized: null,
    masked: null,
    reason: 'Phone number format is ambiguous; include country code with "+" for international numbers',
  };
}

/**
 * Mask a normalised phone number so API lists/history never leak full contact numbers.
 * Example: "919876543210" -> "******3210"
 */
export function maskPhoneNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  const tail = digits.slice(-4);
  const maskLen = Math.min(Math.max(digits.length - 4, 4), 8);
  return `${'*'.repeat(maskLen)}${tail}`;
}

/**
 * Normalize line endings and trim trailing whitespace without altering Unicode characters (Hindi/Marathi/₹).
 */
export function normalizeMessageText(message: string): string {
  return message.replace(/\r\n?/g, '\n').trim();
}

/**
 * Generate an official WhatsApp Click-to-Chat URL using single-pass UTF-8 percent encoding.
 * Never double-encodes; preserves newlines, Hindi/Marathi Unicode, ₹, &, %, and punctuation safely.
 */
export function buildWhatsAppClickToChatUrl(
  normalizedDigits: string,
  rawMessage: string,
): WhatsAppLinkResult {
  if (!/^\d{8,15}$/.test(normalizedDigits)) {
    throw new Error('Recipient phone must be 8 to 15 digits with no symbols');
  }

  const cleanMessage = normalizeMessageText(rawMessage);
  if (!cleanMessage) {
    throw new Error('Message body cannot be empty');
  }
  if (cleanMessage.length > MAX_HARD_MESSAGE_LENGTH) {
    throw new Error(`Message exceeds maximum allowed length of ${MAX_HARD_MESSAGE_LENGTH} characters`);
  }

  // Single-pass RFC 3986 percent encoding (also encodes ! ' ( ) * safely)
  const encodedMessage = encodeURIComponent(cleanMessage).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  const url = `${WA_ME_ORIGIN}${normalizedDigits}?text=${encodedMessage}`;

  return {
    url,
    recipientMasked: maskPhoneNumber(normalizedDigits) ?? '****',
    messageLength: cleanMessage.length,
    encodedLength: encodedMessage.length,
    maxRecommendedLength: MAX_RECOMMENDED_MESSAGE_LENGTH,
    exceedsRecommendedLength: cleanMessage.length > MAX_RECOMMENDED_MESSAGE_LENGTH,
  };
}

/**
 * Defensive verification that a generated URL strictly matches the official wa.me origin
 * and contains no unexpected host, script scheme, or raw newlines.
 */
export function isValidWhatsAppClickToChatUrl(url: string): boolean {
  if (!url.startsWith(WA_ME_ORIGIN)) return false;
  if (/[\r\n]/.test(url)) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'wa.me') return false;
    const phonePath = parsed.pathname.slice(1);
    if (!/^\d{8,15}$/.test(phonePath)) return false;
    if (!parsed.searchParams.has('text')) return false;
    return true;
  } catch {
    return false;
  }
}
