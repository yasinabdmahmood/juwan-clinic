import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';

@Injectable({ providedIn: 'root' })
export class NotifyService {
  private snack = inject(MatSnackBar);
  private t = inject(TranslateService);

  success(key: string) {
    this.snack.open(this.t.instant(key), this.t.instant('common.close'), { duration: 3000, politeness: 'polite' });
  }

  error(err: unknown) {
    this.snack.open(errorText(err, this.t.instant('common.error')), this.t.instant('common.close'), {
      duration: 6000,
      politeness: 'assertive',
    });
  }
}

/** Turns a DRF error response into one readable line. */
export function errorText(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse && err.error && typeof err.error === 'object') {
    const parts: string[] = [];
    for (const [field, msg] of Object.entries(err.error)) {
      const text = Array.isArray(msg) ? msg.join(' ') : String(msg);
      parts.push(['detail', 'non_field_errors', 'items', 'services'].includes(field) ? text : `${field}: ${text}`);
    }
    if (parts.length) return parts.join(' • ');
  }
  return fallback;
}
