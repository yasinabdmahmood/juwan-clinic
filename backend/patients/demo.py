"""A handful of sample patients so the screens aren't empty in a demo.

The full demo dataset (about 50 patients, 3 months of activity) comes with
the final build step.
"""
import random
from datetime import date, datetime, time, timedelta

from django.utils import timezone

from accounts.models import Department, Role, User

from .models import Case, CaseStatus, Patient, Visit

PATIENTS = [
    ("فاطمة أحمد علي", "F", "07701234567", date(1994, 3, 12), "البنسلين", "Dermatology", "علاج حب الشباب"),
    ("زينب حسين كاظم", "F", "07801112233", date(1988, 7, 2), "", "Laser", "إزالة الشعر بالليزر - 6 جلسات"),
    ("Sara Hassan", "F", "07809998877", date(1999, 1, 25), "", "Skin care", "Hydrafacial monthly"),
    ("مريم عبد الله", "F", "07705556677", date(1991, 11, 8), "الليدوكائين", "Dermatology", "حقن البوتوكس"),
    ("علي محمد جاسم", "M", "07902223344", date(1985, 5, 19), "", "Hair", "زراعة الشعر - متابعة"),
    ("نور الهدى سالم", "F", "07713334455", date(2001, 9, 30), "", "Skin care", "تنظيف البشرة العميق"),
    ("Huda Kareem", "F", "07724445566", date(1996, 4, 14), "Latex", "Laser", "Laser skin resurfacing"),
    ("مصطفى كريم", "M", "07735556677", date(1990, 12, 3), "", "Hair", "علاج تساقط الشعر PRP"),
    ("آمنة رحيم", "F", "07746667788", date(1987, 2, 21), "", "Dermatology", "علاج التصبغات"),
    ("إيمان صباح", "F", "07757778899", date(1998, 6, 11), "", "Skin care", "فيلر الشفاه"),
]

NOTES = [
    "تمت الجلسة بنجاح، لا توجد آثار جانبية.",
    "تحسن ملحوظ مقارنة بالجلسة السابقة.",
    "Patient tolerated the session well. Next session in 3 weeks.",
    "احمرار خفيف بعد الجلسة، نُصحت بكريم مرطب.",
    "Follow-up: results stable.",
]


def create_sample_patients() -> int:
    if Patient.objects.exists():
        return 0
    rng = random.Random(7)
    depts = {d.name_en: d for d in Department.objects.all()}
    doctors = list(User.objects.filter(role=Role.DOCTOR).prefetch_related("departments"))
    admin = User.objects.filter(role=Role.ADMIN).first()
    today = timezone.localdate()

    for name, gender, phone, dob, allergies, dept_name, title in PATIENTS:
        dept = depts[dept_name]
        doc = next((d for d in doctors if dept in d.departments.all()), None)
        p = Patient.objects.create(full_name=name, gender=gender, phone=phone, birth_date=dob,
                                   allergies=allergies, created_by=admin,
                                   medical_history="لا توجد أمراض مزمنة." if rng.random() < 0.7 else "سكري من النوع الثاني.")
        start = today - timedelta(days=rng.randint(20, 90))
        n_visits = rng.randint(1, 5)
        c = Case.objects.create(patient=p, department=dept, title=title, practitioner=doc, started_on=start,
                                status=CaseStatus.COMPLETED if n_visits >= 5 else CaseStatus.OPEN, created_by=admin)
        for i in range(n_visits):
            day = start + timedelta(days=i * rng.randint(7, 18))
            if day > today:
                break
            when = timezone.make_aware(datetime.combine(day, time(rng.randint(9, 18), rng.choice([0, 30]))))
            Visit.objects.create(case=c, visit_date=when, practitioner=doc, notes=rng.choice(NOTES), created_by=admin)
    return len(PATIENTS)
