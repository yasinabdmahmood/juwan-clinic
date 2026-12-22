from django.db import migrations

CATEGORIES = [
    ("purchases", "Purchases", "المشتريات"),
    ("salaries", "Salaries", "الرواتب"),
    ("rent", "Rent", "الإيجار"),
    ("utilities", "Utilities", "الخدمات (كهرباء وماء وإنترنت)"),
    ("maintenance", "Maintenance", "الصيانة"),
    ("marketing", "Marketing", "التسويق"),
    ("other", "Other", "أخرى"),
]


def forwards(apps, schema_editor):
    ExpenseCategory = apps.get_model("finance", "ExpenseCategory")
    for code, en, ar in CATEGORIES:
        if not ExpenseCategory.objects.filter(code=code).exists():
            ExpenseCategory.objects.get_or_create(name_en=en, defaults={"name_ar": ar, "code": code})


class Migration(migrations.Migration):
    dependencies = [("finance", "0003_create_invoices_for_existing_visits")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
