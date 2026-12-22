import { Component, computed, input } from '@angular/core';
import { MoneyPipe } from '../../shared/money';

export interface BarRow {
  label: string;
  value: number;
  note?: string;
}

/** A ranked list with one-colour bars: it reads as a chart and is a table for screen readers. */
@Component({
  selector: 'app-bar-list',
  imports: [MoneyPipe],
  template: `
    @if (rows().length) {
      <table class="bars" [attr.aria-label]="caption()">
        <tbody>
          @for (r of shown(); track r.label) {
            <tr>
              <th scope="row" class="label">
                <bdi>{{ r.label }}</bdi>
                @if (r.note) {
                  <span class="note">{{ r.note }}</span>
                }
              </th>
              <td class="bar-cell" aria-hidden="true">
                <span class="bar" [style.width.%]="(r.value / max()) * 100"></span>
              </td>
              <td class="value">{{ r.value | money }}</td>
            </tr>
          }
        </tbody>
      </table>
    } @else {
      <p class="empty">{{ empty() }}</p>
    }
  `,
  styles: `
    .bars { width: 100%; border-collapse: collapse; }
    th, td { padding: 6px 4px; vertical-align: middle; }
    .label { text-align: start; font-weight: 400; width: 38%; }
    .note { display: block; font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant); }
    .bar-cell { width: 42%; }
    .bar { display: block; height: 12px; min-width: 2px; border-radius: 0 4px 4px 0; background: var(--bar-color, #257de0); }
    :host-context([dir='rtl']) .bar { border-radius: 4px 0 0 4px; }
    .value { text-align: end; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .empty { color: var(--mat-sys-on-surface-variant); margin: 8px 0; }
  `,
})
export class BarList {
  readonly rows = input.required<BarRow[]>();
  readonly caption = input('');
  readonly empty = input('—');
  readonly limit = input(10);
  protected shown = computed(() => this.rows().slice(0, this.limit()));
  protected max = computed(() => Math.max(1, ...this.rows().map((r) => r.value)));
}
