from django.contrib import admin

from .models import ExchangeRate, Expense, ExpenseCategory, Invoice, Payment

admin.site.register(ExchangeRate)
admin.site.register(ExpenseCategory)
admin.site.register(Expense)
admin.site.register(Invoice)
admin.site.register(Payment)
