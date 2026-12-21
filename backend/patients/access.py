from django.db.models import Q

from accounts.models import Role

from .models import Case, Patient, Visit

# Who may open patient records at all. Inventory keepers have no access.
PATIENT_READ_ROLES = {Role.ADMIN, Role.MANAGER, Role.DOCTOR, Role.RECEPTIONIST, Role.ACCOUNTANT}
# Who may create or change patients, cases and visits.
CLINICAL_WRITE_ROLES = {Role.ADMIN, Role.MANAGER, Role.DOCTOR, Role.RECEPTIONIST}


def visible_patients(user):
    ids = user.visible_department_ids()
    qs = Patient.objects.all()
    if ids is None:
        return qs
    # A patient shows up in a department once they have a case there.
    # Staff also keep seeing patients they registered themselves, so a
    # doctor can register someone and then open their first case.
    return qs.filter(Q(cases__department__in=ids) | Q(created_by=user)).distinct()


def visible_cases(user):
    ids = user.visible_department_ids()
    qs = Case.objects.all()
    return qs if ids is None else qs.filter(department__in=ids)


def visible_visits(user):
    ids = user.visible_department_ids()
    qs = Visit.objects.all()
    return qs if ids is None else qs.filter(case__department__in=ids)
