import { Pipe, PipeTransform } from '@angular/core';
import { storedLanguage } from '../core/language.service';

/** Locale used for dates: Arabic or English, always with Western digits (matches phone numbers). */
export function dateLocale(): string {
  return storedLanguage() === 'ar' ? 'ar-IQ-u-nu-latn' : 'en-GB';
}

/** Local calendar date as YYYY-MM-DD (what the API expects). */
export function toIsoDate(d: Date | null | undefined): string | null {
  if (!d) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local date + "HH:mm" as a naive ISO datetime; the server reads it in clinic time. */
export function toIsoDateTime(d: Date, time: string): string {
  return `${toIsoDate(d)}T${time || '00:00'}:00`;
}

export function timeOf(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** {{ value | appDate }}, {{ value | appDate: 'datetime' }} or {{ value | appDate: 'time' }} (24-hour) */
@Pipe({ name: 'appDate' })
export class AppDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined, kind: 'date' | 'datetime' | 'time' = 'date'): string {
    if (!value) return '—';
    const d = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00') : new Date(value);
    const opts: Intl.DateTimeFormatOptions =
      kind === 'time'
        ? { hour: '2-digit', minute: '2-digit', hour12: false }
        : kind === 'datetime'
        ? { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }
        : { year: 'numeric', month: 'short', day: 'numeric' };
    return new Intl.DateTimeFormat(dateLocale(), opts).format(d);
  }
}
