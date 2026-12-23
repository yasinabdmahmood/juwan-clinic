import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { TranslateService } from '@ngx-translate/core';
import { tap } from 'rxjs';

export type Lang = 'ar' | 'en';
const STORAGE_KEY = 'lang';

export function storedLanguage(): Lang {
  const v = localStorage.getItem(STORAGE_KEY);
  return v === 'en' ? 'en' : 'ar';
}

export function applyStoredLanguageToDocument(): void {
  const lang = storedLanguage();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private translate = inject(TranslateService);
  private title = inject(Title);
  readonly current: Lang = storedLanguage();

  init() {
    // The browser tab shows the clinic name in the chosen language.
    return this.translate
      .use(this.current)
      .pipe(tap(() => this.title.setTitle(this.translate.instant('app.name'))));
  }

  /** Switching reloads the page so every component and overlay flips direction cleanly. */
  switchTo(lang: Lang) {
    if (lang === this.current) return;
    localStorage.setItem(STORAGE_KEY, lang);
    location.reload();
  }

  toggle() {
    this.switchTo(this.current === 'ar' ? 'en' : 'ar');
  }
}
