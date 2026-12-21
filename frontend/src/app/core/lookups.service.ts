import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { shareReplay } from 'rxjs';
import { ApiService } from './api.service';
import { Department, Practitioner } from './models';

/** Departments and practitioners the current user can see, loaded once per page load. */
@Injectable({ providedIn: 'root' })
export class LookupsService {
  private api = inject(ApiService);

  readonly departments = toSignal(this.api.departments({ is_active: true }).pipe(shareReplay(1)), {
    initialValue: [] as Department[],
  });
  readonly practitioners = toSignal(this.api.practitioners().pipe(shareReplay(1)), {
    initialValue: [] as Practitioner[],
  });

  department(id: number | null | undefined): Department | undefined {
    return this.departments().find((d) => d.id === id);
  }
}
