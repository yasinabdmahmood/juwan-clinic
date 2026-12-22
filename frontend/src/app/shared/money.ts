import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { storedLanguage } from '../core/language.service';
import { dateLocale } from './dates';

/** 75000 'IQD' -> "75,000 IQD" (or the Arabic short form); 3.5 'USD' -> "$3.50". */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  private t = inject(TranslateService);

  transform(value: string | number | null | undefined, currency: string = 'IQD'): string {
    if (value === null || value === undefined || value === '') return '—';
    const digits = currency === 'USD' ? 2 : 0;
    const text = new Intl.NumberFormat(dateLocale(), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(Number(value));
    return currency === 'USD' ? `$${text}` : `${text} ${this.t.instant('currency.IQDShort')}`;
  }
}

/** "10.00" -> "10", "2.50" -> "2.5" */
@Pipe({ name: 'qty' })
export class QtyPipe implements PipeTransform {
  transform(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') return '—';
    return String(Number(value));
  }
}

/** Item or service name in the current UI language. */
@Pipe({ name: 'localName' })
export class LocalNamePipe implements PipeTransform {
  transform(v: { name_en?: string; name_ar?: string } | null | undefined): string {
    if (!v) return '';
    return (storedLanguage() === 'ar' ? v.name_ar : v.name_en) || v.name_en || v.name_ar || '';
  }
}
