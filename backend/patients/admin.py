from django.contrib import admin

from .models import Case, Patient, Visit

admin.site.register(Patient)
admin.site.register(Case)
admin.site.register(Visit)
