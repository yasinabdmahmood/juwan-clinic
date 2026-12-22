"""Demo patients: about 50 people with three months of cases and visits."""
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
    "المريضة راضية عن النتيجة، الجلسة القادمة بعد أسبوعين.",
    "تم شرح تعليمات العناية بعد الجلسة.",
    "Mild swelling expected for 24 hours. Advised cold compress.",
    "استجابة جيدة للعلاج.",
    "",
]

# Generated patients: first names, family names and what they come for.
FEMALE = ["رقية", "سارة", "هدى", "دعاء", "غفران", "بنين", "ضحى", "شهد", "رسل", "حوراء", "زهراء", "تبارك",
          "آيات", "مروة", "أسماء", "ريم", "ياسمين", "لمى", "سجى", "نبأ", "Lana", "Maya", "Dina", "Rania"]
MALE = ["حيدر", "مرتضى", "عباس", "يوسف", "كرار", "منتظر", "أحمد", "حسن", "Omar", "Karim"]
FAMILY = ["الجبوري", "العبيدي", "الربيعي", "التميمي", "الساعدي", "الخفاجي", "الموسوي", "الحسيني", "الدليمي",
          "الزبيدي", "الشمري", "العزاوي", "Al-Bayati", "Al-Hashimi", "Al-Rawi"]
ALLERGIES = ["", "", "", "", "", "البنسلين", "الليدوكائين", "Latex", "حساسية من العطور"]
HISTORY = ["لا توجد أمراض مزمنة.", "لا توجد أمراض مزمنة.", "لا توجد أمراض مزمنة.", "سكري من النوع الثاني.",
           "ضغط الدم مرتفع، تحت العلاج.", "قصور الغدة الدرقية.", "Polycystic ovary syndrome."]
AREAS = ["المنصور، بغداد", "الكرادة، بغداد", "زيونة، بغداد", "اليرموك، بغداد", "الأعظمية، بغداد",
         "الجادرية، بغداد", "حي الجامعة، بغداد", "Baghdad"]
# department: [(case title, typical number of sessions)]
TREATMENTS = {
    "Dermatology": [("علاج حب الشباب", 5), ("حقن البوتوكس", 2), ("علاج التصبغات", 4), ("تقشير كيميائي", 4),
                    ("Botox - forehead lines", 2)],
    "Laser": [("إزالة الشعر بالليزر - الساقين", 6), ("إزالة الشعر بالليزر - الإبطين", 6),
              ("Laser skin resurfacing", 3)],
    "Hair": [("علاج تساقط الشعر PRP", 4), ("زراعة الشعر - متابعة", 3), ("علاج تساقط الشعر", 4)],
    "Skin care": [("Hydrafacial monthly", 3), ("تنظيف البشرة العميق", 3), ("فيلر الشفاه", 1), ("هيدرافيشل", 3)],
}
FEMALE_ONLY = {"فيلر الشفاه"}
TOTAL_PATIENTS = 50
DAYS_BACK = 92


def _clinic_day(day):
    """Move a Friday (clinic closed) to Saturday."""
    return day + timedelta(days=1) if day.weekday() == 4 else day


def _add_case(rng, patient, dept, title, sessions, doctors, admin, today):
    docs = [d for d in doctors if dept in d.departments.all()]
    doc = rng.choice(docs) if docs else None
    start = _clinic_day(today - timedelta(days=rng.randint(3, DAYS_BACK)))
    case = Case.objects.create(patient=patient, department=dept, title=title, practitioner=doc,
                               started_on=start, status=CaseStatus.OPEN, created_by=admin)
    day, done = start, 0
    while done < sessions and day <= today:
        when = timezone.make_aware(datetime.combine(day, time(rng.randint(10, 19), rng.choice([0, 15, 30, 45]))))
        if when > timezone.now():
            break
        Visit.objects.create(case=case, visit_date=when, practitioner=doc, notes=rng.choice(NOTES), created_by=admin)
        done += 1
        day = _clinic_day(day + timedelta(days=rng.randint(10, 24)))
    if done >= sessions:
        case.status = CaseStatus.COMPLETED
    elif done == 0 and rng.random() < 0.3:
        case.status = CaseStatus.CANCELLED
    case.save(update_fields=["status"])
    return case


def create_sample_patients() -> int:
    if Patient.objects.exists():
        return 0
    rng = random.Random(7)
    depts = {d.name_en: d for d in Department.objects.all()}
    doctors = list(User.objects.filter(role=Role.DOCTOR).prefetch_related("departments"))
    admin = User.objects.filter(role=Role.ADMIN).first()
    today = timezone.localdate()

    # Hand-written patients first, then generated ones.
    people = [(n, g, ph, dob, al, rng.choice(HISTORY), [(dn, t)]) for n, g, ph, dob, al, dn, t in PATIENTS]
    used = {p[0] for p in people}
    while len(people) < TOTAL_PATIENTS:
        gender = "F" if rng.random() < 0.8 else "M"
        first = rng.choice(FEMALE if gender == "F" else MALE)
        latin = first.isascii()
        family = rng.choice([f for f in FAMILY if f.isascii() == latin] or FAMILY)
        name = f"{first} {family}"
        if name in used:
            continue
        used.add(name)
        dob = date(rng.randint(1975, 2006), rng.randint(1, 12), rng.randint(1, 28))
        phone = f"07{rng.choice('789')}{rng.randint(0, 9)}{rng.randint(1000000, 9999999)}"
        plans = []
        for _ in range(1 if rng.random() < 0.75 else 2):
            dn = rng.choice(list(TREATMENTS))
            title = rng.choice([t for t, _ in TREATMENTS[dn] if gender == "F" or t not in FEMALE_ONLY])
            if (dn, title) not in plans:
                plans.append((dn, title))
        people.append((name, gender, phone, dob, rng.choice(ALLERGIES), rng.choice(HISTORY), plans))

    sessions = {t: n for items in TREATMENTS.values() for t, n in items}
    for name, gender, phone, dob, allergies, history, plans in people:
        p = Patient.objects.create(full_name=name, gender=gender, phone=phone, birth_date=dob, allergies=allergies,
                                   medical_history=history, address=rng.choice(AREAS), created_by=admin)
        for dn, title in plans:
            n = sessions.get(title) or rng.randint(2, 6)
            _add_case(rng, p, depts[dn], title, n, doctors, admin, today)

    return len(people)
