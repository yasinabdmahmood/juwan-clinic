import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { FullCalendarComponent, FullCalendarModule } from '@fullcalendar/angular';
import {
  CalendarOptions,
  DateSelectArg,
  EventChangeArg,
  EventClickArg,
  EventInput,
} from '@fullcalendar/core';
import arLocale from '@fullcalendar/core/locales/ar';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LanguageService } from '../../core/language.service';
import { LookupsService } from '../../core/lookups.service';
import { Appointment } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { AppointmentDetailsDialog } from './appointment-details-dialog';
import { AppointmentDialog, AppointmentDialogData } from './appointment-dialog';

const STATUS_CLASS: Record<Appointment['status'], string> = {
  booked: 'appt-booked',
  arrived: 'appt-arrived',
  cancelled: 'appt-cancelled',
  no_show: 'appt-no-show',
};

@Component({
  selector: 'app-calendar',
  imports: [
    FormsModule,
    FullCalendarModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatSelectModule,
    MatSlideToggleModule,
    TranslatePipe,
    DeptNamePipe,
  ],
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
})
export class Calendar {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);
  private lang = inject(LanguageService);
  private me = inject(AuthService).user();
  protected lookups = inject(LookupsService);

  private calendar = viewChild(FullCalendarComponent);

  // Doctors start on their own schedule; everyone else sees all practitioners.
  protected practitioner = signal<number | null>(this.me?.role === 'doctor' ? this.me.id : null);
  protected department = signal<number | null>(null);
  protected showCancelled = signal(false);

  protected practitionerOptions = computed(() =>
    this.lookups
      .practitioners()
      .filter((p) => !this.department() || p.department_ids.includes(this.department()!)),
  );

  protected options: CalendarOptions = {
    plugins: [timeGridPlugin, dayGridPlugin, interactionPlugin],
    initialView: 'timeGridWeek',
    locale: this.lang.current === 'ar' ? arLocale : 'en-gb',
    direction: this.lang.current === 'ar' ? 'rtl' : 'ltr',
    firstDay: 6, // Saturday, as in Iraq
    headerToolbar: { start: 'prev,next today', center: 'title', end: 'timeGridDay,timeGridWeek,dayGridMonth' },
    buttonText: this.lang.current === 'ar' ? undefined : { today: 'Today', day: 'Day', week: 'Week', month: 'Month' },
    slotMinTime: '08:00:00',
    slotMaxTime: '22:00:00',
    slotDuration: '00:15:00',
    slotLabelInterval: '01:00',
    scrollTime: '09:00:00',
    allDaySlot: false,
    nowIndicator: true,
    height: 'auto',
    expandRows: true,
    selectable: true,
    selectMirror: true,
    editable: true,
    eventDurationEditable: true,
    eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
    slotLabelFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
    dayMaxEvents: 4,
    events: (info, success, failure) => {
      firstValueFrom(
        this.api.appointments({
          start: info.startStr,
          end: info.endStr,
          practitioner: this.practitioner(),
          department: this.department(),
        }),
      )
        .then((list) => success(list.filter((a) => this.showCancelled() || this.isActive(a)).map((a) => this.toEvent(a))))
        .catch((e) => {
          this.notify.error(e);
          failure(e);
        });
    },
    select: (arg) => this.onSelect(arg),
    eventClick: (arg) => this.onEventClick(arg),
    eventDrop: (arg) => this.onEventChange(arg),
    eventResize: (arg) => this.onEventChange(arg),
    eventAllow: (_span, event) => event?.extendedProps['appointment']?.status === 'booked',
  };

  constructor() {
    // Re-fetch whenever a filter changes.
    effect(() => {
      this.practitioner();
      this.department();
      this.showCancelled();
      this.refetch();
    });
  }

  private isActive(a: Appointment) {
    return a.status === 'booked' || a.status === 'arrived';
  }

  private toEvent(a: Appointment): EventInput {
    const showWho = !this.practitioner();
    return {
      id: String(a.id),
      // Short slots only fit one line: patient, then the doctor's first name.
      title: showWho ? `${a.patient_name} · ${a.practitioner_name.split(" ")[0]}` : a.patient_name,
      start: a.start,
      end: a.end,
      classNames: [STATUS_CLASS[a.status]],
      editable: a.status === 'booked',
      extendedProps: { appointment: a },
    };
  }

  protected refetch() {
    // getApi() is null until the calendar has rendered; its first render fetches anyway.
    this.calendar()?.getApi()?.refetchEvents();
  }

  protected newAppointment(data: Partial<AppointmentDialogData> = {}) {
    this.dialog
      .open(AppointmentDialog, {
        data: { practitioner: this.practitioner(), department: this.department(), ...data },
        width: '640px',
        maxWidth: '95vw',
      })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) {
          this.notify.success('calendar.booked');
          this.refetch();
        }
      });
  }

  private onSelect(arg: DateSelectArg) {
    arg.view.calendar.unselect();
    // In month view a click selects whole days; default to 10:00 for 30 minutes.
    const start = arg.allDay ? new Date(arg.start.getFullYear(), arg.start.getMonth(), arg.start.getDate(), 10) : arg.start;
    const minutes = arg.allDay ? 30 : Math.max(15, (arg.end.getTime() - arg.start.getTime()) / 60000);
    this.newAppointment({ start, minutes });
  }

  private onEventClick(arg: EventClickArg) {
    const appt = arg.event.extendedProps['appointment'] as Appointment;
    this.dialog
      .open(AppointmentDetailsDialog, { data: appt, width: '560px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((result) => {
        if (result === 'edit') {
          this.dialog
            .open(AppointmentDialog, { data: { appointment: appt }, width: '640px', maxWidth: '95vw' })
            .afterClosed()
            .subscribe((saved) => saved && (this.notify.success('common.saved'), this.refetch()));
        } else if (result) {
          this.refetch();
        }
      });
  }

  /** Drag to move or resize: save the new time, or snap back if the slot is taken. */
  private onEventChange(arg: EventChangeArg) {
    const appt = arg.event.extendedProps['appointment'] as Appointment;
    this.api
      .updateAppointment(appt.id, { start: arg.event.start!.toISOString(), end: arg.event.end!.toISOString() })
      .subscribe({
        next: (updated) => {
          arg.event.setExtendedProp('appointment', updated);
          this.notify.success('calendar.moved');
        },
        error: (e: HttpErrorResponse) => {
          arg.revert();
          this.notify.error(e);
        },
      });
  }

}
