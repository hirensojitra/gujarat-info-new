/** Same rule as the server: an Indian mobile (10 digits from 6–9), or + and 8–15 digits. */
export function isMobileNumber(value: string): boolean {
  const typed = value.trim();
  if (!/^[\d\s+()-]+$/.test(typed)) return false;
  let d = typed.replace(/\D/g, '');
  if (d.startsWith('0091')) d = d.slice(4);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) || (typed.startsWith('+') && d.length >= 8 && d.length <= 15);
}
