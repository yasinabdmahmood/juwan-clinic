import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../core/language.service';
import { Department } from '../core/models';

/** Shows a department's name in the current UI language. */
@Pipe({ name: 'deptName' })
export class DeptNamePipe implements PipeTransform {
  private lang = inject(LanguageService);

  transform(d: Department | null | undefined): string {
    if (!d) return '';
    return this.lang.current === 'ar' ? d.name_ar : d.name_en;
  }
}
