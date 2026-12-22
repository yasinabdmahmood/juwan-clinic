"""All changes to stock quantities go through here, inside a transaction,
so every change has a matching StockMovement and stock never goes below zero."""
from decimal import Decimal

from django.db import transaction
from rest_framework.exceptions import ValidationError

from finance.models import Currency, ExchangeRate, Expense, ExpenseCategory

from .models import Item, MovementKind, StockMovement, StockPurchase, VisitItem


def _fmt(q: Decimal) -> str:
    return f"{q.normalize():f}"


UNITS_AR = {"piece": "قطعة", "ml": "مل", "g": "غم", "vial": "قنينة", "syringe": "حقنة",
            "bottle": "عبوة", "box": "علبة", "pair": "زوج"}


def _short_msg(item, have, need, lang):
    if lang == "ar":
        return f"لا يكفي المخزون من {item.name_ar}: المتوفر {_fmt(have)} {UNITS_AR.get(item.unit, item.unit)}، والمطلوب {_fmt(need)}."
    return f"Not enough {item.name_en}: {_fmt(have)} {item.unit} in stock, {_fmt(need)} needed."


def _inactive_msg(item, lang):
    return f"{item.name_ar} لم تعد مستخدمة." if lang == "ar" else f"{item.name_en} is no longer in use."


@transaction.atomic
def apply_visit_items(visit, wanted: dict[int, Decimal], user, lang: str = "en") -> None:
    """Make the visit's used items equal `wanted` ({item_id: quantity}).

    Only the difference from what was already recorded is deducted or
    returned, so editing a visit is safe. Raises ValidationError, changing
    nothing, if any item doesn't have enough stock.
    """
    wanted = {int(k): Decimal(v) for k, v in wanted.items() if Decimal(v) > 0}
    existing = {vi.item_id: vi for vi in visit.items_used.all()}
    ids = set(wanted) | set(existing)
    items = {i.id: i for i in Item.objects.select_for_update().filter(id__in=ids)}

    missing = set(wanted) - set(items)
    if missing:
        raise ValidationError({"items": f"Unknown items: {sorted(missing)}"})

    deltas = {i: wanted.get(i, Decimal(0)) - (existing[i].quantity if i in existing else Decimal(0)) for i in ids}

    problems = []
    for item_id, delta in deltas.items():
        item = items[item_id]
        if delta > 0 and not item.is_active and item_id not in existing:
            problems.append(_inactive_msg(item, lang))
        elif delta > 0 and item.quantity < delta:
            problems.append(_short_msg(item, item.quantity, delta, lang))
    if problems:
        raise ValidationError({"items": problems})

    for item_id, delta in deltas.items():
        item = items[item_id]
        if delta:
            item.quantity -= delta
            item.save(update_fields=["quantity"])
            StockMovement.objects.create(
                item=item, change=-delta, balance_after=item.quantity, visit=visit, created_by=user,
                kind=MovementKind.VISIT if delta > 0 else MovementKind.RETURN,
            )
        qty = wanted.get(item_id)
        if qty is None:
            existing[item_id].delete()
        elif item_id in existing:
            if existing[item_id].quantity != qty:
                existing[item_id].quantity = qty
                existing[item_id].save(update_fields=["quantity"])
        else:
            VisitItem.objects.create(visit=visit, item=item, quantity=qty,
                                     unit_cost=item.cost_price, cost_currency=item.cost_currency)


@transaction.atomic
def record_purchase(*, item: Item, quantity, unit_cost, currency=Currency.IQD, date, supplier="",
                    expiry_date=None, user=None) -> StockPurchase:
    """Receive a delivery: add stock, update cost/expiry, and record the expense."""
    item = Item.objects.select_for_update().get(pk=item.pk)
    quantity, unit_cost = Decimal(quantity), Decimal(unit_cost)
    rate = ExchangeRate.current()
    expense = Expense.objects.create(
        date=date, category=ExpenseCategory.purchases(), department=item.department,
        amount=quantity * unit_cost, currency=currency, exchange_rate=rate,
        description=f"{item.name_en} / {item.name_ar} × {_fmt(quantity)}" + (f" — {supplier}" if supplier else ""),
        created_by=user,
    )
    purchase = StockPurchase.objects.create(
        item=item, quantity=quantity, unit_cost=unit_cost, currency=currency, supplier=supplier,
        date=date, expiry_date=expiry_date, expense=expense, created_by=user,
    )
    item.quantity += quantity
    item.cost_price, item.cost_currency = unit_cost, currency
    fields = ["quantity", "cost_price", "cost_currency"]
    if expiry_date:
        item.expiry_date = expiry_date
        fields.append("expiry_date")
    item.save(update_fields=fields)
    StockMovement.objects.create(item=item, change=quantity, balance_after=item.quantity, purchase=purchase,
                                 kind=MovementKind.PURCHASE, created_by=user)
    return purchase


@transaction.atomic
def adjust_stock(*, item: Item, new_quantity, note: str, user=None) -> StockMovement:
    """Correct the count after a stock-take (breakage, expiry, miscount)."""
    item = Item.objects.select_for_update().get(pk=item.pk)
    new_quantity = Decimal(new_quantity)
    if new_quantity < 0:
        raise ValidationError({"new_quantity": "Stock can't be negative."})
    change = new_quantity - item.quantity
    item.quantity = new_quantity
    item.save(update_fields=["quantity"])
    return StockMovement.objects.create(item=item, change=change, balance_after=new_quantity, note=note,
                                        kind=MovementKind.ADJUSTMENT, created_by=user)
