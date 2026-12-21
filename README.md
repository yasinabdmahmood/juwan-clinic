# Juwan Clinic (prototype)

A beauty clinic management system: staff roles, departments, patients, appointments,
inventory and finance. This is a **demo prototype**; a professional rebuild follows
once the customer approves.

- Backend: Django 6.1 + Django REST Framework, JWT login, SQLite
- Frontend: Angular 22 + Angular Material (Bootstrap grid/spacing via Sass), Arabic (RTL) and English

## Run it

Needs Python 3.12+ and Node.js 22+.

```
python run.py
```

Then open http://localhost:4200. Demo logins (password `demo1234`):
`admin`, `manager`, `doctor`, `reception`, `accountant`, `inventory`.

## Who sees what

| Role | Departments |
|---|---|
| Admin, Manager, Accountant, Receptionist | All departments |
| Doctor / Practitioner, Inventory keeper | Only the departments assigned to them |

Only the Admin manages staff accounts and departments.

## Tests

```
cd backend
.venv/bin/python manage.py test        # Windows: .venv\Scripts\python manage.py test
```

## Build plan

1. Login, roles, departments, Arabic/English ✅
2. Patients, cases, visits and search
3. Appointment calendar
4. Service catalog and inventory with automatic deduction
5. Finance, receipts and reports
6. Demo data and polish

See `docs/decisions.md` for the agreed design decisions.
