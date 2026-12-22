from django.contrib import admin

from .models import ExchangeRate, Expense, ExpenseCategory

admin.site.register(ExchangeRate)
admin.site.register(ExpenseCategory)
admin.site.register(Expense)
