export const internationalPhonePattern = /^\+[1-9]\d{7,14}$/;

export function normalizePublicPhone(value: string) {
  const digits = value.trim().replace(/[০-৯]/gu, (digit) => String(digit.charCodeAt(0) - 0x09e6)).replace(/[\s().-]/gu, "");
  if (/^01\d{9}$/.test(digits)) return `+88${digits}`;
  if (/^8801\d{9}$/.test(digits)) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  return digits;
}
