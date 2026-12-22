import { Role } from '../../core/models';

/**
 * The user guide shown at /help, in English and Arabic.
 * Each block carries both languages so the two versions stay in step.
 * In text, **bold** marks names of buttons and screens.
 */
export type Bilingual = { en: string; ar: string };
export type BilingualList = { en: string[]; ar: string[] };

export type HelpBlock =
  | ({ k: 'p' | 'tip' | 'warn' } & Bilingual)
  | ({ k: 'steps' | 'list' } & BilingualList)
  | { k: 'h'; en: string; ar: string };

export interface HelpSection {
  id: string;
  icon: string;
  group: 'start' | 'roles' | 'clinic' | 'money' | 'stock' | 'admin' | 'more';
  title: Bilingual;
  /** Who this section is for. Omitted = everyone. */
  roles?: Role[];
  blocks: HelpBlock[];
}

export const GROUPS: Record<HelpSection['group'], Bilingual> = {
  start: { en: 'Getting started', ar: 'البداية' },
  roles: { en: 'Guides by role', ar: 'دليل كل دور' },
  clinic: { en: 'Patients and appointments', ar: 'المرضى والمواعيد' },
  money: { en: 'Money', ar: 'الأموال' },
  stock: { en: 'Stock and services', ar: 'المخزون والخدمات' },
  admin: { en: 'Administration', ar: 'الإدارة' },
  more: { en: 'Help', ar: 'مساعدة' },
};

const CLINICAL: Role[] = ['admin', 'manager', 'doctor', 'receptionist', 'accountant'];
const CLINICAL_WRITE: Role[] = ['admin', 'manager', 'doctor', 'receptionist'];
const BILLING: Role[] = ['admin', 'manager', 'accountant', 'receptionist'];
const FINANCE: Role[] = ['admin', 'manager', 'accountant'];

export const HELP: HelpSection[] = [
  // ───────────────────────── Getting started
  {
    id: 'welcome',
    icon: 'waving_hand',
    group: 'start',
    title: { en: 'Welcome', ar: 'مرحباً بك' },
    blocks: [
      {
        k: 'p',
        en: 'This system runs the daily work of the clinic in one place: patient files and treatment courses, the appointment calendar, visits, bills and payments, stock, expenses and reports. It works in Arabic and English.',
        ar: 'يجمع هذا النظام العمل اليومي للعيادة في مكان واحد: ملفات المرضى ومسارات العلاج، وجدول المواعيد، والزيارات، والفواتير والدفعات، والمخزون، والمصاريف، والتقارير. ويعمل باللغتين العربية والإنكليزية.',
      },
      {
        k: 'p',
        en: 'Every staff member has one **role** (for example Receptionist or Doctor). Your role decides which screens you see and what you can change. Some roles also only see the **departments** they work in.',
        ar: 'لكل موظف **دور** واحد (مثل موظف استقبال أو طبيب). يحدد دورك الشاشات التي تظهر لك وما يمكنك تعديله. وبعض الأدوار لا ترى إلا **الأقسام** التي تعمل فيها.',
      },
      {
        k: 'h',
        en: 'How to use this guide',
        ar: 'كيف تستخدم هذا الدليل',
      },
      {
        k: 'list',
        en: [
          'New to the clinic? Read **Signing in**, **Finding your way around**, then the guide for your role under **Guides by role**.',
          'Use **Show sections for** at the top to hide what does not apply to your role. When you are signed in, it starts on your own role.',
          'Use the search box to find a topic, for example "discount", "receipt" or "stock".',
          'Each section starts with who it is for.',
        ],
        ar: [
          'جديد في العيادة؟ اقرأ **تسجيل الدخول** و**التنقل في النظام** ثم دليل دورك ضمن **دليل كل دور**.',
          'استخدم **عرض الأقسام الخاصة بـ** في الأعلى لإخفاء ما لا يخص دورك. عند تسجيل دخولك يبدأ الدليل بدورك تلقائياً.',
          'استخدم مربع البحث للوصول إلى موضوع معين، مثل "خصم" أو "وصل" أو "مخزون".',
          'يبدأ كل قسم بذكر الأدوار التي يخصها.',
        ],
      },
    ],
  },
  {
    id: 'signing-in',
    icon: 'login',
    group: 'start',
    title: { en: 'Signing in and out', ar: 'تسجيل الدخول والخروج' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Open the clinic system in your web browser (Chrome or Edge recommended).',
          'Type the **Username** and **Password** the admin gave you. The eye button shows the password while you type.',
          'Press **Sign in**. You arrive at your **Dashboard**.',
        ],
        ar: [
          'افتح نظام العيادة في متصفح الإنترنت (يُفضّل Chrome أو Edge).',
          'اكتب **اسم المستخدم** و**كلمة المرور** اللذين أعطاك إياهما مدير النظام. زر العين يُظهر كلمة المرور أثناء الكتابة.',
          'اضغط **تسجيل الدخول**. ستنتقل إلى **لوحة التحكم**.',
        ],
      },
      {
        k: 'list',
        en: [
          'You stay signed in on that computer until you sign out. To sign out, click your name at the top of the screen and choose **Sign out**.',
          'Always sign out on a shared computer, for example at the reception desk at the end of your shift.',
          'Forgot your password? There is no self-service reset. Ask the admin to set a new one for you.',
          'If you see "Wrong username or password.", check the keyboard language (Arabic or English) and Caps Lock.',
          'Accounts are created only by the admin. There is no sign-up page.',
        ],
        ar: [
          'تبقى مسجلاً على ذلك الجهاز حتى تسجل خروجك. لتسجيل الخروج اضغط على اسمك في أعلى الشاشة واختر **تسجيل الخروج**.',
          'سجّل خروجك دائماً من الأجهزة المشتركة، مثل جهاز الاستقبال في نهاية دوامك.',
          'نسيت كلمة المرور؟ لا يمكن استرجاعها ذاتياً. اطلب من مدير النظام تعيين كلمة جديدة لك.',
          'إذا ظهرت رسالة "اسم المستخدم أو كلمة المرور غير صحيحة" فتأكد من لغة لوحة المفاتيح (عربي أو إنكليزي) ومن زر Caps Lock.',
          'لا تُنشأ الحسابات إلا من قبل مدير النظام، ولا توجد صفحة تسجيل حساب جديد.',
        ],
      },
    ],
  },
  {
    id: 'layout',
    icon: 'explore',
    group: 'start',
    title: { en: 'Finding your way around', ar: 'التنقل في النظام' },
    blocks: [
      {
        k: 'list',
        en: [
          '**Side menu**: lists only the screens your role can use. The button with three lines at the top folds it to icons to give you more room; hover an icon to see its name. The app remembers your choice.',
          '**Language button** (top bar): switches between Arabic and English. The page reloads and the whole layout flips direction.',
          '**Your name** (top bar): shows your role and holds **Sign out**.',
          '**Help** in the menu opens this guide at any time.',
        ],
        ar: [
          '**القائمة الجانبية**: تعرض فقط الشاشات المسموحة لدورك. الزر ذو الخطوط الثلاثة في الأعلى يطويها إلى أيقونات لتوفير المساحة، ومرّر المؤشر على الأيقونة لرؤية اسمها. يتذكر النظام اختيارك.',
          '**زر اللغة** (الشريط العلوي): يبدّل بين العربية والإنكليزية. تُعاد تحميل الصفحة ويتغير اتجاه الواجهة بالكامل.',
          '**اسمك** (الشريط العلوي): يعرض دورك وفيه **تسجيل الخروج**.',
          '**دليل الاستخدام** في القائمة يفتح هذا الدليل في أي وقت.',
        ],
      },
      { k: 'h', en: 'Things that work the same everywhere', ar: 'أمور تعمل بالطريقة نفسها في كل مكان' },
      {
        k: 'list',
        en: [
          'Lists have a search box and filters above them, and page controls below them. Click a row or the name in it to open it.',
          'Forms open in a window. Fields marked with * are required. Press **Save** to keep changes or **Cancel** (or the Esc key) to close without saving.',
          'A short message at the bottom of the screen confirms each save. Red text inside a form explains what to fix.',
          'Dates use day/month/year and times use the 24-hour clock. Numbers always use Western digits (0-9), like phone numbers.',
          'Money is shown in Iraqi dinars (IQD, د.ع) unless an amount was entered in US dollars ($).',
          'The menu button with three dots (⋮) at the end of a row holds more actions for that row.',
        ],
        ar: [
          'تحتوي القوائم على مربع بحث وفلاتر في الأعلى، وأزرار التنقل بين الصفحات في الأسفل. اضغط على الصف أو على الاسم لفتحه.',
          'تُفتح النماذج في نافذة. الحقول المعلّمة بـ * مطلوبة. اضغط **حفظ** للحفظ أو **إلغاء** (أو زر Esc) للإغلاق دون حفظ.',
          'تظهر رسالة قصيرة أسفل الشاشة تؤكد كل عملية حفظ. والنص الأحمر داخل النموذج يوضح ما يجب تصحيحه.',
          'التواريخ بصيغة يوم/شهر/سنة والأوقات بنظام 24 ساعة. والأرقام دائماً بالأرقام الغربية (0-9) مثل أرقام الهواتف.',
          'تُعرض المبالغ بالدينار العراقي (د.ع) إلا إذا أُدخل المبلغ بالدولار الأمريكي ($).',
          'زر النقاط الثلاث (⋮) في نهاية الصف يحتوي على إجراءات إضافية لذلك الصف.',
        ],
      },
      {
        k: 'tip',
        en: 'Keyboard users: Tab moves between fields and buttons, Enter presses the focused button, and Esc closes a window.',
        ar: 'لمستخدمي لوحة المفاتيح: زر Tab ينقلك بين الحقول والأزرار، وEnter يضغط الزر المحدد، وEsc يغلق النافذة.',
      },
    ],
  },
  {
    id: 'roles',
    icon: 'badge',
    group: 'start',
    title: { en: 'Roles and departments', ar: 'الأدوار والأقسام' },
    blocks: [
      {
        k: 'p',
        en: 'There are six roles. Each staff member has exactly one, chosen by the admin.',
        ar: 'توجد ستة أدوار، ولكل موظف دور واحد فقط يختاره مدير النظام.',
      },
      {
        k: 'list',
        en: [
          '**Admin**: everything, including staff accounts, departments and expense categories.',
          '**Manager**: everything except staff accounts, departments and expense categories. Can change service prices.',
          '**Doctor / Practitioner**: appointments, patients, cases and visits in their own departments. No money screens.',
          '**Receptionist**: appointments, registering patients, check-in, bills, payments and receipts for all departments.',
          '**Accountant**: bills, payments, expenses, reports and the dollar rate. Can read patient files but not change them.',
          '**Inventory keeper**: stock items, deliveries and stock counts for their own departments. No patient or money screens.',
        ],
        ar: [
          '**مدير النظام**: كل شيء، بما في ذلك حسابات الموظفين والأقسام وفئات المصاريف.',
          '**المدير**: كل شيء عدا حسابات الموظفين والأقسام وفئات المصاريف، ويمكنه تعديل أسعار الخدمات.',
          '**الطبيب / الأخصائي**: المواعيد والمرضى والحالات والزيارات في أقسامه فقط، ولا يرى الشاشات المالية.',
          '**موظف الاستقبال**: المواعيد وتسجيل المرضى واستقبالهم والفواتير والدفعات والوصولات لجميع الأقسام.',
          '**المحاسب**: الفواتير والدفعات والمصاريف والتقارير وسعر الدولار. يمكنه قراءة ملفات المرضى دون تعديلها.',
          '**أمين المخزن**: مواد المخزون والشحنات المستلمة وجرد الكميات في أقسامه فقط، ولا يرى شاشات المرضى أو الأموال.',
        ],
      },
      { k: 'h', en: 'Departments', ar: 'الأقسام' },
      {
        k: 'p',
        en: 'The clinic is divided into departments (for example Dermatology, Laser, Hair and Skin care). Admin, Manager, Receptionist and Accountant see all departments. Doctors and the Inventory keeper see only the departments assigned to them.',
        ar: 'تنقسم العيادة إلى أقسام (مثل الجلدية والليزر والشعر والعناية بالبشرة). يرى مدير النظام والمدير وموظف الاستقبال والمحاسب جميع الأقسام، بينما لا يرى الطبيب وأمين المخزن إلا الأقسام المخصصة لهم.',
      },
      {
        k: 'list',
        en: [
          'A doctor sees a patient once that patient has a case in one of the doctor\'s departments, or if the doctor registered the patient.',
          'An inventory keeper sees the items of their departments plus **shared** items used by the whole clinic (gloves, gauze and so on).',
          'If a screen or a patient you expect is missing, your role or departments may not include it. Ask the admin.',
        ],
        ar: [
          'يرى الطبيب المريض عندما تكون للمريض حالة في أحد أقسام الطبيب، أو إذا كان الطبيب هو من سجّل المريض.',
          'يرى أمين المخزن مواد أقسامه بالإضافة إلى المواد **المشتركة** التي تستخدمها العيادة كلها (الكفوف والشاش وغيرها).',
          'إذا لم تجد شاشة أو مريضاً تتوقع وجوده، فقد لا يشمله دورك أو أقسامك. راجع مدير النظام.',
        ],
      },
    ],
  },
  {
    id: 'dashboard',
    icon: 'dashboard',
    group: 'start',
    title: { en: 'Dashboard', ar: 'لوحة التحكم' },
    blocks: [
      {
        k: 'p',
        en: 'The dashboard is the first screen after signing in. It shows today at a glance, limited to what your role may see. Click any tile to open the related screen.',
        ar: 'لوحة التحكم هي أول شاشة بعد تسجيل الدخول، وتعرض نظرة سريعة على اليوم ضمن ما يسمح به دورك. اضغط على أي مربع لفتح الشاشة المرتبطة به.',
      },
      {
        k: 'list',
        en: [
          '**Appointments today** and the list of today\'s bookings with their status. Doctors see only their own appointments.',
          '**Visits today** (and this month) and the number of **Patients** you can see.',
          '**Collected today** and **Still owed** (billing roles).',
          '**Profit this month**: money collected minus expenses since the 1st of the month (Admin, Manager, Accountant).',
          '**Stock alerts**: items that are low or expire within 60 days. Admin, Manager and Inventory keeper also see the item names.',
          'Quick buttons: **Book appointment**, **Find a patient**, **Bills to collect**.',
        ],
        ar: [
          '**مواعيد اليوم** وقائمة حجوزات اليوم مع حالتها. يرى الطبيب مواعيده فقط.',
          '**زيارات اليوم** (وهذا الشهر) وعدد **المرضى** الذين يمكنك رؤيتهم.',
          '**المقبوض اليوم** و**المتبقي** (لأدوار الفوترة).',
          '**ربح هذا الشهر**: المبالغ المقبوضة ناقص المصاريف منذ بداية الشهر (مدير النظام والمدير والمحاسب).',
          '**تنبيهات المخزون**: المواد المنخفضة أو التي تنتهي خلال 60 يوماً. ويرى مدير النظام والمدير وأمين المخزن أسماء المواد أيضاً.',
          'أزرار سريعة: **حجز موعد** و**البحث عن مريض** و**فواتير للتحصيل**.',
        ],
      },
    ],
  },

  // ───────────────────────── Guides by role
  {
    id: 'guide-receptionist',
    icon: 'support_agent',
    group: 'roles',
    roles: ['receptionist'],
    title: { en: 'Receptionist: your day', ar: 'موظف الاستقبال: يومك' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Start on the **Dashboard**: check today\'s appointments and bills still owed.',
          'Phone or walk-in booking: open **Appointments**, click an empty slot, find or register the patient, pick the department and doctor, and save. See **Appointments**.',
          'When a patient arrives: open their appointment and press **Patient arrived**, then choose their case (or open a new one). This creates the visit.',
          'After the session the doctor records services and items on the visit. The bill is created automatically.',
          'At the desk: open **Bills & payments** (or the bill chip on the patient\'s page), apply any discount, take the payment, and print the receipt.',
          'Mark people who did not come as **No-show** and cancel bookings the patient called off.',
          'End of shift: sign out.',
        ],
        ar: [
          'ابدأ من **لوحة التحكم**: راجع مواعيد اليوم والفواتير غير المسددة.',
          'حجز هاتفي أو حضوري: افتح **المواعيد**، واضغط على وقت فارغ، وابحث عن المريض أو سجّله، واختر القسم والطبيب ثم احفظ. راجع قسم **المواعيد**.',
          'عند وصول المريض: افتح موعده واضغط **حضر المريض** ثم اختر حالته (أو افتح حالة جديدة). سيُنشئ ذلك الزيارة.',
          'بعد الجلسة يسجّل الطبيب الخدمات والمواد في الزيارة، وتُنشأ الفاتورة تلقائياً.',
          'عند الدفع: افتح **الفواتير والدفعات** (أو شارة الفاتورة في صفحة المريض)، وطبّق الخصم إن وُجد، واستلم الدفعة، واطبع الوصل.',
          'علّم من لم يحضر بـ **لم يحضر**، وألغِ الحجوزات التي ألغاها المريض.',
          'في نهاية الدوام: سجّل خروجك.',
        ],
      },
      {
        k: 'tip',
        en: 'Before registering a new patient, search by phone number first to avoid creating a duplicate file.',
        ar: 'قبل تسجيل مريض جديد ابحث برقم الهاتف أولاً لتجنب إنشاء ملف مكرر.',
      },
    ],
  },
  {
    id: 'guide-doctor',
    icon: 'stethoscope',
    group: 'roles',
    roles: ['doctor'],
    title: { en: 'Doctor / Practitioner: your day', ar: 'الطبيب / الأخصائي: يومك' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Open the **Dashboard** to see your appointments for today.',
          'Click a patient\'s name to open their file. Check the red **allergy** warning and the medical history before treating.',
          'After the session, open the visit (pencil button on the visit in the patient\'s file) or press **Add visit** on the case.',
          'Add the **services** you performed. The items each service normally uses fill in automatically; change the quantities to what you actually used.',
          'Write your notes (what was done, observations, next steps) and press **Save**. The items are taken out of stock and the bill is updated.',
          'Plan the next session from **Appointments**.',
        ],
        ar: [
          'افتح **لوحة التحكم** لرؤية مواعيدك اليوم.',
          'اضغط على اسم المريض لفتح ملفه. راجع تحذير **الحساسية** الأحمر والتاريخ المرضي قبل العلاج.',
          'بعد الجلسة افتح الزيارة (زر القلم على الزيارة في ملف المريض) أو اضغط **إضافة زيارة** على الحالة.',
          'أضف **الخدمات** التي قدّمتها. تُملأ المواد التي تستخدمها كل خدمة عادةً تلقائياً، فعدّل الكميات حسب ما استخدمته فعلاً.',
          'اكتب ملاحظاتك (ما تم إجراؤه والملاحظات والخطوات التالية) واضغط **حفظ**. تُخصم المواد من المخزون وتُحدَّث الفاتورة.',
          'حدد الجلسة القادمة من **المواعيد**.',
        ],
      },
      {
        k: 'p',
        en: 'You only see patients, appointments and stock of your own departments. You do not see bills, payments or reports.',
        ar: 'لا ترى إلا مرضى ومواعيد ومخزون أقسامك، ولا ترى الفواتير أو الدفعات أو التقارير.',
      },
    ],
  },
  {
    id: 'guide-accountant',
    icon: 'calculate',
    group: 'roles',
    roles: ['accountant'],
    title: { en: 'Accountant: your day', ar: 'المحاسب: يومك' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Check **Collected today**, **Still owed** and **Profit this month** on the dashboard.',
          'Keep the **dollar rate** up to date (on Bills & payments or Expenses). New entries use the new rate; old entries keep theirs.',
          'Record running costs in **Expenses** (rent, salaries, utilities…). Stock purchases appear there automatically.',
          'Review **Bills & payments** with the **Still owed** filter and follow up with patients who owe money.',
          'Correct mistakes: you can remove a wrong payment from the bill window.',
          'Use **Reports** for any period and department, and **Export to Excel** for the owners or the auditor.',
        ],
        ar: [
          'راجع **المقبوض اليوم** و**المتبقي** و**ربح هذا الشهر** في لوحة التحكم.',
          'حدّث **سعر الدولار** باستمرار (من الفواتير والدفعات أو المصاريف). القيود الجديدة تستخدم السعر الجديد والقديمة تحتفظ بسعرها.',
          'سجّل المصاريف الجارية في **المصاريف** (الإيجار والرواتب والخدمات…). وتظهر مشتريات المخزون هناك تلقائياً.',
          'راجع **الفواتير والدفعات** مع فلتر **غير مسددة** وتابع المرضى الذين عليهم مبالغ.',
          'تصحيح الأخطاء: يمكنك حذف دفعة خاطئة من نافذة الفاتورة.',
          'استخدم **التقارير** لأي فترة وقسم، و**تصدير إلى Excel** للمالكين أو المدقق.',
        ],
      },
    ],
  },
  {
    id: 'guide-inventory',
    icon: 'inventory',
    group: 'roles',
    roles: ['inventory'],
    title: { en: 'Inventory keeper: your day', ar: 'أمين المخزن: يومك' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Check **Stock that needs attention** on the dashboard: items that are low or expire soon.',
          'When a delivery arrives: **Inventory** → **Receive stock** on the item. Enter quantity, unit cost, currency, supplier and expiry date. This also records the purchase as an expense.',
          'After a stock-take, or when something breaks or expires: use **Correct count** (⋮ menu) and write the reason.',
          'Add new products with **Add item**, and set a **Low-stock alert level** for each.',
          'Use **Stock history** to see every change to an item: deliveries, visits that used it, returns and corrections.',
        ],
        ar: [
          'راجع **مواد تحتاج متابعة** في لوحة التحكم: المواد المنخفضة أو القريبة من الانتهاء.',
          'عند وصول شحنة: **المخزون** ← **استلام مخزون** على المادة. أدخل الكمية وكلفة الوحدة والعملة والمورّد وتاريخ الانتهاء. ويُسجَّل الشراء كمصروف تلقائياً.',
          'بعد الجرد، أو عند تلف مادة أو انتهاء صلاحيتها: استخدم **تصحيح الكمية** (من قائمة ⋮) واكتب السبب.',
          'أضف المنتجات الجديدة بـ **إضافة مادة** وحدد **حد التنبيه للمخزون** لكل منها.',
          'استخدم **سجل المخزون** لرؤية كل تغيير على المادة: الشحنات والزيارات التي استخدمتها والإرجاعات والتصحيحات.',
        ],
      },
    ],
  },
  {
    id: 'guide-manager',
    icon: 'manage_accounts',
    group: 'roles',
    roles: ['manager'],
    title: { en: 'Manager: your day', ar: 'المدير: يومك' },
    blocks: [
      {
        k: 'list',
        en: [
          'You can do everything the Receptionist, Doctor, Accountant and Inventory keeper do, across all departments.',
          'Keep **Services & prices** current: prices, durations and the items each service normally uses.',
          'Watch **Reports**: which departments, services and doctors bring income, and what the clinic spends.',
          'Check stock alerts and outstanding balances on the dashboard.',
          'Staff accounts, departments and expense categories are managed by the Admin.',
        ],
        ar: [
          'يمكنك القيام بكل ما يقوم به موظف الاستقبال والطبيب والمحاسب وأمين المخزن، في جميع الأقسام.',
          'حافظ على تحديث **الخدمات والأسعار**: الأسعار والمدد والمواد التي تستخدمها كل خدمة.',
          'تابع **التقارير**: أي الأقسام والخدمات والأطباء يحققون الإيراد، وما تصرفه العيادة.',
          'راجع تنبيهات المخزون والأرصدة غير المسددة في لوحة التحكم.',
          'حسابات الموظفين والأقسام وفئات المصاريف يديرها مدير النظام.',
        ],
      },
    ],
  },
  {
    id: 'guide-admin',
    icon: 'admin_panel_settings',
    group: 'roles',
    roles: ['admin'],
    title: { en: 'Admin: setting up and running the system', ar: 'مدير النظام: الإعداد والتشغيل' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Create the **departments** the clinic works in.',
          'Create a **staff account** for each person, with the right role and departments. Give them their username and first password in person.',
          'Set up **Services & prices** for each department, with the items each service uses.',
          'Make sure stock items exist in **Inventory** with their opening stock and alert levels.',
          'Review **expense categories** (Expenses → Categories).',
          'Set the current **dollar rate**.',
          'When someone leaves, **Deactivate** their account instead of reusing it. When someone forgets their password, use **Set password**.',
        ],
        ar: [
          'أنشئ **الأقسام** التي تعمل فيها العيادة.',
          'أنشئ **حساب موظف** لكل شخص بالدور والأقسام الصحيحة، وسلّمه اسم المستخدم وكلمة المرور الأولى شخصياً.',
          'جهّز **الخدمات والأسعار** لكل قسم مع المواد التي تستخدمها كل خدمة.',
          'تأكد من وجود مواد المخزون في **المخزون** مع كمياتها الافتتاحية وحدود التنبيه.',
          'راجع **فئات المصاريف** (المصاريف ← الفئات).',
          'حدد **سعر الدولار** الحالي.',
          'عند مغادرة موظف **أوقف** حسابه بدلاً من إعادة استخدامه. وعند نسيان كلمة المرور استخدم **تعيين كلمة المرور**.',
        ],
      },
    ],
  },

  // ───────────────────────── Patients and appointments
  {
    id: 'patients',
    icon: 'personal_injury',
    group: 'clinic',
    roles: CLINICAL,
    title: { en: 'Patients', ar: 'المرضى' },
    blocks: [
      {
        k: 'p',
        en: 'Each patient has one file with a file number (P-00001, P-00002…) given automatically. The file holds contact details, medical information, and all their cases and visits.',
        ar: 'لكل مريض ملف واحد برقم ملف (P-00001، P-00002…) يُعطى تلقائياً. يحتوي الملف على بيانات الاتصال والمعلومات الطبية وجميع الحالات والزيارات.',
      },
      { k: 'h', en: 'Register a new patient', ar: 'تسجيل مريض جديد' },
      {
        k: 'steps',
        en: [
          'Open **Patients** and press **New patient** (or **New patient? Register them** while booking an appointment).',
          'Fill in the full name and phone. Gender, date of birth and address are recommended.',
          'Write any **allergies**. They show as a red warning on the patient\'s page so nobody misses them.',
          'Add medical history and notes if known, then press **Save**.',
        ],
        ar: [
          'افتح **المرضى** واضغط **مريض جديد** (أو **مريض جديد؟ سجّله** أثناء حجز موعد).',
          'املأ الاسم الكامل والهاتف، ويُفضّل إدخال الجنس وتاريخ الميلاد والعنوان.',
          'اكتب أي **حساسية**، إذ تظهر كتحذير أحمر في صفحة المريض حتى لا يغفل عنها أحد.',
          'أضف التاريخ المرضي والملاحظات إن وُجدت ثم اضغط **حفظ**.',
        ],
      },
      { k: 'h', en: 'Find a patient', ar: 'البحث عن مريض' },
      {
        k: 'list',
        en: [
          'Type part of the name, the phone number, the file number or a case title in the search box.',
          'Arabic spelling variants match each other: أحمد = احمد, فاطمة = فاطمه, علي = على. Arabic digits (٠٧٧٠…) work too.',
          'Narrow the list with **Department**, **Practitioner**, **Visit dates**, gender and case status. **Clear filters** resets them.',
          'The list shows each patient\'s open and total cases and their last visit.',
        ],
        ar: [
          'اكتب جزءاً من الاسم أو رقم الهاتف أو رقم الملف أو عنوان الحالة في مربع البحث.',
          'تتطابق صيغ الكتابة العربية المختلفة: أحمد = احمد، فاطمة = فاطمه، علي = على. وتعمل الأرقام العربية (٠٧٧٠…) أيضاً.',
          'ضيّق القائمة باستخدام **القسم** و**الطبيب** و**تواريخ الزيارات** والجنس وحالة الحالة. **مسح الفلاتر** يعيدها.',
          'تعرض القائمة عدد الحالات المفتوحة والكلية لكل مريض وتاريخ آخر زيارة.',
        ],
      },
      { k: 'h', en: 'The patient\'s page', ar: 'صفحة المريض' },
      {
        k: 'list',
        en: [
          'Top: contact details and medical information, with the allergy warning. Billing roles also see the **Balance owed** across all bills.',
          'Below: the patient\'s **cases**, each with its visits in date order. Each visit shows the services done (with price), the items used and the notes.',
          'Billing roles see a bill chip on each visit with its status (Paid, Partly paid, Unpaid) and what is still owed. Click it to open the bill.',
          '**Edit patient** changes the details. The Accountant can read files but not change them.',
        ],
        ar: [
          'في الأعلى: بيانات الاتصال والمعلومات الطبية مع تحذير الحساسية. وترى أدوار الفوترة أيضاً **المبلغ المتبقي عليه** من جميع الفواتير.',
          'في الأسفل: **حالات** المريض، ولكل حالة زياراتها مرتبة حسب التاريخ. وتعرض كل زيارة الخدمات المقدّمة (مع السعر) والمواد المستخدمة والملاحظات.',
          'ترى أدوار الفوترة شارة فاتورة على كل زيارة بحالتها (مدفوعة، مدفوعة جزئياً، غير مدفوعة) والمبلغ المتبقي. اضغط عليها لفتح الفاتورة.',
          '**تعديل بيانات المريض** لتغيير البيانات. يمكن للمحاسب قراءة الملفات دون تعديلها.',
        ],
      },
    ],
  },
  {
    id: 'cases-visits',
    icon: 'event_note',
    group: 'clinic',
    roles: CLINICAL,
    title: { en: 'Cases and visits', ar: 'الحالات والزيارات' },
    blocks: [
      {
        k: 'p',
        en: 'A **case** is one course of treatment in one department, for example "Laser hair removal (6 sessions)". A **visit** is one session within a case. A patient can have several cases in different departments.',
        ar: '**الحالة** مسار علاجي واحد في قسم واحد، مثل "إزالة الشعر بالليزر (6 جلسات)". و**الزيارة** جلسة واحدة ضمن الحالة. ويمكن أن يكون للمريض عدة حالات في أقسام مختلفة.',
      },
      { k: 'h', en: 'Open a case', ar: 'فتح حالة' },
      {
        k: 'steps',
        en: [
          'On the patient\'s page press **New case**.',
          'Choose the department, write a clear title, pick the responsible practitioner and the start date. Add a description if useful.',
          'Save. Change the case status later to **Completed** when treatment ends or **Cancelled** if the patient stops.',
        ],
        ar: [
          'في صفحة المريض اضغط **حالة جديدة**.',
          'اختر القسم واكتب عنواناً واضحاً واختر الطبيب المسؤول وتاريخ البدء، وأضف وصفاً إن كان مفيداً.',
          'احفظ. وغيّر وضع الحالة لاحقاً إلى **مكتملة** عند انتهاء العلاج أو **ملغاة** إذا توقف المريض.',
        ],
      },
      { k: 'h', en: 'Record a visit', ar: 'تسجيل زيارة' },
      {
        k: 'steps',
        en: [
          'Press **Add visit** on the case (or edit the visit created at check-in with the pencil button).',
          'Check the date, time and practitioner.',
          'Under **Services done**, press **Add service** and pick the service. Use **Times** if it was done more than once. The services total is shown on the right.',
          'Under **Items used**, the service\'s usual items are already filled in. Change quantities, remove rows, or **Add item** for anything extra. Each row shows how much is in stock.',
          'Write notes and press **Save**.',
        ],
        ar: [
          'اضغط **إضافة زيارة** على الحالة (أو عدّل الزيارة التي أُنشئت عند وصول المريض بزر القلم).',
          'تأكد من التاريخ والوقت والطبيب.',
          'تحت **الخدمات المقدّمة** اضغط **إضافة خدمة** واختر الخدمة، واستخدم **المرات** إذا أُجريت أكثر من مرة. ويظهر مجموع الخدمات على الجانب.',
          'تحت **المواد المستخدمة** تكون المواد المعتادة للخدمة مملوءة مسبقاً. عدّل الكميات أو احذف صفوفاً أو اضغط **إضافة مادة** لأي مادة إضافية. ويعرض كل صف الكمية المتوفرة.',
          'اكتب الملاحظات واضغط **حفظ**.',
        ],
      },
      {
        k: 'list',
        en: [
          'Saving a visit takes the items out of stock. Editing the visit later only changes the difference: reduce a quantity and the rest goes back to stock.',
          'If there is not enough of an item, the save is blocked with a message such as "Not enough Botox 100U: 2 vial in stock, 3 needed." Nothing is saved until you fix the quantity or the stock is received.',
          'The visit\'s bill is created and updated automatically from its services. A service keeps the price it had when it was first added, even if the catalog price changes later.',
          'Only services of the case\'s department can be added. Each service and each item can be listed once per visit.',
        ],
        ar: [
          'حفظ الزيارة يخصم المواد من المخزون. وتعديل الزيارة لاحقاً يغيّر الفرق فقط: إذا قللت الكمية يعود الباقي إلى المخزون.',
          'إذا لم تكفِ الكمية المتوفرة من مادة، يُمنع الحفظ برسالة مثل "لا يكفي المخزون من بوتوكس 100 وحدة: المتوفر 2 قنينة، والمطلوب 3." ولا يُحفظ شيء حتى تصحح الكمية أو يُستلم المخزون.',
          'تُنشأ فاتورة الزيارة وتُحدَّث تلقائياً من خدماتها. وتحتفظ الخدمة بالسعر الذي كان لها عند إضافتها أول مرة، حتى لو تغيّر سعرها في القائمة لاحقاً.',
          'لا تُضاف إلا خدمات قسم الحالة، ولا تُذكر الخدمة أو المادة إلا مرة واحدة في الزيارة.',
        ],
      },
      { k: 'h', en: 'The Visits screen', ar: 'شاشة الزيارات' },
      {
        k: 'p',
        en: '**Visits** lists all visits you can see, newest first, with search (patient or case) and filters by department, practitioner and dates. Doctors see their own visits by default.',
        ar: 'تعرض **الزيارات** جميع الزيارات التي يمكنك رؤيتها من الأحدث، مع البحث (بالمريض أو الحالة) وفلاتر حسب القسم والطبيب والتاريخ. ويرى الطبيب زياراته افتراضياً.',
      },
    ],
  },
  {
    id: 'appointments',
    icon: 'calendar_month',
    group: 'clinic',
    roles: CLINICAL_WRITE,
    title: { en: 'Appointments', ar: 'المواعيد' },
    blocks: [
      {
        k: 'p',
        en: 'The calendar shows the clinic\'s bookings by **Day**, **Week** (starting Saturday) or **Month**, between 08:00 and 22:00. Use the arrows and **Today** to move around. Colours: pink = booked, green = arrived, grey = cancelled or no-show.',
        ar: 'يعرض التقويم حجوزات العيادة حسب **اليوم** أو **الأسبوع** (يبدأ يوم السبت) أو **الشهر**، من 08:00 إلى 22:00. استخدم الأسهم و**اليوم** للتنقل. الألوان: الوردي = محجوز، الأخضر = وصل، الرمادي = ملغى أو لم يحضر.',
      },
      { k: 'h', en: 'Book an appointment', ar: 'حجز موعد' },
      {
        k: 'steps',
        en: [
          'Click an empty slot (or drag over several slots for a longer booking), or press **New appointment**.',
          'Type the patient\'s name, phone or file number and pick them from the list. New patient? Press **New patient? Register them**.',
          'Choose the department and practitioner. Optionally link an ongoing case.',
          'Check the date, time and duration, add notes, and **Save**.',
        ],
        ar: [
          'اضغط على وقت فارغ (أو اسحب على عدة أوقات لحجز أطول)، أو اضغط **موعد جديد**.',
          'اكتب اسم المريض أو هاتفه أو رقم ملفه واختره من القائمة. مريض جديد؟ اضغط **مريض جديد؟ سجّله**.',
          'اختر القسم والطبيب، ويمكنك ربط الموعد بحالة جارية.',
          'تأكد من التاريخ والوقت والمدة وأضف ملاحظات ثم **احفظ**.',
        ],
      },
      {
        k: 'list',
        en: [
          'Double booking is blocked: a practitioner or a patient cannot have two appointments at the same time. The message tells you who is busy.',
          '**Move** an appointment by dragging it; **change its length** by dragging its bottom edge.',
          'Filter by **Department** and **Practitioner** to see one doctor\'s column of work. **Show cancelled** brings back cancelled and no-show bookings.',
          'Doctors can book only in their own departments.',
        ],
        ar: [
          'الحجز المزدوج ممنوع: لا يمكن أن يكون للطبيب أو المريض موعدان في الوقت نفسه، وتوضح الرسالة من المشغول.',
          '**انقل** الموعد بسحبه، و**غيّر مدته** بسحب حافته السفلية.',
          'استخدم فلتر **القسم** و**الطبيب** لرؤية عمل طبيب واحد. و**إظهار الملغاة** يُظهر المواعيد الملغاة ومن لم يحضر.',
          'يحجز الطبيب في أقسامه فقط.',
        ],
      },
      { k: 'h', en: 'When the patient arrives', ar: 'عند وصول المريض' },
      {
        k: 'steps',
        en: [
          'Click the appointment and press **Patient arrived**.',
          'Choose the case this visit belongs to, or choose **New case** and give it a title.',
          'Press **Confirm arrival**. The appointment turns green and a visit is created in the patient\'s file.',
          'After the session, the doctor edits that visit to add services, items and notes.',
        ],
        ar: [
          'اضغط على الموعد ثم **حضر المريض**.',
          'اختر الحالة التي تنتمي إليها الزيارة، أو اختر **حالة جديدة** واكتب عنوانها.',
          'اضغط **تأكيد الحضور**. يتحول الموعد إلى الأخضر وتُنشأ زيارة في ملف المريض.',
          'بعد الجلسة يعدّل الطبيب تلك الزيارة لإضافة الخدمات والمواد والملاحظات.',
        ],
      },
      {
        k: 'p',
        en: 'From the same window you can **Cancel appointment**, mark **No-show**, **Restore booking**, edit it, or open the **Patient file**.',
        ar: 'ومن النافذة نفسها يمكنك **إلغاء الموعد** أو تعليمه بـ **لم يحضر** أو **استعادة الحجز** أو تعديله أو فتح **ملف المريض**.',
      },
    ],
  },

  // ───────────────────────── Money
  {
    id: 'bills',
    icon: 'receipt_long',
    group: 'money',
    roles: BILLING,
    title: { en: 'Bills and payments', ar: 'الفواتير والدفعات' },
    blocks: [
      {
        k: 'p',
        en: 'Every visit has a bill (INV-00001…). Its lines are the visit\'s services. Services priced in dollars are converted to dinars at the dollar rate saved on the bill, so later rate changes never alter an old bill.',
        ar: 'لكل زيارة فاتورة (INV-00001…) تتكون بنودها من خدمات الزيارة. تُحوَّل الخدمات المسعّرة بالدولار إلى الدينار بسعر الدولار المحفوظ في الفاتورة، فلا يغيّر تعديل السعر لاحقاً أي فاتورة قديمة.',
      },
      {
        k: 'list',
        en: [
          'Statuses: **Unpaid** (nothing paid), **Partly paid**, **Paid**, and **Nothing to pay** (no services yet; hidden from the list).',
          '**Bills & payments** opens on bills **Still owed**. Switch to **Paid** or **All**, search by patient, phone or bill number, and filter by department and visit dates.',
          'Click a row to open the bill.',
        ],
        ar: [
          'الحالات: **غير مدفوعة** (لم يُدفع شيء)، **مدفوعة جزئياً**، **مدفوعة**، و**لا يوجد مبلغ** (لا خدمات بعد، ولا تظهر في القائمة).',
          'تفتح **الفواتير والدفعات** على الفواتير **غير مسددة**. بدّل إلى **مدفوعة** أو **الكل**، وابحث بالمريض أو الهاتف أو رقم الفاتورة، وصفِّ حسب القسم وتاريخ الزيارة.',
          'اضغط على الصف لفتح الفاتورة.',
        ],
      },
      { k: 'h', en: 'Give a discount', ar: 'إعطاء خصم' },
      {
        k: 'steps',
        en: [
          'In the bill window, under **Discount**, choose **%** for a percentage or **IQD** for a fixed amount in dinars.',
          'Type the value and press **Apply discount**. The total and balance update.',
          'Choose **None** and apply to remove a discount.',
        ],
        ar: [
          'في نافذة الفاتورة تحت **الخصم** اختر **%** للنسبة أو **د.ع** لمبلغ ثابت بالدينار.',
          'اكتب القيمة واضغط **تطبيق الخصم**. يتحدّث الإجمالي والمتبقي.',
          'اختر **بدون** ثم طبّق لإزالة الخصم.',
        ],
      },
      {
        k: 'p',
        en: 'A discount cannot be more than the bill, more than 100%, or bring the total below what was already paid.',
        ar: 'لا يمكن أن يزيد الخصم على قيمة الفاتورة أو على 100%، ولا أن يجعل الإجمالي أقل مما دُفع فعلاً.',
      },
      { k: 'h', en: 'Take a payment', ar: 'استلام دفعة' },
      {
        k: 'steps',
        en: [
          'Under **Take a payment**, the amount is pre-filled with the full balance. Change it for a partial payment.',
          'Choose the currency. Switching to **USD** converts the suggested amount at today\'s rate; the bill also shows the balance in dollars (≈).',
          'Choose how they paid (**Cash**, **Card**, **Bank transfer**), add a note if needed, and press **Record payment**.',
          'Print the receipt (see **Receipts**).',
        ],
        ar: [
          'تحت **استلام دفعة** يكون المبلغ مملوءاً بكامل المتبقي، فغيّره عند الدفع الجزئي.',
          'اختر العملة. التبديل إلى **USD** يحوّل المبلغ المقترح بسعر اليوم، وتعرض الفاتورة المتبقي بالدولار أيضاً (≈).',
          'اختر طريقة الدفع (**نقداً** أو **بطاقة** أو **تحويل مصرفي**)، وأضف ملاحظة إن لزم، ثم اضغط **تسجيل الدفعة**.',
          'اطبع الوصل (راجع **الوصولات**).',
        ],
      },
      {
        k: 'list',
        en: [
          'A payment can never be more than what is still owed.',
          'A patient can pay one bill in several payments and mix dinars and dollars. Dollar payments are converted at the rate of the day they are received.',
          'Wrong payment? The Admin, Manager or Accountant can press the delete button next to it. The bill shows the amount as owed again.',
          'A visit that has payments cannot be deleted.',
        ],
        ar: [
          'لا يمكن أن تزيد الدفعة على المبلغ المتبقي.',
          'يمكن للمريض دفع الفاتورة على عدة دفعات والجمع بين الدينار والدولار. وتُحوَّل الدفعات بالدولار بسعر يوم استلامها.',
          'دفعة خاطئة؟ يمكن لمدير النظام أو المدير أو المحاسب الضغط على زر الحذف بجانبها، فيظهر مبلغها في الفاتورة كمتبقٍ مرة أخرى.',
          'لا يمكن حذف زيارة عليها دفعات.',
        ],
      },
    ],
  },
  {
    id: 'receipts',
    icon: 'print',
    group: 'money',
    roles: BILLING,
    title: { en: 'Receipts', ar: 'الوصولات' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Open the bill and press **Print receipt**, then choose **A4 page**, **A5 page** or **80 mm receipt printer**.',
          'The receipt opens in a new tab in the current language and the print window appears by itself.',
          'In the print window choose the printer. For the 80 mm printer, select its paper size and turn off "Headers and footers".',
          'You can switch the paper size from the buttons at the top of the receipt and press **Print** again.',
        ],
        ar: [
          'افتح الفاتورة واضغط **طباعة وصل** ثم اختر **ورقة A4** أو **ورقة A5** أو **طابعة وصولات 80 ملم**.',
          'يُفتح الوصل في تبويب جديد باللغة الحالية وتظهر نافذة الطباعة تلقائياً.',
          'اختر الطابعة من نافذة الطباعة. ولطابعة 80 ملم اختر حجم ورقها وأوقف خيار "الرؤوس والتذييلات".',
          'يمكنك تغيير حجم الورق من الأزرار أعلى الوصل ثم الضغط على **طباعة** مرة أخرى.',
        ],
      },
      {
        k: 'p',
        en: 'A receipt shows the clinic, bill number, patient, visit, department, doctor, services, discount, total, paid, balance and every payment. To print it in the other language, switch the language first.',
        ar: 'يعرض الوصل اسم العيادة ورقم الفاتورة والمريض والزيارة والقسم والطبيب والخدمات والخصم والإجمالي والمدفوع والمتبقي وجميع الدفعات. لطباعته باللغة الأخرى بدّل اللغة أولاً.',
      },
    ],
  },
  {
    id: 'dollar-rate',
    icon: 'currency_exchange',
    group: 'money',
    roles: FINANCE,
    title: { en: 'The dollar rate', ar: 'سعر الدولار' },
    blocks: [
      {
        k: 'p',
        en: 'The clinic works in Iraqi dinars and US dollars. All totals and reports are in dinars. The current rate ($1 = … IQD) is shown at the top of **Bills & payments** and **Expenses**.',
        ar: 'تتعامل العيادة بالدينار العراقي والدولار الأمريكي، وجميع المجاميع والتقارير بالدينار. ويظهر السعر الحالي (1$ = … د.ع) أعلى **الفواتير والدفعات** و**المصاريف**.',
      },
      {
        k: 'steps',
        en: [
          'Press **Edit** next to the rate.',
          'Type how many dinars one dollar is worth and press **Save**.',
        ],
        ar: ['اضغط **تعديل** بجانب السعر.', 'اكتب عدد الدنانير لكل دولار واضغط **حفظ**.'],
      },
      {
        k: 'warn',
        en: 'Each bill, payment and expense keeps the rate it was recorded with. Changing the rate affects only new entries, so old reports never change.',
        ar: 'تحتفظ كل فاتورة ودفعة ومصروف بالسعر الذي سُجّلت به، ولا يؤثر تغيير السعر إلا على القيود الجديدة، فلا تتغير التقارير القديمة.',
      },
    ],
  },
  {
    id: 'expenses',
    icon: 'payments',
    group: 'money',
    roles: FINANCE,
    title: { en: 'Expenses', ar: 'المصاريف' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Open **Expenses** and press **Add expense**.',
          'Enter the date, category, amount and currency (IQD or USD).',
          'Choose a department if the cost belongs to one, or **Whole clinic**.',
          'Add a short description (for example "December rent") and **Save**.',
        ],
        ar: [
          'افتح **المصاريف** واضغط **إضافة مصروف**.',
          'أدخل التاريخ والفئة والمبلغ والعملة (دينار أو دولار).',
          'اختر القسم إذا كانت الكلفة تخصه، أو **العيادة كاملة**.',
          'أضف وصفاً قصيراً (مثل "إيجار كانون الأول") ثم **احفظ**.',
        ],
      },
      {
        k: 'list',
        en: [
          'Search descriptions and filter by category, department and dates. Use the pencil to edit and the bin to delete (you are asked to confirm).',
          'Stock purchases (category **Purchases**) are created automatically when stock is received. They show a box icon and can only be changed from the inventory side.',
          'Only the Admin can manage **Categories**: rename them in Arabic and English, add new ones, or switch off ones no longer used.',
        ],
        ar: [
          'ابحث في الأوصاف وصفِّ حسب الفئة والقسم والتاريخ. استخدم القلم للتعديل وسلة المهملات للحذف (يُطلب منك التأكيد).',
          'تُنشأ مشتريات المخزون (فئة **المشتريات**) تلقائياً عند استلام المخزون، وتظهر بأيقونة صندوق ولا تُعدَّل إلا من جهة المخزون.',
          'إدارة **الفئات** لمدير النظام فقط: تغيير أسمائها بالعربية والإنكليزية، وإضافة فئات جديدة، وإيقاف ما لم يعد مستخدماً.',
        ],
      },
    ],
  },
  {
    id: 'reports',
    icon: 'monitoring',
    group: 'money',
    roles: FINANCE,
    title: { en: 'Reports', ar: 'التقارير' },
    blocks: [
      {
        k: 'p',
        en: 'Choose a period (**This month**, **Last month**, **Last 3 months**, **This year**, or any dates), and optionally one department. Everything is in dinars.',
        ar: 'اختر الفترة (**هذا الشهر** أو **الشهر الماضي** أو **آخر 3 أشهر** أو **هذه السنة** أو أي تواريخ)، ويمكنك اختيار قسم واحد. جميع المبالغ بالدينار.',
      },
      {
        k: 'list',
        en: [
          '**Collected**: payments actually received in the period.',
          '**Expenses**: all expenses in the period, including stock purchases.',
          '**Profit (or Loss)**: Collected minus Expenses.',
          '**Billed**: what visits in the period were billed after discounts, and how much discount was given.',
          '**Still owed**: every unpaid balance today, whatever the period.',
          '**Stock used**: the cost of the items used in visits in the period.',
          '**Income and expenses over time**: a chart by day (short periods) or by month. **Show as table** shows the same numbers as a table.',
          'Breakdowns of billed amounts **by department**, **by service** (with how many times) and **by practitioner**, plus **expenses by category**.',
          '**Patients who still owe**: names, phone numbers, oldest unpaid visit and balance, for follow-up calls.',
          '**Export to Excel** downloads the whole report, one sheet per section, in the current language.',
        ],
        ar: [
          '**المقبوض**: الدفعات المستلمة فعلاً خلال الفترة.',
          '**المصاريف**: كل المصاريف خلال الفترة، بما فيها مشتريات المخزون.',
          '**الربح (أو الخسارة)**: المقبوض ناقص المصاريف.',
          '**المفوتر**: ما فُوتر لزيارات الفترة بعد الخصم، ومقدار الخصومات.',
          '**غير المسدد**: كل الأرصدة غير المدفوعة اليوم، بغض النظر عن الفترة.',
          '**المواد المستخدمة**: كلفة المواد المستخدمة في زيارات الفترة.',
          '**الإيرادات والمصاريف عبر الزمن**: مخطط يومي (للفترات القصيرة) أو شهري. و**عرض كجدول** يعرض الأرقام نفسها في جدول.',
          'توزيع المبالغ المفوترة **حسب القسم** و**حسب الخدمة** (مع عدد المرات) و**حسب الطبيب**، و**المصاريف حسب الفئة**.',
          '**مرضى عليهم مبالغ**: الأسماء والهواتف وأقدم زيارة غير مدفوعة والرصيد، للمتابعة الهاتفية.',
          '**تصدير إلى Excel** ينزّل التقرير كاملاً، بورقة لكل قسم، باللغة الحالية.',
        ],
      },
      {
        k: 'tip',
        en: 'Why do Collected and Billed differ? Billed counts the visits of the period; Collected counts the money received in the period, including payments for older visits.',
        ar: 'لماذا يختلف المقبوض عن المفوتر؟ المفوتر يحسب زيارات الفترة، أما المقبوض فيحسب الأموال المستلمة خلال الفترة، بما فيها دفعات زيارات أقدم.',
      },
    ],
  },

  // ───────────────────────── Stock and services
  {
    id: 'inventory',
    icon: 'inventory_2',
    group: 'stock',
    title: { en: 'Inventory', ar: 'المخزون' },
    blocks: [
      {
        k: 'p',
        en: 'Everyone can view the stock of their departments. Only the Admin, Manager and Inventory keeper can add items, receive stock and correct counts.',
        ar: 'يمكن للجميع الاطلاع على مخزون أقسامهم، ولا يستطيع إضافة المواد واستلام المخزون وتصحيح الكميات إلا مدير النظام والمدير وأمين المخزن.',
      },
      {
        k: 'list',
        en: [
          'Each item has one unit (piece, ml, g, vial, syringe, bottle, box, pair), a department or **Shared** (used by all departments), a **low-stock alert level** and an optional **expiry date**.',
          'Alerts at the top show how many items are low and how many expire within 60 days. Click them to filter the list.',
          'In the list, a red quantity with a warning sign means low stock. Expiry dates are marked **Expires soon** (within 60 days) or **Expired**.',
          'Filter by search, department, **Low stock**, **Expiring**, or **Not in use**.',
        ],
        ar: [
          'لكل مادة وحدة واحدة (قطعة، مل، غم، قنينة، حقنة، عبوة، علبة، زوج)، وقسم أو **مشتركة** (تستخدمها جميع الأقسام)، و**حد تنبيه للمخزون**، و**تاريخ انتهاء** اختياري.',
          'تُظهر التنبيهات في الأعلى عدد المواد المنخفضة وعدد المواد التي تنتهي خلال 60 يوماً، واضغط عليها لتصفية القائمة.',
          'في القائمة، الكمية الحمراء مع علامة تحذير تعني مخزوناً منخفضاً، وتُعلَّم تواريخ الانتهاء بـ **تنتهي قريباً** (خلال 60 يوماً) أو **منتهية**.',
          'صفِّ بالبحث أو القسم أو **مخزون منخفض** أو **قريبة الانتهاء** أو **غير مستخدمة**.',
        ],
      },
      { k: 'h', en: 'Add an item', ar: 'إضافة مادة' },
      {
        k: 'steps',
        en: [
          'Press **Add item**. Enter the Arabic and English names, the unit, the alert level and the expiry date if any.',
          'Choose the department, or **Shared** (only clinic-wide roles can create shared items).',
          'Under **Stock on hand now**, enter what you have, its unit cost and currency. This is recorded as a delivery and as a purchase expense.',
          'Save. To stop using an item later, edit it and switch off **In use**; its history is kept.',
        ],
        ar: [
          'اضغط **إضافة مادة**. أدخل الاسم بالعربية والإنكليزية والوحدة وحد التنبيه وتاريخ الانتهاء إن وُجد.',
          'اختر القسم أو **مشتركة** (لا ينشئ المواد المشتركة إلا من يرى جميع الأقسام).',
          'تحت **المخزون الموجود الآن** أدخل الكمية الموجودة وكلفة الوحدة والعملة، وتُسجَّل كشحنة مستلمة وكمصروف مشتريات.',
          'احفظ. ولإيقاف استخدام مادة لاحقاً عدّلها وأوقف **مستخدمة**، ويبقى سجلها محفوظاً.',
        ],
      },
      { k: 'h', en: 'Receive a delivery', ar: 'استلام شحنة' },
      {
        k: 'steps',
        en: [
          'Press **Receive stock** on the item.',
          'Enter the quantity, unit cost and currency. The total (and its dinar value for dollars) shows below.',
          'Enter the date received, the supplier, and the new expiry date (leave empty to keep the current one).',
          'Press **Receive stock**. The quantity goes up and a purchase expense is recorded automatically.',
        ],
        ar: [
          'اضغط **استلام مخزون** على المادة.',
          'أدخل الكمية وكلفة الوحدة والعملة، ويظهر المجموع في الأسفل (وقيمته بالدينار للدولار).',
          'أدخل تاريخ الاستلام والمورّد وتاريخ الانتهاء الجديد (اتركه فارغاً للإبقاء على الحالي).',
          'اضغط **استلام مخزون**. تزداد الكمية ويُسجَّل مصروف شراء تلقائياً.',
        ],
      },
      { k: 'h', en: 'Correct a count and see history', ar: 'تصحيح الكمية ورؤية السجل' },
      {
        k: 'list',
        en: [
          '**Correct count** (⋮ menu): type the actual count on the shelf and the reason (stock-take, broken, expired and thrown away). Use it only for real corrections, not for deliveries.',
          '**Stock history** (⋮ menu): every change with date, what happened, the change, the balance after it and who did it. Visit lines link to the patient.',
          'Stock never goes below zero. Visits use stock automatically; see **Cases and visits**.',
        ],
        ar: [
          '**تصحيح الكمية** (قائمة ⋮): اكتب الكمية الفعلية على الرف والسبب (جرد، تالف، منتهي الصلاحية وأُتلف). استخدمه للتصحيحات الحقيقية فقط وليس للشحنات.',
          '**سجل المخزون** (قائمة ⋮): كل تغيير مع التاريخ وما حدث ومقدار التغيير والرصيد بعده ومن قام به. وترتبط سطور الزيارات بالمريض.',
          'لا ينزل المخزون تحت الصفر أبداً. وتخصم الزيارات المواد تلقائياً، راجع **الحالات والزيارات**.',
        ],
      },
    ],
  },
  {
    id: 'services',
    icon: 'spa',
    group: 'stock',
    title: { en: 'Services and prices', ar: 'الخدمات والأسعار' },
    blocks: [
      {
        k: 'p',
        en: 'The service catalog lists what each department offers, with its price (in IQD or USD), its usual duration and the items it normally uses. Everyone can view it; only the Admin and Manager can change it.',
        ar: 'تعرض قائمة الخدمات ما يقدمه كل قسم مع سعره (بالدينار أو الدولار) ومدته المعتادة والمواد التي يستخدمها عادةً. يمكن للجميع الاطلاع عليها، ولا يعدّلها إلا مدير النظام والمدير.',
      },
      {
        k: 'steps',
        en: [
          'Press **Add service** (or the pencil on a service).',
          'Enter the Arabic and English names, department, duration, price and currency.',
          'Under **Items it normally uses**, press **Add item** for each item and its quantity per session. Only the department\'s items and shared items can be chosen.',
          'Save. To stop offering a service, edit it and switch off **Offered**. **Show services no longer offered** brings them back into the list.',
        ],
        ar: [
          'اضغط **إضافة خدمة** (أو القلم على الخدمة).',
          'أدخل الاسم بالعربية والإنكليزية والقسم والمدة والسعر والعملة.',
          'تحت **المواد التي تستخدمها عادةً** اضغط **إضافة مادة** لكل مادة مع كميتها في الجلسة. ولا يمكن اختيار إلا مواد القسم والمواد المشتركة.',
          'احفظ. ولإيقاف تقديم خدمة عدّلها وأوقف **متاحة**، و**عرض الخدمات غير المتاحة** يعيدها إلى القائمة.',
        ],
      },
      {
        k: 'tip',
        en: 'A price change applies to new visits only. Visits already recorded keep the price they were billed at.',
        ar: 'يُطبَّق تغيير السعر على الزيارات الجديدة فقط، وتحتفظ الزيارات المسجلة بالسعر الذي فُوترت به.',
      },
    ],
  },

  // ───────────────────────── Administration
  {
    id: 'staff',
    icon: 'group',
    group: 'admin',
    roles: ['admin'],
    title: { en: 'Staff accounts', ar: 'حسابات الموظفين' },
    blocks: [
      {
        k: 'steps',
        en: [
          'Open **Staff accounts** and press **Add staff member**.',
          'Enter the username (used to sign in), first and last name, phone, role and departments.',
          'Set a first password: at least 8 characters, not only numbers. Give it to the person privately.',
          'Save.',
        ],
        ar: [
          'افتح **حسابات الموظفين** واضغط **إضافة موظف**.',
          'أدخل اسم المستخدم (لتسجيل الدخول) والاسم الأول والأخير والهاتف والدور والأقسام.',
          'حدد كلمة مرور أولى: 8 أحرف على الأقل وليست أرقاماً فقط، وسلّمها للشخص على انفراد.',
          'احفظ.',
        ],
      },
      {
        k: 'list',
        en: [
          'Departments matter for Doctors and Inventory keepers: they only see the departments you tick. For other roles the list is for information only.',
          '**Set password** (⋮ menu) gives someone a new password when they forget theirs.',
          '**Deactivate** stops a person from signing in while keeping everything they recorded. **Activate** lets them back in.',
          'Search staff by name or username and filter by role and status.',
        ],
        ar: [
          'الأقسام مهمة للطبيب وأمين المخزن لأنهم لا يرون إلا الأقسام التي تحددها. أما لبقية الأدوار فالقائمة للمعلومات فقط.',
          '**تعيين كلمة المرور** (قائمة ⋮) يعطي الموظف كلمة مرور جديدة عند نسيانها.',
          '**إيقاف** يمنع الشخص من تسجيل الدخول مع الإبقاء على كل ما سجّله، و**تفعيل** يعيده.',
          'ابحث عن الموظفين بالاسم أو اسم المستخدم وصفِّ حسب الدور والحالة.',
        ],
      },
    ],
  },
  {
    id: 'departments',
    icon: 'apartment',
    group: 'admin',
    roles: ['admin'],
    title: { en: 'Departments', ar: 'الأقسام' },
    blocks: [
      {
        k: 'p',
        en: '**Departments** lists the clinic\'s departments with their Arabic and English names. Press **Add department** to create one, or edit an existing one. Switching a department off hides it from new choices without deleting its history.',
        ar: 'تعرض **الأقسام** أقسام العيادة بأسمائها العربية والإنكليزية. اضغط **إضافة قسم** لإنشاء قسم، أو عدّل قسماً موجوداً. وإيقاف القسم يخفيه من الخيارات الجديدة دون حذف سجله.',
      },
    ],
  },

  // ───────────────────────── Help
  {
    id: 'faq',
    icon: 'help',
    group: 'more',
    title: { en: 'Common questions and problems', ar: 'أسئلة ومشاكل شائعة' },
    blocks: [
      {
        k: 'list',
        en: [
          '**I can\'t find a patient.** Try the phone number or file number. Doctors only see patients with a case in their departments; ask reception to open a case in your department.',
          '**A screen is missing from my menu.** Your role does not include it. See **Roles and departments**.',
          '**The visit won\'t save because of stock.** Lower the quantity to what was really used, or ask the inventory keeper to receive the delivery first.',
          '**I booked the wrong time.** Drag the appointment to the right slot, or open it and edit it.',
          '**The patient paid too much / I recorded the wrong amount.** Ask the Accountant, Manager or Admin to remove the payment, then record the correct one.',
          '**Prices in dollars look different from yesterday.** Bills keep the rate of the day they were created; new bills use the current rate.',
          '**The receipt prints with web addresses at the top.** Turn off "Headers and footers" in the print window.',
          '**I was signed out.** Sign in again. If it keeps happening, tell the admin.',
          '**Something looks wrong or an error appears.** Note what you did and the message, then tell the admin.',
        ],
        ar: [
          '**لا أجد المريض.** جرّب رقم الهاتف أو رقم الملف. لا يرى الطبيب إلا المرضى الذين لهم حالة في أقسامه، فاطلب من الاستقبال فتح حالة في قسمك.',
          '**شاشة غير موجودة في قائمتي.** دورك لا يشملها. راجع **الأدوار والأقسام**.',
          '**الزيارة لا تُحفظ بسبب المخزون.** قلّل الكمية إلى ما استُخدم فعلاً، أو اطلب من أمين المخزن استلام الشحنة أولاً.',
          '**حجزت وقتاً خاطئاً.** اسحب الموعد إلى الوقت الصحيح أو افتحه وعدّله.',
          '**دفع المريض أكثر / سجّلت مبلغاً خاطئاً.** اطلب من المحاسب أو المدير أو مدير النظام حذف الدفعة ثم سجّل الصحيحة.',
          '**الأسعار بالدولار تختلف عن الأمس.** تحتفظ الفواتير بسعر يوم إنشائها، والفواتير الجديدة تستخدم السعر الحالي.',
          '**يُطبع الوصل مع عناوين مواقع في الأعلى.** أوقف خيار "الرؤوس والتذييلات" في نافذة الطباعة.',
          '**تم تسجيل خروجي.** سجّل الدخول مرة أخرى، وإذا تكرر ذلك أخبر مدير النظام.',
          '**يبدو شيء خاطئاً أو ظهر خطأ.** دوّن ما قمت به والرسالة ثم أخبر مدير النظام.',
        ],
      },
    ],
  },
  {
    id: 'glossary',
    icon: 'menu_book',
    group: 'more',
    title: { en: 'Glossary', ar: 'المصطلحات' },
    blocks: [
      {
        k: 'list',
        en: [
          '**File number**: the patient\'s permanent number, like P-00012.',
          '**Case**: one course of treatment in one department.',
          '**Visit**: one session, with its services, items and notes.',
          '**Check-in / Patient arrived**: turning an appointment into a visit.',
          '**No-show**: the patient did not come and did not cancel.',
          '**Bill (invoice)**: what a visit costs, INV-00001. **Receipt**: the printed bill with its payments; payment numbers look like R-00001.',
          '**Balance**: what is still owed on a bill or by a patient.',
          '**Shared item**: a stock item used by all departments.',
          '**Low-stock alert level**: when stock falls to this amount, the item is flagged.',
          '**Dollar rate**: dinars per one US dollar, saved with every money entry.',
        ],
        ar: [
          '**رقم الملف**: الرقم الدائم للمريض مثل P-00012.',
          '**الحالة**: مسار علاجي واحد في قسم واحد.',
          '**الزيارة**: جلسة واحدة بخدماتها وموادها وملاحظاتها.',
          '**حضر المريض**: تحويل الموعد إلى زيارة.',
          '**لم يحضر**: لم يأتِ المريض ولم يلغِ موعده.',
          '**الفاتورة**: كلفة الزيارة، مثل INV-00001. **الوصل**: الفاتورة المطبوعة مع دفعاتها، وأرقام الدفعات مثل R-00001.',
          '**المتبقي (الرصيد)**: ما زال مستحقاً على الفاتورة أو على المريض.',
          '**مادة مشتركة**: مادة مخزون تستخدمها جميع الأقسام.',
          '**حد التنبيه للمخزون**: عندما تنخفض الكمية إلى هذا الحد تُعلَّم المادة.',
          '**سعر الدولار**: عدد الدنانير لكل دولار، ويُحفظ مع كل قيد مالي.',
        ],
      },
    ],
  },
];
