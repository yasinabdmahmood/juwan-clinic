import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth.service';
import { LanguageService } from '../../core/language.service';
import { Role } from '../../core/models';
import { GROUPS, HELP, HelpBlock, HelpSection } from './help-content';

/** A piece of text, bold or not, from the guide's **bold** markers. */
interface Part {
  t: string;
  b: boolean;
}

interface Block {
  k: HelpBlock['k'];
  parts?: Part[];
  items?: Part[][];
}

interface Section {
  id: string;
  icon: string;
  group: HelpSection['group'];
  title: string;
  roles?: Role[];
  blocks: Block[];
  haystack: string;
}

const ROLES: Role[] = ['admin', 'manager', 'doctor', 'receptionist', 'accountant', 'inventory'];

function parts(text: string): Part[] {
  return text
    .split('**')
    .map((t, i) => ({ t, b: i % 2 === 1 }))
    .filter((p) => p.t);
}

/** Loose matching for search: case, Arabic letter variants, diacritics and digits. */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\*\*/g, '');
}

@Component({
  selector: 'app-help',
  imports: [
    FormsModule,
    NgTemplateOutlet,
    RouterLink,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
  ],
  templateUrl: './help.html',
  styleUrl: './help.scss',
})
export class Help {
  protected auth = inject(AuthService);
  protected lang = inject(LanguageService);
  protected readonly roles = ROLES;

  protected query = signal('');
  protected role = signal<Role | 'all'>(this.auth.user()?.role ?? 'all');

  /** The guide in the current language, prepared once. */
  private readonly sections: Section[] = HELP.map((s) => {
    const l = this.lang.current;
    const blocks: Block[] = s.blocks.map((b) =>
      b.k === 'steps' || b.k === 'list'
        ? { k: b.k, items: b[l].map(parts) }
        : { k: b.k, parts: parts(b[l] as string) },
    );
    const texts = s.blocks.flatMap((b) => (Array.isArray(b[l]) ? (b[l] as string[]) : [b[l] as string]));
    return {
      id: s.id,
      icon: s.icon,
      group: s.group,
      title: s.title[l],
      roles: s.roles,
      blocks,
      haystack: normalize([s.title[l], ...texts].join(' ')),
    };
  });

  protected visible = computed(() => {
    const role = this.role();
    const words = normalize(this.query().trim()).split(/\s+/).filter(Boolean);
    return this.sections.filter(
      (s) =>
        (role === 'all' || !s.roles || s.roles.includes(role)) &&
        words.every((w) => s.haystack.includes(w)),
    );
  });

  /** The contents list, grouped like the guide. */
  protected toc = computed(() => {
    const groups: { title: string; items: Section[] }[] = [];
    for (const s of this.visible()) {
      const title = GROUPS[s.group][this.lang.current];
      let g = groups.find((x) => x.title === title);
      if (!g) groups.push((g = { title, items: [] }));
      g.items.push(s);
    }
    return groups;
  });

  protected groupTitle(s: Section): string {
    return GROUPS[s.group][this.lang.current];
  }

  /** Show a group heading before the first visible section of each group. */
  protected startsGroup(i: number): boolean {
    const v = this.visible();
    return i === 0 || v[i - 1].group !== v[i].group;
  }

  protected go(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    history.replaceState(null, '', `#${id}`);
  }

  protected print() {
    window.print();
  }
}
