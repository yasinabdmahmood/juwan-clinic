# Juwan Clinic (prototype)

A beauty clinic management system: staff roles, departments, patients, appointments,
services and inventory, bills, expenses and reports, in Arabic and English. This is a
**demo prototype**; a professional rebuild follows once the customer approves.

- Backend: Django 6.1 + Django REST Framework, JWT login, SQLite
- Frontend: Angular 22 + Angular Material (Bootstrap grid/spacing via Sass), Chart.js, Arabic (RTL) and English

## Run it

Needs Python 3.12+ and Node.js 22+. On Windows, if `python --version` shows 3.11, use `py -3.13`.

```
python run.py                 # start (first run installs everything)
python run.py --reset-demo    # wipe the database and rebuild fresh demo data
```

Then open http://localhost:4200. Press Ctrl+C to stop.

Run `--reset-demo` shortly before showing the app, so "today" in the demo data
(today's appointments, this morning's visits and payments) matches the real date.

## Demo logins (password `demo1234`)

| Login | Name | Role | Departments |
|---|---|---|---|
| `admin` | Sara Admin | Admin | All |
| `manager` | Omar Hassan | Manager | All |
| `doctor` | Layla Kareem | Doctor | Dermatology, Laser |
| `doctor2` | Rana Jassim | Doctor | Hair, Skin care |
| `doctor3` | Hiba Salman | Doctor | Laser, Skin care |
| `doctor4` | Mustafa Adel | Doctor | Dermatology, Hair |
| `reception` | Noor Ali | Receptionist | All |
| `accountant` | Ahmed Saleh | Accountant | All |
| `inventory` | Zainab Mahdi | Inventory keeper | Skin care |

The demo data has 50 patients, about 160 visits over the last three months with services,
stock used, bills and payments (some still owed), two weeks of appointments around today,
14 stock items (some low or close to expiry), 14 services and monthly expenses.

## Who sees what

| Screen | Admin | Manager | Doctor | Reception | Accountant | Inventory |
|---|---|---|---|---|---|---|
| Dashboard | ✓ | ✓ | ✓ (own day) | ✓ | ✓ | ✓ (stock) |
| Appointments | ✓ | ✓ | ✓ | ✓ | | |
| Patients, cases, visits | ✓ | ✓ | ✓ (own departments) | ✓ | read only | |
| Bills and payments | ✓ | ✓ | | ✓ | ✓ | |
| Expenses, reports | ✓ | ✓ | | | ✓ | |
| Inventory | ✓ | ✓ | view | view | view | ✓ (own departments) |
| Services and prices | edit | edit | view | view | view | view |
| Staff accounts, departments | ✓ | | | | | |

## User guide

The app has a built-in user guide at <http://localhost:4200/help>, in Arabic and English. It opens without signing in (there is a link on the sign-in page) and from **Help** in the app menu. It covers every screen and role, with a quick "your day" guide per role, a role filter, search, FAQ and glossary, and it prints cleanly.

The text lives in `frontend/src/app/features/help/help-content.ts`. When a screen changes, update its section there in both languages.

## Suggested demo walkthrough (about 10 minutes)

1. **Reception** (`reception`, Arabic): the dashboard shows today's appointments and what's owed.
   Open *Appointments*, book a patient by dragging on an empty slot, then open one of today's bookings
   and *check in* to turn it into a visit.
2. **Doctor** (`doctor`, English): the dashboard shows only Layla's day and her departments' patients.
   Open a patient, add a visit, pick *Botox injection*: the items fill in by themselves. Try a quantity
   larger than the stock to see the save blocked.
3. **Reception** again: *Bills & payments*, open the new bill, give a 10% discount, take part of the
   payment in dollars, then print the receipt (A4 or 80 mm).
4. **Inventory** (`inventory`): low-stock and expiry alerts; receive a delivery (it is recorded as an expense).
5. **Accountant** (`accountant`): *Reports* for the last three months, switch department, export to Excel;
   change the dollar rate.
6. **Admin** (`admin`): add a staff account, edit a service price and its default items.

Use the language button at the top to switch between Arabic and English at any point.

## Tests

```
cd backend
.venv/bin/python manage.py test        # Windows: .venv\Scripts\python manage.py test
```

Tests cover the risky parts: department access rules, stock deduction and returns,
money totals and dollar conversion, and what each role can reach.

## On a server

`run.py` is for a laptop only. A server runs Django with gunicorn
(`deploy/juwan-clinic.service`) and serves the built frontend
(`npm run build`, output in `frontend/dist/frontend/browser`) from a web server that
passes `/api`, `/admin` and `/static` on. Settings come from environment variables, listed in
`deploy/clinic.env.example`. Set `DEMO_PASSWORD` before the first `setup_demo`, because
the default password above is public.

## Known prototype limits

These are expected to be addressed in the professional rebuild:

- SQLite and the Django development server; single branch; no backups.
- The browser and the clinic should be in the same time zone (Asia/Baghdad).
- No audit log, no full-text search, no SMS/WhatsApp reminders, no data import.
- Accessibility covers the WCAG 2.2 AA basics; a full audit comes later.

See `docs/decisions.md` for the agreed design decisions.
