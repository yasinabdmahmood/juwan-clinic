import { Injectable, inject } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslateService } from '@ngx-translate/core';

@Injectable()
export class TranslatedPaginatorIntl extends MatPaginatorIntl {
  private t = inject(TranslateService);

  constructor() {
    super();
    this.t.onLangChange.subscribe(() => this.setLabels());
    this.setLabels();
  }

  private setLabels() {
    this.itemsPerPageLabel = this.t.instant('paginator.perPage');
    this.nextPageLabel = this.t.instant('paginator.next');
    this.previousPageLabel = this.t.instant('paginator.previous');
    this.firstPageLabel = this.t.instant('paginator.first');
    this.lastPageLabel = this.t.instant('paginator.last');
    this.getRangeLabel = (page, size, length) => {
      if (length === 0) return this.t.instant('paginator.empty');
      const start = page * size + 1;
      const end = Math.min((page + 1) * size, length);
      return this.t.instant('paginator.range', { start, end, length });
    };
    this.changes.next();
  }
}
