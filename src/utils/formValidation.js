/**
 * Shared real-time validation helpers aligned with EvaTrack Laravel FormRequest rules.
 * Ensures consistent required-field, email, phone, date, and numeric checks across all forms.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Accepts PH mobile (09XXXXXXXXX, +639XXXXXXXXX, 639XXXXXXXXX) or standard 10–15 digit phone with optional formatting
export function normalizePhoneDigits(value) {
  return String(value ?? '').replace(/[\s\-().]/g, '');
}

export function isValidEmail(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return false;
  return trimmed.length <= 255 && EMAIL_REGEX.test(trimmed);
}

export function validateOptionalEmail(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  return isValidEmail(trimmed) ? null : 'Enter a valid email address (e.g. name@example.com).';
}

export function isValidPhoneNumber(value) {
  const cleaned = normalizePhoneDigits(value);
  if (!cleaned) return false;
  // PH mobile: 09XXXXXXXXX (11 digits) or +639XXXXXXXXX / 639XXXXXXXXX
  if (/^(09\d{9}|\+?639\d{9})$/.test(cleaned)) return true;
  // General landline/international: optional leading +, 7 to 15 digits
  return /^\+?\d{10,15}$/.test(cleaned);
}

export function validateOptionalPhone(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  return isValidPhoneNumber(trimmed)
    ? null
    : 'Enter a valid contact number (e.g. 09171234567 or +639171234567).';
}

export function validateRequiredText(value, label, { min = 1, max = 255 } = {}) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < min) return `${label} must be at least ${min} characters.`;
  if (trimmed.length > max) return `${label} must not exceed ${max} characters.`;
  return null;
}

export function validatePositiveInteger(value, label, { min = 1, max = 100000 } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return `${label} is required.`;
  if (!/^\d+$/.test(raw)) return `${label} must be a whole number.`;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < min) return `${label} must be at least ${min}.`;
  if (num > max) return `${label} must not exceed ${max.toLocaleString()}.`;
  return null;
}

export function validateBirthDate(value, { required = true } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return required ? 'Birth date is required.' : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return 'Enter a valid date (YYYY-MM-DD).';
  const parsed = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Enter a valid birth date.';
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (parsed > today) return 'Birth date cannot be in the future.';
  if (parsed.getFullYear() < 1900) return 'Birth date must be after 1900.';
  return null;
}

export function validateFutureDateTime(value, label, { required = true, afterValue = null } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return required ? `${label} is required.` : null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return `Enter a valid ${label.toLowerCase()}.`;
  const now = new Date();
  if (parsed <= now) return `${label} must be in the future.`;
  if (afterValue) {
    const afterDate = new Date(afterValue);
    if (!Number.isNaN(afterDate.getTime()) && parsed <= afterDate) {
      return `${label} must be after the scheduled start time.`;
    }
  }
  return null;
}

export function hasErrors(errorMap) {
  return Object.values(errorMap).some(Boolean);
}
