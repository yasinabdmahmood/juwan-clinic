from django.contrib import admin

from .models import Item, StockMovement, StockPurchase

admin.site.register(Item)
admin.site.register(StockPurchase)
admin.site.register(StockMovement)
