# Beauty clinic prototype: engineering decisions

Decided by Yaseen on 2026-12-21. Fixed by the task list: Django backend, Angular frontend, SQLite, Sass.

## Setup
1. **Language:** Arabic and English with a switch, right-to-left supported from the start.
2. **Currency:** Iraqi dinar and US dollar. Reports convert everything to dinar. The admin sets the current dollar rate, and each entry keeps the rate it was recorded with.
3. **Demo data:** a seed script with realistic fake data (about 50 patients, 3 months of activity, Arabic and English names).
4. **Demo runs on:** Yaseen's laptop with one command for now. A hosted link comes later.
5. **Code:** one new private GitHub repo under yasinabdmahmood, with `backend/` and `frontend/` folders.

## Architecture
6. **API:** Django REST Framework.
7. **Versions:** latest stable Django (6.1) and latest stable Angular.
8. **UI:** Angular Material for all components. Bootstrap (through Sass) is used only for grid and spacing utilities. Charts use Chart.js through ng2-charts.
9. **Login:** JWT tokens (djangorestframework-simplejwt).

## Roles and departments
10. **Roles (fixed in code):** Admin, Manager, Doctor/Practitioner, Receptionist, Accountant, Inventory keeper.
11. **Accounts:** each user has one role and can work in several departments. The admin creates accounts and resets passwords. No self sign-up and no email reset.
12. **Department access:** staff see only their own departments' data. Admin, Manager, Accountant and Receptionist see all departments. Doctors and Inventory keepers see only their own. A patient appears in a department once they have a case there. Departments are editable (examples: Dermatology, Laser, Hair, Skin care).
13. **Branches:** a single branch.

## Patients
14. **Structure:** Patient → Case (a treatment course in one department) → Visit (date, practitioner, services, notes, items used, payment).
15. **Photos:** no before/after photos.
16. **Medical info:** free-text allergies and medical history notes.
17. **Search:** one search box (name, phone, file number, case title) plus filters (department, date range, practitioner, service). Arabic letter variants match each other (أ/ا/إ, ة/ه, ى/ي). No full-text search.
18. **Appointments:** a FullCalendar week, day and month view (free edition) with drag-and-drop, filtered by practitioner. Double bookings are blocked. An appointment turns into a visit when the patient arrives.

## Inventory
19. **Items:** one unit per item, a low-stock alert level and an optional expiry date. No batch tracking and no unit conversion.
20. **Service catalog:** each service has a price and default items. Those items fill in on the visit, staff can edit them, and they are deducted from stock when the visit is saved.
21. **Not enough stock:** saving is blocked with a clear message. Editing or deleting a visit returns its items to stock. Every stock movement is logged.
22. **Adding stock:** automatically creates a purchase expense (in dinar or dollars, at cost price).

## Finance
23. **Payments:** each visit gets an invoice from its service prices. Partial and unpaid invoices are tracked, along with patient balances. Discounts can be an amount or a percentage. Patients can pay in dinar or dollars.
24. **Expense categories:** editable by the admin, starting with Purchases, Salaries, Rent, Utilities, Maintenance, Marketing and Other. Each expense has a department tag.
25. **Reports (any date range, in dinar):** income vs expenses and profit over time; income by department, service and practitioner; expenses by category; outstanding balances; stock usage cost. Export to Excel only.
26. **Receipts:** a printable A4/A5 page and an 80mm thermal layout, in Arabic and English.
27. **Out of scope:** practitioner commissions, tax, SMS/WhatsApp reminders, importing old data.

## UX and process
28. **Accessibility:** WCAG 2.2 AA basics now (labels, keyboard use, visible focus, contrast, right-to-left). A full audit comes in the rebuild.
29. **Screens:** desktop and tablet, light theme only.
30. **Branding:** a neutral placeholder until the customer's branding arrives.
31. **Tests:** only the risky parts (stock deduction and returns, money totals and dollar conversion, department access rules).
32. **Build order, with a demo checkpoint after each step:** (1) login, roles, departments and the language switch; (2) patients, cases, visits and search; (3) appointment calendar; (4) services and inventory; (5) finance, receipts and reports; (6) demo data and polish.
