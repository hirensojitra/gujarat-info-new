import { TRACK_CONTACT_STATUSES, TrackContact, TrackContactStatus } from 'src/app/common/services/track.service';

/** "+919876543210" as "+91 98765 43210"; other numbers as they are. */
export function formatMobile(mobile: string | null | undefined): string {
  const m = String(mobile || '');
  const india = /^\+91(\d{5})(\d{5})$/.exec(m);
  return india ? `+91 ${india[1]} ${india[2]}` : m;
}

export function telLink(mobile: string): string {
  return 'tel:' + mobile.replace(/[^\d+]/g, '');
}

/** A WhatsApp chat with this number, with the message typed in. */
export function whatsappLink(mobile: string, text?: string): string {
  const digits = mobile.replace(/\D/g, '');
  return `https://wa.me/${digits}` + (text ? `?text=${encodeURIComponent(text)}` : '');
}

export function statusLabel(code: TrackContactStatus | string): string {
  return TRACK_CONTACT_STATUSES.find((s) => s.code === code)?.label || code;
}

/** Bootstrap colours for a status badge. */
export function statusClass(code: TrackContactStatus | string): string {
  switch (code) {
    case 'contacted': return 'bg-info-subtle text-info-emphasis border-info-subtle';
    case 'interested': return 'bg-warning-subtle text-warning-emphasis border-warning-subtle';
    case 'supporter': return 'bg-success-subtle text-success-emphasis border-success-subtle';
    case 'not_interested': return 'bg-secondary-subtle text-secondary-emphasis border-secondary-subtle';
    default: return 'bg-primary-subtle text-primary-emphasis border-primary-subtle';
  }
}

const TEMPLATE_KEY = 'track.whatsappTemplate';
export const DEFAULT_WHATSAPP_TEMPLATE = 'નમસ્તે {name}, PostNew પર પોસ્ટર બનાવવા બદલ આભાર.';

/** The WhatsApp message this browser uses; {name}, {village} and {poster} are filled in. */
export function whatsappTemplate(): string {
  try {
    return localStorage.getItem(TEMPLATE_KEY) || DEFAULT_WHATSAPP_TEMPLATE;
  } catch {
    return DEFAULT_WHATSAPP_TEMPLATE;
  }
}

export function saveWhatsappTemplate(text: string): void {
  try {
    if (text.trim() && text.trim() !== DEFAULT_WHATSAPP_TEMPLATE) localStorage.setItem(TEMPLATE_KEY, text);
    else localStorage.removeItem(TEMPLATE_KEY);
  } catch {}
}

export function fillTemplate(template: string, contact: Pick<TrackContact, 'name' | 'village'>, poster?: string | null): string {
  return template
    .replace(/\{name\}/g, contact.name || '')
    .replace(/\{village\}/g, contact.village || '')
    .replace(/\{poster\}/g, poster || '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ ([,.!?])/g, '$1')
    .trim();
}

/** "2026-12-24" for a date input, in the browser's own day. */
export function dateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A date input's day as a time on that day (10 am, local), for the server. */
export function followUpFromDateInput(day: string): string {
  if (!day) return '';
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 10, 0, 0).toISOString();
}

/** Today plus some days, for a date input. */
export function daysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dateInputValue(d.toISOString());
}

/** True when a follow-up is today or earlier. */
export function isDue(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return new Date(iso).getTime() <= end.getTime();
}
