/**
 * المنطق البرمجي لتطبيق "ميزانية العائلة" - نظام الأظرفة الـ 23
 * متوافق 100% مع الصفحات الأربعة:
 * 1. الأظرفة الموحدة (الخطة المرجعية المحدثة - قراءة فقط)
 * 2. المصاريف اليومية (إضافة / تعديل / حذف)
 * 3. استلاف الأظرفة (إضافة سلفة أو تحويل / تسديد المبلغ المرجع / مسح، مع الحفاظ على معادلات العمودين H و J)
 * 4. تغذية الأظرفة (تغذية وتعديل الدورات الشهرية ومنح المردودية في العمود D والأعمدة H:AD فقط)
 */

const STORAGE_KEYS = {
  DATA: 'family_budget_sheet_data_v10',
  SCRIPT_URL: 'family_budget_script_url_v2'
};

// خريطة الأشهر المعتمدة في جدول "تغذية الأظرفة"
const MONTH_NAME_TO_NUM = {
  'جانفي': '01',
  'فيفري': '02',
  'مارس': '03',
  'أفريل': '04',
  'ماي': '05',
  'جوان': '06',
  'جويلية': '07',
  'أوت': '08',
  'سبتمبر': '09',
  'أكتوبر': '10',
  'نوفمبر': '11',
  'ديسمبر': '12'
};

// ألوان مميزة للأظرفة الـ 23 للرسوم البيانية
const ENVELOPE_COLORS = [
  '#10b981', '#059669', '#ef4444', '#f59e0b', '#3b82f6', '#6366f1', '#14b8a6',
  '#8b5cf6', '#ec4899', '#d946ef', '#0ea5e9', '#2563eb', '#4f46e5',
  '#eab308', '#84cc16', '#f97316', '#a855f7', '#06b6d4', '#3b82f6', '#10b981',
  '#f43f5e', '#14b8a6', '#64748b'
];

// خريطة التصنيفات المعتمدة في شيت "الأظرفة الموحدة" (أساسيات، كماليات، استثمار وادخار، احتياطي وتدوير)
const MAJOR_CATEGORY_MAP = {
  'ريفيطيمة': 'أساسيات',
  'خضر وفواكه': 'أساسيات',
  'لحوم ودجاج وحليب': 'أساسيات',
  'لحوم ودجاج وبيض': 'أساسيات',
  'خبز وبيض وإضافات': 'أساسيات',
  'خبز وحليب وإضافات': 'أساسيات',
  'فواتير اتصالات': 'أساسيات',
  'ليسانس وحضري': 'أساسيات',
  'التنظيف': 'أساسيات',
  'دروس خصوصية': 'أساسيات',
  'ملابس': 'أساسيات',
  'كهرباء': 'أساسيات',
  'أدوات مدرسية': 'أساسيات',
  'صيانة منزلية': 'أساسيات',
  'أثاث منزلي': 'أساسيات',
  'فواتير غير دورية': 'أساسيات',
  'فاتورة الهاتف': 'أساسيات',
  'عناية جسدية': 'كماليات',
  'كتب': 'كماليات',
  'إلكترونيات': 'كماليات',
  'سفر': 'كماليات',
  'ملابس موسمية': 'كماليات',
  'بشير': 'استثمار وادخار',
  'موطو': 'استثمار وادخار',
  'إدخار': 'استثمار وادخار',
  'فائض / طوارئ': 'احتياطي وتدوير'
};

// خريطة نوع الحساب المرتبط بكل ظرف كما في جدول "الأظرفة الموحدة" الرسمي
const ENVELOPE_ACCOUNT_MAP = {
  'ريفيطيمة': 'كاش',
  'خضر وفواكه': 'كاش',
  'لحوم ودجاج وحليب': 'كاش',
  'لحوم ودجاج وبيض': 'كاش',
  'خبز وبيض وإضافات': 'كاش',
  'خبز وحليب وإضافات': 'كاش',
  'فواتير اتصالات': 'حساب جاري',
  'ليسانس وحضري': 'كاش',
  'التنظيف': 'كاش',
  'دروس خصوصية': 'كاش',
  'ملابس': 'كاش',
  'كهرباء': 'حساب جاري',
  'أدوات مدرسية': 'كاش',
  'صيانة منزلية': 'كاش',
  'أثاث منزلي': 'حساب جاري',
  'فواتير غير دورية': 'حساب جاري',
  'فاتورة الهاتف': 'حساب جاري',
  'عناية جسدية': 'كاش',
  'كتب': 'حساب جاري',
  'إلكترونيات': 'حساب جاري',
  'سفر': 'حساب جاري',
  'ملابس موسمية': 'حساب جاري',
  'بشير': 'حساب جاري',
  'موطو': 'حساب جاري',
  'إدخار': 'حساب جاري',
  'فائض / طوارئ': 'حساب جاري'
};

// الحالة العامة للتطبيق
let state = {
  scriptUrl: localStorage.getItem(STORAGE_KEYS.SCRIPT_URL) || '',
  selectedPeriod: null, // 'YYYY-MM' أو 'ALL' (يُضبط افتراضياً على آخر شهر في القائمة)
  userSelectedPeriod: false,
  currentTab: 'dashboard', // 'dashboard' | 'expenses' | 'loans' | 'feeding'
  envelopeGroupFilter: 'ALL', // 'ALL' | 'الصرف الدوري' | 'الإدخار والتراكم'
  envelopeDesign: localStorage.getItem('family_budget_env_design') || 'cards', // 'cards' | 'circular' | 'grouped' | 'wallet' | 'table'
  feedingRefCategoryFilter: 'ALL', // 'ALL' | 'أساسيات' | 'كماليات' | 'إدخار'
  loanTypeFilter: 'ALL', // 'ALL' | 'سلفة مؤقتة' | 'تحويل للادخار'
  loanStatusFilter: 'ALL', // 'ALL' | 'UNPAID' | 'معلق' | 'مسترجع جزئيا' | 'تم الإرجاع' | 'تم التحويل'
  pieChartFilter: 'ALL', // 'ALL' | 'CAT_ESSENTIALS' | 'CAT_LUXURIES' | 'CAT_SAVINGS' | 'GRP_SPENDING' | 'GRP_SAVINGS'
  pieChartMetric: 'SPENT', // 'SPENT' | 'ALLOCATED' | 'NET_BALANCE'
  editingCycleRowIndex: null,
  expandedEnvelopes: new Set(),
  collapsedCategories: new Set(),
  data: null
};

// مراجع الرسوم البيانية
let charts = {
  budgetVsActual: null,
  categoryPie: null,
  timeline: null,
  paymentMethod: null,
  beneficiaryPie: null
};

function parseBeneficiaries(val) {
  if (Array.isArray(val)) {
    return val.map(v => String(v || '').trim()).filter(Boolean);
  }
  const s = String(val || '').trim();
  if (!s) return [];
  return s.split(/[،,+/]+/).map(x => x.trim()).filter(Boolean);
}

function getAllBeneficiariesList() {
  const fromSheet = (state.data && Array.isArray(state.data.beneficiaries)) ? state.data.beneficiaries : [];
  const seen = new Set();
  const res = [];
  const add = (name) => {
    const clean = String(name || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      res.push(clean);
    }
  };
  fromSheet.forEach(add);
  // دمج أي مستفيدين مسجلين في المصاريف السابقة حتى لا يضيع أي اسم في الفلتر أو التعديل
  if (state.data && Array.isArray(state.data.expenses)) {
    state.data.expenses.forEach(e => {
      parseBeneficiaries(e.beneficiaries).forEach(add);
    });
  }
  return res;
}

function renderExpenseBeneficiaryCheckboxes(selectedList = []) {
  const container = document.getElementById('expBeneficiariesContainer');
  if (!container) return;
  const selectedSet = new Set(parseBeneficiaries(selectedList));
  const allBens = getAllBeneficiariesList();
  selectedSet.forEach(b => {
    if (!allBens.includes(b)) allBens.push(b);
  });

  if (allBens.length === 0) {
    container.innerHTML = `<span class="text-xs text-slate-400">لا يوجد مستفيدون محمّلون بعد — اضغط "مزامنة" لقراءة صفحة المستفيدين من الشيت</span>`;
    return;
  }

  container.innerHTML = allBens.map(name => {
    const checked = selectedSet.has(name) ? 'checked' : '';
    return `
      <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-teal-400 cursor-pointer transition text-xs font-bold text-slate-700 select-none has-[:checked]:bg-teal-50 has-[:checked]:border-teal-500 has-[:checked]:text-teal-800">
        <input type="checkbox" class="exp-beneficiary-checkbox accent-teal-600 w-3.5 h-3.5 rounded" value="${escapeHtml(name)}" ${checked} />
        <span>${escapeHtml(name)}</span>
      </label>
    `;
  }).join('');
}

function openBeneficiaryExpenses(benName) {
  const filterEnv = document.getElementById('filterEnvelopeSelect');
  if (filterEnv) filterEnv.value = 'ALL';
  const filterBen = document.getElementById('filterBeneficiarySelect');
  if (filterBen) filterBen.value = benName;
  const filterDay = document.getElementById('filterDaySelect');
  if (filterDay) filterDay.value = 'ALL';
  const searchInput = document.getElementById('searchExpenseInput');
  if (searchInput) searchInput.value = '';
  const paySelect = document.getElementById('filterPaymentSelect');
  if (paySelect) paySelect.value = 'ALL';
  switchTab('expenses');
  renderExpensesList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast(`👤 عرض مصاريف المستفيد: ${benName === '__NONE__' ? 'بدون مستفيد محدد' : benName}`);
}

// نسخة مطابقة تماماً لجدول "الأظرفة الموحدة" الرسمي في ملف Google Sheet
function getInitialSheetSnapshot() {
  const envelopesMeta = [
    // أساسيات (14 ظرفاً)
    { colIndex: 8, name: 'ريفيطيمة', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 20000, bonusRef: 5100, novAlloc: 20000, accumulationMonths: 0 },
    { colIndex: 9, name: 'خضر وفواكه', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 10000, bonusRef: 2430, novAlloc: 10000, accumulationMonths: 0 },
    { colIndex: 10, name: 'لحوم ودجاج وحليب', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 10000, bonusRef: 2460, novAlloc: 10000, accumulationMonths: 0 },
    { colIndex: 11, name: 'خبز وبيض وإضافات', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 4000, bonusRef: 960, novAlloc: 4000, accumulationMonths: 0 },
    { colIndex: 12, name: 'فواتير اتصالات', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'حساب جاري', salaryRef: 3700, bonusRef: 0, novAlloc: 3700, accumulationMonths: 0 },
    { colIndex: 13, name: 'ليسانس وحضري', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 700, bonusRef: 0, novAlloc: 700, accumulationMonths: 0 },
    { colIndex: 14, name: 'التنظيف', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 1500, bonusRef: 0, novAlloc: 1500, accumulationMonths: 0 },
    { colIndex: 15, name: 'دروس خصوصية', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 5000, bonusRef: 0, novAlloc: 5000, accumulationMonths: 0 },
    { colIndex: 16, name: 'ملابس', majorCategory: 'أساسيات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 4500, bonusRef: 0, novAlloc: 4500, accumulationMonths: 0 },
    { colIndex: 20, name: 'كهرباء', majorCategory: 'أساسيات', group: 'الإدخار والتراكم', accountType: 'حساب جاري', salaryRef: 2000, bonusRef: 0, novAlloc: 2000, accumulationMonths: 3 },
    { colIndex: 21, name: 'أدوات مدرسية', majorCategory: 'أساسيات', group: 'الإدخار والتراكم', accountType: 'كاش', salaryRef: 1400, bonusRef: 0, novAlloc: 1400, accumulationMonths: 12 },
    { colIndex: 22, name: 'صيانة منزلية', majorCategory: 'أساسيات', group: 'الإدخار والتراكم', accountType: 'كاش', salaryRef: 3300, bonusRef: 0, novAlloc: 3300, accumulationMonths: 12 },
    { colIndex: 23, name: 'أثاث منزلي', majorCategory: 'أساسيات', group: 'الإدخار والتراكم', accountType: 'حساب جاري', salaryRef: 1800, bonusRef: 0, novAlloc: 1800, accumulationMonths: 12 },
    { colIndex: 24, name: 'فواتير غير دورية', majorCategory: 'أساسيات', group: 'الإدخار والتراكم', accountType: 'حساب جاري', salaryRef: 600, bonusRef: 0, novAlloc: 600, accumulationMonths: 2 },
    // كماليات (5 أظرفة)
    { colIndex: 17, name: 'عناية جسدية', majorCategory: 'كماليات', group: 'الصرف الدوري', accountType: 'كاش', salaryRef: 5000, bonusRef: 0, novAlloc: 5000, accumulationMonths: 0 },
    { colIndex: 25, name: 'كتب', majorCategory: 'كماليات', group: 'الإدخار والتراكم', accountType: 'حساب جاري', salaryRef: 1000, bonusRef: 0, novAlloc: 1000, accumulationMonths: 6 },
    { colIndex: 26, name: 'إلكترونيات', majorCategory: 'كماليات', group: 'الإدخار والتراكم', accountType: 'حساب جاري', salaryRef: 5000, bonusRef: 0, novAlloc: 5000, accumulationMonths: 12 },
    { colIndex: 27, name: 'سفر', majorCategory: 'كماليات', group: 'الإدخار والتراكم', accountType: 'حساب جاري', salaryRef: 0, bonusRef: 27000, novAlloc: 0, accumulationMonths: 12 },
    { colIndex: 28, name: 'ملابس موسمية', majorCategory: 'كماليات', group: 'الإدخار والتراكم', accountType: 'حساب جاري', salaryRef: 5000, bonusRef: 0, novAlloc: 5000, accumulationMonths: 6 },
    // استثمار وادخار (3 أظرفة)
    { colIndex: 18, name: 'بشير', majorCategory: 'استثمار وادخار', group: 'الصرف الدوري', accountType: 'حساب جاري', salaryRef: 5000, bonusRef: 0, novAlloc: 5000, accumulationMonths: 0 },
    { colIndex: 19, name: 'موطو', majorCategory: 'استثمار وادخار', group: 'الصرف الدوري', accountType: 'حساب جاري', salaryRef: 6900, bonusRef: 0, novAlloc: 6900, accumulationMonths: 0 },
    { colIndex: 29, name: 'إدخار', majorCategory: 'استثمار وادخار', group: 'الإدخار والتراكم', accountType: 'حساب جاري', salaryRef: 7800, bonusRef: 14400, novAlloc: 7800, accumulationMonths: 12 },
    // احتياطي وتدوير (ظرف 1)
    { colIndex: 30, name: 'فائض / طوارئ', majorCategory: 'احتياطي وتدوير', group: 'احتياطي وتدوير', accountType: 'حساب جاري', salaryRef: 0, bonusRef: 0, novAlloc: 0, accumulationMonths: 12 }
  ];

  const novAllocations = {};
  const emptyAllocations = {};
  envelopesMeta.forEach(e => {
    novAllocations[e.name] = e.novAlloc;
    emptyAllocations[e.name] = '';
  });

  const cycleDefs = [
    { rowIndex: 12, monthName: 'نوفمبر', year: 2026, incomeType: 'راتب شهري', receivedAmount: 104200, allocations: { ...novAllocations } },
    { rowIndex: 13, monthName: 'ديسمبر', year: 2026, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 14, monthName: 'ديسمبر', year: 2026, incomeType: 'مردودية', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 15, monthName: 'جانفي', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 16, monthName: 'فيفري', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 17, monthName: 'مارس', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 18, monthName: 'مارس', year: 2027, incomeType: 'مردودية', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 19, monthName: 'أفريل', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 20, monthName: 'ماي', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 21, monthName: 'جوان', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 22, monthName: 'جوان', year: 2027, incomeType: 'مردودية', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 23, monthName: 'جويلية', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 24, monthName: 'أوت', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 25, monthName: 'سبتمبر', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 26, monthName: 'سبتمبر', year: 2027, incomeType: 'مردودية', receivedAmount: '', allocations: { ...emptyAllocations } },
    { rowIndex: 27, monthName: 'أكتوبر', year: 2027, incomeType: 'راتب شهري', receivedAmount: '', allocations: { ...emptyAllocations } }
  ];

  const snapshot = {
    overview: {
      monthlySalary: 104200,
      quarterlyBonusMonthlyAvg: 17450,
      quarterlyBonusTotal: 52350,
      weightedMonthlyAvg: 121650,
      essentialsTotal: 72150,
      luxuriesTotal: 25000,
      savingsTotal: 24500,
      contingencyTotal: 0,
      cashTotal: 69150,
      currentAccountTotal: 52500,
      totalEnvelopesCount: 23,
      spendingEnvelopesCount: 12,
      savingsEnvelopesCount: 11,
      totalEnvelopesText: '23 ظرفاً'
    },
    accounts: {
      ccp: { key: 'ccp', name: 'حساب CCP', fullName: 'حساب بريدي جاري (CCP)', balance: 54138, totalIn: 104200, totalOut: 50062, currency: 'دج' },
      cash: { key: 'cash', name: 'كاش', fullName: 'كاش (نقدي)', balance: 50000, totalIn: 50000, totalOut: 0, currency: 'دج' },
      euro: { key: 'euro', name: 'حساب أورو', fullName: 'حساب يورو (EURO)', balance: 0, totalIn: 0, totalOut: 0, currency: '€' },
      usdt: { key: 'usdt', name: 'حساب USDT', fullName: 'حساب دولار رقمي (USDT)', balance: 0, totalIn: 0, totalOut: 0, currency: '$' }
    },
    accountsList: [
      { rowIndex: 5, key: 'ccp', name: 'حساب CCP', fullName: 'حساب CCP (حساب بريدي)', type: 'حساب بريدي', currency: 'دج', openingBalance: 0, paymentMethod: 'بريدي موب', totalIn: 104200, totalOut: 50062, balance: 54138, icon: 'fa-building-columns' },
      { rowIndex: 6, key: 'cash', name: 'كاش', fullName: 'كاش (محفظة نقدية)', type: 'محفظة نقدية', currency: 'دج', openingBalance: 0, paymentMethod: 'كاش', totalIn: 50000, totalOut: 0, balance: 50000, icon: 'fa-money-bill-wave' },
      { rowIndex: 7, key: 'euro', name: 'حساب أورو', fullName: 'حساب أورو (عملة أجنبية)', type: 'عملة أجنبية', currency: '€', openingBalance: 0, paymentMethod: 'حساب أورو', totalIn: 0, totalOut: 0, balance: 0, icon: 'fa-euro-sign' },
      { rowIndex: 8, key: 'usdt', name: 'حساب USDT', fullName: 'حساب USDT (عملة رقمية)', type: 'عملة رقمية', currency: '$', openingBalance: 0, paymentMethod: 'حساب USDT', totalIn: 0, totalOut: 0, balance: 0, icon: 'fa-coins' }
    ],
    transfers: [
      {
        rowIndex: 4,
        date: '2026-11-01',
        fromAccount: 'حساب CCP',
        toAccount: 'كاش',
        amount: 50062,
        fromCurrency: 'دج',
        exchangeRate: 1,
        fee: 62,
        netReceived: 50000,
        toCurrency: 'دج',
        note: 'سحب سيولة نقدية لتغذية المصاريف والأظرفة'
      }
    ],
    accountInflows: [
      {
        rowIndex: 8,
        date: '2026-11-01',
        statement: 'الراتب الشهري (نوفمبر)',
        incomeType: 'راتب شهري',
        toAccount: 'حساب CCP',
        amount: 104200,
        currency: 'دج',
        note: 'تحويل الراتب الشهري الثابت'
      }
    ],
    envelopes: envelopesMeta.map((e, i) => {
      const bonusMonthlyRef = Math.round((e.bonusRef || 0) / 3);
      const totalMonthlyAlloc = e.salaryRef + bonusMonthlyRef;
      const accumulationMonths = e.accumulationMonths || 0;
      const targetAmount = accumulationMonths > 0 ? (totalMonthlyAlloc * accumulationMonths) : 0;
      return {
        colIndex: e.colIndex,
        keyIndex: i,
        name: e.name,
        group: e.group,
        majorCategory: e.majorCategory || MAJOR_CATEGORY_MAP[e.name] || 'أساسيات',
        accountType: e.accountType || ENVELOPE_ACCOUNT_MAP[e.name] || 'كاش',
        salaryRef: e.salaryRef,
        bonusMonthlyRef: bonusMonthlyRef,
        totalMonthlyAllocated: totalMonthlyAlloc,
        bonusRef: e.bonusRef,
        annualFed: e.novAlloc,
        netBalance: e.novAlloc,
        accumulationMonths: accumulationMonths,
        targetAmount: targetAmount
      };
    }),
    feedingCycles: cycleDefs,
    expenses: [],
    loans: [],
    beneficiaries: ['أيوب', 'أسماء', 'أنس', 'أكرم', 'أمجد', 'العائلة', 'الأقارب', 'الأبوين', 'الأبناء'],
    recurringExpenses: [],
    recurringBills: [],
    goals: [
      {
        rowIndex: 8,
        name: 'جهاز تلفزيون 75 إنش',
        envelope: 'إلكترونيات',
        targetPrice: 110000,
        beneficiaries: 'العائلة',
        status: 'لم يتم الشراء',
        note: ''
      }
    ]
  };

  recalculateSheetFormulasLocally(snapshot);
  return snapshot;
}

// نسخة معطيات تجريبية واقعية غنية لمحاكاة التطبيق وقت العمل الفعلي بكافة تفاصيله
function getDemoWorkingSnapshot() {
  const base = getInitialSheetSnapshot();

  // 1. تغذية دورتين واقعيتين: راتب نوفمبر 2026 + راتب ومنحة مردودية ديسمبر 2026
  const decSalaryAlloc = {};
  const decBonusAlloc = {};
  base.envelopes.forEach(e => {
    decSalaryAlloc[e.name] = e.salaryRef;
    decBonusAlloc[e.name] = e.bonusRef;
  });

  base.feedingCycles.forEach(cycle => {
    if (cycle.monthName === 'نوفمبر' && cycle.year === 2026) {
      cycle.receivedAmount = 104000;
    } else if (cycle.monthName === 'ديسمبر' && cycle.year === 2026 && cycle.incomeType === 'راتب شهري') {
      cycle.receivedAmount = 104200;
      cycle.allocations = { ...decSalaryAlloc };
    } else if (cycle.monthName === 'ديسمبر' && cycle.year === 2026 && cycle.incomeType === 'مردودية') {
      cycle.receivedAmount = 52350;
      cycle.allocations = { ...decBonusAlloc };
    }
  });

  // 2. قائمة مصاريف يومية غنية وواقعية تغطي مختلف الأظرفة وطرق الدفع (كاش وبريدي موب)
  base.expenses = [
    {
      rowIndex: 2,
      date: '2026-10-30',
      envelope: 'خضر وفواكه',
      statement: 'شراء خضار وفواكه أسبوعية',
      amount: 2500,
      paymentMethod: 'كاش',
      note: 'مشتريات السوق الأسبوعي'
    },
    {
      rowIndex: 3,
      date: '2026-10-30',
      envelope: 'فواتير اتصالات',
      statement: 'تعبئة اشتراك إنترنت 4G',
      amount: 1500,
      paymentMethod: 'بريدي موب',
      note: 'دفع إلكتروني'
    },
    {
      rowIndex: 4,
      date: '2026-11-02',
      envelope: 'ريفيطيمة',
      statement: 'تموين غذائي شهري (زيت، سكر، سميد، قهوة، عجائن)',
      amount: 7200,
      paymentMethod: 'كاش',
      note: 'سوبرماركت البركة'
    },
    {
      rowIndex: 5,
      date: '2026-11-03',
      envelope: 'خبز وبيض وإضافات',
      statement: 'خبز طازج، حليب ولبن',
      amount: 450,
      paymentMethod: 'كاش',
      note: 'مخبزة النور'
    },
    {
      rowIndex: 6,
      date: '2026-11-04',
      envelope: 'لحوم ودجاج وحليب',
      statement: 'شراء دجاج وصفيحة بيض ولحم مفروم',
      amount: 3200,
      paymentMethod: 'كاش',
      note: 'الجزار'
    },
    {
      rowIndex: 7,
      date: '2026-11-05',
      envelope: 'ليسانس وحضري',
      statement: 'تعبئة بنزين للسيارة',
      amount: 1100,
      paymentMethod: 'كاش',
      note: 'محطة نفطال'
    },
    {
      rowIndex: 8,
      date: '2026-11-06',
      envelope: 'التنظيف',
      statement: 'مسحوق غسيل، معقم ومستلزمات نظافة منزلية',
      amount: 850,
      paymentMethod: 'كاش',
      note: 'محل المنظفات'
    },
    {
      rowIndex: 9,
      date: '2026-11-08',
      envelope: 'خضر وفواكه',
      statement: 'بطاطا، طماطم، بصل وفواكه متنوعة',
      amount: 2200,
      paymentMethod: 'كاش',
      note: 'سوق الخضر'
    },
    {
      rowIndex: 10,
      date: '2026-11-10',
      envelope: 'دروس خصوصية',
      statement: 'مستحقات الدروس الخصوصية (رياضيات وفيزياء)',
      amount: 2500,
      paymentMethod: 'كاش',
      note: 'قسط شهر نوفمبر'
    },
    {
      rowIndex: 11,
      date: '2026-11-11',
      envelope: 'فواتير اتصالات',
      statement: 'دفع فاتورة الهاتف الثابت والإنترنت المنزلي فايبر',
      amount: 2000,
      paymentMethod: 'بريدي موب',
      note: 'تطبيق بريدي موب'
    },
    {
      rowIndex: 12,
      date: '2026-11-12',
      envelope: 'عناية جسدية',
      statement: 'حلاقة ومستحضرات عناية شخصية',
      amount: 1700,
      paymentMethod: 'كاش',
      note: 'صالون الحلاقة'
    },
    {
      rowIndex: 13,
      date: '2026-11-13',
      envelope: 'خبز وبيض وإضافات',
      statement: 'أجبان، حليب، ياغورت وكرواسون',
      amount: 700,
      paymentMethod: 'كاش',
      note: 'بقالة الحي'
    },
    {
      rowIndex: 14,
      date: '2026-11-15',
      envelope: 'لحوم ودجاج وحليب',
      statement: 'سمك طازج وقطع دجاج',
      amount: 2800,
      paymentMethod: 'كاش',
      note: 'سوق السمك'
    },
    {
      rowIndex: 15,
      date: '2026-11-16',
      envelope: 'ملابس',
      statement: 'شراء كنزة وحذاء شتوي دافئ',
      amount: 3400,
      paymentMethod: 'بريدي موب',
      note: 'محل الألبسة'
    },
    {
      rowIndex: 16,
      date: '2026-11-17',
      envelope: 'صيانة منزلية',
      statement: 'تغيير قفل الباب وشراء شريط عازل للأنابيب',
      amount: 1300,
      paymentMethod: 'كاش',
      note: 'محل الخردوات'
    },
    {
      rowIndex: 17,
      date: '2026-11-18',
      envelope: 'كتب',
      statement: 'كتب تمارين مدرسية مساعدة وقواميس',
      amount: 850,
      paymentMethod: 'كاش',
      note: 'المكتبة المركزية'
    },
    {
      rowIndex: 18,
      date: '2026-11-19',
      envelope: 'أدوات مدرسية',
      statement: 'كراريس، أقلام، غراء وأوراق رسم',
      amount: 600,
      paymentMethod: 'كاش',
      note: 'مكتبة المدرسة'
    },
    {
      rowIndex: 19,
      date: '2026-11-20',
      envelope: 'موطو',
      statement: 'تغيير زيت المحرك وشمعة الإشعال للدراجة',
      amount: 2100,
      paymentMethod: 'كاش',
      note: 'ميكانيكي الدراجات'
    },
    {
      rowIndex: 20,
      date: '2026-11-21',
      envelope: 'فواتير غير دورية',
      statement: 'تسديد فاتورة اشتراك الهاتف النقال',
      amount: 300,
      paymentMethod: 'بريدي موب',
      note: 'دفع إلكتروني'
    },
    {
      rowIndex: 21,
      date: '2026-11-21',
      envelope: 'بشير',
      statement: 'مصروف شخصي نصف شهري بشير',
      amount: 2500,
      paymentMethod: 'كاش',
      note: 'منحة الجيب'
    },
    {
      rowIndex: 22,
      date: '2026-11-23',
      envelope: 'كهرباء',
      statement: 'تسديد شطر فاتورة سونلغاز (الكهرباء والغاز)',
      amount: 1800,
      paymentMethod: 'بريدي موب',
      note: 'الدفع الإلكتروني لسونلغاز'
    },
    {
      rowIndex: 23,
      date: '2026-11-25',
      envelope: 'خضر وفواكه',
      statement: 'مشتريات الخضار الأسبوعية',
      amount: 2100,
      paymentMethod: 'كاش',
      note: 'سوق الخضر'
    },
    {
      rowIndex: 24,
      date: '2026-11-26',
      envelope: 'خبز وبيض وإضافات',
      statement: 'خبز وحليب يومي',
      amount: 500,
      paymentMethod: 'كاش',
      note: 'المخبزة'
    },
    {
      rowIndex: 25,
      date: '2026-11-27',
      envelope: 'لحوم ودجاج وحليب',
      statement: 'دجاج وطبق بيض',
      amount: 2200,
      paymentMethod: 'كاش',
      note: 'محل الدواجن'
    },
    {
      rowIndex: 26,
      date: '2026-11-28',
      envelope: 'إلكترونيات',
      statement: 'شاحن هاتف أصلي وكابل وبطارية خارجية',
      amount: 2300,
      paymentMethod: 'بريدي موب',
      note: 'متجر الإلكترونيات'
    },
    {
      rowIndex: 27,
      date: '2026-11-29',
      envelope: 'ريفيطيمة',
      statement: 'مشتريات إضافية وتكملة مستلزمات المطبخ',
      amount: 3800,
      paymentMethod: 'كاش',
      note: 'ميني ماركت'
    },
    {
      rowIndex: 28,
      date: '2026-11-20',
      envelope: 'سفر',
      statement: 'عربون حجز رحلة عائلية لمنتجع حموي',
      amount: 3000,
      paymentMethod: 'بريدي موب',
      note: 'حجز إلكتروني'
    },
    {
      rowIndex: 29,
      date: '2026-11-16',
      envelope: 'ملابس موسمية',
      statement: 'شراء ألبسة شتوية للأولاد ومعاطف',
      amount: 3500,
      paymentMethod: 'كاش',
      note: 'متجر ملابس'
    },
    {
      rowIndex: 30,
      date: '2026-11-12',
      envelope: 'كتب',
      statement: 'اقتناء كتب علمية ومراجع تعليمية',
      amount: 1000,
      paymentMethod: 'كاش',
      note: 'المكتبة'
    },
    {
      rowIndex: 31,
      date: '2026-11-08',
      envelope: 'أدوات مدرسية',
      statement: 'شراء كراريس وأقلام وأغلفة',
      amount: 900,
      paymentMethod: 'كاش',
      note: 'مكتبة الحي'
    },
    {
      rowIndex: 32,
      date: '2026-11-18',
      envelope: 'صيانة منزلية',
      statement: 'قطع غيار ولوازم سباكة للحمام',
      amount: 1200,
      paymentMethod: 'كاش',
      note: 'محل العقاقير'
    },
    {
      rowIndex: 33,
      date: '2026-12-04',
      envelope: 'سفر',
      statement: 'عربون حجز فندق لعطلة نهاية الأسبوع العائلية (من رصيد المردودية)',
      amount: 6000,
      paymentMethod: 'بريدي موب',
      note: 'حجز إلكتروني'
    }
  ];

  // 3. عمليات استلاف وتحويل واقعية بين الأظرفة (تم الإرجاع، مسترجع جزئيا، وتحويل للادخار)
  base.loans = [
    {
      rowIndex: 2,
      date: '2026-10-25',
      type: 'سلفة مؤقتة',
      fromEnvelope: 'صيانة منزلية',
      toEnvelope: 'ليسانس وحضري',
      amount: 1000,
      reason: 'وقود طارئ',
      dueDate: '2026-11-05',
      status: 'تم الإرجاع',
      repaidAmount: 1000,
      remainingAmount: 0,
      note: 'تم إرجاع المبلغ كاملاً'
    },
    {
      rowIndex: 3,
      date: '2026-11-14',
      type: 'سلفة مؤقتة',
      fromEnvelope: 'صيانة منزلية',
      toEnvelope: 'ملابس',
      amount: 1500,
      reason: 'استكمال ثمن معطف شتوي',
      dueDate: '2026-12-10',
      status: 'مسترجع جزئيا',
      repaidAmount: 500,
      remainingAmount: 1000,
      note: 'أرجع 500 دج ومتبقي 1000 دج'
    },
    {
      rowIndex: 4,
      date: '2026-11-22',
      type: 'تحويل للادخار',
      fromEnvelope: 'بشير',
      toEnvelope: 'إدخار',
      amount: 1500,
      reason: 'توفير فائض المصروف الشخصي في حصالة الادخار',
      dueDate: '',
      status: 'تم التحويل',
      repaidAmount: 0,
      remainingAmount: 0,
      note: 'تحويل دائم للادخار'
    }
  ];

  recalculateSheetFormulasLocally(base);
  return base;
}

// محاكاة معادلات Google Sheets محلياً (نفس معادلات الصف 10 و 11 في تغذية الأظرفة ومعادلات H و J في استلاف الأظرفة)
function recalculateSheetFormulasLocally(data) {
  if (!data) return;

  // 1. حساب معادلات استلاف الأظرفة (العمود H الحالة والعمود J المتبقي)
  data.loans.forEach(loan => {
    const E = Number(loan.amount) || 0;
    const I = Number(loan.repaidAmount) || 0;
    const B = loan.type || 'سلفة مؤقتة';

    if (B === 'تحويل للادخار') {
      loan.remainingAmount = 0;
      loan.status = 'تم التحويل';
    } else {
      loan.remainingAmount = E - I;
      if (I > E) loan.status = 'خطأ';
      else if (I === 0) loan.status = 'معلق';
      else if (loan.remainingAmount <= 0) loan.status = 'تم الإرجاع';
      else loan.status = 'مسترجع جزئيا';
    }
  });

  // 2. حساب معادلات دورات التغذية (الأعمدة E, F, G في الصفوف 12..27)
  data.feedingCycles.forEach(cycle => {
    const vals = Object.values(cycle.allocations || {}).filter(v => v !== '' && v !== null && !isNaN(Number(v)));
    const hasAlloc = vals.length > 0;
    const sumAlloc = vals.reduce((s, v) => s + Number(v), 0);
    const hasReceived = cycle.receivedAmount !== '' && cycle.receivedAmount !== null;
    const D = Number(cycle.receivedAmount) || 0;

    cycle.distributedTotal = hasAlloc ? sumAlloc : 0;
    cycle.remainingBalance = (!hasReceived && !hasAlloc) ? 0 : (D - cycle.distributedTotal);

    if (!hasReceived && !hasAlloc) {
      cycle.status = '⚪ غير مسجل';
    } else if (!hasReceived) {
      cycle.status = '⚠️ بدون دخل مسجل';
    } else if (cycle.remainingBalance === 0) {
      cycle.status = '✅ متوازنة 100%';
    } else if (cycle.remainingBalance > 0) {
      cycle.status = '⚠️ يوجد فائض';
    } else {
      cycle.status = '❌ عجز مالي';
    }
  });

  // 3. حساب الصف 10 (إجمالي التغذية السنوية) والصف 11 (صافي رصيد كل ظرف) + الرصيد الإجمالي المخصص شهرياً (الراتب + حصة المردودية)
  data.envelopes.forEach(env => {
    const name = env.name;
    env.majorCategory = MAJOR_CATEGORY_MAP[name] || env.majorCategory || 'أساسيات';
    const salaryRef = Number(env.salaryRef) || 0;
    const bonusRef = Number(env.bonusRef) || 0;
    env.bonusMonthlyRef = Math.round(bonusRef / 3);
    env.totalMonthlyAllocated = salaryRef + env.bonusMonthlyRef;

    // حساب شهور التراكم والهدف المالي لحصالة الإدخار (الأظرفة التي أشهر تراكمها 0 هي أظرفة صرف دوري وليس لها هدف)
    const accMonths = (env.accumulationMonths !== undefined && env.accumulationMonths !== null && env.accumulationMonths !== '')
      ? Number(env.accumulationMonths)
      : (SAVINGS_ACCUMULATION_MAP[name] !== undefined ? SAVINGS_ACCUMULATION_MAP[name] : 0);
    env.accumulationMonths = accMonths;
    if (accMonths <= 0) {
      env.group = 'الصرف الدوري';
      env.targetAmount = 0;
    } else {
      env.group = 'الإدخار والتراكم';
      env.targetAmount = env.totalMonthlyAllocated * accMonths;
    }

    // الصف 10: مجموع تغذيات الظرف في كافة الدورات
    const annualFed = data.feedingCycles.reduce((sum, c) => {
      const v = c.allocations ? c.allocations[name] : '';
      return sum + (v === '' || v === null ? 0 : (Number(v) || 0));
    }, 0);
    env.annualFed = annualFed;

    // مجموع المصاريف اليومية من هذا الظرف
    const spent = data.expenses
      .filter(e => e.envelope === name)
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);

    // الاستلاف الوارد للظرف (سلفة مؤقتة: المتبقي J | تحويل للادخار: المبلغ E)
    const loanInTemp = data.loans
      .filter(l => l.toEnvelope === name && l.type === 'سلفة مؤقتة')
      .reduce((s, l) => s + (Number(l.remainingAmount) || 0), 0);
    const transferInPerm = data.loans
      .filter(l => l.toEnvelope === name && l.type === 'تحويل للادخار')
      .reduce((s, l) => s + (Number(l.amount) || 0), 0);

    // الاستلاف الصادر من الظرف
    const loanOutTemp = data.loans
      .filter(l => l.fromEnvelope === name && l.type === 'سلفة مؤقتة')
      .reduce((s, l) => s + (Number(l.remainingAmount) || 0), 0);
    const transferOutPerm = data.loans
      .filter(l => l.fromEnvelope === name && l.type === 'تحويل للادخار')
      .reduce((s, l) => s + (Number(l.amount) || 0), 0);

    env.netBalance = annualFed - spent + loanInTemp + transferInPerm - loanOutTemp - transferOutPerm;
  });
}

// التهيئة عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', () => {
  // مسح أي كاش قديم في المتصفح لضمان عمل أحدث إصدار من الكود دائماً
  if ('caches' in window) {
    caches.keys().then(keys => keys.forEach(k => caches.delete(k))).catch(() => { });
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(regs => {
      regs.forEach(reg => reg.update());
    }).catch(() => { });
  }

  const saved = localStorage.getItem(STORAGE_KEYS.DATA);
  state.data = saved ? JSON.parse(saved) : getInitialSheetSnapshot();

  recalculateSheetFormulasLocally(state.data);

  populateMonthSelector();
  updateConnectionStatusUI();
  renderAll();

  if (state.scriptUrl) {
    syncWithGoogleSheets(true);
  }
});

function saveToLocal() {
  recalculateSheetFormulasLocally(state.data);
  localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(state.data));
}

// تعبئة قائمة اختيار الشهر في الشريط العلوي
function populateMonthSelector() {
  const sel = document.getElementById('monthSelector');
  if (!sel) return;

  // استخراج الأشهر من دورات التغذية + أشهر المصاريف المسجلة
  const monthOptionsMap = new Map();
  monthOptionsMap.set('ALL', '📊 كل الفترات (إجمالي التغذية والمصاريف)');

  // إضافة أي شهر موجود في المصاريف ولم يُسجل في دورات التغذية بعد (تلقائياً لجميع الأشهر)
  const numToMonthName = {};
  Object.entries(MONTH_NAME_TO_NUM).forEach(([mName, mNum]) => {
    numToMonthName[mNum] = mName;
  });

  const allMonthsSet = new Map();
  (state.data.expenses || []).forEach(e => {
    const ym = String(e.date || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym)) {
      const [y, m] = ym.split('-');
      const mName = numToMonthName[m] || m;
      if (!allMonthsSet.has(ym)) {
        allMonthsSet.set(ym, `📅 ${mName} ${y}`);
      }
    }
  });

  (state.data.feedingCycles || []).forEach(c => {
    const mNum = MONTH_NAME_TO_NUM[c.monthName] || '11';
    const ym = `${c.year}-${mNum}`;
    const isFed = (Number(c.receivedAmount) > 0 || Number(c.distributedTotal) > 0);
    const prevLabel = allMonthsSet.get(ym);
    const label = `${isFed ? '🟢' : '⚪'} ${c.monthName} ${c.year}`;
    if (!prevLabel || isFed || !prevLabel.startsWith('🟢')) {
      allMonthsSet.set(ym, label);
    }
  });

  // فرز الأشهر تصاعدياً بحيث يكون آخر شهر في القائمة هو الأحدث زمنياً دائماً
  Array.from(allMonthsSet.keys()).sort().forEach(ym => {
    monthOptionsMap.set(ym, allMonthsSet.get(ym));
  });

  sel.innerHTML = Array.from(monthOptionsMap.entries())
    .map(([val, label]) => `<option value="${val}">${label}</option>`)
    .join('');

  const monthKeys = Array.from(monthOptionsMap.keys()).filter(k => k !== 'ALL');
  const lastMonthKey = monthKeys.length > 0 ? monthKeys[monthKeys.length - 1] : 'ALL';

  if (state.userSelectedPeriod && state.selectedPeriod && monthOptionsMap.has(state.selectedPeriod)) {
    sel.value = state.selectedPeriod;
  } else {
    state.selectedPeriod = lastMonthKey;
    sel.value = lastMonthKey;
  }
}

function onMonthChange(val) {
  state.selectedPeriod = val;
  state.userSelectedPeriod = true;
  renderAll();
}

function cycleEnvelopeCategoryFilter() {
  const current = state.envelopeGroupFilter || 'ALL';
  const sequence = ['أساسيات', 'إدخار', 'كماليات', 'ALL'];
  let currentIdx = sequence.indexOf(current);
  let nextIdx = currentIdx + 1;
  if (nextIdx >= sequence.length || nextIdx < 0) {
    nextIdx = 0;
  }
  const nextFilter = sequence[nextIdx];
  setEnvelopeGroupFilter(nextFilter);
  updateFloatingFilterBtnUI(nextFilter, true);
}

// تحديث مظهر زر تصفية الأظرفة (أيقونات فقط بدون نصوص)
function updateFloatingFilterBtnUI(filterVal, showToastNotification = false) {
  const btn = document.getElementById('floatingFilterBtn');
  const icon = document.getElementById('floatingFilterIcon');
  if (!btn || !icon) return;

  const config = {
    'أساسيات': { icon: 'fa-basket-shopping', bg: 'bg-emerald-600', text: 'text-white', msg: '🟢 عرض أظرفة الأساسيات فقط' },
    'إدخار': { icon: 'fa-piggy-bank', bg: 'bg-indigo-600', text: 'text-white', msg: '🔵 عرض أظرفة الإدخار فقط' },
    'كماليات': { icon: 'fa-gamepad', bg: 'bg-amber-600', text: 'text-white', msg: '🟠 عرض أظرفة الكماليات فقط' },
    'ALL': { icon: 'fa-layer-group', bg: 'bg-slate-800', text: 'text-emerald-400', msg: '📊 عرض جميع الأظرفة' }
  };

  const item = config[filterVal] || config['ALL'];
  btn.className = `${item.bg} hover:opacity-90 active:scale-90 text-white rounded-full w-12 h-12 flex items-center justify-center shadow-lg transition border border-white/20`;
  icon.className = `fa-solid ${item.icon} text-lg ${item.text}`;

  if (showToastNotification) {
    showToast(item.msg);
  }
}

// تصفية عمليات التحويل والاستلاف في صفحة الاستلاف حسب الحالة
function cycleLoanTypeFilter() {
  const statusSelect = document.getElementById('filterLoanStatusSelect');
  const current = (statusSelect ? statusSelect.value : null) || state.loanStatusFilter || 'ALL';
  const sequence = ['UNPAID', 'معلق', 'مسترجع جزئيا', 'تم الإرجاع', 'تم التحويل', 'ALL'];
  let currentIdx = sequence.indexOf(current);
  let nextIdx = currentIdx + 1;
  if (nextIdx >= sequence.length || nextIdx < 0) {
    nextIdx = 0;
  }
  const nextFilter = sequence[nextIdx];
  state.loanStatusFilter = nextFilter;
  if (statusSelect) statusSelect.value = nextFilter;
  updateFloatingLoanFilterBtnUI(nextFilter, true);
  renderLoansList();
}

function onLoanTypeFilterChange(val) {
  state.loanTypeFilter = val || 'ALL';
  renderLoansList();
}

function onLoanStatusFilterChange(val) {
  state.loanStatusFilter = val || 'ALL';
  updateFloatingLoanFilterBtnUI(state.loanStatusFilter, false);
  renderLoansList();
}

function resetLoansFilters() {
  state.loanTypeFilter = 'ALL';
  state.loanStatusFilter = 'ALL';
  const searchEl = document.getElementById('searchLoanInput');
  const typeEl = document.getElementById('filterLoanTypeSelect');
  const envEl = document.getElementById('filterLoanEnvelopeSelect');
  const statusEl = document.getElementById('filterLoanStatusSelect');
  if (searchEl) searchEl.value = '';
  if (typeEl) typeEl.value = 'ALL';
  if (envEl) envEl.value = 'ALL';
  if (statusEl) statusEl.value = 'ALL';
  updateFloatingLoanFilterBtnUI('ALL', false);
  renderLoansList();
}

// تحديث مظهر زر تصفية الاستلاف حسب الحالة (أيقونة فقط بدون نصوص)
function updateFloatingLoanFilterBtnUI(filterVal, showToastNotification = false) {
  const btn = document.getElementById('floatingLoanFilterBtn');
  const icon = document.getElementById('floatingLoanFilterIcon');
  if (!btn || !icon) return;

  const config = {
    'UNPAID': { icon: 'fa-hourglass-half', bg: 'bg-amber-600', text: 'text-white', msg: '⏳ عرض: غير مرجعة (معلق / مسترجع جزئيا)' },
    'معلق': { icon: 'fa-clock', bg: 'bg-rose-600', text: 'text-white', msg: '🔴 عرض: المعلق فقط' },
    'مسترجع جزئيا': { icon: 'fa-circle-half-stroke', bg: 'bg-orange-500', text: 'text-white', msg: '🟠 عرض: المسترجع جزئيا فقط' },
    'تم الإرجاع': { icon: 'fa-circle-check', bg: 'bg-emerald-600', text: 'text-white', msg: '✅ عرض: تم الإرجاع فقط' },
    'تم التحويل': { icon: 'fa-vault', bg: 'bg-purple-600', text: 'text-white', msg: '🏦 عرض: تم التحويل فقط' },
    'ALL': { icon: 'fa-filter', bg: 'bg-slate-800', text: 'text-amber-400', msg: '📊 عرض: كل الحالات' }
  };

  const item = config[filterVal] || config['ALL'];
  btn.className = `${item.bg} hover:opacity-90 active:scale-90 text-white rounded-full w-12 h-12 flex items-center justify-center shadow-lg transition border border-white/20`;
  icon.className = `fa-solid ${item.icon} text-lg ${item.text}`;

  if (showToastNotification) {
    showToast(item.msg);
  }
}

// التحكم في ظهور واختفاء الأزرار العائمة حسب الصفحة النشطة فقط
function updateFloatingButtonsVisibility(tabName) {
  const container = document.getElementById('floatingActionsContainer');
  const envFilterBtn = document.getElementById('floatingFilterBtn');
  const loanFilterBtn = document.getElementById('floatingLoanFilterBtn');
  const addBtn = document.getElementById('floatingAddBtn');
  if (!container) return;

  if (tabName === 'stats' || tabName === 'feeding' || tabName === 'plan') {
    // في الإحصائيات والتغذية والخطة المرجعية: إخفاء الأزرار العائمة
    container.classList.add('hidden');
    if (envFilterBtn) envFilterBtn.classList.add('hidden');
    if (loanFilterBtn) loanFilterBtn.classList.add('hidden');
    if (addBtn) addBtn.classList.add('hidden');
    return;
  }

  container.classList.remove('hidden');

  if (tabName === 'envelopes') {
    // في صفحة الأظرفة: إظهار زر تصفية الأظرفة فقط (بدون زر إضافة مصروف)
    if (envFilterBtn) envFilterBtn.classList.remove('hidden');
    if (loanFilterBtn) loanFilterBtn.classList.add('hidden');
    if (addBtn) addBtn.classList.add('hidden');
  } else if (tabName === 'loans') {
    // في صفحة الاستلاف: زر فلتر أنواع التحويلات + زر إضافة سلفة
    if (envFilterBtn) envFilterBtn.classList.add('hidden');
    if (loanFilterBtn) loanFilterBtn.classList.remove('hidden');
    if (addBtn) addBtn.classList.remove('hidden');
  } else {
    // في المصاريف / المصاريف الدورية / الفواتير الدورية: زر الإضافة الخاص بكل صفحة فقط
    if (envFilterBtn) envFilterBtn.classList.add('hidden');
    if (loanFilterBtn) loanFilterBtn.classList.add('hidden');
    if (addBtn) addBtn.classList.remove('hidden');
  }
}

// التعامل مع زر الإضافة السريع (+) حسب الصفحة النشطة
function handleFloatingAddClick() {
  const currentTab = state.currentTab || 'dashboard';
  if (currentTab === 'loans') {
    openLoanModal();
  } else if (currentTab === 'recurring') {
    openRecurringExpenseModal();
  } else if (currentTab === 'bills') {
    openRecurringBillModal();
  } else if (currentTab === 'goals') {
    openGoalModal();
  } else {
    openExpenseModal();
  }
}

function setEnvelopeGroupFilter(grp) {
  state.envelopeGroupFilter = grp;
  ['ALL', 'أساسيات', 'كماليات', 'إدخار', 'الصرف الدوري', 'الإدخار والتراكم'].forEach(g => {
    const btn = document.getElementById(`grpBtn-${g}`);
    if (!btn) return;
    if (g === grp) {
      btn.className = 'px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white shadow-2xs transition';
    } else {
      btn.className = 'px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
    }
  });
  updateFloatingFilterBtnUI(grp, false);
  renderDashboardEnvelopesGrid();
  renderCharts();
}

// خريطة افتراضية لشهور التراكم (فقط الأظرفة ذات أهداف التراكم > 0)
const SAVINGS_ACCUMULATION_MAP = {
  'كهرباء': 3,
  'أدوات مدرسية': 12,
  'صيانة منزلية': 12,
  'أثاث منزلي': 12,
  'فواتير غير دورية': 2,
  'فاتورة الهاتف': 2,
  'كتب': 6,
  'إلكترونيات': 12,
  'سفر': 12,
  'ملابس موسمية': 6,
  'إدخار': 12,
  'فائض / طوارئ': 12
};

function getDurationBadge(months) {
  if (months === 2) return 'تراكم شهرين';
  if (months === 3) return 'تراكم فصلي (3 أشهر)';
  if (months === 5) return 'تراكم 5 أشهر';
  if (months === 6) return 'تراكم نصف سنوي (6 أشهر)';
  if (months === 12) return 'تراكم سنوي (12 شهراً)';
  return `تراكم ${months} أشهر`;
}

// الحصول على تغذية كل ظرف ومصاريف كل ظرف حسب الشهر المحدد (كما طلب المستخدم: مقارنة تغذية الشهر المحدد مع مصاريف ذلك الشهر فقط)
function getPeriodEnvelopeStats() {
  const period = state.selectedPeriod; // مثال: '2026-11' أو 'ALL'

  // الدورات المطابقة للشهر المحدد
  const matchingCycles = period === 'ALL'
    ? state.data.feedingCycles
    : state.data.feedingCycles.filter(c => {
      const mNum = MONTH_NAME_TO_NUM[c.monthName] || '';
      return `${c.year}-${mNum}` === period;
    });

  // المصاريف المطابقة للشهر المحدد
  const matchingExpenses = period === 'ALL'
    ? state.data.expenses
    : state.data.expenses.filter(e => String(e.date || '').startsWith(period));

  const envStats = state.data.envelopes.map((env, idx) => {
    const fedInPeriod = matchingCycles.reduce((sum, c) => {
      const val = c.allocations ? c.allocations[env.name] : '';
      return sum + (val === '' || val === null ? 0 : (Number(val) || 0));
    }, 0);

    const spentInPeriod = matchingExpenses
      .filter(e => e.envelope === env.name)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    // الأظرفة التي أشهر تراكمها 0 هي أظرفة صرف دوري وليس لها هدف
    const accMonths = (env.accumulationMonths !== undefined && env.accumulationMonths !== null && env.accumulationMonths !== '')
      ? Number(env.accumulationMonths)
      : (SAVINGS_ACCUMULATION_MAP[env.name] !== undefined ? SAVINGS_ACCUMULATION_MAP[env.name] : 0);
    const totalMonthlyAlloc = env.totalMonthlyAllocated || ((env.salaryRef || 0) + (env.bonusMonthlyRef || 0));
    const tgtAmount = accMonths > 0 ? (totalMonthlyAlloc * accMonths) : 0;
    const finalGroup = accMonths > 0 ? 'الإدخار والتراكم' : 'الصرف الدوري';

    return {
      ...env,
      group: finalGroup,
      accumulationMonths: accMonths,
      targetAmount: tgtAmount,
      totalMonthlyAllocated: totalMonthlyAlloc,
      color: ENVELOPE_COLORS[idx % ENVELOPE_COLORS.length],
      periodFed: fedInPeriod,
      periodSpent: spentInPeriod,
      periodRemaining: fedInPeriod - spentInPeriod
    };
  });

  return {
    matchingCycles,
    matchingExpenses,
    envStats
  };
}

function formatDZD(num) {
  const val = Number(num) || 0;
  return val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' دج';
}

function updateConnectionStatusUI() {
  const dot = document.getElementById('connectionDot');
  const text = document.getElementById('connectionStatusText');
  if (!dot || !text) return;
  if (state.scriptUrl) {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
    text.textContent = 'متصل مباشرة بملف "ميزانية العائلة"';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
    text.textContent = 'بيانات ملفك جاهزة (اضغط ربط الشيت للمزامنة الحية)';
  }
}

// التبديل بين البيانات التجريبية وبيانات الشيت الأصلية
function toggleDemoData() {
  const isDemo = state.data && state.data.expenses && state.data.expenses.length > 5;
  if (isDemo) {
    if (!confirm('هل تريد العودة إلى نسخة البيانات الأصلية لملف الشيت؟')) return;
    state.data = getInitialSheetSnapshot();
    saveToLocal();
    populateMonthSelector();
    updateDemoButtonUI();
    renderAll();
    showToast('تمت استعادة نسخة بيانات ملفك الأصلية');
  } else {
    state.data = getDemoWorkingSnapshot();
    saveToLocal();
    populateMonthSelector();
    updateDemoButtonUI();
    renderAll();
    showToast('تم تحميل بيانات تجريبية واقعية تحاكي العمل اليومي');
  }
}

function updateDemoButtonUI() {
  const btn = document.getElementById('btnToggleDemo');
  const text = document.getElementById('btnToggleDemoText');
  if (!btn || !text) return;
  const isDemo = state.data && state.data.expenses && state.data.expenses.length > 5;
  if (isDemo) {
    btn.className = 'bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow transition';
    text.textContent = 'بيانات محاكاة نشطة';
    btn.title = 'البيانات التجريبية مفعلة حالياً - اضغط للعودة إلى بيانات الشيت الأصلية';
  } else {
    btn.className = 'bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs sm:text-sm font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow transition';
    text.textContent = 'ملء بيانات تجريبية';
    btn.title = 'اضغط لتعبئة بيانات تجريبية واقعية لمحاكاة العمل';
  }
}

// ==================== تحديث كافة عناصر الواجهة ====================
function renderAll() {
  updateDemoButtonUI();
  populateEnvelopeSelects();
  populateAccountAndPaymentSelects();
  renderAccountCards();
  renderSmartAlerts();
  renderRecurringBillsSection();
  renderRecurringExpensesPage();
  renderGoalsPage();
  renderSummaryCards();
  renderDashboardEnvelopesGrid();
  renderCharts();
  renderExpensesList();
  renderLoansList();
  renderFeedingView();
  updateSweepCardSummary();
  updateFloatingButtonsVisibility(state.currentTab || 'dashboard');
  updateFloatingFilterBtnUI(state.envelopeGroupFilter || 'ALL', false);
  updateFloatingLoanFilterBtnUI(state.loanStatusFilter || 'ALL', false);
}

// الحصول على قائمة الحسابات الديناميكية (مع توافق كامل مع النسخة المخزنة محلياً)
function getAccountsList() {
  if (state.data && Array.isArray(state.data.accountsList) && state.data.accountsList.length > 0) {
    return state.data.accountsList;
  }
  const accMap = (state.data && state.data.accounts) || {};
  const fallback = [];
  if (accMap.ccp) fallback.push({ rowIndex: 5, key: 'ccp', name: accMap.ccp.name || 'حساب CCP', type: 'حساب بريدي', currency: accMap.ccp.currency || 'دج', openingBalance: 0, paymentMethod: 'بريدي موب', totalIn: accMap.ccp.totalIn || 0, totalOut: accMap.ccp.totalOut || 0, balance: accMap.ccp.balance || 0, icon: 'fa-building-columns' });
  if (accMap.cash) fallback.push({ rowIndex: 6, key: 'cash', name: accMap.cash.name || 'كاش', type: 'محفظة نقدية', currency: accMap.cash.currency || 'دج', openingBalance: 0, paymentMethod: 'كاش', totalIn: accMap.cash.totalIn || 0, totalOut: accMap.cash.totalOut || 0, balance: accMap.cash.balance || 0, icon: 'fa-money-bill-wave' });
  if (accMap.euro) fallback.push({ rowIndex: 7, key: 'euro', name: accMap.euro.name || 'حساب أورو', type: 'عملة أجنبية', currency: accMap.euro.currency || '€', openingBalance: 0, paymentMethod: 'حساب أورو', totalIn: accMap.euro.totalIn || 0, totalOut: accMap.euro.totalOut || 0, balance: accMap.euro.balance || 0, icon: 'fa-euro-sign' });
  if (accMap.usdt) fallback.push({ rowIndex: 8, key: 'usdt', name: accMap.usdt.name || 'حساب USDT', type: 'عملة رقمية', currency: accMap.usdt.currency || '$', openingBalance: 0, paymentMethod: 'حساب USDT', totalIn: accMap.usdt.totalIn || 0, totalOut: accMap.usdt.totalOut || 0, balance: accMap.usdt.balance || 0, icon: 'fa-coins' });
  if (fallback.length > 0) return fallback;
  return [
    { rowIndex: 5, key: 'ccp', name: 'حساب CCP', type: 'حساب بريدي', currency: 'دج', openingBalance: 0, paymentMethod: 'بريدي موب', totalIn: 0, totalOut: 0, balance: 0, icon: 'fa-building-columns' },
    { rowIndex: 6, key: 'cash', name: 'كاش', type: 'محفظة نقدية', currency: 'دج', openingBalance: 0, paymentMethod: 'كاش', totalIn: 0, totalOut: 0, balance: 0, icon: 'fa-money-bill-wave' }
  ];
}

function formatAccountAmount(val, cur) {
  const num = Number(val || 0);
  if (cur === '€') return `${num.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  if (cur === '$' || cur === 'USDT') return `${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
  return `${num.toLocaleString('fr-FR')} ${cur || 'دج'}`;
}

function getAccountCardTheme(acc, idx) {
  const key = String(acc.key || '');
  const cur = String(acc.currency || '');
  const name = String(acc.name || '');
  const palettes = [
    { card: 'from-blue-50/60 to-white border-blue-200/70', icon: 'text-blue-600', badge: 'bg-blue-100 text-blue-800', bal: 'text-blue-900', divider: 'border-blue-100/60' },
    { card: 'from-emerald-50/60 to-white border-emerald-200/70', icon: 'text-emerald-600', badge: 'bg-emerald-100 text-emerald-800', bal: 'text-emerald-900', divider: 'border-emerald-100/60' },
    { card: 'from-amber-50/60 to-white border-amber-200/70', icon: 'text-amber-600', badge: 'bg-amber-100 text-amber-800', bal: 'text-amber-900', divider: 'border-amber-100/60' },
    { card: 'from-purple-50/60 to-white border-purple-200/70', icon: 'text-purple-600', badge: 'bg-purple-100 text-purple-800', bal: 'text-purple-900', divider: 'border-purple-100/60' },
    { card: 'from-cyan-50/60 to-white border-cyan-200/70', icon: 'text-cyan-600', badge: 'bg-cyan-100 text-cyan-800', bal: 'text-cyan-900', divider: 'border-cyan-100/60' },
    { card: 'from-rose-50/60 to-white border-rose-200/70', icon: 'text-rose-600', badge: 'bg-rose-100 text-rose-800', bal: 'text-rose-900', divider: 'border-rose-100/60' }
  ];
  if (key === 'ccp' || name.includes('CCP')) return palettes[0];
  if (key === 'cash' || name.includes('كاش')) return palettes[1];
  if (key === 'euro' || cur === '€') return palettes[2];
  if (key === 'usdt' || cur === '$') return palettes[3];
  return palettes[idx % palettes.length];
}

// تحديث القوائم المنسدلة للحسابات وطرق الدفع ديناميكياً من ورقة "إدارة الحسابات"
function populateAccountAndPaymentSelects() {
  const list = getAccountsList();

  // 1. قوائم الحسابات (الإيداعات والتحويلات)
  const accSelectIds = ['incToAccount', 'trFromAccount', 'trToAccount'];
  accSelectIds.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = list.map(a => `<option value="${escapeHtml(a.name)}">${escapeHtml(a.name)} (${escapeHtml(a.currency || 'دج')})</option>`).join('');
    if (prev && list.some(a => a.name === prev)) {
      sel.value = prev;
    } else if (id === 'trToAccount' && list.length > 1) {
      sel.value = list[1].name;
    }
  });

  // 2. قوائم طرق الدفع المرتبطة بالحسابات
  const paymentMethods = [];
  const seen = new Set();
  list.forEach(a => {
    const pm = String(a.paymentMethod || a.name || '').trim();
    if (pm && !seen.has(pm)) {
      seen.add(pm);
      paymentMethods.push({ value: pm, label: pm === a.name ? `${a.name} (${a.currency || 'دج'})` : `${pm} — ${a.name}` });
    }
  });

  ['expPaymentMethod', 'recPaymentMethod', 'billPaymentMethod'].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = paymentMethods.map(p => `<option value="${escapeHtml(p.value)}">${escapeHtml(p.label)}</option>`).join('');
    if (prev && paymentMethods.some(p => p.value === prev)) {
      sel.value = prev;
    }
  });

  const filterPm = document.getElementById('filterPaymentSelect');
  if (filterPm) {
    const prev = filterPm.value || 'ALL';
    filterPm.innerHTML = `<option value="ALL">كل طرق الدفع</option>` +
      paymentMethods.map(p => `<option value="${escapeHtml(p.value)}">${escapeHtml(p.value)}</option>`).join('');
    if (prev === 'ALL' || paymentMethods.some(p => p.value === prev)) {
      filterPm.value = prev;
    }
  }
}

// تحديث محلي فوري لرصيد حساب (سواء في accountsList أو accounts)
function adjustLocalAccountBalance(accountNameOrPm, deltaIn = 0, deltaOut = 0) {
  const target = String(accountNameOrPm || '').trim();
  if (!target) return;

  if (state.data && Array.isArray(state.data.accountsList)) {
    const acc = state.data.accountsList.find(a => a.name === target || a.paymentMethod === target);
    if (acc) {
      acc.totalIn = (Number(acc.totalIn) || 0) + Number(deltaIn || 0);
      acc.totalOut = (Number(acc.totalOut) || 0) + Number(deltaOut || 0);
      acc.balance = (Number(acc.balance) || 0) + Number(deltaIn || 0) - Number(deltaOut || 0);
    }
  }

  if (state.data && state.data.accounts) {
    const entry = Object.values(state.data.accounts).find(a => a && (a.name === target || a.paymentMethod === target));
    if (entry) {
      entry.totalIn = (Number(entry.totalIn) || 0) + Number(deltaIn || 0);
      entry.totalOut = (Number(entry.totalOut) || 0) + Number(deltaOut || 0);
      entry.balance = (Number(entry.balance) || 0) + Number(deltaIn || 0) - Number(deltaOut || 0);
    }
  }
}

// عرض بطاقات الحسابات ومحافظ السيولة بشكل ديناميكي كامل
function renderAccountCards() {
  const grid = document.getElementById('accountsGridWrap');
  if (!grid) return;
  const list = getAccountsList();

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs font-bold">
        لا توجد حسابات مسجلة حالياً — اضغط على «حساب جديد» لإضافة أول حساب.
      </div>
    `;
    return;
  }

  grid.innerHTML = list.map((acc, idx) => {
    const theme = getAccountCardTheme(acc, idx);
    const cur = acc.currency || 'دج';
    const curBadge = cur === '€' ? 'EURO' : cur === '$' ? 'USDT' : cur;
    const icon = acc.icon || 'fa-wallet';
    const safeNameAttr = escapeHtml(acc.name).replace(/'/g, '&#39;');
    const pmNote = (acc.paymentMethod && acc.paymentMethod !== acc.name)
      ? `<span class="text-[9px] text-slate-400 font-semibold">(${escapeHtml(acc.paymentMethod)})</span>`
      : '';

    return `
      <div class="bg-gradient-to-br ${theme.card} p-2.5 sm:p-3 rounded-xl border space-y-1 min-w-0 relative group">
        <div class="flex items-center justify-between text-slate-500 text-[11px] gap-1">
          <span class="font-bold flex items-center gap-1.5 min-w-0">
            <i class="fa-solid ${escapeHtml(icon)} ${theme.icon} shrink-0"></i>
            <span class="truncate text-slate-700">${escapeHtml(acc.name)}</span>
            ${pmNote}
          </span>
          <div class="flex items-center gap-1 shrink-0">
            <span class="text-[9px] ${theme.badge} px-1.5 py-0.5 rounded font-bold">${escapeHtml(curBadge)}</span>
            <button type="button" onclick="event.stopPropagation(); handleDeleteAccount(${Number(acc.rowIndex) || 0}, '${safeNameAttr}')"
              class="text-slate-300 hover:text-rose-500 active:scale-90 p-0.5 transition"
              title="حذف الحساب من إدارة الحسابات">
              <i class="fa-solid fa-trash-can text-[10px]"></i>
            </button>
          </div>
        </div>
        <div class="text-sm sm:text-lg font-extrabold ${theme.bal}" dir="ltr" style="text-align:right;">
          ${formatAccountAmount(acc.balance, cur)}
        </div>
        <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] text-slate-500 pt-1 border-t ${theme.divider}">
          <span>وارد: <b class="text-emerald-600 font-bold">${formatAccountAmount(acc.totalIn, cur)}</b></span>
          <span>صرف: <b class="text-rose-600 font-bold">${formatAccountAmount(acc.totalOut, cur)}</b></span>
        </div>
      </div>
    `;
  }).join('');
}

function populateEnvelopeSelects(expenseKeepEnvName = null, loanFromKeepEnvName = null, loanTypeMode = 'سلفة مؤقتة') {
  const buildOptionsHtml = (markEmpty = false, hideEmpty = false, keepEnvName = null, groupFilter = null, nameFilter = null, emptyMsg = 'لا توجد أظرفة بها رصيد متاح حالياً') => {
    const allowedGroups = groupFilter
      ? [groupFilter]
      : ['الصرف الدوري', 'الإدخار والتراكم', 'احتياطي وتدوير'];

    const groupsHtml = allowedGroups.map(groupName => {
      const items = state.data.envelopes.filter(e => {
        if (e.group !== groupName) return false;
        if (nameFilter && !nameFilter(e)) return false;
        if (hideEmpty) {
          const bal = Number(e.netBalance) || 0;
          return bal > 0 || (keepEnvName && e.name === keepEnvName);
        }
        return true;
      });
      if (items.length === 0) return '';
      const options = items.map(e => {
        const bal = Number(e.netBalance) || 0;
        const prefix = (markEmpty && bal <= 0) ? '🚫 ' : '';
        const suffix = (markEmpty && bal <= 0) ? ' - رصيد غير كافٍ' : '';
        return `<option value="${escapeHtml(e.name)}">${prefix}${escapeHtml(e.name)} (المتاح: ${formatDZD(bal)}${suffix})</option>`;
      }).join('');
      return `<optgroup label="${groupName}">${options}</optgroup>`;
    }).filter(Boolean).join('');

    if (!groupsHtml && hideEmpty) {
      return `<option value="" disabled selected>${emptyMsg}</option>`;
    }
    return groupsHtml;
  };

  const expEnv = document.getElementById('expEnvelope');
  const recEnv = document.getElementById('recEnvelope');
  const billEnv = document.getElementById('billEnvelope');
  const goalEnv = document.getElementById('goalEnvelope');
  const loanFrom = document.getElementById('loanFromEnvelope');
  const loanTo = document.getElementById('loanToEnvelope');
  const filterEnv = document.getElementById('filterEnvelopeSelect');

  if (expEnv) expEnv.innerHTML = buildOptionsHtml(true, false, expenseKeepEnvName, null, null, 'لا توجد أظرفة');
  if (recEnv) {
    const prevRecEnv = recEnv.value;
    recEnv.innerHTML = buildOptionsHtml(false, false, null, null, null);
    if (prevRecEnv && Array.from(recEnv.options).some(o => o.value === prevRecEnv)) {
      recEnv.value = prevRecEnv;
    }
  }
  if (billEnv) {
    const prevBillEnv = billEnv.value;
    billEnv.innerHTML = buildOptionsHtml(false, false, null, null, null);
    if (prevBillEnv && Array.from(billEnv.options).some(o => o.value === prevBillEnv)) {
      billEnv.value = prevBillEnv;
    }
  }
  if (goalEnv) {
    const prevGoalEnv = goalEnv.value;
    goalEnv.innerHTML = buildOptionsHtml(false, false, null, null, null);
    if (prevGoalEnv && Array.from(goalEnv.options).some(o => o.value === prevGoalEnv)) {
      goalEnv.value = prevGoalEnv;
    }
  }

  const isPermanentTransfer = loanTypeMode === 'تحويل للادخار';
  if (loanFrom) {
    if (isPermanentTransfer) {
      loanFrom.innerHTML = buildOptionsHtml(
        false,
        true,
        loanFromKeepEnvName,
        'الصرف الدوري',
        null,
        'لا توجد أظرفة صرف دوري بها رصيد متاح للتحويل للادخار'
      );
    } else {
      loanFrom.innerHTML = buildOptionsHtml(
        false,
        true,
        loanFromKeepEnvName,
        'الإدخار والتراكم',
        null,
        'لا توجد أظرفة تراكم بها رصيد متاح للإقراض'
      );
    }
  }
  if (loanTo) {
    if (isPermanentTransfer) {
      const savingsFilter = (e) => {
        const n = String(e.name || '').trim();
        return n === 'إدخار' || n === 'ادخار';
      };
      loanTo.innerHTML = buildOptionsHtml(false, false, null, null, savingsFilter);
    } else {
      loanTo.innerHTML = buildOptionsHtml(false, false, null, null, null);
    }
  }

  if (filterEnv) {
    const prev = filterEnv.value || 'ALL';
    filterEnv.innerHTML = `<option value="ALL">كل الأظرفة (23)</option>` +
      state.data.envelopes.map(e => `<option value="${escapeHtml(e.name)}">${escapeHtml(e.name)}</option>`).join('');
    filterEnv.value = prev;
  }

  const filterLoanEnv = document.getElementById('filterLoanEnvelopeSelect');
  if (filterLoanEnv) {
    const prevLoanEnv = filterLoanEnv.value || 'ALL';
    filterLoanEnv.innerHTML = `<option value="ALL">كل الأظرفة (${state.data.envelopes.length})</option>` +
      state.data.envelopes.map(e => `<option value="${escapeHtml(e.name)}">${escapeHtml(e.name)}</option>`).join('');
    filterLoanEnv.value = prevLoanEnv;
  }

  const filterRecEnv = document.getElementById('recurringPageEnvFilter');
  if (filterRecEnv) {
    const prevRecFilter = filterRecEnv.value || 'ALL';
    filterRecEnv.innerHTML = `<option value="ALL">كل الأظرفة (${state.data.envelopes.length})</option>` +
      state.data.envelopes.map(e => `<option value="${escapeHtml(e.name)}">${escapeHtml(e.name)}</option>`).join('');
    filterRecEnv.value = [...filterRecEnv.options].some(o => o.value === prevRecFilter) ? prevRecFilter : 'ALL';
  }

  const filterBen = document.getElementById('filterBeneficiarySelect');
  if (filterBen) {
    const prevBen = filterBen.value || 'ALL';
    const allBens = getAllBeneficiariesList();
    filterBen.innerHTML = `<option value="ALL">كل المستفيدين${allBens.length ? ` (${allBens.length})` : ''}</option>` +
      allBens.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('') +
      `<option value="__NONE__">بدون مستفيد محدد</option>`;
    if ([...filterBen.options].some(o => o.value === prevBen)) {
      filterBen.value = prevBen;
    } else {
      filterBen.value = 'ALL';
    }
  }
}

function renderSummaryCards() {
  const { matchingCycles, matchingExpenses, envStats } = getPeriodEnvelopeStats();
  const isAllPeriods = state.selectedPeriod === 'ALL';

  const totalMonthlyAllocatedSum = envStats.reduce((s, e) => s + (Number(e.totalMonthlyAllocated) || 0), 0);
  const totalPeriodFed = envStats.reduce((s, e) => s + e.periodFed, 0);
  const totalPeriodSpent = matchingExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  // في وضع "كل الفترات" نقارن بإجمالي التغذية الفعلية لجميع الفترات بدلاً من مخصص شهر واحد
  const baselineBudget = isAllPeriods ? totalPeriodFed : totalMonthlyAllocatedSum;
  const periodRem = baselineBudget - totalPeriodSpent;

  const cashSpent = matchingExpenses
    .filter(e => e.paymentMethod === 'كاش')
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const baridiSpent = matchingExpenses
    .filter(e => e.paymentMethod === 'بريدي موب')
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const totalNetAvailable = state.data.envelopes.reduce((s, e) => s + (Number(e.netBalance) || 0), 0);
  const totalPendingLoans = state.data.loans
    .filter(l => l.type === 'سلفة مؤقتة')
    .reduce((s, l) => s + (Number(l.remainingAmount) || 0), 0);

  const lblFed = document.getElementById('labelMonthFed');
  const lblSpent = document.getElementById('labelMonthSpent');
  if (lblFed) lblFed.textContent = isAllPeriods ? 'إجمالي التغذية (كل الفترات)' : 'الميزانية الشهرية';
  if (lblSpent) lblSpent.textContent = isAllPeriods ? 'إجمالي المصاريف (كل الفترات)' : 'مصاريف الشهر';

  document.getElementById('statMonthFed').textContent = formatDZD(baselineBudget);
  document.getElementById('statMonthFedSub').textContent = isAllPeriods
    ? `المعدل الشهري المرجعي: ${formatDZD(totalMonthlyAllocatedSum)}`
    : `تغذية الشهر المسجلة: ${formatDZD(totalPeriodFed)}`;

  document.getElementById('statMonthSpent').textContent = formatDZD(totalPeriodSpent);
  document.getElementById('statMonthPaymentSplit').textContent = `كاش: ${formatDZD(cashSpent)} | بريدي: ${formatDZD(baridiSpent)}`;

  const remEl = document.getElementById('statMonthRemaining');
  remEl.textContent = formatDZD(periodRem);
  remEl.className = `text-lg sm:text-2xl font-extrabold ${periodRem < 0 ? 'text-red-600' : 'text-emerald-600'}`;

  const remPct = baselineBudget > 0 ? Math.max(0, Math.min(100, Math.round((periodRem / baselineBudget) * 100))) : 0;
  const progBar = document.getElementById('statProgressBar');
  progBar.style.width = `${remPct}%`;
  progBar.className = `h-full rounded-full transition-all duration-500 ${remPct > 50 ? 'bg-emerald-500' : remPct > 20 ? 'bg-amber-500' : 'bg-red-500'}`;

  document.getElementById('statTotalNetAvailable').textContent = formatDZD(totalNetAvailable);
  document.getElementById('statPendingLoansNote').textContent = `سلف مؤقتة معلقة: ${formatDZD(totalPendingLoans)}`;

  // فحص الأظرفة التي أصبح رصيدها الصافي سالباً (عجز مالي حقيقي فقط)
  // الأظرفة المغطاة بالرصيد المتاح (سواء عبر التراكم السابق أو الاستلاف) لا يظهر فيها تحذير طالما رصيدها موجب
  const alerts = [];
  envStats.forEach(e => {
    const netBal = Number(e.netBalance) || 0;
    if (netBal < 0) {
      alerts.push(`${e.name} (عجز مالي في الرصيد: ${formatDZD(netBal)})`);
    }
  });

  const banner = document.getElementById('overBudgetBanner');
  const bannerText = document.getElementById('overBudgetText');
  if (alerts.length > 0) {
    banner.classList.remove('hidden');
    bannerText.textContent = alerts.join(' ، ');
  } else {
    banner.classList.add('hidden');
  }
}

function toggleEnvelopeExpand(envName, event) {
  if (event && typeof event.stopPropagation === 'function') {
    event.stopPropagation();
  }
  if (!state.expandedEnvelopes) {
    state.expandedEnvelopes = new Set();
  }
  const wasExpanded = state.expandedEnvelopes.has(envName);
  // إغلاق تفاصيل كافة الأظرفة الأخرى دائماً
  state.expandedEnvelopes.clear();
  if (!wasExpanded) {
    // فتح تفاصيل هذا الظرف فقط
    state.expandedEnvelopes.add(envName);
  }
  renderDashboardEnvelopesGrid();
}

function toggleCategoryCollapse(majorCat, event) {
  if (event && typeof event.stopPropagation === 'function') {
    event.stopPropagation();
  }
  if (!state.collapsedCategories) {
    state.collapsedCategories = new Set();
  }
  if (state.collapsedCategories.has(majorCat)) {
    state.collapsedCategories.delete(majorCat);
  } else {
    state.collapsedCategories.add(majorCat);
  }
  renderDashboardEnvelopesGrid();
}

// عرض الأظرفة الـ 23 مقسمة حسب الفئات المعتمدة بنمط القائمة الموحدة
function renderDashboardEnvelopesGrid() {
  const container = document.getElementById('dashboardEnvelopesGrid');
  if (!container) return;
  const { envStats } = getPeriodEnvelopeStats();

  const isCategoryMatch = (envCat, f) => {
    if (f === 'ALL') return true;
    if (f === 'إدخار' || f === 'استثمار وادخار') {
      return envCat === 'إدخار' || envCat === 'استثمار وادخار';
    }
    return envCat === f;
  };

  const filterVal = state.envelopeGroupFilter || 'ALL';
  const filtered = filterVal === 'ALL'
    ? envStats
    : ['أساسيات', 'كماليات', 'إدخار', 'استثمار وادخار', 'احتياطي وتدوير'].includes(filterVal)
      ? envStats.filter(e => isCategoryMatch(e.majorCategory || MAJOR_CATEGORY_MAP[e.name], filterVal))
      : filterVal === 'الصرف الدوري'
        ? envStats.filter(e => Number(e.accumulationMonths) <= 0 || e.group === 'الصرف الدوري')
        : filterVal === 'الإدخار والتراكم'
          ? envStats.filter(e => Number(e.accumulationMonths) > 0)
          : envStats.filter(e => e.group === filterVal);

  container.className = 'space-y-4';
  const majorCats = ['أساسيات', 'كماليات', 'استثمار وادخار', 'احتياطي وتدوير'];

  container.innerHTML = majorCats.map(majorCat => {
    const catEnvs = filtered.filter(e => {
      const cat = e.majorCategory || MAJOR_CATEGORY_MAP[e.name] || 'أساسيات';
      if (majorCat === 'استثمار وادخار') return cat === 'استثمار وادخار' || cat === 'إدخار';
      return cat === majorCat;
    });
    if (catEnvs.length === 0) return '';

    const catNet = catEnvs.reduce((s, e) => s + (Number(e.netBalance) || 0), 0);

    const headerStyle = majorCat === 'أساسيات'
      ? 'bg-emerald-900 text-white'
      : majorCat === 'كماليات'
        ? 'bg-amber-800 text-white'
        : majorCat === 'استثمار وادخار'
          ? 'bg-indigo-900 text-white'
          : 'bg-purple-900 text-white';

    const softBadge = majorCat === 'أساسيات'
      ? 'bg-emerald-100 text-emerald-800'
      : majorCat === 'كماليات'
        ? 'bg-amber-100 text-amber-800'
        : majorCat === 'استثمار وادخار'
          ? 'bg-indigo-100 text-indigo-800'
          : 'bg-purple-100 text-purple-800';

    const icon = majorCat === 'أساسيات' ? '🟢' : majorCat === 'كماليات' ? '🟠' : majorCat === 'استثمار وادخار' ? '🔵' : '🟣';
    const isCatCollapsed = state.collapsedCategories && state.collapsedCategories.has(majorCat);

    const renderEnvItem = (env) => {
      const isSavingsGoal = Number(env.accumulationMonths) > 0;
      const isExpanded = state.expandedEnvelopes && state.expandedEnvelopes.has(env.name);
      const accType = env.accountType || ENVELOPE_ACCOUNT_MAP[env.name] || 'كاش';
      const accBadge = accType.includes('كاش')
        ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">💵 كاش</span>'
        : (accType.includes('USDT') || accType.includes('$'))
          ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 shrink-0">🌐 USDT</span>'
          : (accType.includes('أورو') || accType.includes('يورو') || accType.includes('€'))
            ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 shrink-0">💶 يورو</span>'
            : '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 shrink-0">🏦 حساب CCP</span>';

      const accMonths = Number(env.accumulationMonths) || 0;
      const target = env.targetAmount || (env.totalMonthlyAllocated * accMonths);
      const currentBal = Math.max(0, Number(env.netBalance) || 0);
      const goalPct = target > 0 ? Math.round((currentBal / target) * 100) : 0;
      const remainingDZD = Math.max(0, target - currentBal);
      const remainingMonths = env.totalMonthlyAllocated > 0 ? Math.ceil(remainingDZD / env.totalMonthlyAllocated) : 0;
      const isGoalMet = isSavingsGoal && currentBal >= target && target > 0;

      const alloc = env.totalMonthlyAllocated || 0;
      const remPct = alloc > 0 ? Math.min(100, Math.round((currentBal / alloc) * 100)) : (currentBal > 0 ? 100 : 0);
      const barPct = isSavingsGoal ? Math.min(goalPct, 100) : remPct;
      const barColor = isSavingsGoal
        ? (isGoalMet ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600')
        : (remPct > 50 ? 'bg-emerald-500' : remPct > 20 ? 'bg-amber-500' : 'bg-rose-500');

      const expandedHtml = isExpanded ? `
        <div class="pt-2.5 mt-2 border-t border-slate-100 space-y-2.5" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${accBadge}
              ${isSavingsGoal ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">🎯 ${getDurationBadge(accMonths)}</span>` : ''}
              <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">المخصص: ${formatDZD(env.totalMonthlyAllocated)}/ش</span>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="openEnvelopeExpenses('${escapeHtml(env.name)}', event)"
                class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 border border-slate-200 transition active:scale-95">
                <i class="fa-solid fa-receipt text-[10px] text-emerald-600"></i>
                <span>سجل المصاريف</span>
              </button>
              <button type="button" onclick="event.stopPropagation(); openExpenseModal(null, '${escapeHtml(env.name)}')"
                class="${isSavingsGoal ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-emerald-600 hover:bg-emerald-500'} text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 shadow-2xs transition active:scale-95">
                <i class="fa-solid fa-plus text-[10px]"></i>
                <span>تسجيل مصروف</span>
              </button>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-1 text-center text-[11px] bg-slate-50 rounded-xl p-2 border border-slate-100">
            <div>
              <span class="text-slate-400 block text-[10px]">${isSavingsGoal ? 'الهدف المالي' : 'المخصص'}</span>
              <b class="text-slate-800">${formatDZD(isSavingsGoal ? target : env.totalMonthlyAllocated)}</b>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px]">${isSavingsGoal ? 'القسط الشهري' : 'تغذية الشهر'}</span>
              <b class="text-blue-700">${formatDZD(isSavingsGoal ? env.totalMonthlyAllocated : env.periodFed)}</b>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px]">مصروف الشهر</span>
              <b class="text-rose-600">${formatDZD(env.periodSpent)}</b>
            </div>
          </div>
        </div>
      ` : '';

      return `
        <div onclick="toggleEnvelopeExpand('${escapeHtml(env.name)}', event)"
          class="p-3 sm:px-4 sm:py-3 hover:bg-slate-50/70 cursor-pointer transition select-none space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-start gap-2 min-w-0 flex-1">
              ${isSavingsGoal ? '<span class="text-base shrink-0 leading-snug">🏦</span>' : `<span class="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5" style="background-color: ${env.color}"></span>`}
              <h3 class="font-bold text-slate-900 text-sm sm:text-base leading-snug break-words">${escapeHtml(env.name)}</h3>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="text-xs sm:text-sm font-extrabold ${isSavingsGoal ? 'text-indigo-950 bg-indigo-50 border-indigo-200' : 'text-emerald-700 bg-emerald-50 border-emerald-200'} px-2.5 py-0.5 rounded-lg border whitespace-nowrap">
                ${formatDZD(env.netBalance)}
              </span>
              <i class="fa-solid fa-chevron-down text-slate-400 text-[10px] transition-transform duration-200 ${isExpanded ? 'rotate-180 text-emerald-600' : ''}"></i>
            </div>
          </div>

          <div class="space-y-1">
            <div class="flex justify-between items-center gap-2 text-[10px]">
              <span class="text-slate-500 font-medium leading-snug">
                ${isSavingsGoal
                  ? (isGoalMet
                    ? '<span class="text-emerald-700 font-extrabold">🎉 تم بلوغ الهدف!</span>'
                    : `باقي: <b class="text-slate-700">${formatDZD(remainingDZD)}</b> <span class="text-slate-400">(${remainingMonths} ${remainingMonths === 1 ? 'شهر' : 'أشهر'})</span>`)
                  : 'المتبقي من المخصص'}
              </span>
              <span class="font-black ${isSavingsGoal ? (isGoalMet ? 'text-emerald-600' : 'text-indigo-700') : (remPct > 20 ? 'text-emerald-700' : 'text-rose-600')} shrink-0">${isSavingsGoal ? goalPct : remPct}%</span>
            </div>
            <div class="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
              <div class="h-full rounded-full transition-all duration-500 ${barColor}" style="width: ${barPct}%"></div>
            </div>
          </div>

          ${expandedHtml}
        </div>
      `;
    };

    const itemsHtml = catEnvs.map(renderEnvItem).join('');

    return `
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div onclick="toggleCategoryCollapse('${escapeHtml(majorCat)}', event)"
          class="${headerStyle} px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer select-none hover:opacity-95 transition">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-sm">${icon}</span>
            <span class="font-extrabold text-xs sm:text-sm truncate">${majorCat} (${catEnvs.length})</span>
            <i class="fa-solid fa-chevron-down text-white/80 text-[11px] transition-transform duration-200 ${isCatCollapsed ? 'rotate-180' : ''}"></i>
          </div>
          <span class="text-xs font-extrabold bg-white/15 px-2.5 py-0.5 rounded-lg whitespace-nowrap shrink-0">${formatDZD(catNet)}</span>
        </div>
        ${!isCatCollapsed ? `<div class="divide-y divide-slate-100">${itemsHtml}</div>` : ''}
      </div>
    `;
  }).join('');
}

// رسم المخططات الأربعة
function renderCharts() {
  const { matchingExpenses, envStats } = getPeriodEnvelopeStats();
  Chart.defaults.font.family = 'Cairo, sans-serif';

  const filterVal = state.envelopeGroupFilter || 'ALL';
  const filteredEnvs = filterVal === 'ALL'
    ? envStats
    : ['أساسيات', 'كماليات', 'إدخار', 'استثمار وادخار', 'احتياطي وتدوير'].includes(filterVal)
      ? envStats.filter(e => {
          const cat = e.majorCategory || MAJOR_CATEGORY_MAP[e.name] || 'أساسيات';
          if (filterVal === 'إدخار' || filterVal === 'استثمار وادخار') {
            return cat === 'إدخار' || cat === 'استثمار وادخار';
          }
          return cat === filterVal;
        })
      : envStats.filter(e => e.group === filterVal);

  // 1. مخطط الأعمدة: في شهر محدد (الميزانية الشهرية مقابل مصاريف الشهر)، وفي "كل الفترات" (إجمالي التغذية مقابل إجمالي المصاريف)
  const isAllPeriods = state.selectedPeriod === 'ALL';
  const barChartTitle = document.getElementById('barChartTitle');
  if (barChartTitle) {
    barChartTitle.textContent = isAllPeriods
      ? 'إجمالي التغذية مقابل المصروف الفعلي لكل ظرف (كل الفترات)'
      : 'الميزانية الشهرية مقابل المصروف الفعلي لكل ظرف';
  }

  const labels = filteredEnvs.map(e => e.name);
  const allocatedData = filteredEnvs.map(e => isAllPeriods ? e.periodFed : e.totalMonthlyAllocated);
  const spentData = filteredEnvs.map(e => e.periodSpent);

  const ctxBar = document.getElementById('budgetVsActualChart').getContext('2d');
  if (charts.budgetVsActual) charts.budgetVsActual.destroy();
  charts.budgetVsActual = new Chart(ctxBar, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: isAllPeriods ? 'إجمالي التغذية (كل الفترات)' : 'الميزانية المخصصة (الراتب + المردودية)',
          data: allocatedData,
          backgroundColor: '#3b82f6',
          borderRadius: 5
        },
        {
          label: isAllPeriods ? 'إجمالي المصاريف (كل الفترات)' : 'مصاريف الشهر',
          data: spentData,
          backgroundColor: '#f43f5e',
          borderRadius: 5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top' }
      },
      scales: {
        y: { beginAtZero: true }
      }
    }
  });

  // 2. المخطط الدائري: توزيع المصاريف / الميزانية حسب الظرف مع فلترة مرنة
  const pieSelect = document.getElementById('pieChartFilter');
  if (pieSelect) {
    pieSelect.value = state.pieChartFilter || 'ALL';
  }

  const metricSelect = document.getElementById('pieChartMetric');
  if (metricSelect) {
    metricSelect.value = state.pieChartMetric || 'SPENT';
  }

  const metric = state.pieChartMetric || 'SPENT';
  const pieTitle = document.getElementById('pieChartTitle');
  if (pieTitle) {
    pieTitle.textContent = metric === 'ALLOCATED'
      ? (isAllPeriods ? 'توزيع إجمالي التغذية حسب الظرف (كل الفترات)' : 'توزيع الميزانية المخصصة حسب الظرف')
      : metric === 'NET_BALANCE'
        ? 'توزيع الرصيد المتاح حسب الظرف'
        : (isAllPeriods ? 'توزيع المصاريف حسب الظرف (كل الفترات)' : 'توزيع المصاريف حسب الظرف');
  }

  let filteredForPie = envStats;
  const pieFilter = state.pieChartFilter || 'ALL';

  if (pieFilter === 'CAT_ESSENTIALS' || pieFilter === 'أساسيات') {
    filteredForPie = envStats.filter(e => (e.majorCategory || MAJOR_CATEGORY_MAP[e.name]) === 'أساسيات');
  } else if (pieFilter === 'CAT_LUXURIES' || pieFilter === 'كماليات') {
    filteredForPie = envStats.filter(e => (e.majorCategory || MAJOR_CATEGORY_MAP[e.name]) === 'كماليات');
  } else if (pieFilter === 'CAT_SAVINGS' || pieFilter === 'إدخار' || pieFilter === 'ادخار' || pieFilter === 'استثمار وادخار') {
    filteredForPie = envStats.filter(e => {
      const cat = e.majorCategory || MAJOR_CATEGORY_MAP[e.name];
      return cat === 'إدخار' || cat === 'استثمار وادخار';
    });
  } else if (pieFilter === 'GRP_SPENDING' || pieFilter === 'أظرفة الصرف') {
    filteredForPie = envStats.filter(e => e.group === 'الصرف الدوري');
  } else if (pieFilter === 'GRP_SAVINGS' || pieFilter === 'أظرفة الادخار') {
    filteredForPie = envStats.filter(e => e.group === 'الإدخار والتراكم');
  }

  // استخراج القيمة للظرف بناءً على نوع المقياس المختار (مصاريف | ميزانية/تغذية | رصيد متاح)
  const getEnvVal = (e) => {
    if (metric === 'ALLOCATED') return isAllPeriods ? (e.periodFed || 0) : (e.totalMonthlyAllocated || 0);
    if (metric === 'NET_BALANCE') return Math.max(0, Number(e.netBalance) || 0);
    return e.periodSpent || 0;
  };

  const chartEnvs = filteredForPie.filter(e => getEnvVal(e) > 0);
  const totalPieSum = chartEnvs.reduce((sum, e) => sum + getEnvVal(e), 0);

  const ctxPie = document.getElementById('categoryPieChart').getContext('2d');
  if (charts.categoryPie) charts.categoryPie.destroy();
  charts.categoryPie = new Chart(ctxPie, {
    type: 'doughnut',
    data: {
      labels: chartEnvs.length ? chartEnvs.map(e => e.name) : ['لا توجد مبالغ مسجلة لهذا الفلتر'],
      datasets: [{
        data: chartEnvs.length ? chartEnvs.map(e => getEnvVal(e)) : [1],
        backgroundColor: chartEnvs.length ? chartEnvs.map(e => e.color) : ['#e2e8f0'],
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '60%',
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              if (!chartEnvs.length) return ' لا توجد بيانات';
              const val = ctx.raw || 0;
              const pct = totalPieSum > 0 ? Math.round((val / totalPieSum) * 100) : 0;
              return ` ${ctx.label}: ${formatDZD(val)} (${pct}%)`;
            }
          }
        }
      }
    }
  });

  // 3. المخطط الخطي: تطور المصاريف اليومية
  const dailyMap = {};
  matchingExpenses.forEach(e => {
    const d = e.date || 'غير محدد';
    dailyMap[d] = (dailyMap[d] || 0) + (Number(e.amount) || 0);
  });
  const sortedDates = Object.keys(dailyMap).sort();
  const dailyVals = sortedDates.map(d => dailyMap[d]);

  const ctxLine = document.getElementById('timelineChart').getContext('2d');
  if (charts.timeline) charts.timeline.destroy();
  charts.timeline = new Chart(ctxLine, {
    type: 'line',
    data: {
      labels: sortedDates.length ? sortedDates : ['لا توجد عمليات'],
      datasets: [{
        label: 'إجمالي المصروف اليومي (دج)',
        data: dailyVals.length ? dailyVals : [0],
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139, 92, 246, 0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: { beginAtZero: true }
      }
    }
  });

  // 4. مخطط طريقة الدفع (كاش مقابل بريدي موب)
  const cashSum = matchingExpenses.filter(e => e.paymentMethod === 'كاش').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const baridiSum = matchingExpenses.filter(e => e.paymentMethod === 'بريدي موب').reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const ctxPay = document.getElementById('paymentMethodChart').getContext('2d');
  if (charts.paymentMethod) charts.paymentMethod.destroy();
  charts.paymentMethod = new Chart(ctxPay, {
    type: 'doughnut',
    data: {
      labels: ['💵 كاش', '📱 بريدي موب'],
      datasets: [{
        data: (cashSum + baridiSum) > 0 ? [cashSum, baridiSum] : [1, 0],
        backgroundColor: (cashSum + baridiSum) > 0 ? ['#10b981', '#3b82f6'] : ['#e2e8f0', '#e2e8f0'],
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '58%',
      plugins: {
        legend: { position: 'bottom' }
      }
    }
  });

  // 5. مخطط وملخص توزيع المصاريف حسب المستفيد (مع تقسيم المصاريف المشتركة بالتساوي)
  const benCanvas = document.getElementById('beneficiaryPieChart');
  const benSummaryEl = document.getElementById('beneficiarySummaryList');
  if (benCanvas && benSummaryEl) {
    const benTotals = {};
    const benCounts = {};
    let unassignedTotal = 0;
    let unassignedCount = 0;

    matchingExpenses.forEach(exp => {
      const amt = Number(exp.amount) || 0;
      if (amt <= 0) return;
      const bens = parseBeneficiaries(exp.beneficiaries);
      if (bens.length === 0) {
        unassignedTotal += amt;
        unassignedCount += 1;
      } else {
        const share = amt / bens.length;
        bens.forEach(b => {
          benTotals[b] = (benTotals[b] || 0) + share;
          benCounts[b] = (benCounts[b] || 0) + 1;
        });
      }
    });

    const normAr = (s) => String(s || '').trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
    const BEN_FILTER_GROUPS = {
      INDIVIDUALS: ['أيوب', 'أسماء', 'أمجد', 'أكرم', 'أنس'],
      FAMILY_RELATIVES: ['العائلة', 'الأقارب'],
      PARENTS_KIDS: ['الأبوين', 'الأبناء']
    };
    const activeBenFilter = state.beneficiaryStatsFilter || 'ALL';
    updateBeneficiaryFilterButtonsUI(activeBenFilter);

    let benEntries = Object.keys(benTotals)
      .map(name => ({ name, total: Math.round(benTotals[name]), count: benCounts[name] || 0 }));

    if (activeBenFilter !== 'ALL' && BEN_FILTER_GROUPS[activeBenFilter]) {
      const targetNames = BEN_FILTER_GROUPS[activeBenFilter];
      const targetNormSet = new Set(targetNames.map(normAr));
      benEntries = benEntries.filter(x => targetNormSet.has(normAr(x.name)));
      // إظهار كافة أفراد الفئة المختارة حتى لو لم يسجل لهم مصروف بعد (0 دج)
      targetNames.forEach(canonical => {
        if (!benEntries.some(x => normAr(x.name) === normAr(canonical))) {
          benEntries.push({ name: canonical, total: 0, count: 0 });
        }
      });
      benEntries.sort((a, b) => b.total - a.total);
    } else {
      benEntries.sort((a, b) => b.total - a.total);
      if (unassignedTotal > 0) {
        benEntries.push({ name: 'غير محدد', total: Math.round(unassignedTotal), count: unassignedCount, isUnassigned: true });
      }
    }

    const benGrandTotal = benEntries.reduce((s, x) => s + x.total, 0);
    const totalBadgeEl = document.getElementById('beneficiaryFilterTotalBadge');
    if (totalBadgeEl) {
      totalBadgeEl.textContent = `المجموع: ${formatDZD(benGrandTotal)}`;
    }
    const benPalette = ['#0d9488', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#10b981', '#ef4444', '#6366f1', '#14b8a6', '#f97316'];
    const chartEntries = benEntries.filter(x => x.total > 0);

    const ctxBen = benCanvas.getContext('2d');
    if (charts.beneficiaryPie) charts.beneficiaryPie.destroy();
    charts.beneficiaryPie = new Chart(ctxBen, {
      type: 'doughnut',
      data: {
        labels: chartEntries.length ? chartEntries.map(x => x.name) : ['لا توجد مصاريف مسجلة'],
        datasets: [{
          data: chartEntries.length ? chartEntries.map(x => x.total) : [1],
          backgroundColor: chartEntries.length
            ? chartEntries.map((x, i) => x.isUnassigned ? '#cbd5e1' : benPalette[benEntries.indexOf(x) % benPalette.length])
            : ['#e2e8f0'],
          borderWidth: 2,
          borderColor: '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '58%',
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: function(ctx) {
                if (!chartEntries.length) return ' لا توجد بيانات';
                const val = ctx.raw || 0;
                const pct = benGrandTotal > 0 ? Math.round((val / benGrandTotal) * 100) : 0;
                return ` ${ctx.label}: ${formatDZD(val)} (${pct}%)`;
              }
            }
          }
        }
      }
    });

    if (benEntries.length === 0) {
      benSummaryEl.innerHTML = `
        <div class="col-span-full text-center py-6 bg-slate-50 rounded-xl border border-slate-100 text-slate-400 text-xs font-bold">
          لا توجد مصاريف مسجلة في هذه الفترة لعرض توزيع المستفيدين
        </div>
      `;
    } else {
      benSummaryEl.innerHTML = benEntries.map((item, idx) => {
        const pct = benGrandTotal > 0 ? Math.round((item.total / benGrandTotal) * 100) : 0;
        const color = item.isUnassigned ? '#94a3b8' : benPalette[idx % benPalette.length];
        const targetFilterVal = item.isUnassigned ? '__NONE__' : item.name;
        const opWord = item.count === 1 ? 'عملية' : item.count === 2 ? 'عمليتين' : `${item.count} عمليات`;
        return `
          <div onclick="openBeneficiaryExpenses('${escapeHtml(targetFilterVal)}')"
            class="bg-slate-50/80 hover:bg-teal-50/50 border border-slate-200/80 hover:border-teal-300 rounded-xl p-3 cursor-pointer transition space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${color}"></span>
                <span class="font-bold text-slate-800 text-xs sm:text-sm leading-snug break-words">${escapeHtml(item.name)}</span>
              </div>
              <span class="text-xs sm:text-sm font-extrabold text-slate-900 shrink-0">${formatDZD(item.total)}</span>
            </div>
            <div class="w-full bg-slate-200/70 h-2 rounded-full overflow-hidden">
              <div class="h-full rounded-full transition-all duration-500" style="width: ${pct}%; background-color: ${color}"></div>
            </div>
            <div class="flex items-center justify-between text-[10px] text-slate-500">
              <span>${opWord}</span>
              <span class="font-bold text-slate-700">${pct}%</span>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}

function updateBeneficiaryFilterButtonsUI(activeKey) {
  ['ALL', 'INDIVIDUALS', 'FAMILY_RELATIVES', 'PARENTS_KIDS'].forEach(k => {
    const btn = document.getElementById(`benFilter-${k}`);
    if (!btn) return;
    if (k === activeKey) {
      btn.className = 'px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-teal-600 text-white shadow-2xs transition';
    } else {
      btn.className = 'px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition';
    }
  });
}

function setBeneficiaryStatsFilter(filterKey) {
  state.beneficiaryStatsFilter = filterKey || 'ALL';
  updateBeneficiaryFilterButtonsUI(state.beneficiaryStatsFilter);
  renderCharts();
}

function onPieChartFilterChange(val) {
  state.pieChartFilter = val;
  renderCharts();
}

function onPieChartMetricChange(val) {
  state.pieChartMetric = val;
  renderCharts();
}

// ==================== عرض وإدارة "المصاريف اليومية" ====================
function renderExpensesList() {
  const container = document.getElementById('expensesListContainer');
  const query = (document.getElementById('searchExpenseInput')?.value || '').trim().toLowerCase();
  const envFilter = document.getElementById('filterEnvelopeSelect')?.value || 'ALL';
  const benFilter = document.getElementById('filterBeneficiarySelect')?.value || 'ALL';
  const dayFilter = document.getElementById('filterDaySelect')?.value || 'ALL';
  const payFilter = document.getElementById('filterPaymentSelect')?.value || 'ALL';

  let list = state.selectedPeriod === 'ALL'
    ? [...state.data.expenses]
    : state.data.expenses.filter(e => String(e.date || '').startsWith(state.selectedPeriod));

  if (envFilter !== 'ALL') {
    list = list.filter(e => e.envelope === envFilter);
  }
  if (benFilter === '__NONE__') {
    list = list.filter(e => parseBeneficiaries(e.beneficiaries).length === 0);
  } else if (benFilter !== 'ALL') {
    list = list.filter(e => parseBeneficiaries(e.beneficiaries).includes(benFilter));
  }
  if (dayFilter !== 'ALL') {
    list = list.filter(e => String(e.date || '').slice(8, 10) === dayFilter);
  }
  if (payFilter !== 'ALL') {
    list = list.filter(e => e.paymentMethod === payFilter);
  }
  if (query) {
    list = list.filter(e =>
      String(e.statement || '').toLowerCase().includes(query) ||
      String(e.note || '').toLowerCase().includes(query) ||
      String(e.envelope || '').toLowerCase().includes(query) ||
      parseBeneficiaries(e.beneficiaries).join(' ').toLowerCase().includes(query)
    );
  }

  list.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  // استخراج الاستلافات والتحويلات المرتبطة بالظرف المحدد (التي قام بها الظرف أو أُخذت منه)
  const allLoans = (state.data && Array.isArray(state.data.loans)) ? state.data.loans : [];
  let envLoans = [];
  if (envFilter !== 'ALL') {
    envLoans = allLoans.filter(l => {
      const isRelated = (l.fromEnvelope === envFilter || l.toEnvelope === envFilter);
      if (!isRelated) return false;
      if (dayFilter !== 'ALL' && String(l.date || '').slice(8, 10) !== dayFilter) return false;
      if (query) {
        return (
          String(l.reason || '').toLowerCase().includes(query) ||
          String(l.note || '').toLowerCase().includes(query) ||
          String(l.fromEnvelope || '').toLowerCase().includes(query) ||
          String(l.toEnvelope || '').toLowerCase().includes(query) ||
          String(l.type || '').toLowerCase().includes(query)
        );
      }
      return true;
    }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }

  const countWord = (n) => (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتين' : `${n} مرات`);
  const opWord = (n) => (n === 1 ? 'عملية' : n === 2 ? 'عمليتين' : `${n} عمليات`);

  const statsContainer = document.getElementById('expensesFilteredStats');
  if (statsContainer) {
    if (list.length === 0 && envLoans.length === 0) {
      statsContainer.innerHTML = '';
    } else {
      let expenseStatsHtml = '';
      if (list.length > 0) {
        const totalAmount = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
        const cashAmount = list.filter(e => e.paymentMethod === 'كاش').reduce((s, e) => s + (Number(e.amount) || 0), 0);
        const baridiAmount = list.filter(e => e.paymentMethod === 'بريدي موب').reduce((s, e) => s + (Number(e.amount) || 0), 0);
        const otherPayAmount = totalAmount - cashAmount - baridiAmount;
        const beneficiaryShareTotal = (benFilter !== 'ALL' && benFilter !== '__NONE__')
          ? Math.round(list.reduce((s, e) => {
              const bList = parseBeneficiaries(e.beneficiaries);
              return s + ((Number(e.amount) || 0) / Math.max(1, bList.length));
            }, 0))
          : null;

        // حساب تكرار البنود (البيان) وإجمالي كل بند
        const itemMap = {};
        list.forEach(e => {
          const rawName = String(e.statement || e.envelope || 'غير محدد').trim();
          const key = rawName.toLowerCase();
          if (!itemMap[key]) {
            itemMap[key] = { name: rawName, count: 0, total: 0 };
          }
          itemMap[key].count += 1;
          itemMap[key].total += (Number(e.amount) || 0);
        });

        const itemsArr = Object.values(itemMap);
        itemsArr.sort((a, b) => (b.count - a.count) || (b.total - a.total));
        const topFreqItem = itemsArr[0];

        const byTotalArr = [...itemsArr].sort((a, b) => (b.total - a.total) || (b.count - a.count));
        const topSpentItem = byTotalArr[0];

        expenseStatsHtml = `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <!-- 1. إجمالي القائمة المفلترة وعدد العمليات -->
            <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/70 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[11px] font-bold text-slate-400">إجمالي المصاريف (${opWord(list.length)})</div>
                <div class="text-base sm:text-lg font-extrabold text-rose-600 mt-0.5 truncate">${formatDZD(totalAmount)}</div>
                <div class="text-[10px] text-slate-500 mt-0.5 truncate">
                  ${beneficiaryShareTotal !== null
                    ? `حصة ${escapeHtml(benFilter)}: <b class="text-teal-700">${formatDZD(beneficiaryShareTotal)}</b> | كاش: ${formatDZD(cashAmount)}`
                    : `كاش: ${formatDZD(cashAmount)} | بريدي: ${formatDZD(baridiAmount)}${otherPayAmount > 0 ? ` | أخرى: ${formatDZD(otherPayAmount)}` : ''}`}
                </div>
              </div>
              <div class="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <i class="fa-solid fa-calculator text-sm"></i>
              </div>
            </div>

            <!-- 2. أكثر بند متكرر وعدد مصاريفه -->
            <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-amber-200/80 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[11px] font-bold text-amber-700">🔁 أكثر بند متكرر</div>
                <div class="text-sm sm:text-base font-extrabold text-slate-800 mt-0.5 truncate" title="${escapeHtml(topFreqItem.name)}">
                  ${escapeHtml(topFreqItem.name)}
                </div>
                <div class="text-[11px] font-bold text-amber-600 mt-0.5 truncate">
                  عدد مصاريفه: ${countWord(topFreqItem.count)} • (${formatDZD(topFreqItem.total)})
                </div>
              </div>
              <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-extrabold text-xs shrink-0 border border-amber-200">
                ×${topFreqItem.count}
              </div>
            </div>

            <!-- 3. الأعلى تكلفة في القائمة -->
            <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-indigo-200/80 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[11px] font-bold text-indigo-700">🔥 الأعلى تكلفة</div>
                <div class="text-sm sm:text-base font-extrabold text-slate-800 mt-0.5 truncate" title="${escapeHtml(topSpentItem.name)}">
                  ${escapeHtml(topSpentItem.name)}
                </div>
                <div class="text-[11px] font-bold text-indigo-600 mt-0.5 truncate">
                  إجمالي: ${formatDZD(topSpentItem.total)} (${opWord(topSpentItem.count)})
                </div>
              </div>
              <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-200">
                <i class="fa-solid fa-arrow-trend-up text-sm"></i>
              </div>
            </div>
          </div>
        `;
      }

      let loanStatsHtml = '';
      if (envFilter !== 'ALL' && envLoans.length > 0) {
        const borrowedInLoans = envLoans.filter(l => l.toEnvelope === envFilter);
        const takenOutLoans = envLoans.filter(l => l.fromEnvelope === envFilter);

        const totalBorrowedInOrig = borrowedInLoans.reduce((s, l) => s + (Number(l.amount) || 0), 0);
        const totalBorrowedInNet = borrowedInLoans.reduce((s, l) => {
          return s + (l.type === 'تحويل للادخار' ? (Number(l.amount) || 0) : (Number(l.remainingAmount) || 0));
        }, 0);

        const totalTakenOutOrig = takenOutLoans.reduce((s, l) => s + (Number(l.amount) || 0), 0);
        const totalTakenOutNet = takenOutLoans.reduce((s, l) => {
          return s + (l.type === 'تحويل للادخار' ? (Number(l.amount) || 0) : (Number(l.remainingAmount) || 0));
        }, 0);

        loanStatsHtml = `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${expenseStatsHtml ? 'mt-2.5' : ''}">
            <div class="bg-emerald-50/70 rounded-2xl p-3 border border-emerald-200/80 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[11px] font-bold text-emerald-800">📥 استلافات قام بها الظرف (${opWord(borrowedInLoans.length)})</div>
                <div class="text-sm sm:text-base font-extrabold text-emerald-700 mt-0.5">+ ${formatDZD(totalBorrowedInOrig)}</div>
                <div class="text-[10px] text-emerald-700/80 mt-0.5">المضاف فعلياً لرصيد الظرف حالياً: <b>+${formatDZD(totalBorrowedInNet)}</b></div>
              </div>
              <div class="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <i class="fa-solid fa-arrow-down-long text-xs"></i>
              </div>
            </div>

            <div class="bg-amber-50/70 rounded-2xl p-3 border border-amber-200/80 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[11px] font-bold text-amber-800">📤 استلافات أُخذت من الظرف (${opWord(takenOutLoans.length)})</div>
                <div class="text-sm sm:text-base font-extrabold text-amber-700 mt-0.5">- ${formatDZD(totalTakenOutOrig)}</div>
                <div class="text-[10px] text-amber-700/80 mt-0.5">المخصوم فعلياً من رصيد الظرف حالياً: <b>-${formatDZD(totalTakenOutNet)}</b></div>
              </div>
              <div class="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <i class="fa-solid fa-arrow-up-long text-xs"></i>
              </div>
            </div>
          </div>
        `;
      }

      statsContainer.innerHTML = expenseStatsHtml + loanStatsHtml;
    }
  }

  if (list.length === 0 && envLoans.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-200/70">
        <i class="fa-solid fa-receipt text-3xl text-slate-300 mb-2"></i>
        <p class="text-sm text-slate-600 font-bold">لا توجد مصاريف أو استلافات مسجلة في هذه الفترة</p>
        <p class="text-xs text-slate-400 mt-1">يمكنك تغيير الشهر من القائمة العلوية (مثلاً: أكتوبر 2026 أو كل الفترات) أو إضافة مصروف جديد</p>
      </div>
    `;
    return;
  }

  // دمج المصاريف مع استلافات الظرف (إن وجدت) وترتيبها زمنياً من الأحدث إلى الأقدم
  const combinedItems = [
    ...list.map(exp => ({ itemKind: 'EXPENSE', date: String(exp.date || ''), data: exp })),
    ...envLoans.map(loan => ({ itemKind: 'LOAN', date: String(loan.date || ''), data: loan }))
  ].sort((a, b) => b.date.localeCompare(a.date));

  // خريطة ألوان الأظرفة للشريط الجانبي الأنيق
  const envColorMap = {};
  (state.data.envelopes || []).forEach((env, idx) => {
    envColorMap[env.name] = env.color || ENVELOPE_COLORS[idx % ENVELOPE_COLORS.length] || '#e11d48';
  });

  // تنسيق عنوان اليوم بالعربية (مع تمييز اليوم وأمس)
  const todayIso = new Date().toISOString().slice(0, 10);
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yesterdayIso = yestDate.toISOString().slice(0, 10);
  const arDays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const arMonths = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  const formatDayHeaderLabel = (isoStr) => {
    if (!isoStr || isoStr.length < 10) return isoStr || 'بدون تاريخ';
    const parts = isoStr.slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return isoStr;
    const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
    const dayName = arDays[dObj.getDay()] || '';
    const monthName = arMonths[parts[1] - 1] || '';
    const baseText = `${dayName} ${parts[2]} ${monthName} ${parts[0]}`;
    if (isoStr.slice(0, 10) === todayIso) return `اليوم • ${baseText}`;
    if (isoStr.slice(0, 10) === yesterdayIso) return `أمس • ${baseText}`;
    return baseText;
  };

  // تجميع العمليات حسب اليوم (تصميم التطبيقات البنكية الحديثة)
  const dayGroups = [];
  const dayGroupMap = new Map();
  combinedItems.forEach(item => {
    const key = item.date ? item.date.slice(0, 10) : 'بدون تاريخ';
    if (!dayGroupMap.has(key)) {
      const grp = { dateKey: key, items: [], daySpent: 0 };
      dayGroupMap.set(key, grp);
      dayGroups.push(grp);
    }
    const grp = dayGroupMap.get(key);
    grp.items.push(item);
    if (item.itemKind === 'EXPENSE') {
      grp.daySpent += Number(item.data.amount) || 0;
    }
  });

  container.innerHTML = dayGroups.map(group => {
    const rowsHtml = group.items.map(item => {
      if (item.itemKind === 'LOAN') {
        const loan = item.data;
        const isIncoming = loan.toEnvelope === envFilter;
        const isPermanent = loan.type === 'تحويل للادخار';
        const effectiveAmt = isPermanent ? (Number(loan.amount) || 0) : (Number(loan.remainingAmount) || 0);

        const accentColor = isIncoming ? '#10b981' : '#f59e0b';
        const dirBadge = isIncoming
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-amber-50 text-amber-700 border-amber-200';
        const dirText = isIncoming
          ? (isPermanent ? '📥 تحويل وارد' : '📥 استلاف وارد')
          : (isPermanent ? '📤 تحويل صادر' : '📤 سلفة صادرة');
        const otherEnvLabel = isIncoming
          ? `من: ${escapeHtml(loan.fromEnvelope)}`
          : `إلى: ${escapeHtml(loan.toEnvelope)}`;
        const amountColor = isIncoming ? 'text-emerald-600' : 'text-amber-600';
        const sign = isIncoming ? '+' : '-';

        let statusBadge = 'bg-amber-50 text-amber-700 border-amber-200';
        if (loan.status === 'تم الإرجاع' || loan.status === 'تم التحويل') {
          statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        } else if (loan.status === 'خطأ') {
          statusBadge = 'bg-red-50 text-red-700 border-red-200';
        }

        return `
          <div onclick="toggleExpenseRowActions('loan-${loan.rowIndex}', event)"
            class="p-3 sm:px-4 sm:py-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition cursor-pointer select-none flex items-stretch gap-2.5">
            <div class="w-1 rounded-full shrink-0" style="background-color: ${accentColor}"></div>
            <div class="flex-1 min-w-0 space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <div class="font-bold text-slate-800 text-sm leading-snug break-words">
                  ${otherEnvLabel}
                  ${loan.reason ? `<span class="text-xs font-normal text-slate-500"> — ${escapeHtml(loan.reason)}</span>` : ''}
                </div>
                <span class="text-sm sm:text-base font-extrabold ${amountColor} whitespace-nowrap shrink-0" dir="ltr">${sign} ${formatDZD(loan.amount)}</span>
              </div>
              <div class="flex flex-wrap items-center gap-1 text-[11px]">
                <span class="px-1.5 py-0.5 rounded-md border font-bold ${dirBadge}">${dirText}</span>
                <span class="px-1.5 py-0.5 rounded-md border font-bold ${statusBadge}">${escapeHtml(loan.status)}</span>
                ${(!isPermanent && Number(loan.repaidAmount) > 0) ? `<span class="text-[10px] text-slate-500">متبقي: <b class="text-rose-600">${formatDZD(effectiveAmt)}</b></span>` : ''}
              </div>
              ${loan.note ? `<div class="text-[11px] text-slate-400 leading-snug">📝 ${escapeHtml(loan.note)}</div>` : ''}
              <div id="expActions-loan-${loan.rowIndex}" class="hidden pt-2 mt-1 border-t border-slate-100 flex items-center justify-end gap-1.5" onclick="event.stopPropagation()">
                ${loan.type === 'سلفة مؤقتة' && loan.remainingAmount > 0 ? `
                  <button
                    onclick="quickRepayLoan(${loan.rowIndex})"
                    class="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 transition"
                  >
                    <i class="fa-solid fa-check text-[10px]"></i>
                    <span>إرجاع</span>
                  </button>
                ` : ''}
                <button
                  onclick="openLoanModal(${loan.rowIndex})"
                  class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <i class="fa-solid fa-pen text-[11px]"></i>
                  <span>تعديل</span>
                </button>
                <button
                  onclick="handleDeleteLoan(${loan.rowIndex})"
                  class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <i class="fa-solid fa-trash text-[11px]"></i>
                  <span>حذف</span>
                </button>
              </div>
            </div>
          </div>
        `;
      }

      const exp = item.data;
      const pm = String(exp.paymentMethod || 'كاش');
      const isCash = pm === 'كاش';
      const isEuro = pm.includes('أورو') || pm.includes('يورو');
      const isUsdt = pm.includes('USDT');
      const payBadge = isCash
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
        : isEuro
          ? 'bg-amber-50 text-amber-700 border-amber-200/80'
          : isUsdt
            ? 'bg-purple-50 text-purple-700 border-purple-200/80'
            : 'bg-blue-50 text-blue-700 border-blue-200/80';
      const payLabel = isCash
        ? 'كاش'
        : isEuro
          ? 'أورو'
          : isUsdt
            ? 'USDT'
            : 'بريدي موب';
      const expBens = parseBeneficiaries(exp.beneficiaries);
      const bensBadgesHtml = expBens.length
        ? expBens.map(b => `<span class="px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200/70 font-bold text-[10px]">${escapeHtml(b)}</span>`).join('')
        : '';
      const envColor = envColorMap[exp.envelope] || '#e11d48';

      return `
        <div onclick="toggleExpenseRowActions('exp-${exp.rowIndex}', event)"
          class="p-3 sm:px-4 sm:py-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition cursor-pointer select-none flex items-stretch gap-2.5">
          <!-- شريط جانبي رفيع بلون الظرف -->
          <div class="w-1 rounded-full shrink-0" style="background-color: ${envColor}"></div>

          <div class="flex-1 min-w-0">
            <!-- العرض المختصر: البيان والسعر فقط -->
            <div class="flex items-center justify-between gap-2.5">
              <div class="font-bold text-slate-800 text-sm sm:text-[15px] leading-snug break-words">${escapeHtml(exp.statement || exp.envelope)}</div>
              <span class="text-sm sm:text-base font-extrabold text-rose-600 whitespace-nowrap shrink-0">${formatDZD(exp.amount)}</span>
            </div>

            <!-- الظرف وطريقة الدفع والمستفيد والملاحظات وأزرار التعديل والحذف تظهر عند النقر -->
            <div id="expActions-exp-${exp.rowIndex}" class="hidden pt-2 mt-2 border-t border-slate-100 space-y-2" onclick="event.stopPropagation()">
              ${exp.note ? `<div class="text-[11px] text-slate-400 leading-snug">📝 ${escapeHtml(exp.note)}</div>` : ''}
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1 min-w-0">
                  <span class="bg-slate-100 text-slate-700 px-2 py-1 rounded-lg font-bold text-[11px]">${escapeHtml(exp.envelope)}</span>
                  <span class="px-2 py-1 rounded-lg border font-semibold text-[11px] ${payBadge}">${payLabel}</span>
                  ${bensBadgesHtml}
                </div>
                <div class="flex items-center gap-1.5 shrink-0 mr-auto">
                  <button
                    onclick="openExpenseModal(${exp.rowIndex})"
                    class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <i class="fa-solid fa-pen text-[11px]"></i>
                    <span>تعديل</span>
                  </button>
                  <button
                    onclick="handleDeleteExpense(${exp.rowIndex})"
                    class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <i class="fa-solid fa-trash text-[11px]"></i>
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
        <!-- رأس اليوم -->
        <div class="bg-slate-50/90 px-3.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
            <i class="fa-regular fa-calendar text-emerald-600 text-[11px]"></i>
            <span>${escapeHtml(formatDayHeaderLabel(group.dateKey))}</span>
            <span class="text-[10px] font-bold bg-slate-200/70 text-slate-600 px-1.5 py-0.5 rounded-full">${group.items.length}</span>
          </div>
        </div>
        <!-- قائمة عمليات هذا اليوم -->
        <div class="divide-y divide-slate-100">
          ${rowsHtml}
        </div>
      </div>
    `;
  }).join('');
}

function toggleExpenseRowActions(rowKey, event) {
  if (event && event.target && event.target.closest('button')) return;
  const target = document.getElementById(`expActions-${rowKey}`);
  if (!target) return;
  const wasHidden = target.classList.contains('hidden');
  document.querySelectorAll('[id^="expActions-"]').forEach(el => el.classList.add('hidden'));
  if (wasHidden) {
    target.classList.remove('hidden');
  }
}

function getAvailableBalanceForExpense(envName, editingRowIndex = null) {
  const env = state.data.envelopes.find(e => e.name === envName);
  if (!env) return 0;
  let available = Number(env.netBalance) || 0;

  if (editingRowIndex) {
    const oldExp = state.data.expenses.find(e => Number(e.rowIndex) === Number(editingRowIndex));
    if (oldExp && oldExp.envelope === envName) {
      available += (Number(oldExp.amount) || 0);
    }
  }
  return available;
}

function computeExpenseAutoBorrowPlan(envName, amountVal, available, preferredAccumEnv = '') {
  const deficit = Math.max(0, (Number(amountVal) || 0) - Math.max(0, Number(available) || 0));
  const envs = (state.data && Array.isArray(state.data.envelopes)) ? state.data.envelopes : [];
  const savingsEnv = envs.find(e => isSavingsHubEnvelope(e.name));
  const savingsName = savingsEnv ? savingsEnv.name : 'إدخار';
  const savingsBal = savingsEnv ? Math.max(0, Number(savingsEnv.netBalance) || 0) : 0;
  const targetIsSavings = isSavingsHubEnvelope(envName);

  const neededFromAccum = targetIsSavings ? deficit : Math.max(0, deficit - savingsBal);

  // أظرفة التراكم المؤهلة لإقراض ظرف الإدخار (لا يُسمح بإقراض مباشر بين الأظرفة الأخرى)
  const eligibleAccumEnvs = envs.filter(e => {
    const isAccum = Number(e.accumulationMonths) > 0 || e.group === 'الإدخار والتراكم';
    if (!isAccum) return false;
    if (isSavingsHubEnvelope(e.name)) return false;
    if (e.name === envName) return false;
    return (Number(e.netBalance) || 0) >= neededFromAccum && (Number(e.netBalance) || 0) > 0;
  });

  const chosenAccum = eligibleAccumEnvs.some(e => e.name === preferredAccumEnv)
    ? preferredAccumEnv
    : (eligibleAccumEnvs[0] ? eligibleAccumEnvs[0].name : '');

  const loans = [];
  let canCover = false;
  if (deficit > 0 && savingsEnv) {
    if (targetIsSavings) {
      if (chosenAccum) {
        loans.push({ fromEnvelope: chosenAccum, toEnvelope: savingsName, amount: deficit });
        canCover = true;
      }
    } else if (neededFromAccum <= 0) {
      loans.push({ fromEnvelope: savingsName, toEnvelope: envName, amount: deficit });
      canCover = true;
    } else if (chosenAccum) {
      loans.push({ fromEnvelope: chosenAccum, toEnvelope: savingsName, amount: neededFromAccum });
      loans.push({ fromEnvelope: savingsName, toEnvelope: envName, amount: deficit });
      canCover = true;
    }
  }

  return {
    deficit,
    savingsEnv,
    savingsName,
    savingsBal,
    targetIsSavings,
    neededFromAccum,
    eligibleAccumEnvs,
    chosenAccum,
    loans,
    canCover
  };
}

function validateExpenseModalLive() {
  const rowIndexInput = document.getElementById('expRowIndex')?.value || null;
  const isUpdate = Boolean(rowIndexInput);
  const envName = document.getElementById('expEnvelope')?.value || '';
  const amountVal = Number(document.getElementById('expAmount')?.value) || 0;

  const hintBox = document.getElementById('expenseBalanceHintBox');
  const hintText = document.getElementById('expenseBalanceHintText');
  const maxBadge = document.getElementById('expenseBalanceMaxBadge');
  const autoBorrowBox = document.getElementById('expAutoBorrowBox');
  const autoBorrowCheck = document.getElementById('expEnableAutoBorrow');
  const autoBorrowTitle = document.getElementById('expAutoBorrowTitle');
  const autoBorrowSubtitle = document.getElementById('expAutoBorrowSubtitle');
  const accumWrap = document.getElementById('expBorrowAccumWrap');
  const accumLabel = document.getElementById('expBorrowAccumLabel');
  const accumSelect = document.getElementById('expBorrowAccumSelect');
  const borrowPreview = document.getElementById('expBorrowPreview');

  if (!hintBox || !hintText || !maxBadge) return true;

  const hideAutoBorrow = () => {
    if (autoBorrowBox) autoBorrowBox.classList.add('hidden');
    if (accumWrap) accumWrap.classList.add('hidden');
    if (borrowPreview) borrowPreview.classList.add('hidden');
  };

  const available = getAvailableBalanceForExpense(envName, rowIndexInput);

  if (!envName) {
    hideAutoBorrow();
    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between gap-2';
    hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> يرجى اختيار الظرف أولاً`;
    maxBadge.textContent = `المتاح: 0 دج`;
    return false;
  }

  const needsBorrow = !isUpdate && (available <= 0 || amountVal > available);

  if (needsBorrow) {
    const effectiveAmount = amountVal > 0 ? amountVal : 0;
    const prevAccum = accumSelect ? accumSelect.value : '';
    const plan = computeExpenseAutoBorrowPlan(envName, effectiveAmount, available, prevAccum);

    if (effectiveAmount > 0 && autoBorrowBox) {
      autoBorrowBox.classList.remove('hidden');

      if (plan.neededFromAccum > 0) {
        if (accumWrap) accumWrap.classList.remove('hidden');
        if (accumLabel) {
          accumLabel.textContent = `اختر ظرف تراكم يُقرض ظرف «${plan.savingsName}» مبلغ (${formatDZD(plan.neededFromAccum)}):`;
        }
        if (accumSelect) {
          if (plan.eligibleAccumEnvs.length > 0) {
            accumSelect.innerHTML = plan.eligibleAccumEnvs
              .map(e => `<option value="${escapeHtml(e.name)}">${escapeHtml(e.name)} (المتاح: ${formatDZD(e.netBalance)})</option>`)
              .join('');
            accumSelect.value = plan.chosenAccum;
            accumSelect.disabled = false;
          } else {
            accumSelect.innerHTML = `<option value="">لا يوجد ظرف تراكم برصيد يكفي (${formatDZD(plan.neededFromAccum)})</option>`;
            accumSelect.disabled = true;
          }
        }
        if (autoBorrowTitle) {
          autoBorrowTitle.textContent = plan.targetIsSavings
            ? `استلاف سلفة مؤقتة (${formatDZD(plan.deficit)}) من ظرف تراكم إلى «${plan.savingsName}»`
            : `تغطية العجز (${formatDZD(plan.deficit)}) عبر ظرف «${plan.savingsName}» وظرف تراكم`;
        }
        if (autoBorrowSubtitle) {
          autoBorrowSubtitle.textContent = plan.targetIsSavings
            ? `رصيد ظرف «${plan.savingsName}» غير كافٍ — يجب استلاف الفرق من ظرف تراكم.`
            : `المتاح في «${plan.savingsName}»: ${formatDZD(plan.savingsBal)} — سيتم إقراض «${plan.savingsName}» أولاً ثم إقراض «${envName}».`;
        }
      } else {
        if (accumWrap) accumWrap.classList.add('hidden');
        if (autoBorrowTitle) {
          autoBorrowTitle.textContent = `استلاف سلفة مؤقتة (${formatDZD(plan.deficit)}) من ظرف «${plan.savingsName}»`;
        }
        if (autoBorrowSubtitle) {
          autoBorrowSubtitle.textContent = `المتاح في ظرف «${plan.savingsName}»: ${formatDZD(plan.savingsBal)} (يكفي لتغطية العجز).`;
        }
      }

      const isBorrowChecked = Boolean(autoBorrowCheck && autoBorrowCheck.checked);
      if (isBorrowChecked && plan.canCover) {
        if (borrowPreview) {
          borrowPreview.innerHTML = `
            <div class="font-extrabold text-amber-900 mb-1">مسار السلف المؤقتة التي ستُسجّل تلقائياً:</div>
            ${plan.loans.map((l, i) => `
              <div class="flex items-center justify-between gap-2">
                <span>${plan.loans.length > 1 ? `${i + 1}. ` : '• '}<b>${escapeHtml(l.fromEnvelope)}</b> <i class="fa-solid fa-arrow-left text-[9px] text-amber-600 mx-0.5"></i> <b>${escapeHtml(l.toEnvelope)}</b></span>
                <span class="font-extrabold text-amber-800 whitespace-nowrap">${formatDZD(l.amount)}</span>
              </div>
            `).join('')}
          `;
          borrowPreview.classList.remove('hidden');
        }
        hintBox.className = 'rounded-xl p-3 text-xs border bg-amber-50 border-amber-300 text-amber-900 flex items-center justify-between gap-2';
        hintText.innerHTML = `<i class="fa-solid fa-hand-holding-dollar ml-1 text-amber-600"></i> سيتم تغطية العجز (<b>${formatDZD(plan.deficit)}</b>) تلقائياً عبر ظرف <b>«${escapeHtml(plan.savingsName)}»</b> وتسجيل المصروف`;
        maxBadge.textContent = `المتاح: ${formatDZD(available)}`;
        return true;
      } else {
        if (borrowPreview) borrowPreview.classList.add('hidden');
      }
    } else {
      hideAutoBorrow();
    }

    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between gap-2';
    hintText.innerHTML = available <= 0
      ? `<i class="fa-solid fa-triangle-exclamation ml-1"></i> ظرف <b>"${escapeHtml(envName)}"</b> رصيده 0 دج — أدخل المبلغ وفعّل خيار الاستلاف أدناه لتغطيته`
      : `<i class="fa-solid fa-triangle-exclamation ml-1"></i> العجز <b>${formatDZD(plan.deficit)}</b> — فعّل خيار الاستلاف أدناه لتغطيته عبر ظرف «${escapeHtml(plan.savingsName)}»`;
    maxBadge.textContent = `المتاح: ${formatDZD(available)}`;
    return false;
  }

  hideAutoBorrow();

  if (isUpdate && amountVal > available) {
    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between gap-2';
    hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> <b>مرفوض:</b> المبلغ أكبر من الرصيد الموجود في ظرف <b>"${escapeHtml(envName)}"</b> ولا يمكن أن يصبح الظرف سالباً!`;
    maxBadge.textContent = `الحد الأقصى: ${formatDZD(available)}`;
    return false;
  }

  hintBox.className = 'rounded-xl p-3 text-xs border bg-emerald-50 border-emerald-200 text-emerald-800 flex items-center justify-between gap-2';
  hintText.innerHTML = `<i class="fa-solid fa-circle-check ml-1 text-emerald-600"></i> الرصيد المتاح في <b>"${escapeHtml(envName)}"</b> كافٍ${amountVal > 0 ? ` (المتبقي بعد الصرف: <b>${formatDZD(available - amountVal)}</b>)` : ''}`;
  maxBadge.textContent = `المتاح: ${formatDZD(available)}`;
  return true;
}

function openExpenseModal(rowIndex = null, preselectedEnvelope = null) {
  const modal = document.getElementById('expenseModal');
  const title = document.getElementById('expenseModalTitle');

  if (rowIndex) {
    const exp = state.data.expenses.find(e => Number(e.rowIndex) === Number(rowIndex));
    if (!exp) return;
    populateEnvelopeSelects(exp.envelope);
    title.textContent = `تعديل المصروف (صف #${exp.rowIndex})`;
    document.getElementById('expRowIndex').value = exp.rowIndex;
    document.getElementById('expAmount').value = exp.amount;
    document.getElementById('expPaymentMethod').value = exp.paymentMethod || 'كاش';
    document.getElementById('expEnvelope').value = exp.envelope;
    document.getElementById('expDate').value = exp.date;
    document.getElementById('expStatement').value = exp.statement || '';
    document.getElementById('expNote').value = exp.note || '';
    renderExpenseBeneficiaryCheckboxes(exp.beneficiaries || []);
    renderExpenseRecurringQuickFill('');
  } else {
    populateEnvelopeSelects(null);
    title.textContent = 'تسجيل مصروف يومي جديد';
    document.getElementById('expRowIndex').value = '';
    document.getElementById('expAmount').value = '';
    document.getElementById('expStatement').value = '';
    document.getElementById('expNote').value = '';
    document.getElementById('expDate').value = new Date().toISOString().split('T')[0];
    renderExpenseBeneficiaryCheckboxes([]);

    const autoBorrowCb = document.getElementById('expEnableAutoBorrow');
    if (autoBorrowCb) autoBorrowCb.checked = false;

    const allEnvs = state.data.envelopes || [];
    const hasPreselected = preselectedEnvelope && allEnvs.some(e => e.name === preselectedEnvelope);
    const nonEmptyEnv = allEnvs.find(e => (Number(e.netBalance) || 0) > 0);
    const targetEnv = hasPreselected
      ? preselectedEnvelope
      : (nonEmptyEnv ? nonEmptyEnv.name : (allEnvs[0] ? allEnvs[0].name : ''));

    if (targetEnv) {
      document.getElementById('expEnvelope').value = targetEnv;
      onExpenseEnvelopeChange(targetEnv);
    } else {
      document.getElementById('expEnvelope').value = '';
      document.getElementById('expPaymentMethod').value = 'كاش';
      renderExpenseRecurringQuickFill('');
    }
  }

  validateExpenseModalLive();
  modal.classList.remove('hidden');
}

function renderExpenseRecurringQuickFill(envName) {
  const wrap = document.getElementById('expRecurringQuickWrap');
  const listEl = document.getElementById('expRecurringQuickList');
  if (!wrap || !listEl) return;

  const isEditing = Boolean(document.getElementById('expRowIndex')?.value);
  const allRec = (state.data && Array.isArray(state.data.recurringExpenses)) ? state.data.recurringExpenses : [];
  const cleanEnv = String(envName || '').trim();

  if (isEditing || !cleanEnv || allRec.length === 0) {
    wrap.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }

  const matched = allRec.filter(item => String(item.envelope || '').trim() === cleanEnv);
  if (matched.length === 0) {
    wrap.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }

  window._currentRecurringQuickItems = matched;
  listEl.innerHTML = matched.map((item, idx) => `
    <button
      type="button"
      onclick="applyRecurringExpenseTemplate(${idx})"
      class="bg-white hover:bg-emerald-600 hover:text-white active:scale-95 text-emerald-900 border border-emerald-300/90 rounded-lg px-2.5 py-1 text-xs font-bold flex items-center gap-1.5 shadow-2xs transition"
      title="تعبئة الحقول تلقائياً بهذا المصروف الدوري"
    >
      <span>${escapeHtml(item.statement || item.envelope)}</span>
      ${Number(item.amount) > 0 ? `<span class="text-[10px] opacity-80 font-extrabold">(${formatDZD(item.amount)})</span>` : ''}
    </button>
  `).join('');
  wrap.classList.remove('hidden');
}

function applyRecurringExpenseTemplate(idx) {
  const items = window._currentRecurringQuickItems || [];
  const item = items[idx];
  if (!item) return;

  const stmtInput = document.getElementById('expStatement');
  const amtInput = document.getElementById('expAmount');
  const paySelect = document.getElementById('expPaymentMethod');
  const noteInput = document.getElementById('expNote');

  if (stmtInput && item.statement) stmtInput.value = item.statement;
  if (amtInput && Number(item.amount) > 0) amtInput.value = Number(item.amount);
  if (paySelect && item.paymentMethod) {
    const pm = String(item.paymentMethod).trim();
    if ([...paySelect.options].some(o => o.value === pm)) {
      paySelect.value = pm;
    } else if (pm.includes('كاش')) {
      paySelect.value = 'كاش';
    } else if (pm.includes('بريدي') || pm.includes('CCP') || pm.includes('جاري')) {
      paySelect.value = 'بريدي موب';
    } else if (pm.includes('أورو') || pm.includes('يورو')) {
      paySelect.value = 'حساب أورو';
    } else if (pm.includes('USDT')) {
      paySelect.value = 'حساب USDT';
    }
  }
  if (noteInput && item.note) noteInput.value = item.note;

  const bens = parseBeneficiaries(item.beneficiaries);
  if (bens.length > 0) {
    renderExpenseBeneficiaryCheckboxes(bens);
  }

  validateExpenseModalLive();
  showToast(`⚡ تمت تعبئة: ${item.statement}`);
}

function openRecurringExpenseModal(rowIndex = null) {
  populateEnvelopeSelects();
  const modal = document.getElementById('recurringExpenseModal');
  if (!modal) return;

  const rowInput = document.getElementById('recRowIndex');
  const titleEl = document.getElementById('recurringModalTitle');
  const btnTextEl = document.getElementById('recSubmitBtnText');
  const btnIconEl = document.getElementById('recSubmitBtnIcon');
  const cancelEditBtn = document.getElementById('recCancelEditBtn');
  const recEnv = document.getElementById('recEnvelope');
  const amtEl = document.getElementById('recAmount');
  const stmtEl = document.getElementById('recStatement');
  const payEl = document.getElementById('recPaymentMethod');
  const noteEl = document.getElementById('recNote');

  const list = (state.data && Array.isArray(state.data.recurringExpenses)) ? state.data.recurringExpenses : [];
  const editingItem = rowIndex ? list.find(r => Number(r.rowIndex) === Number(rowIndex)) : null;

  if (editingItem) {
    if (rowInput) rowInput.value = editingItem.rowIndex;
    if (titleEl) titleEl.textContent = 'تعديل مصروف دوري';
    if (btnTextEl) btnTextEl.textContent = 'حفظ التعديلات';
    if (btnIconEl) btnIconEl.className = 'fa-solid fa-check';
    if (cancelEditBtn) cancelEditBtn.classList.remove('hidden');

    if (recEnv && editingItem.envelope) {
      const targetEnv = String(editingItem.envelope).trim();
      if (![...recEnv.options].some(o => o.value === targetEnv)) {
        const opt = document.createElement('option');
        opt.value = targetEnv;
        opt.textContent = targetEnv;
        recEnv.appendChild(opt);
      }
      recEnv.value = targetEnv;
    }
    if (amtEl) amtEl.value = Number(editingItem.amount) > 0 ? Number(editingItem.amount) : '';
    if (stmtEl) stmtEl.value = editingItem.statement || '';
    if (payEl && editingItem.paymentMethod) {
      const pm = String(editingItem.paymentMethod).trim();
      if ([...payEl.options].some(o => o.value === pm)) payEl.value = pm;
    }
    if (noteEl) noteEl.value = editingItem.note || '';
    renderRecurringBeneficiaryCheckboxes(editingItem.beneficiaries || []);
  } else {
    if (rowInput) rowInput.value = '';
    if (titleEl) titleEl.textContent = 'المصاريف الدورية (قوالب التعبئة السريعة)';
    if (btnTextEl) btnTextEl.textContent = 'حفظ في المصاريف الدورية';
    if (btnIconEl) btnIconEl.className = 'fa-solid fa-plus';
    if (cancelEditBtn) cancelEditBtn.classList.add('hidden');

    const envFilter = document.getElementById('recurringPageEnvFilter')?.value
      || document.getElementById('filterEnvelopeSelect')?.value
      || 'ALL';
    if (recEnv) {
      if (envFilter !== 'ALL' && Array.from(recEnv.options).some(o => o.value === envFilter)) {
        recEnv.value = envFilter;
      }
      onRecurringEnvelopeChange(recEnv.value);
    }
    if (amtEl) amtEl.value = '';
    if (stmtEl) stmtEl.value = '';
    if (noteEl) noteEl.value = '';
    renderRecurringBeneficiaryCheckboxes([]);
  }

  renderRecurringExpensesManagerList();
  modal.classList.remove('hidden');
}

function closeRecurringExpenseModal() {
  const modal = document.getElementById('recurringExpenseModal');
  if (modal) modal.classList.add('hidden');
}

function onRecurringEnvelopeChange(envName) {
  if (!envName) return;
  const foundEnv = state.data && state.data.envelopes ? state.data.envelopes.find(e => e.name === envName) : null;
  const accType = (foundEnv && foundEnv.accountType) || ENVELOPE_ACCOUNT_MAP[envName] || 'كاش';
  const select = document.getElementById('recPaymentMethod');
  if (!select) return;
  if (accType === 'كاش') select.value = 'كاش';
  else if (accType.includes('USDT') || accType.includes('$')) select.value = 'حساب USDT';
  else if (accType.includes('أورو') || accType.includes('يورو') || accType.includes('€')) select.value = 'حساب أورو';
  else select.value = 'بريدي موب';
}

function renderRecurringBeneficiaryCheckboxes(selectedList = []) {
  const container = document.getElementById('recBeneficiariesContainer');
  if (!container) return;
  const selectedSet = new Set(parseBeneficiaries(selectedList));
  const allBens = getAllBeneficiariesList();
  if (allBens.length === 0) {
    container.innerHTML = `<span class="text-[11px] text-slate-400">لا يوجد مستفيدون محمّلون بعد</span>`;
    return;
  }
  container.innerHTML = allBens.map(name => {
    const checked = selectedSet.has(name) ? 'checked' : '';
    return `
      <label class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:border-teal-400 cursor-pointer transition text-[11px] font-bold text-slate-700 select-none has-[:checked]:bg-teal-50 has-[:checked]:border-teal-500 has-[:checked]:text-teal-800">
        <input type="checkbox" class="rec-beneficiary-checkbox accent-teal-600 w-3 h-3 rounded" value="${escapeHtml(name)}" ${checked} />
        <span>${escapeHtml(name)}</span>
      </label>
    `;
  }).join('');
}

function renderRecurringExpensesManagerList() {
  const container = document.getElementById('recurringExpensesListContainer');
  const countEl = document.getElementById('recurringExpensesCount');
  if (!container) return;

  const list = (state.data && Array.isArray(state.data.recurringExpenses)) ? state.data.recurringExpenses : [];
  if (countEl) countEl.textContent = `${list.length} ${list.length === 1 ? 'بند' : list.length === 2 ? 'بندان' : 'بنود'}`;

  if (list.length === 0) {
    container.innerHTML = `
      <div class="text-center py-6 bg-slate-50 rounded-xl border border-slate-100 text-slate-400 text-xs font-bold">
        لا توجد مصاريف دورية مسجلة بعد — أضف أول مصروف دوري من النموذج أعلاه
      </div>
    `;
    return;
  }

  container.innerHTML = list.map(item => {
    const bens = parseBeneficiaries(item.beneficiaries);
    const bensHtml = bens.map(b => `<span class="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-bold">${escapeHtml(b)}</span>`).join('');
    return `
      <div class="bg-white rounded-xl p-3 border border-slate-200/80 flex items-center justify-between gap-2.5">
        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="font-bold text-slate-800 text-xs sm:text-sm leading-snug break-words">${escapeHtml(item.statement || item.envelope)}</span>
            <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">${escapeHtml(item.envelope)}</span>
            ${item.paymentMethod ? `<span class="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-semibold">${escapeHtml(item.paymentMethod)}</span>` : ''}
            ${bensHtml}
          </div>
          ${item.note ? `<div class="text-[11px] text-slate-400 truncate">📝 ${escapeHtml(item.note)}</div>` : ''}
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${Number(item.amount) > 0 ? `<span class="text-xs sm:text-sm font-extrabold text-indigo-700">${formatDZD(item.amount)}</span>` : ''}
          <button
            type="button"
            onclick="openRecurringExpenseModal(${item.rowIndex})"
            class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-500 hover:text-blue-600 flex items-center justify-center transition"
            title="تعديل المصروف الدوري"
          >
            <i class="fa-solid fa-pen text-[11px]"></i>
          </button>
          <button
            type="button"
            onclick="handleDeleteRecurringExpense(${item.rowIndex})"
            class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 flex items-center justify-center transition"
            title="حذف المصروف الدوري"
          >
            <i class="fa-solid fa-trash text-[11px]"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function handleSaveRecurringExpense(event) {
  event.preventDefault();
  const rowIndexInput = document.getElementById('recRowIndex')?.value || '';
  const isUpdate = Boolean(rowIndexInput);
  const envelope = document.getElementById('recEnvelope').value;
  const statement = document.getElementById('recStatement').value.trim();
  const amount = Number(document.getElementById('recAmount').value) || 0;
  const paymentMethod = document.getElementById('recPaymentMethod').value;
  const note = document.getElementById('recNote').value.trim();
  const beneficiaries = Array.from(document.querySelectorAll('.rec-beneficiary-checkbox:checked'))
    .map(cb => String(cb.value || '').trim())
    .filter(Boolean);

  if (!envelope || !statement) {
    showToast('يرجى تحديد الظرف وكتابة البيان', true);
    return;
  }

  if (!state.data.recurringExpenses) state.data.recurringExpenses = [];
  const maxRow = state.data.recurringExpenses.reduce((m, r) => Math.max(m, Number(r.rowIndex) || 1), 1);
  const recObj = {
    rowIndex: isUpdate ? Number(rowIndexInput) : maxRow + 1,
    envelope,
    statement,
    amount,
    paymentMethod,
    beneficiaries,
    note
  };

  if (isUpdate) {
    const idx = state.data.recurringExpenses.findIndex(r => Number(r.rowIndex) === Number(rowIndexInput));
    if (idx !== -1) state.data.recurringExpenses[idx] = recObj;
  } else {
    state.data.recurringExpenses.push(recObj);
  }
  saveToLocal();

  // إعادة ضبط النموذج بعد الحفظ
  openRecurringExpenseModal();
  if (isUpdate) closeRecurringExpenseModal();
  renderRecurringExpensesManagerList();
  renderRecurringExpensesPage();
  showToast(isUpdate ? `✅ تم تعديل المصروف الدوري "${statement}"` : `⚡ تمت إضافة "${statement}" إلى المصاريف الدورية`);

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: isUpdate ? 'editRecurringExpense' : 'addRecurringExpense',
      recurring: recObj
    });
    renderRecurringExpensesManagerList();
    renderRecurringExpensesPage();
  }
}

async function handleDeleteRecurringExpense(rowIndex) {
  if (!confirm('هل تريد حذف هذا المصروف الدوري من القائمة؟')) return;
  if (!state.data.recurringExpenses) return;
  state.data.recurringExpenses = state.data.recurringExpenses.filter(r => Number(r.rowIndex) !== Number(rowIndex));
  saveToLocal();
  renderRecurringExpensesManagerList();
  renderRecurringExpensesPage();
  showToast('تم حذف المصروف الدوري');

  if (state.scriptUrl) {
    await postToGoogleSheet({ action: 'deleteRecurringExpense', rowIndex });
    renderRecurringExpensesManagerList();
    renderRecurringExpensesPage();
  }
}

function renderRecurringExpensesPage() {
  const container = document.getElementById('recurringPageListContainer');
  const countBadge = document.getElementById('recurringPageCountBadge');
  if (!container) return;

  const allRec = (state.data && Array.isArray(state.data.recurringExpenses)) ? state.data.recurringExpenses : [];
  const search = String(document.getElementById('recurringPageSearch')?.value || '').trim().toLowerCase();
  const envFilter = document.getElementById('recurringPageEnvFilter')?.value || 'ALL';

  const filtered = allRec.filter(item => {
    if (envFilter !== 'ALL' && String(item.envelope || '').trim() !== envFilter) return false;
    if (search) {
      const hay = `${item.statement || ''} ${item.envelope || ''} ${item.note || ''} ${(item.beneficiaries || []).join(' ')}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  if (countBadge) {
    countBadge.textContent = `${filtered.length} ${filtered.length === 1 ? 'بند' : filtered.length === 2 ? 'بندان' : 'بنود'}`;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl p-6 text-center border border-slate-200/70 shadow-2xs space-y-1.5">
        <i class="fa-solid fa-bolt text-amber-400 text-2xl"></i>
        <p class="text-sm font-bold text-slate-600">${allRec.length === 0 ? 'لا توجد مصاريف دورية مسجلة بعد' : 'لا توجد نتائج مطابقة للبحث'}</p>
        <p class="text-xs text-slate-400">${allRec.length === 0 ? 'أضف مصاريفك المتكررة من زر "إضافة مصروف دوري" لتسجيلها لاحقاً بضغطة واحدة' : 'جرّب تغيير البحث أو فلتر الظرف'}</p>
      </div>
    `;
    return;
  }

  const envColorMap = {};
  (state.data.envelopes || []).forEach((env, idx) => {
    envColorMap[env.name] = env.color || ENVELOPE_COLORS[idx % ENVELOPE_COLORS.length] || '#f59e0b';
  });

  container.innerHTML = filtered.map(item => {
    const envColor = envColorMap[item.envelope] || '#f59e0b';
    const bens = parseBeneficiaries(item.beneficiaries);
    const bensHtml = bens.map(b => `<span class="px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200/70 text-[10px] font-bold">${escapeHtml(b)}</span>`).join('');
    const pm = String(item.paymentMethod || '').trim();
    const pmHtml = pm
      ? `<span class="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/70 text-[10px] font-semibold">${escapeHtml(pm)}</span>`
      : '';

    return `
      <div onclick="toggleRecurringExpenseDetails(${item.rowIndex}, event)"
        class="bg-white rounded-xl p-3 border border-slate-200/80 hover:border-amber-300 cursor-pointer select-none shadow-2xs transition">
        <!-- العرض المختصر: العنوان والسعر فقط -->
        <div class="flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2 min-w-0 flex-1">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${envColor}"></span>
            <span class="text-sm font-extrabold text-slate-800 leading-snug break-words">${escapeHtml(item.statement || item.envelope)}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${Number(item.amount) > 0 ? `<span class="text-sm sm:text-base font-extrabold text-slate-900 whitespace-nowrap">${formatDZD(item.amount)}</span>` : ''}
            <i id="recExpChevron-${item.rowIndex}" class="fa-solid fa-chevron-down text-slate-400 text-[11px] transition-transform duration-200"></i>
          </div>
        </div>

        <!-- التفاصيل الكاملة والأزرار تظهر عند النقر -->
        <div id="recExpDetails-${item.rowIndex}" class="hidden pt-2.5 mt-2.5 border-t border-slate-100 space-y-2.5" onclick="event.stopPropagation()">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">${escapeHtml(item.envelope)}</span>
            ${pmHtml}
            ${bensHtml}
          </div>
          ${item.note ? `<div class="text-[11px] text-slate-400 leading-snug">📝 ${escapeHtml(item.note)}</div>` : ''}
          <div class="flex items-center justify-end gap-1.5 pt-1">
            <button type="button" onclick="quickRecordRecurringExpense(${item.rowIndex})"
              class="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1 shadow-2xs transition">
              <i class="fa-solid fa-bolt text-[10px]"></i>
              <span>تسجيل كمصروف</span>
            </button>
            <button type="button" onclick="openRecurringExpenseModal(${item.rowIndex})"
              class="text-[11px] font-bold text-slate-500 hover:text-blue-700 bg-slate-100 hover:bg-blue-50 px-2 py-1.5 rounded-xl transition"
              title="تعديل المصروف الدوري">
              <i class="fa-solid fa-pen text-[10px]"></i>
            </button>
            <button type="button" onclick="handleDeleteRecurringExpense(${item.rowIndex})"
              class="text-[11px] font-bold text-slate-500 hover:text-rose-700 bg-slate-100 hover:bg-rose-50 px-2 py-1.5 rounded-xl transition"
              title="حذف المصروف الدوري">
              <i class="fa-solid fa-trash text-[10px]"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleRecurringExpenseDetails(rowIndex, event) {
  if (event && event.target && event.target.closest('button')) return;
  const details = document.getElementById(`recExpDetails-${rowIndex}`);
  const chevron = document.getElementById(`recExpChevron-${rowIndex}`);
  if (!details) return;
  const wasHidden = details.classList.contains('hidden');
  document.querySelectorAll('[id^="recExpDetails-"]').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('[id^="recExpChevron-"]').forEach(el => el.classList.remove('rotate-180'));
  if (wasHidden) {
    details.classList.remove('hidden');
    if (chevron) chevron.classList.add('rotate-180');
  }
}

function quickRecordRecurringExpense(rowIndex) {
  const list = (state.data && Array.isArray(state.data.recurringExpenses)) ? state.data.recurringExpenses : [];
  const item = list.find(r => Number(r.rowIndex) === Number(rowIndex));
  if (!item) return;

  openExpenseModal(null, item.envelope || null);

  const envSelect = document.getElementById('expEnvelope');
  if (envSelect && item.envelope) {
    const targetEnv = String(item.envelope).trim();
    if (![...envSelect.options].some(o => o.value === targetEnv)) {
      const opt = document.createElement('option');
      opt.value = targetEnv;
      opt.textContent = targetEnv;
      envSelect.appendChild(opt);
    }
    envSelect.value = targetEnv;
    onExpenseEnvelopeChange(targetEnv);
  }

  const stmtInput = document.getElementById('expStatement');
  const amtInput = document.getElementById('expAmount');
  const paySelect = document.getElementById('expPaymentMethod');
  const noteInput = document.getElementById('expNote');

  if (stmtInput && item.statement) stmtInput.value = item.statement;
  if (amtInput && Number(item.amount) > 0) amtInput.value = Number(item.amount);
  if (paySelect && item.paymentMethod) {
    const pm = String(item.paymentMethod).trim();
    if ([...paySelect.options].some(o => o.value === pm)) {
      paySelect.value = pm;
    } else if (pm.includes('كاش')) {
      paySelect.value = 'كاش';
    } else if (pm.includes('بريدي') || pm.includes('CCP') || pm.includes('جاري')) {
      paySelect.value = 'بريدي موب';
    } else if (pm.includes('أورو') || pm.includes('يورو')) {
      paySelect.value = 'حساب أورو';
    } else if (pm.includes('USDT')) {
      paySelect.value = 'حساب USDT';
    }
  }
  if (noteInput && item.note) noteInput.value = item.note;

  const bens = parseBeneficiaries(item.beneficiaries);
  if (bens.length > 0) {
    renderExpenseBeneficiaryCheckboxes(bens);
  }
  validateExpenseModalLive();
}

function onExpenseEnvelopeChange(envName) {
  renderExpenseRecurringQuickFill(envName);
  if (!envName) return;
  const foundEnv = state.data && state.data.envelopes ? state.data.envelopes.find(e => e.name === envName) : null;
  const accType = (foundEnv && foundEnv.accountType) || ENVELOPE_ACCOUNT_MAP[envName] || 'كاش';
  const select = document.getElementById('expPaymentMethod');
  if (!select) return;

  if (accType === 'كاش') {
    select.value = 'كاش';
  } else if (accType.includes('USDT') || accType.includes('$')) {
    select.value = 'حساب USDT';
  } else if (accType.includes('أورو') || accType.includes('يورو') || accType.includes('€')) {
    select.value = 'حساب أورو';
  } else {
    select.value = 'بريدي موب';
  }
}

function closeExpenseModal() {
  document.getElementById('expenseModal').classList.add('hidden');
}

async function handleSaveExpense(event) {
  event.preventDefault();
  const rowIndexInput = document.getElementById('expRowIndex').value;
  const isUpdate = Boolean(rowIndexInput);
  const envelope = document.getElementById('expEnvelope').value;
  const amount = Number(document.getElementById('expAmount').value) || 0;

  const available = getAvailableBalanceForExpense(envelope, rowIndexInput);
  if (amount <= 0) {
    showToast('يرجى إدخال مبلغ صحيح أكبر من الصفر', true);
    return;
  }

  let loansToCreate = [];
  const needsAutoBorrow = !isUpdate && (available <= 0 || amount > available);

  if (needsAutoBorrow) {
    const isBorrowEnabled = Boolean(document.getElementById('expEnableAutoBorrow')?.checked);
    const chosenAccum = document.getElementById('expBorrowAccumSelect')?.value || '';
    const plan = computeExpenseAutoBorrowPlan(envelope, amount, available, chosenAccum);

    if (!isBorrowEnabled) {
      validateExpenseModalLive();
      const errMsg = `❌ الرصيد المتاح في ظرف "${envelope}" (${formatDZD(available)}) غير كافٍ. يرجى تفعيل خيار الاستلاف المؤقت عبر ظرف «${plan.savingsName}» داخل النافذة أولاً.`;
      showToast(errMsg, true);
      alert(errMsg);
      return;
    }
    if (!plan.canCover || plan.loans.length === 0) {
      validateExpenseModalLive();
      const errMsg = `❌ تعذر تغطية العجز (${formatDZD(plan.deficit)}): لا يوجد رصيد كافٍ في ظرف «${plan.savingsName}» ولا في أظرفة التراكم المتاحة!`;
      showToast(errMsg, true);
      alert(errMsg);
      return;
    }

    const expDateStr = document.getElementById('expDate').value;
    const expStmtStr = document.getElementById('expStatement').value.trim();
    let maxLoanRow = (state.data.loans || []).reduce((m, l) => Math.max(m, Number(l.rowIndex) || 1), 1);

    loansToCreate = plan.loans.map(l => {
      maxLoanRow += 1;
      return {
        rowIndex: maxLoanRow,
        date: expDateStr,
        type: 'سلفة مؤقتة',
        fromEnvelope: l.fromEnvelope,
        toEnvelope: l.toEnvelope,
        amount: l.amount,
        reason: `تغطية مصروف: ${expStmtStr || envelope}`,
        dueDate: '',
        status: 'معلق',
        repaidAmount: 0,
        remainingAmount: l.amount,
        note: 'استلاف تلقائي عبر الإدخار عند تسجيل المصروف'
      };
    });
  } else if (isUpdate && (available <= 0 || amount > available)) {
    validateExpenseModalLive();
    const errMsg = `❌ عملية مرفوضة: المبلغ المطلوب (${formatDZD(amount)}) أكبر من الرصيد الموجود في ظرف "${envelope}" (${formatDZD(available)}). لا يُسمح بظهور الظرف بقيمة سالبة!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  const selectedBeneficiaries = Array.from(document.querySelectorAll('.exp-beneficiary-checkbox:checked'))
    .map(cb => String(cb.value || '').trim())
    .filter(Boolean);

  const maxRow = state.data.expenses.reduce((m, e) => Math.max(m, Number(e.rowIndex) || 1), 1);
  const expenseObj = {
    rowIndex: isUpdate ? Number(rowIndexInput) : maxRow + 1,
    date: document.getElementById('expDate').value,
    envelope,
    statement: document.getElementById('expStatement').value.trim(),
    amount,
    paymentMethod: document.getElementById('expPaymentMethod').value,
    note: document.getElementById('expNote').value.trim(),
    beneficiaries: selectedBeneficiaries
  };

  // محاكاة العملية (مع السلف التلقائية إن وُجدت) للتأكد بنسبة 100% من عدم تحول أي ظرف إلى قيمة سالبة
  const simData = JSON.parse(JSON.stringify(state.data));
  if (loansToCreate.length > 0) {
    if (!simData.loans) simData.loans = [];
    loansToCreate.forEach(l => simData.loans.push(l));
  }
  if (isUpdate) {
    const idx = simData.expenses.findIndex(e => Number(e.rowIndex) === Number(rowIndexInput));
    if (idx !== -1) simData.expenses[idx] = expenseObj;
  } else {
    simData.expenses.push(expenseObj);
  }
  recalculateSheetFormulasLocally(simData);
  const involvedEnvNames = new Set([envelope, ...loansToCreate.map(l => l.fromEnvelope), ...loansToCreate.map(l => l.toEnvelope)]);
  const negEnv = simData.envelopes.find(e => involvedEnvNames.has(e.name) && Number(e.netBalance) < 0);
  if (negEnv) {
    const errMsg = `❌ عملية مرفوضة: هذه العملية ستجعل رصيد ظرف "${negEnv.name}" سالباً (${formatDZD(negEnv.netBalance)}) وهو غير مسموح!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  // تحديث فوري محلي لأرصدة الحسابات قبل اكتمال المزامنة
  const adjustAccountForExpense = (expItem, direction) => {
    if (!expItem) return;
    const amt = (Number(expItem.amount) || 0) * direction;
    const pm = String(expItem.paymentMethod || 'كاش');
    adjustLocalAccountBalance(pm, 0, amt);
  };

  if (loansToCreate.length > 0) {
    if (!state.data.loans) state.data.loans = [];
    loansToCreate.forEach(l => state.data.loans.push(l));
  }

  if (isUpdate) {
    const idx = state.data.expenses.findIndex(e => Number(e.rowIndex) === Number(rowIndexInput));
    if (idx !== -1) {
      adjustAccountForExpense(state.data.expenses[idx], -1);
      state.data.expenses[idx] = expenseObj;
      adjustAccountForExpense(expenseObj, 1);
    }
  } else {
    state.data.expenses.push(expenseObj);
    adjustAccountForExpense(expenseObj, 1);
  }

  saveToLocal();
  populateMonthSelector();
  closeExpenseModal();
  renderAll();
  if (loansToCreate.length > 0) {
    showToast(`✅ تم إنشاء ${loansToCreate.length === 1 ? 'سلفة مؤقتة' : 'سلفتين مؤقتتين'} عبر الإدخار وتسجيل المصروف بنجاح`);
  } else {
    showToast(isUpdate ? 'تم تعديل المصروف بنجاح' : 'تمت إضافة المصروف في سجل المصاريف اليومية');
  }

  if (state.scriptUrl) {
    if (loansToCreate.length > 0) {
      await postToGoogleSheet({
        action: 'addExpenseWithLoans',
        loans: loansToCreate,
        expense: expenseObj
      });
    } else {
      await postToGoogleSheet({
        action: isUpdate ? 'editExpense' : 'addExpense',
        expense: expenseObj
      });
    }
  }
}

async function handleDeleteExpense(rowIndex) {
  if (!confirm('هل أنت متأكد من حذف هذا المصروف من سجل المصاريف اليومية؟')) return;
  const targetExp = state.data.expenses.find(e => Number(e.rowIndex) === Number(rowIndex));
  if (targetExp) {
    adjustLocalAccountBalance(targetExp.paymentMethod || 'كاش', 0, -(Number(targetExp.amount) || 0));
  }
  state.data.expenses = state.data.expenses.filter(e => Number(e.rowIndex) !== Number(rowIndex));
  saveToLocal();
  populateMonthSelector();
  renderAll();
  showToast('تم حذف المصروف وتحديث الأرصدة');

  if (state.scriptUrl) {
    await postToGoogleSheet({ action: 'deleteExpense', rowIndex });
  }
}

// ==================== عرض وإدارة "استلاف الأظرفة" ====================
function toggleLoansDebtSummary(event) {
  if (event && event.target && event.target.closest('button, [data-debt-env]')) return;
  const body = document.getElementById('loansDebtSummaryBody');
  const header = document.getElementById('loansDebtSummaryHeader');
  const chevron = document.getElementById('loansDebtSummaryChevron');
  if (!body) return;
  const isHidden = body.classList.toggle('hidden');
  if (chevron) chevron.classList.toggle('rotate-180', !isHidden);
  if (header) {
    if (isHidden) {
      header.classList.remove('border-b', 'border-slate-100', 'pb-2.5');
    } else {
      header.classList.add('border-b', 'border-slate-100', 'pb-2.5');
    }
  }
}

function selectLoanEnvelopeFilter(envName) {
  const envSelect = document.getElementById('filterLoanEnvelopeSelect');
  if (!envSelect) return;
  envSelect.value = (envSelect.value === envName) ? 'ALL' : envName;
  renderLoansList();
}

function renderLoansDebtSummary(activeEnvFilter = 'ALL') {
  const body = document.getElementById('loansDebtSummaryBody');
  const badges = document.getElementById('loansDebtSummaryBadges');
  if (!body) return;

  const allLoans = (state.data && Array.isArray(state.data.loans)) ? state.data.loans : [];
  const map = {};
  const ensure = (name) => {
    if (!map[name]) map[name] = { name, lent: 0, borrowed: 0 };
    return map[name];
  };

  allLoans.forEach(l => {
    if (l.type !== 'سلفة مؤقتة') return;
    const rem = Math.max(0, Number(l.remainingAmount) || 0);
    if (rem <= 0) return;
    if (l.fromEnvelope) ensure(l.fromEnvelope).lent += rem;
    if (l.toEnvelope) ensure(l.toEnvelope).borrowed += rem;
  });

  const creditors = [];
  const debtors = [];
  Object.values(map).forEach(entry => {
    const net = entry.lent - entry.borrowed;
    if (net > 0) creditors.push({ ...entry, net });
    else if (net < 0) debtors.push({ ...entry, net, absNet: Math.abs(net) });
  });

  creditors.sort((a, b) => b.net - a.net);
  debtors.sort((a, b) => b.absNet - a.absNet);

  if (badges) {
    if (creditors.length === 0 && debtors.length === 0) {
      badges.innerHTML = `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">✅ خالصة</span>`;
    } else {
      const parts = [];
      if (creditors.length > 0) {
        parts.push(`<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">🟢 ${creditors.length} دائن</span>`);
      }
      if (debtors.length > 0) {
        parts.push(`<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">🔴 ${debtors.length} مدين</span>`);
      }
      badges.innerHTML = parts.join('');
    }
  }

  if (creditors.length === 0 && debtors.length === 0) {
    body.innerHTML = `
      <div class="flex items-center gap-2 bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-2.5 text-emerald-800 text-xs font-bold">
        <i class="fa-solid fa-circle-check text-emerald-600 shrink-0"></i>
        <span>جميع الأظرفة متوازنة — لا توجد ذمم معلّقة حالياً.</span>
      </div>
    `;
    return;
  }

  const totalCred = creditors.reduce((s, c) => s + c.net, 0);
  const totalDebt = debtors.reduce((s, d) => s + d.absNet, 0);

  const renderRow = (item, isCreditor) => {
    const isSelected = activeEnvFilter === item.name;
    const safeNameAttr = escapeHtml(item.name).replace(/'/g, '&#39;');
    const rowStyle = isCreditor
      ? (isSelected ? 'bg-emerald-100/90 border-emerald-400 ring-1 ring-emerald-400' : 'bg-white hover:bg-emerald-50/70 border-emerald-200/70')
      : (isSelected ? 'bg-rose-100/90 border-rose-400 ring-1 ring-rose-400' : 'bg-white hover:bg-rose-50/70 border-rose-200/70');
    const amountCls = isCreditor ? 'text-emerald-700' : 'text-rose-700';
    const amountStr = isCreditor ? `+ ${formatDZD(item.net)}` : `- ${formatDZD(item.absNet)}`;
    const hasBoth = item.lent > 0 && item.borrowed > 0;

    return `
      <div data-debt-env="1" onclick="event.stopPropagation(); selectLoanEnvelopeFilter('${safeNameAttr}')"
        class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${rowStyle} cursor-pointer transition active:scale-[0.99]">
        <div class="min-w-0 flex-1">
          <div class="text-xs sm:text-sm font-bold text-slate-800 truncate">${escapeHtml(item.name)}</div>
          ${hasBoth ? `<div class="text-[10px] text-slate-400 truncate">له: ${formatDZD(item.lent)} • عليه: ${formatDZD(item.borrowed)}</div>` : ''}
        </div>
        <span class="text-xs sm:text-sm font-extrabold ${amountCls} shrink-0" dir="ltr">${amountStr}</span>
      </div>
    `;
  };

  body.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="bg-emerald-50/50 border border-emerald-200/70 rounded-xl p-2.5 space-y-2">
        <div class="flex items-center justify-between text-[11px] font-extrabold text-emerald-800 px-1">
          <span>🟢 أظرفة دائنة — لها (${creditors.length})</span>
          <span dir="ltr">+ ${formatDZD(totalCred)}</span>
        </div>
        <div class="space-y-1.5">
          ${creditors.length > 0
            ? creditors.map(c => renderRow(c, true)).join('')
            : '<div class="text-[11px] text-slate-400 text-center py-2">لا توجد أظرفة دائنة</div>'}
        </div>
      </div>

      <div class="bg-rose-50/50 border border-rose-200/70 rounded-xl p-2.5 space-y-2">
        <div class="flex items-center justify-between text-[11px] font-extrabold text-rose-800 px-1">
          <span>🔴 أظرفة مدينة / مستدينة — عليها (${debtors.length})</span>
          <span dir="ltr">- ${formatDZD(totalDebt)}</span>
        </div>
        <div class="space-y-1.5">
          ${debtors.length > 0
            ? debtors.map(d => renderRow(d, false)).join('')
            : '<div class="text-[11px] text-slate-400 text-center py-2">لا توجد أظرفة مدينة</div>'}
        </div>
      </div>
    </div>
  `;
}

function renderLoansList() {
  const container = document.getElementById('loansListContainer');
  const statsContainer = document.getElementById('loansFilteredStats');
  const typeSelect = document.getElementById('filterLoanTypeSelect');
  const filter = (typeSelect ? typeSelect.value : null) || state.loanTypeFilter || 'ALL';
  state.loanTypeFilter = filter;
  if (typeSelect && typeSelect.value !== filter) {
    typeSelect.value = filter;
  }

  const query = (document.getElementById('searchLoanInput')?.value || '').trim().toLowerCase();
  const envFilter = document.getElementById('filterLoanEnvelopeSelect')?.value || 'ALL';
  renderLoansDebtSummary(envFilter);
  const statusSelect = document.getElementById('filterLoanStatusSelect');
  const statusFilter = (statusSelect ? statusSelect.value : null) || state.loanStatusFilter || 'ALL';
  state.loanStatusFilter = statusFilter;
  if (statusSelect && statusSelect.value !== statusFilter) {
    statusSelect.value = statusFilter;
  }

  const resetBtn = document.getElementById('btnResetLoanFilters');
  if (resetBtn) {
    const hasActiveFilter = Boolean(query || filter !== 'ALL' || envFilter !== 'ALL' || statusFilter !== 'ALL');
    resetBtn.classList.toggle('hidden', !hasActiveFilter);
  }

  const allLoans = state.data && state.data.loans ? state.data.loans : [];

  const loans = allLoans
    .filter(l => {
      if (filter !== 'ALL' && l.type !== filter) return false;
      if (envFilter !== 'ALL' && l.fromEnvelope !== envFilter && l.toEnvelope !== envFilter) return false;
      if (statusFilter === 'UNPAID') {
        if (l.type !== 'سلفة مؤقتة' || (Number(l.remainingAmount) || 0) <= 0) return false;
      } else if (statusFilter !== 'ALL' && l.status !== statusFilter) {
        return false;
      }
      if (query) {
        const hay = `${l.reason || ''} ${l.note || ''} ${l.fromEnvelope || ''} ${l.toEnvelope || ''} ${l.type || ''} ${l.status || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const opWord = (n) => (n === 1 ? 'عملية' : n === 2 ? 'عمليتين' : `${n} عمليات`);
  const countWord = (n) => (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتين' : `${n} مرات`);

  if (statsContainer) {
    if (loans.length === 0) {
      statsContainer.innerHTML = '';
    } else {
      const totalAmount = loans.reduce((s, l) => s + (Number(l.amount) || 0), 0);
      const tempLoans = loans.filter(l => l.type === 'سلفة مؤقتة');
      const permTransfers = loans.filter(l => l.type === 'تحويل للادخار');

      const totalTempAmount = tempLoans.reduce((s, l) => s + (Number(l.amount) || 0), 0);
      const totalPermAmount = permTransfers.reduce((s, l) => s + (Number(l.amount) || 0), 0);
      const totalRepaid = tempLoans.reduce((s, l) => s + (Number(l.repaidAmount) || 0), 0);
      const totalRemaining = tempLoans.reduce((s, l) => s + Math.max(0, Number(l.remainingAmount) || 0), 0);
      const pendingCount = tempLoans.filter(l => (Number(l.remainingAmount) || 0) > 0).length;
      const repayPct = totalTempAmount > 0 ? Math.min(100, Math.round((totalRepaid / totalTempAmount) * 100)) : 0;

      let secondCard = `
          <!-- 2. السلف المعلقة (المتبقي غير المسدد) -->
          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-amber-200/80 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-bold text-amber-700">⏳ سلف معلقة (${opWord(pendingCount)})</div>
              <div class="text-base sm:text-lg font-extrabold text-amber-600 mt-0.5 truncate">${formatDZD(totalRemaining)}</div>
              <div class="text-[10px] text-slate-500 mt-0.5 truncate">تم إرجاع: ${formatDZD(totalRepaid)} (${repayPct}%)</div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200">
              <i class="fa-solid fa-hourglass-half text-sm"></i>
            </div>
          </div>
      `;

      let thirdAndFourthCards = '';
      if (envFilter !== 'ALL') {
        const incoming = loans.filter(l => l.toEnvelope === envFilter);
        const outgoing = loans.filter(l => l.fromEnvelope === envFilter);

        const inOrig = incoming.reduce((s, l) => s + (Number(l.amount) || 0), 0);
        const inNet = incoming.reduce((s, l) => s + (l.type === 'تحويل للادخار' ? (Number(l.amount) || 0) : (Number(l.remainingAmount) || 0)), 0);

        const outOrig = outgoing.reduce((s, l) => s + (Number(l.amount) || 0), 0);
        const outNet = outgoing.reduce((s, l) => s + (l.type === 'تحويل للادخار' ? (Number(l.amount) || 0) : (Number(l.remainingAmount) || 0)), 0);

        // الحصيلة النهائية للسلف المؤقتة للظرف المختار (دائن / مدين)
        const lentRemaining = outgoing
          .filter(l => l.type === 'سلفة مؤقتة')
          .reduce((s, l) => s + Math.max(0, Number(l.remainingAmount) || 0), 0);
        const borrowedRemaining = incoming
          .filter(l => l.type === 'سلفة مؤقتة')
          .reduce((s, l) => s + Math.max(0, Number(l.remainingAmount) || 0), 0);
        const netDebt = lentRemaining - borrowedRemaining; // >0 دائن (له)، <0 مدين/مستدين (عليه)

        const statusMeta = netDebt > 0
          ? {
            border: 'border-emerald-300/90 bg-emerald-50/40',
            titleColor: 'text-emerald-800',
            valColor: 'text-emerald-700',
            iconWrap: 'bg-emerald-100 text-emerald-700',
            icon: 'fa-scale-balanced',
            label: 'دائن (له عند غيره)',
            amountText: `+ ${formatDZD(netDebt)}`
          }
          : netDebt < 0
            ? {
              border: 'border-rose-300/90 bg-rose-50/40',
              titleColor: 'text-rose-800',
              valColor: 'text-rose-700',
              iconWrap: 'bg-rose-100 text-rose-700',
              icon: 'fa-scale-unbalanced',
              label: 'مدين / مستدين (عليه)',
              amountText: `- ${formatDZD(Math.abs(netDebt))}`
            }
            : {
              border: 'border-slate-200/90 bg-slate-50/60',
              titleColor: 'text-slate-700',
              valColor: 'text-slate-800',
              iconWrap: 'bg-slate-200/80 text-slate-600',
              icon: 'fa-check-double',
              label: 'متوازن (خالص)',
              amountText: formatDZD(0)
            };

        secondCard = `
          <!-- 2. الحصيلة النهائية للظرف المختار (دائن أم مدين) -->
          <div class="rounded-2xl p-3.5 shadow-sm border ${statusMeta.border} flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-extrabold ${statusMeta.titleColor}">⚖️ الحصيلة: ${statusMeta.label}</div>
              <div class="text-base sm:text-lg font-extrabold ${statusMeta.valColor} mt-0.5 truncate" dir="ltr" style="text-align:right;">${statusMeta.amountText}</div>
              <div class="text-[10px] text-slate-600 mt-0.5 truncate">له معلق: ${formatDZD(lentRemaining)} | عليه معلق: ${formatDZD(borrowedRemaining)}</div>
            </div>
            <div class="w-10 h-10 rounded-xl ${statusMeta.iconWrap} flex items-center justify-center shrink-0">
              <i class="fa-solid ${statusMeta.icon} text-sm"></i>
            </div>
          </div>
        `;

        thirdAndFourthCards = `
          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-emerald-200/80 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-bold text-emerald-700">📥 استلاف وارد لـ "${escapeHtml(envFilter)}"</div>
              <div class="text-base sm:text-lg font-extrabold text-emerald-600 mt-0.5 truncate">+ ${formatDZD(inOrig)}</div>
              <div class="text-[10px] text-slate-500 mt-0.5 truncate">${opWord(incoming.length)} • الأثر الحالي: +${formatDZD(inNet)}</div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <i class="fa-solid fa-arrow-down-long text-sm"></i>
            </div>
          </div>

          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-rose-200/80 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-bold text-rose-700">📤 أُخذ من "${escapeHtml(envFilter)}"</div>
              <div class="text-base sm:text-lg font-extrabold text-rose-600 mt-0.5 truncate">- ${formatDZD(outOrig)}</div>
              <div class="text-[10px] text-slate-500 mt-0.5 truncate">${opWord(outgoing.length)} • الأثر الحالي: -${formatDZD(outNet)}</div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <i class="fa-solid fa-arrow-up-long text-sm"></i>
            </div>
          </div>
        `;
      } else {
        // أكثر ظرف أُخذ منه (المُقرض) وأكثر ظرف مستفيد (المستلف)
        const fromMap = {};
        const toMap = {};
        loans.forEach(l => {
          const amt = Number(l.amount) || 0;
          if (l.fromEnvelope) {
            if (!fromMap[l.fromEnvelope]) fromMap[l.fromEnvelope] = { name: l.fromEnvelope, count: 0, total: 0 };
            fromMap[l.fromEnvelope].count += 1;
            fromMap[l.fromEnvelope].total += amt;
          }
          if (l.toEnvelope) {
            if (!toMap[l.toEnvelope]) toMap[l.toEnvelope] = { name: l.toEnvelope, count: 0, total: 0 };
            toMap[l.toEnvelope].count += 1;
            toMap[l.toEnvelope].total += amt;
          }
        });
        const topFrom = Object.values(fromMap).sort((a, b) => (b.total - a.total) || (b.count - a.count))[0];
        const topTo = Object.values(toMap).sort((a, b) => (b.total - a.total) || (b.count - a.count))[0];

        thirdAndFourthCards = `
          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-rose-200/80 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-bold text-rose-700">📤 أكثر ظرف أُخذ منه</div>
              <div class="text-sm sm:text-base font-extrabold text-slate-800 mt-0.5 truncate" title="${escapeHtml(topFrom ? topFrom.name : '-')}">
                ${escapeHtml(topFrom ? topFrom.name : '—')}
              </div>
              <div class="text-[11px] font-bold text-rose-600 mt-0.5 truncate">
                ${topFrom ? `${formatDZD(topFrom.total)} • (${countWord(topFrom.count)})` : 'لا توجد بيانات'}
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-extrabold text-xs shrink-0 border border-rose-200">
              ${topFrom ? `×${topFrom.count}` : '0'}
            </div>
          </div>

          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-emerald-200/80 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-bold text-emerald-700">📥 أكثر ظرف مستفيد</div>
              <div class="text-sm sm:text-base font-extrabold text-slate-800 mt-0.5 truncate" title="${escapeHtml(topTo ? topTo.name : '-')}">
                ${escapeHtml(topTo ? topTo.name : '—')}
              </div>
              <div class="text-[11px] font-bold text-emerald-600 mt-0.5 truncate">
                ${topTo ? `${formatDZD(topTo.total)} • (${countWord(topTo.count)})` : 'لا توجد بيانات'}
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-extrabold text-xs shrink-0 border border-emerald-200">
              ${topTo ? `×${topTo.count}` : '0'}
            </div>
          </div>
        `;
      }

      statsContainer.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <!-- 1. إجمالي العمليات والمبالغ -->
          <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/70 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-bold text-slate-400">إجمالي القائمة (${opWord(loans.length)})</div>
              <div class="text-base sm:text-lg font-extrabold text-slate-800 mt-0.5 truncate">${formatDZD(totalAmount)}</div>
              <div class="text-[10px] text-slate-500 mt-0.5 truncate">سلف: ${formatDZD(totalTempAmount)} | ادخار: ${formatDZD(totalPermAmount)}</div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <i class="fa-solid fa-right-left text-sm"></i>
            </div>
          </div>

          ${secondCard}

          ${thirdAndFourthCards}
        </div>
      `;
    }
  }

  if (loans.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-200/70">
        <i class="fa-solid fa-right-left text-3xl text-slate-300 mb-2"></i>
        <p class="text-sm text-slate-600 font-bold">لا توجد عمليات مطابقة للفلتر المحدد</p>
        <p class="text-xs text-slate-400 mt-1">جرّب تغيير خيارات البحث أو الفلترة أعلاه لعرض باقي العمليات</p>
      </div>
    `;
    return;
  }

  // تنسيق عنوان اليوم بالعربية (مع تمييز اليوم وأمس)
  const todayIso = new Date().toISOString().slice(0, 10);
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yesterdayIso = yestDate.toISOString().slice(0, 10);
  const arDays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const arMonths = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  const formatLoanDayHeader = (isoStr) => {
    if (!isoStr || isoStr.length < 10) return isoStr || 'بدون تاريخ';
    const parts = isoStr.slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return isoStr;
    const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
    const dayName = arDays[dObj.getDay()] || '';
    const monthName = arMonths[parts[1] - 1] || '';
    const baseText = `${dayName} ${parts[2]} ${monthName} ${parts[0]}`;
    if (isoStr.slice(0, 10) === todayIso) return `اليوم • ${baseText}`;
    if (isoStr.slice(0, 10) === yesterdayIso) return `أمس • ${baseText}`;
    return baseText;
  };

  // تجميع السلف والتحويلات حسب اليوم
  const dayGroups = [];
  const dayGroupMap = new Map();
  loans.forEach(loan => {
    const key = loan.date ? String(loan.date).slice(0, 10) : 'بدون تاريخ';
    if (!dayGroupMap.has(key)) {
      const grp = { dateKey: key, items: [] };
      dayGroupMap.set(key, grp);
      dayGroups.push(grp);
    }
    dayGroupMap.get(key).items.push(loan);
  });

  container.innerHTML = dayGroups.map(group => {
    const rowsHtml = group.items.map(loan => {
      const isPermanent = loan.type === 'تحويل للادخار' || loan.type === 'تحويل دائم';
      const amt = Number(loan.amount) || 0;
      const repaid = Number(loan.repaidAmount) || 0;
      const remaining = Math.max(0, Number(loan.remainingAmount) || 0);
      const isPendingTemp = !isPermanent && remaining > 0;
      const repayPct = amt > 0 ? Math.min(100, Math.round((repaid / amt) * 100)) : 0;

      let statusBadge = 'bg-amber-50 text-amber-700 border-amber-200';
      let accentColor = '#f59e0b';
      if (isPermanent) {
        statusBadge = 'bg-indigo-50 text-indigo-700 border-indigo-200';
        accentColor = '#6366f1';
      } else if (loan.status === 'تم الإرجاع' || loan.status === 'تم التحويل' || remaining <= 0) {
        statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        accentColor = '#10b981';
      } else if (loan.status === 'خطأ') {
        statusBadge = 'bg-red-50 text-red-700 border-red-200';
        accentColor = '#ef4444';
      }

      const repayProgressHtml = isPendingTemp
        ? `
          <div class="pt-1.5 space-y-1">
            <div class="flex items-center justify-between text-[10px] font-bold">
              <span class="text-amber-700">متبقي للإرجاع: ${formatDZD(remaining)}</span>
              <span class="text-slate-500">${repayPct}%</span>
            </div>
            <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full bg-amber-500 rounded-full transition-all duration-300" style="width: ${repayPct}%"></div>
            </div>
          </div>
        `
        : '';

      return `
        <div onclick="toggleLoanCardDetails(${loan.rowIndex}, event)"
          class="p-3 sm:px-4 sm:py-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition cursor-pointer select-none flex items-stretch gap-2.5">
          <div class="w-1 rounded-full shrink-0" style="background-color: ${accentColor}"></div>

          <div class="flex-1 min-w-0">
            <!-- العرض المختصر: المسار (من ← إلى) والسعر فقط -->
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 flex-wrap min-w-0 text-sm font-extrabold text-slate-800 leading-snug">
                <span class="text-rose-600">${escapeHtml(loan.fromEnvelope)}</span>
                <i class="fa-solid fa-arrow-left text-slate-400 text-[10px] shrink-0"></i>
                <span class="text-emerald-600">${escapeHtml(loan.toEnvelope)}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="text-sm sm:text-base font-extrabold ${isPermanent ? 'text-indigo-700' : (isPendingTemp ? 'text-amber-700' : 'text-slate-800')} whitespace-nowrap">${formatDZD(amt)}</span>
                <i id="loanChevron-${loan.rowIndex}" class="fa-solid fa-chevron-down text-slate-400 text-[10px] transition-transform duration-200"></i>
              </div>
            </div>

            ${repayProgressHtml}

            <!-- التفاصيل الكاملة والأزرار تظهر عند النقر -->
            <div id="loanDetails-${loan.rowIndex}" class="hidden pt-2.5 mt-2 border-t border-slate-100 space-y-2.5" onclick="event.stopPropagation()">
              <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span class="px-2 py-0.5 rounded-md font-bold border ${statusBadge}">${escapeHtml(loan.status)}</span>
                <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">${escapeHtml(loan.type)}</span>
                ${loan.reason ? `<span class="text-slate-500">• ${escapeHtml(loan.reason)}</span>` : ''}
              </div>

              ${!isPermanent ? `
                <div class="grid grid-cols-3 gap-1.5 text-center bg-slate-50 rounded-xl p-2 border border-slate-100 text-[11px]">
                  <div>
                    <span class="text-[10px] text-slate-400 block">السلفة</span>
                    <b class="text-slate-800">${formatDZD(amt)}</b>
                  </div>
                  <div>
                    <span class="text-[10px] text-slate-400 block">المرجع</span>
                    <b class="text-emerald-600">${formatDZD(repaid)}</b>
                  </div>
                  <div>
                    <span class="text-[10px] text-slate-400 block">المتبقي</span>
                    <b class="${remaining > 0 ? 'text-rose-600' : 'text-slate-400'}">${formatDZD(remaining)}</b>
                  </div>
                </div>
              ` : ''}

              ${loan.dueDate ? `<div class="text-[11px] text-slate-500">📅 تاريخ الاستحقاق: <b dir="ltr">${escapeHtml(loan.dueDate)}</b></div>` : ''}
              ${loan.note ? `<div class="text-[11px] text-slate-400 leading-snug">📝 ${escapeHtml(loan.note)}</div>` : ''}

              <div class="flex items-center justify-end gap-1.5 pt-1">
                ${isPendingTemp ? `
                  <button
                    onclick="quickRepayLoan(${loan.rowIndex})"
                    class="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-2xs transition"
                  >
                    <i class="fa-solid fa-check text-[10px]"></i>
                    <span>إرجاع السلفة</span>
                  </button>
                ` : ''}
                <button
                  onclick="openLoanModal(${loan.rowIndex})"
                  class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1.5 transition"
                  title="تعديل"
                >
                  <i class="fa-solid fa-pen text-[11px]"></i>
                  <span>تعديل</span>
                </button>
                <button
                  onclick="handleDeleteLoan(${loan.rowIndex})"
                  class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 transition"
                  title="مسح العملية"
                >
                  <i class="fa-solid fa-trash text-[11px]"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
        <div class="bg-slate-50/90 px-3.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
            <i class="fa-regular fa-calendar text-indigo-600 text-[11px]"></i>
            <span>${escapeHtml(formatLoanDayHeader(group.dateKey))}</span>
            <span class="text-[10px] font-bold bg-slate-200/70 text-slate-600 px-1.5 py-0.5 rounded-full">${group.items.length}</span>
          </div>
        </div>
        <div class="divide-y divide-slate-100">
          ${rowsHtml}
        </div>
      </div>
    `;
  }).join('');
}

function toggleLoanCardDetails(rowIndex, event) {
  if (event && event.target && event.target.closest('button')) return;
  const details = document.getElementById(`loanDetails-${rowIndex}`);
  const chevron = document.getElementById(`loanChevron-${rowIndex}`);
  if (!details) return;
  const wasHidden = details.classList.contains('hidden');
  document.querySelectorAll('[id^="loanDetails-"]').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('[id^="loanChevron-"]').forEach(el => el.classList.remove('rotate-180'));
  if (wasHidden) {
    details.classList.remove('hidden');
    if (chevron) chevron.classList.add('rotate-180');
  }
}

function getAvailableBalanceForLoan(fromEnvName, editingRowIndex = null) {
  const env = state.data.envelopes.find(e => e.name === fromEnvName);
  if (!env) return 0;
  let available = Number(env.netBalance) || 0;

  // في حال تعديل سلفة سابقة من نفس الظرف، نعيد احتساب مبلغها المخصوم مسبقاً ضمن الرصيد المتاح
  if (editingRowIndex) {
    const oldLoan = state.data.loans.find(l => Number(l.rowIndex) === Number(editingRowIndex));
    if (oldLoan && oldLoan.fromEnvelope === fromEnvName) {
      const oldDeducted = oldLoan.type === 'تحويل للادخار'
        ? (Number(oldLoan.amount) || 0)
        : (Number(oldLoan.remainingAmount) || 0);
      available += oldDeducted;
    }
  }
  return available;
}

function isSavingsHubEnvelope(name) {
  const n = String(name || '').trim();
  return n === 'إدخار' || n === 'ادخار';
}

function syncLoanToEnvelopeOptions(preferredTo = null) {
  const toSelect = document.getElementById('loanToEnvelope');
  const fromSelect = document.getElementById('loanFromEnvelope');
  const loanType = document.getElementById('loanType')?.value || 'سلفة مؤقتة';
  if (!toSelect || !state.data || !Array.isArray(state.data.envelopes)) return;

  const fromEnv = fromSelect ? fromSelect.value : '';
  const prevTo = preferredTo !== null ? preferredTo : toSelect.value;

  // في التحويل الدائم، أو في السلفة المؤقتة عندما يكون المقرض ليس ظرف الإدخار -> المستلم هو ظرف الإدخار فقط
  const mustBeSavingsOnly = (loanType === 'تحويل للادخار') || !isSavingsHubEnvelope(fromEnv);

  const groupsHtml = ['الصرف الدوري', 'الإدخار والتراكم', 'احتياطي وتدوير'].map(groupName => {
    const items = state.data.envelopes.filter(e => {
      if (e.group !== groupName) return false;
      if (mustBeSavingsOnly) {
        return isSavingsHubEnvelope(e.name);
      }
      // عندما يكون ظرف الإدخار هو المقرض -> تظهر جميع الأظرفة ما عدا الإدخار نفسه
      return !isSavingsHubEnvelope(e.name);
    });
    if (items.length === 0) return '';
    const options = items.map(e => {
      const bal = Number(e.netBalance) || 0;
      return `<option value="${escapeHtml(e.name)}">${escapeHtml(e.name)} (المتاح: ${formatDZD(bal)})</option>`;
    }).join('');
    return `<optgroup label="${groupName}">${options}</optgroup>`;
  }).filter(Boolean).join('');

  toSelect.innerHTML = groupsHtml;

  if (prevTo && Array.from(toSelect.options).some(o => o.value === prevTo)) {
    toSelect.value = prevTo;
  } else if (toSelect.options.length > 0) {
    toSelect.selectedIndex = 0;
  }
}

function onLoanFromEnvelopeChange() {
  syncLoanToEnvelopeOptions();
  validateLoanModalLive();
}

function validateLoanModalLive() {
  const rowIndexInput = document.getElementById('loanRowIndex')?.value || null;
  const loanType = document.getElementById('loanType')?.value || 'سلفة مؤقتة';
  const fromEnv = document.getElementById('loanFromEnvelope')?.value || '';
  const toEnv = document.getElementById('loanToEnvelope')?.value || '';
  const amountVal = Number(document.getElementById('loanAmount')?.value) || 0;

  const hintBox = document.getElementById('loanBalanceHintBox');
  const hintText = document.getElementById('loanBalanceHintText');
  const maxBadge = document.getElementById('loanBalanceMaxBadge');

  const available = getAvailableBalanceForLoan(fromEnv, rowIndexInput);
  if (!hintBox || !hintText || !maxBadge) return true;

  if (!fromEnv) {
    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between';
    hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> ${loanType === 'سلفة مؤقتة' ? 'لا توجد أظرفة تراكم بها رصيد متاح لتقديم سلفة مؤقتة حالياً!' : 'لا توجد أظرفة صرف دوري بها رصيد متاح للتحويل للادخار حالياً!'}`;
    maxBadge.textContent = `المتاح: 0 دج`;
    return false;
  }

  const fromEnvObj = (state.data && state.data.envelopes) ? state.data.envelopes.find(e => e.name === fromEnv) : null;
  if (loanType === 'سلفة مؤقتة' && fromEnvObj && fromEnvObj.group !== 'الإدخار والتراكم') {
    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between';
    hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> <b>مرفوض:</b> أظرفة الصرف الدوري لا يمكنها إقراض سلفة مؤقتة، فقط أظرفة التراكم يمكنها الإقراض!`;
    maxBadge.textContent = '';
    return false;
  }

  if (loanType === 'سلفة مؤقتة' && fromEnv && toEnv && !isSavingsHubEnvelope(fromEnv) && !isSavingsHubEnvelope(toEnv)) {
    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between';
    hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> <b>مرفوض:</b> السلف المؤقتة تكون دائماً بين أي ظرف وظرف الإدخار فقط (وليس بين ظرفين مباشرة)!`;
    maxBadge.textContent = '';
    return false;
  }

  if (loanType === 'تحويل للادخار') {
    if (fromEnvObj && fromEnvObj.group !== 'الصرف الدوري') {
      hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between';
      hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> <b>مرفوض:</b> التحويل الدائم للادخار مسموح فقط من أظرفة الصرف الدوري!`;
      maxBadge.textContent = '';
      return false;
    }
    if (toEnv && toEnv !== 'إدخار' && toEnv !== 'ادخار') {
      hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between';
      hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> <b>مرفوض:</b> التحويل الدائم يكون دائماً إلى ظرف الإدخار فقط!`;
      maxBadge.textContent = '';
      return false;
    }
  }

  if (fromEnv && toEnv && fromEnv === toEnv) {
    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between';
    hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> <b>مرفوض:</b> لا يمكن الاستلاف من الظرف لنفسه! اختر ظرفاً مستفيداً مختلفاً.`;
    maxBadge.textContent = '';
    return false;
  }

  if (available <= 0) {
    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between';
    hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> <b>مرفوض:</b> ظرف <b>"${escapeHtml(fromEnv)}"</b> رصيده 0 دج ولا يمكن الاستلاف منه!`;
    maxBadge.textContent = `المتاح: ${formatDZD(available)}`;
    return false;
  }

  if (amountVal > available) {
    hintBox.className = 'rounded-xl p-3 text-xs border bg-red-50 border-red-300 text-red-700 flex items-center justify-between';
    hintText.innerHTML = `<i class="fa-solid fa-ban ml-1"></i> <b>عملية مرفوضة:</b> المبلغ المقترض أكبر من الرصيد الموجود في ظرف <b>"${escapeHtml(fromEnv)}"</b> ولا يُسمح برصيد سالب!`;
    maxBadge.textContent = `الحد الأقصى: ${formatDZD(available)}`;
    return false;
  }

  hintBox.className = 'rounded-xl p-3 text-xs border bg-emerald-50 border-emerald-200 text-emerald-800 flex items-center justify-between';
  hintText.innerHTML = `<i class="fa-solid fa-circle-check ml-1 text-emerald-600"></i> الرصيد المتاح في <b>"${escapeHtml(fromEnv)}"</b> كافٍ${amountVal > 0 ? ` (المتبقي بعد السلفة: <b>${formatDZD(available - amountVal)}</b>)` : ''}`;
  maxBadge.textContent = `المتاح: ${formatDZD(available)}`;
  return true;
}

function syncLoanModalFieldsByType(loanType, isUserSwitch = false) {
  const isPermanent = loanType === 'تحويل للادخار';
  const dueDateWrap = document.getElementById('loanDueDateWrap');
  const repaidWrap = document.getElementById('loanRepaidAmountWrap');
  const datesRow = document.getElementById('loanDatesRow');
  const reasonRepaidRow = document.getElementById('loanReasonRepaidRow');
  const dueDateInput = document.getElementById('loanDueDate');
  const repaidInput = document.getElementById('loanRepaidAmount');
  const reasonInput = document.getElementById('loanReason');

  if (dueDateWrap) dueDateWrap.classList.toggle('hidden', isPermanent);
  if (repaidWrap) repaidWrap.classList.toggle('hidden', isPermanent);
  if (datesRow) datesRow.className = isPermanent ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-3';
  if (reasonRepaidRow) reasonRepaidRow.className = isPermanent ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-3';

  if (isPermanent) {
    if (dueDateInput) dueDateInput.value = '';
    if (repaidInput) repaidInput.value = 0;
    if (reasonInput && (isUserSwitch || !reasonInput.value.trim())) {
      reasonInput.value = 'باقي الشهر';
    }
  } else if (isUserSwitch && reasonInput && reasonInput.value.trim() === 'باقي الشهر') {
    reasonInput.value = '';
  }
}

function onLoanModalTypeChange() {
  const loanType = document.getElementById('loanType')?.value || 'سلفة مؤقتة';
  const rowIndexInput = document.getElementById('loanRowIndex')?.value || null;
  const fromSelect = document.getElementById('loanFromEnvelope');
  const toSelect = document.getElementById('loanToEnvelope');
  const prevFrom = fromSelect ? fromSelect.value : null;
  const prevTo = toSelect ? toSelect.value : null;

  let keepFrom = null;
  if (rowIndexInput) {
    const oldLoan = state.data.loans.find(l => Number(l.rowIndex) === Number(rowIndexInput));
    if (oldLoan) keepFrom = oldLoan.fromEnvelope;
  }

  populateEnvelopeSelects(null, keepFrom, loanType);

  if (fromSelect && prevFrom && Array.from(fromSelect.options).some(o => o.value === prevFrom)) {
    fromSelect.value = prevFrom;
  }
  syncLoanToEnvelopeOptions(prevTo);
  syncLoanModalFieldsByType(loanType, true);
  validateLoanModalLive();
}

function openLoanModal(rowIndex = null) {
  const modal = document.getElementById('loanModal');
  const title = document.getElementById('loanModalTitle');

  if (rowIndex) {
    const loan = state.data.loans.find(l => Number(l.rowIndex) === Number(rowIndex));
    if (!loan) return;
    const loanType = loan.type || 'سلفة مؤقتة';
    populateEnvelopeSelects(null, loan.fromEnvelope, loanType);
    title.textContent = `تعديل عملية الاستلاف (صف #${loan.rowIndex})`;
    document.getElementById('loanRowIndex').value = loan.rowIndex;
    document.getElementById('loanType').value = loanType;
    document.getElementById('loanAmount').value = loan.amount;
    document.getElementById('loanFromEnvelope').value = loan.fromEnvelope;
    syncLoanToEnvelopeOptions(loan.toEnvelope);
    document.getElementById('loanDate').value = loan.date;
    document.getElementById('loanDueDate').value = loan.dueDate || '';
    document.getElementById('loanReason').value = loan.reason || '';
    document.getElementById('loanRepaidAmount').value = loan.repaidAmount || 0;
    document.getElementById('loanNote').value = loan.note || '';
    syncLoanModalFieldsByType(loanType, false);
  } else {
    populateEnvelopeSelects(null, null, 'سلفة مؤقتة');
    title.textContent = 'تسجيل سلفة أو تحويل بين الأظرفة';
    document.getElementById('loanRowIndex').value = '';
    document.getElementById('loanType').value = 'سلفة مؤقتة';
    document.getElementById('loanAmount').value = '';
    syncLoanToEnvelopeOptions();
    document.getElementById('loanDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('loanDueDate').value = '';
    document.getElementById('loanReason').value = '';
    document.getElementById('loanRepaidAmount').value = 0;
    document.getElementById('loanNote').value = '';
    syncLoanModalFieldsByType('سلفة مؤقتة', false);
  }

  validateLoanModalLive();
  modal.classList.remove('hidden');
}

function closeLoanModal() {
  document.getElementById('loanModal').classList.add('hidden');
}

async function handleSaveLoan(event) {
  event.preventDefault();
  const rowIndexInput = document.getElementById('loanRowIndex').value;
  const isUpdate = Boolean(rowIndexInput);
  const fromEnvelope = document.getElementById('loanFromEnvelope').value;
  const toEnvelope = document.getElementById('loanToEnvelope').value;
  const amount = Number(document.getElementById('loanAmount').value) || 0;

  const available = getAvailableBalanceForLoan(fromEnvelope, rowIndexInput);
  const loanType = document.getElementById('loanType').value;
  const fromEnvObj = (state.data && state.data.envelopes) ? state.data.envelopes.find(e => e.name === fromEnvelope) : null;

  if (loanType === 'سلفة مؤقتة' && fromEnvObj && fromEnvObj.group !== 'الإدخار والتراكم') {
    validateLoanModalLive();
    const errMsg = `❌ عملية مرفوضة: ظرف "${fromEnvelope}" من أظرفة الصرف الدوري ولا يمكنه تقديم سلفة مؤقتة، فقط أظرفة التراكم يمكنها الإقراض!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  if (loanType === 'سلفة مؤقتة' && !isSavingsHubEnvelope(fromEnvelope) && !isSavingsHubEnvelope(toEnvelope)) {
    validateLoanModalLive();
    const errMsg = `❌ عملية مرفوضة: السلف المؤقتة تكون دائماً بين أي ظرف وظرف الإدخار فقط (أقرض ظرف الإدخار أولاً ثم أقرض من ظرف الإدخار للظرف الآخر)!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  if (loanType === 'تحويل للادخار') {
    if (fromEnvObj && fromEnvObj.group !== 'الصرف الدوري') {
      validateLoanModalLive();
      const errMsg = `❌ عملية مرفوضة: التحويل الدائم للادخار مسموح فقط من أظرفة الصرف الدوري!`;
      showToast(errMsg, true);
      alert(errMsg);
      return;
    }
    if (toEnvelope !== 'إدخار' && toEnvelope !== 'ادخار') {
      validateLoanModalLive();
      const errMsg = `❌ عملية مرفوضة: التحويل الدائم يجب أن يكون إلى ظرف الإدخار فقط!`;
      showToast(errMsg, true);
      alert(errMsg);
      return;
    }
  }

  if (fromEnvelope === toEnvelope) {
    validateLoanModalLive();
    const errMsg = '❌ عملية مرفوضة: لا يمكن الاستلاف من الظرف لنفسه!';
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }
  if (amount <= 0) {
    showToast('يرجى إدخال مبلغ صحيح أكبر من الصفر', true);
    return;
  }
  if (available <= 0 || amount > available) {
    validateLoanModalLive();
    const errMsg = `❌ عملية مرفوضة: المبلغ المقترض (${formatDZD(amount)}) أكبر من الرصيد الموجود في ظرف "${fromEnvelope}" (${formatDZD(available)}). لا يُسمح باقتراض مبلغ غير متوفر ولا أن يصبح الظرف بقيمة سالبة!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  const maxRow = state.data.loans.reduce((m, l) => Math.max(m, Number(l.rowIndex) || 1), 1);

  const loanObj = {
    rowIndex: isUpdate ? Number(rowIndexInput) : maxRow + 1,
    date: document.getElementById('loanDate').value,
    type: document.getElementById('loanType').value,
    fromEnvelope,
    toEnvelope,
    amount,
    reason: document.getElementById('loanReason').value.trim(),
    dueDate: document.getElementById('loanDueDate').value,
    repaidAmount: Number(document.getElementById('loanRepaidAmount').value) || 0,
    note: document.getElementById('loanNote').value.trim()
  };

  // محاكاة العملية أولاً للتأكد بنسبة 100% من عدم تحول أي ظرف إلى قيمة سالبة
  const simData = JSON.parse(JSON.stringify(state.data));
  if (isUpdate) {
    const idx = simData.loans.findIndex(l => Number(l.rowIndex) === Number(rowIndexInput));
    if (idx !== -1) simData.loans[idx] = loanObj;
  } else {
    simData.loans.push(loanObj);
  }
  recalculateSheetFormulasLocally(simData);
  const negEnv = simData.envelopes.find(e => Number(e.netBalance) < 0);
  if (negEnv) {
    const errMsg = `❌ عملية مرفوضة: هذه العملية ستجعل رصيد ظرف "${negEnv.name}" سالباً (${formatDZD(negEnv.netBalance)}) وهو غير مسموح!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  if (isUpdate) {
    const idx = state.data.loans.findIndex(l => Number(l.rowIndex) === Number(rowIndexInput));
    if (idx !== -1) state.data.loans[idx] = loanObj;
  } else {
    state.data.loans.push(loanObj);
  }

  saveToLocal();
  closeLoanModal();
  renderAll();
  showToast('تم حفظ عملية الاستلاف وتحديث أرصدة الأظرفة');

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: isUpdate ? 'editLoan' : 'addLoan',
      loan: loanObj
    });
  }
}

async function quickRepayLoan(rowIndex) {
  const loan = state.data.loans.find(l => Number(l.rowIndex) === Number(rowIndex));
  if (!loan) return;
  const input = prompt(`أدخل إجمالي المبلغ المرجع لهذه السلفة (المبلغ الأصلي: ${loan.amount} دج):`, loan.amount);
  if (input === null) return;
  const repaidAmount = Number(input);
  if (isNaN(repaidAmount) || repaidAmount < 0) {
    showToast('يرجى إدخال مبلغ صحيح أكبر أو يساوي الصفر', true);
    return;
  }
  if (repaidAmount > (Number(loan.amount) || 0)) {
    const errMsg = `❌ مرفوض: المبلغ المرجع (${formatDZD(repaidAmount)}) أكبر من المبلغ الأصلي للسلفة (${formatDZD(loan.amount)})!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  // محاكاة العملية للتأكد من عدم تحول رصيد الظرف المستفيد (أو أي ظرف) إلى سالب عند إرجاع السلفة
  const simData = JSON.parse(JSON.stringify(state.data));
  const simLoan = simData.loans.find(l => Number(l.rowIndex) === Number(rowIndex));
  if (simLoan) simLoan.repaidAmount = repaidAmount;
  recalculateSheetFormulasLocally(simData);
  const negEnv = simData.envelopes.find(e => Number(e.netBalance) < 0);
  if (negEnv) {
    const errMsg = `❌ عملية مرفوضة: إرجاع هذا المبلغ سيجعل رصيد ظرف "${negEnv.name}" سالباً (${formatDZD(negEnv.netBalance)}) لأن الرصيد المتوفر فيه غير كافٍ للإرجاع حالياً!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  loan.repaidAmount = repaidAmount;
  saveToLocal();
  renderAll();
  showToast('تم تسجيل إرجاع السلفة وتحديث الرصيد المتاح');

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'repayLoan',
      rowIndex: loan.rowIndex,
      repaidAmount
    });
  }
}

async function handleDeleteLoan(rowIndex) {
  if (!confirm('هل تريد مسح عملية الاستلاف هذه؟ (سيتم مسح خلايا الإدخال فقط مع الحفاظ على معادلات الصف في الشيت)')) return;

  // محاكاة الحذف للتأكد من عدم تحول أي ظرف (مثل الظرف المستفيد بعد الصرف منه) إلى رصيد سالب
  const simData = JSON.parse(JSON.stringify(state.data));
  simData.loans = simData.loans.filter(l => Number(l.rowIndex) !== Number(rowIndex));
  recalculateSheetFormulasLocally(simData);
  const negEnv = simData.envelopes.find(e => Number(e.netBalance) < 0);
  if (negEnv) {
    const errMsg = `❌ عملية مرفوضة: مسح هذه العملية سيجعل رصيد ظرف "${negEnv.name}" سالباً (${formatDZD(negEnv.netBalance)}) بسبب وجود مصاريف مسحوبة من رصيدها!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  state.data.loans = state.data.loans.filter(l => Number(l.rowIndex) !== Number(rowIndex));
  saveToLocal();
  renderAll();
  showToast('تم مسح العملية');

  if (state.scriptUrl) {
    await postToGoogleSheet({ action: 'deleteLoan', rowIndex });
  }
}

// ==================== نافذة إضافة وحذف حساب مالي (إدارة الحسابات) ====================
function openAddAccountModal() {
  const modal = document.getElementById('addAccountModal');
  if (!modal) return;
  const nameEl = document.getElementById('newAccName');
  const typeEl = document.getElementById('newAccType');
  const curEl = document.getElementById('newAccCurrency');
  const openEl = document.getElementById('newAccOpeningBalance');
  const pmEl = document.getElementById('newAccPaymentMethod');

  if (nameEl) nameEl.value = '';
  if (typeEl) typeEl.value = 'حساب بنكي';
  if (curEl) curEl.value = 'دج';
  if (openEl) openEl.value = '0';
  if (pmEl) pmEl.value = '';

  modal.classList.remove('hidden');
  if (nameEl) setTimeout(() => nameEl.focus(), 60);
}

function closeAddAccountModal() {
  const modal = document.getElementById('addAccountModal');
  if (modal) modal.classList.add('hidden');
}

async function handleSaveNewAccount(event) {
  event.preventDefault();
  const name = (document.getElementById('newAccName')?.value || '').trim();
  const type = (document.getElementById('newAccType')?.value || 'حساب مالي').trim();
  const currency = (document.getElementById('newAccCurrency')?.value || 'دج').trim();
  const openingBalance = Number(document.getElementById('newAccOpeningBalance')?.value) || 0;
  const paymentMethod = (document.getElementById('newAccPaymentMethod')?.value || '').trim() || name;

  if (!name) {
    showToast('يرجى إدخال اسم الحساب', true);
    return;
  }

  const currentList = getAccountsList();
  if (currentList.some(a => String(a.name || '').trim() === name)) {
    showToast(`الحساب "${name}" موجود بالفعل`, true);
    return;
  }

  const nextRow = currentList.reduce((m, a) => Math.max(m, Number(a.rowIndex) || 4), 4) + 1;
  const newAccObj = {
    rowIndex: nextRow,
    key: 'acc_' + nextRow,
    name,
    fullName: `${name} (${type})`,
    type,
    currency,
    openingBalance,
    paymentMethod,
    totalIn: 0,
    totalOut: 0,
    balance: openingBalance,
    icon: type.includes('بنك') ? 'fa-landmark' : type.includes('نقد') ? 'fa-money-bill-wave' : currency === '€' ? 'fa-euro-sign' : currency === '$' ? 'fa-coins' : 'fa-wallet'
  };

  if (!state.data.accountsList || !Array.isArray(state.data.accountsList)) {
    state.data.accountsList = [...currentList];
  }
  state.data.accountsList.push(newAccObj);
  if (!state.data.accounts) state.data.accounts = {};
  state.data.accounts[newAccObj.key] = newAccObj;

  saveToLocal();
  closeAddAccountModal();
  renderAll();
  showToast(`✅ تم إضافة الحساب "${name}" بنجاح`);

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'addAccount',
      account: { name, type, currency, openingBalance, paymentMethod }
    });
  }
}

async function handleDeleteAccount(rowIndex, accName) {
  const displayName = accName || 'هذا الحساب';
  if (!confirm(`هل أنت متأكد من حذف "${displayName}" من ورقة إدارة الحسابات؟\n(ستبقى جميع معادلات الشيت سليمة)`)) {
    return;
  }

  const currentList = getAccountsList();
  state.data.accountsList = currentList.filter(a => !(Number(a.rowIndex) === Number(rowIndex) || (accName && a.name === accName)));
  if (state.data.accounts) {
    Object.keys(state.data.accounts).forEach(k => {
      const a = state.data.accounts[k];
      if (a && (Number(a.rowIndex) === Number(rowIndex) || (accName && a.name === accName))) {
        delete state.data.accounts[k];
      }
    });
  }

  saveToLocal();
  renderAll();
  showToast(`🗑️ تم حذف الحساب "${displayName}"`);

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'deleteAccount',
      rowIndex,
      name: accName
    });
  }
}

// ==================== نافذة سجل وتسجيل الإيداعات والمداخيل (سجل الإيداعات) ====================
function openAccountInflowsListModal() {
  renderAccountInflowsList();
  const modal = document.getElementById('accountInflowsListModal');
  if (modal) modal.classList.remove('hidden');
}

function closeAccountInflowsListModal() {
  const modal = document.getElementById('accountInflowsListModal');
  if (modal) modal.classList.add('hidden');
}

function renderAccountInflowsList() {
  const container = document.getElementById('accountInflowsListContainer');
  const countEl = document.getElementById('accountInflowsListCount');
  if (!container) return;

  const inflows = state.data && Array.isArray(state.data.accountInflows) ? [...state.data.accountInflows] : [];
  if (countEl) countEl.textContent = `${inflows.length} عملية إيداع / دخل مسجلة`;

  if (inflows.length === 0) {
    container.innerHTML = `
      <div class="text-center py-10 bg-slate-50 rounded-xl border border-slate-100 text-slate-400 space-y-2">
        <i class="fa-solid fa-sack-dollar text-3xl text-slate-300"></i>
        <p class="text-xs font-bold">لا توجد مداخيل أو إيداعات مسجلة بعد</p>
        <p class="text-[11px]">اضغط على "تسجيل دخل / إيداع جديد" لتغذية أحد حساباتك.</p>
      </div>
    `;
    return;
  }

  inflows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  container.innerHTML = inflows.map(item => {
    const acc = item.toAccount || 'حساب CCP';
    const cur = item.currency || getAccountCurrencyByName(acc);
    const accBadge = acc === 'كاش'
      ? 'bg-emerald-100 text-emerald-800'
      : cur === '€'
        ? 'bg-amber-100 text-amber-800'
        : cur === '$'
          ? 'bg-purple-100 text-purple-800'
          : 'bg-blue-100 text-blue-800';

    return `
      <div class="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/80 hover:border-emerald-300 transition space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span class="px-2 py-0.5 rounded text-[11px] font-bold shrink-0 ${accBadge}">${escapeHtml(acc)}</span>
            <span class="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 text-[10px] font-bold shrink-0">${escapeHtml(item.incomeType || 'دخل')}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-sm sm:text-base font-extrabold text-emerald-700" dir="ltr">+ ${formatAccountAmount(item.amount, cur)}</span>
            <button type="button" onclick="handleDeleteAccountIncome(${Number(item.rowIndex) || 0})"
              class="text-slate-300 hover:text-rose-500 active:scale-90 p-1 transition" title="حذف الإيداع">
              <i class="fa-solid fa-trash-can text-xs"></i>
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-bold text-slate-800 leading-snug break-words">${escapeHtml(item.statement || 'إيداع في الحساب')}</span>
          <span class="text-slate-400 font-mono text-[11px] shrink-0" dir="ltr">${escapeHtml(item.date || '')}</span>
        </div>

        ${item.note ? `<div class="text-[11px] text-slate-500 pt-1 border-t border-slate-100">📝 ${escapeHtml(item.note)}</div>` : ''}
      </div>
    `;
  }).join('');
}

async function handleDeleteAccountIncome(rowIndex) {
  if (!rowIndex || rowIndex < 8) return;
  if (!confirm('هل تريد حذف عملية الإيداع هذه من سجل الإيداعات؟')) return;

  const list = state.data && Array.isArray(state.data.accountInflows) ? state.data.accountInflows : [];
  const target = list.find(i => Number(i.rowIndex) === Number(rowIndex));
  if (target) {
    adjustLocalAccountBalance(target.toAccount, -(Number(target.amount) || 0), 0);
  }
  state.data.accountInflows = list.filter(i => Number(i.rowIndex) !== Number(rowIndex));

  saveToLocal();
  renderAll();
  renderAccountInflowsList();
  showToast('🗑️ تم حذف الإيداع وتحديث الرصيد');

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'deleteAccountIncome',
      rowIndex
    });
  }
}

function getAccountCurrencyByName(accName) {
  const target = String(accName || '').trim();
  const list = getAccountsList();
  const found = list.find(a => a.name === target || a.paymentMethod === target);
  if (found && found.currency) return found.currency;
  if (target.includes('USDT') || target.includes('$')) return '$';
  if (target.includes('أورو') || target.includes('يورو') || target.includes('€')) return '€';
  return 'دج';
}

function onAccountIncomeAccountChange() {
  const acc = document.getElementById('incToAccount')?.value || 'حساب CCP';
  const badge = document.getElementById('incCurrencyBadge');
  if (badge) badge.textContent = getAccountCurrencyByName(acc);
}

function openAccountIncomeModal() {
  const modal = document.getElementById('accountIncomeModal');
  if (!modal) return;
  populateAccountAndPaymentSelects();
  const toAcc = document.getElementById('incToAccount');
  const typeEl = document.getElementById('incType');
  const amtEl = document.getElementById('incAmount');
  const dateEl = document.getElementById('incDate');
  const stmtEl = document.getElementById('incStatement');
  const noteEl = document.getElementById('incNote');

  const accountsList = getAccountsList();
  if (toAcc && accountsList.length > 0) {
    toAcc.value = accountsList[0].name;
  }
  if (typeEl) typeEl.value = 'راتب شهري';
  if (amtEl) amtEl.value = '';
  if (dateEl) dateEl.value = new Date().toISOString().split('T')[0];
  if (stmtEl) stmtEl.value = '';
  if (noteEl) noteEl.value = '';
  onAccountIncomeAccountChange();

  modal.classList.remove('hidden');
}

function closeAccountIncomeModal() {
  const modal = document.getElementById('accountIncomeModal');
  if (modal) modal.classList.add('hidden');
}

async function handleSaveAccountIncome(event) {
  event.preventDefault();
  const toAccount = document.getElementById('incToAccount').value;
  const incomeType = document.getElementById('incType').value;
  const amount = Number(document.getElementById('incAmount').value) || 0;
  const date = document.getElementById('incDate').value || new Date().toISOString().split('T')[0];
  const statement = document.getElementById('incStatement').value.trim();
  const note = document.getElementById('incNote').value.trim();
  const currency = getAccountCurrencyByName(toAccount);

  if (amount <= 0) {
    showToast('يرجى إدخال مبلغ صحيح أكبر من الصفر', true);
    return;
  }
  if (!statement) {
    showToast('يرجى إدخال البيان أو مصدر الدخل', true);
    return;
  }

  const incomeObj = {
    date,
    statement,
    incomeType,
    toAccount,
    amount,
    currency,
    note
  };

  if (!state.data.accountInflows) state.data.accountInflows = [];
  const nextRow = state.data.accountInflows.reduce((m, i) => Math.max(m, Number(i.rowIndex) || 7), 7) + 1;
  state.data.accountInflows.unshift({
    rowIndex: nextRow,
    ...incomeObj
  });

  // تحديث فوري محلي لرصيد الحساب المستلم قبل اكتمال المزامنة
  adjustLocalAccountBalance(toAccount, amount, 0);

  saveToLocal();
  closeAccountIncomeModal();
  renderAll();
  showToast(`✅ تم تسجيل الإيداع في ${toAccount} بنجاح`);

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'addAccountIncome',
      income: incomeObj
    });
  }
}

// ==================== نافذة سجل وقائمة التحويلات المالية بين الحسابات ====================
function openTransfersListModal() {
  renderTransfersList();
  const modal = document.getElementById('transfersListModal');
  if (modal) modal.classList.remove('hidden');
}

function closeTransfersListModal() {
  const modal = document.getElementById('transfersListModal');
  if (modal) modal.classList.add('hidden');
}

function renderTransfersList() {
  const container = document.getElementById('transfersListContainer');
  const countEl = document.getElementById('transfersListCount');
  if (!container) return;

  const transfers = state.data && state.data.transfers ? [...state.data.transfers] : [];
  if (countEl) countEl.textContent = `${transfers.length} عملية تحويل مسجلة`;

  if (transfers.length === 0) {
    container.innerHTML = `
      <div class="text-center py-10 bg-slate-50 rounded-xl border border-slate-100 text-slate-400 space-y-2">
        <i class="fa-solid fa-arrow-right-arrow-left text-3xl text-slate-300"></i>
        <p class="text-xs font-bold">لا توجد تحويلات مالية مسجلة بعد</p>
        <p class="text-[11px]">يمكنك تسجيل تحويل بين الحسابات الأربعة في أي وقت.</p>
      </div>
    `;
    return;
  }

  // فرز تنازلي حسب التاريخ
  transfers.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const fmt = (val, cur) => {
    if (cur === '€') return `${Number(val || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
    if (cur === '$') return `${Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
    return `${Number(val || 0).toLocaleString('fr-FR')} دج`;
  };

  container.innerHTML = transfers.map(t => {
    const fromAcc = t.fromAccount || 'حساب CCP';
    const toAcc = t.toAccount || 'كاش';
    const amount = Number(t.amount) || 0;
    const fee = Number(t.fee) || 0;
    const net = Number(t.netReceived) || (amount - fee);
    const fromCur = t.fromCurrency || 'دج';
    const toCur = t.toCurrency || 'دج';
    const rate = Number(t.exchangeRate) || 1;
    const note = t.note || '';

    return `
      <div class="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/80 hover:border-emerald-300 transition space-y-2">
        <div class="flex items-center justify-between text-xs">
          <div class="flex items-center gap-1.5 font-bold text-slate-800">
            <span class="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[11px]">${escapeHtml(fromAcc)}</span>
            <i class="fa-solid fa-arrow-left text-slate-400 text-[10px]"></i>
            <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px]">${escapeHtml(toAcc)}</span>
          </div>
          <span class="text-slate-400 font-mono text-[11px]" dir="ltr">${escapeHtml(t.date || '')}</span>
        </div>

        <div class="grid grid-cols-3 gap-2 bg-white p-2 rounded-lg border border-slate-100 text-center text-xs">
          <div>
            <span class="text-slate-400 block text-[10px]">المبلغ المحول</span>
            <b class="text-slate-800 font-extrabold">${fmt(amount, fromCur)}</b>
          </div>
          <div>
            <span class="text-slate-400 block text-[10px]">الرسوم</span>
            <b class="text-rose-600 font-bold">${fee > 0 ? fmt(fee, fromCur) : '0 دج'}</b>
          </div>
          <div>
            <span class="text-slate-400 block text-[10px]">الصافي المستلم</span>
            <b class="text-emerald-700 font-extrabold">${fmt(net, toCur)}</b>
          </div>
        </div>

        ${(note || (rate && rate !== 1)) ? `
          <div class="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 border-t border-slate-100/60">
            <span class="truncate">${note ? `📝 ${escapeHtml(note)}` : ''}</span>
            ${(rate && rate !== 1) ? `<span class="bg-slate-200/60 px-1.5 py-0.5 rounded text-[10px] shrink-0 font-bold">صرف: 1 = ${rate}</span>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

// ==================== نافذة التحويلات المالية بين الحسابات ====================
function openTransferModal() {
  const modal = document.getElementById('transferModal');
  if (!modal) return;
  populateAccountAndPaymentSelects();
  const fromSel = document.getElementById('trFromAccount');
  const toSel = document.getElementById('trToAccount');
  const amtInput = document.getElementById('trAmount');
  const feeInput = document.getElementById('trFee');
  const rateInput = document.getElementById('trRate');
  const dateInput = document.getElementById('trDate');
  const noteInput = document.getElementById('trNote');

  const accountsList = getAccountsList();
  if (fromSel && accountsList.length > 0) fromSel.value = accountsList[0].name;
  if (toSel && accountsList.length > 1) toSel.value = accountsList[1].name;
  if (amtInput) amtInput.value = '';
  if (feeInput) feeInput.value = '0';
  if (rateInput) rateInput.value = '1';
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
  if (noteInput) noteInput.value = '';

  modal.classList.remove('hidden');
}

function closeTransferModal() {
  const modal = document.getElementById('transferModal');
  if (modal) modal.classList.add('hidden');
}

async function handleSaveTransfer(event) {
  event.preventDefault();
  const fromAcc = document.getElementById('trFromAccount').value;
  const toAcc = document.getElementById('trToAccount').value;
  const amount = Number(document.getElementById('trAmount').value) || 0;
  const fee = Number(document.getElementById('trFee').value) || 0;
  const rate = Number(document.getElementById('trRate').value) || 1;
  const date = document.getElementById('trDate').value || new Date().toISOString().split('T')[0];
  const note = document.getElementById('trNote').value.trim();

  if (amount <= 0) {
    showToast('يرجى إدخال مبلغ تحويل صحيح أكبر من الصفر', true);
    return;
  }
  if (fromAcc === toAcc) {
    showToast('لا يمكن التحويل إلى نفس الحساب، يرجى اختيار حسابين مختلفين', true);
    return;
  }

  const netAfterFee = Math.max(0, (amount - fee) * rate);

  const transfer = {
    date,
    fromAccount: fromAcc,
    fromCurrency: getAccountCurrencyByName(fromAcc),
    toAccount: toAcc,
    toCurrency: getAccountCurrencyByName(toAcc),
    amount,
    fee,
    exchangeRate: rate,
    netReceived: netAfterFee,
    note
  };

  if (!state.data.transfers) state.data.transfers = [];
  state.data.transfers.unshift({
    rowIndex: state.data.transfers.length + 4,
    ...transfer
  });

  // تحديث فوري محلي لأرصدة الحسابات (مطابق لمعادلة الشيت: الصافي المستلم = (المبلغ - الرسوم) × سعر الصرف)
  adjustLocalAccountBalance(fromAcc, 0, amount);
  adjustLocalAccountBalance(toAcc, netAfterFee, 0);

  saveToLocal();
  closeTransferModal();
  renderAll();
  renderTransfersList();
  showToast('تم تسجيل التحويل المالي وتحديث الأرصدة بنجاح');

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'addTransfer',
      transfer
    });
  }
}

// ==================== عرض وإدارة "تغذية الأظرفة" + "الأظرفة الموحدة" ====================
function setFeedingRefCategoryFilter(cat) {
  state.feedingRefCategoryFilter = cat;
  ['ALL', 'أساسيات', 'كماليات', 'استثمار وادخار', 'احتياطي وتدوير'].forEach(c => {
    const btn = document.getElementById(`feedRefCat-${c}`);
    if (!btn) return;
    if (c === cat) {
      btn.className = 'px-3 py-1 rounded-lg text-xs font-bold bg-slate-800 text-white transition';
    } else if (c === 'أساسيات') {
      btn.className = 'px-3 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition';
    } else if (c === 'كماليات') {
      btn.className = 'px-3 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 transition';
    } else if (c === 'استثمار وادخار') {
      btn.className = 'px-3 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 hover:bg-indigo-100 transition';
    } else if (c === 'احتياطي وتدوير') {
      btn.className = 'px-3 py-1 rounded-lg text-xs font-bold bg-purple-50 text-purple-800 hover:bg-purple-100 transition';
    } else {
      btn.className = 'px-3 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
    }
  });
  renderFeedingView();
}

function getMajorCategoryBadgeHtml(cat) {
  if (cat === 'أساسيات') {
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800">🟢 أساسيات</span>`;
  }
  if (cat === 'كماليات') {
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800">🟠 كماليات</span>`;
  }
  if (cat === 'استثمار وادخار' || cat === 'إدخار') {
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-100 text-indigo-800">🔵 استثمار وادخار</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-purple-100 text-purple-800">🟣 احتياطي وتدوير</span>`;
}

function renderFeedingView() {
  const ov = state.data.overview;
  if (ov) {
    document.getElementById('ovMonthlySalary').textContent = formatDZD(ov.monthlySalary || 104200);
    document.getElementById('ovBonusMonthly').textContent = formatDZD(ov.quarterlyBonusMonthlyAvg || 17450);
    document.getElementById('ovWeightedAvg').textContent = formatDZD(ov.weightedMonthlyAvg || 121650);

    // احتساب دقيق لتوزيع السيولة بين (كاش) و (حساب جاري) مباشرة من الأظرفة المعتمدة
    let cashVal = 0;
    let currentAccVal = 0;
    if (state.data.envelopes && state.data.envelopes.length) {
      state.data.envelopes.forEach(e => {
        const acc = e.accountType || ENVELOPE_ACCOUNT_MAP[e.name] || 'كاش';
        const alloc = Number(e.totalMonthlyAllocated) || 0;
        if (acc.includes('كاش')) {
          cashVal += alloc;
        } else {
          currentAccVal += alloc;
        }
      });
    }
    if (!cashVal) cashVal = Number(ov.cashTotal) || 69150;
    if (!currentAccVal) currentAccVal = Number(ov.currentAccountTotal) || 52500;

    const cashSplitEl = document.getElementById('ovCashSplit');
    if (cashSplitEl) {
      cashSplitEl.textContent = `كاش: ${formatDZD(cashVal)} | جاري: ${formatDZD(currentAccVal)}`;
    }
    const cashBarEl = document.getElementById('ovCashBar');
    if (cashBarEl) {
      const totalLiq = cashVal + currentAccVal;
      const cashPct = totalLiq > 0 ? Math.min(100, Math.round((cashVal / totalLiq) * 100)) : 50;
      cashBarEl.style.width = `${cashPct}%`;
    }

    const wAvg = Number(ov.weightedMonthlyAvg) || 121650;
    const essTotal = Number(ov.essentialsTotal) || 72150;
    const luxTotal = Number(ov.luxuriesTotal) || 25000;
    const savTotal = Number(ov.savingsTotal) || 24500;
    const contTotal = Number(ov.contingencyTotal) || 0;

    const essEl = document.getElementById('ovEssentialsTotal');
    const luxEl = document.getElementById('ovLuxuriesTotal');
    const savEl = document.getElementById('ovSavingsTotal');
    const contEl = document.getElementById('ovContingencyTotal');
    if (essEl) essEl.textContent = formatDZD(essTotal);
    if (luxEl) luxEl.textContent = formatDZD(luxTotal);
    if (savEl) savEl.textContent = formatDZD(savTotal);
    if (contEl) contEl.textContent = formatDZD(contTotal);

    const essPct = wAvg > 0 ? ((essTotal / wAvg) * 100) : 0;
    const luxPct = wAvg > 0 ? ((luxTotal / wAvg) * 100) : 0;
    const savPct = wAvg > 0 ? ((savTotal / wAvg) * 100) : 0;
    const contPct = wAvg > 0 ? ((contTotal / wAvg) * 100) : 0;

    const essPctEl = document.getElementById('ovEssentialsPct');
    const luxPctEl = document.getElementById('ovLuxuriesPct');
    const savPctEl = document.getElementById('ovSavingsPct');
    const contPctEl = document.getElementById('ovContingencyPct');
    if (essPctEl) essPctEl.textContent = `${essPct.toFixed(1)}%`;
    if (luxPctEl) luxPctEl.textContent = `${luxPct.toFixed(1)}%`;
    if (savPctEl) savPctEl.textContent = `${savPct.toFixed(1)}%`;
    if (contPctEl) contPctEl.textContent = `${contPct.toFixed(1)}%`;

    // رسم الدائرة التفاعلية لنسب أنواع المصاريف في صفحة الخطة المرجعية
    const planPieCanvas = document.getElementById('planPriorityPieChart');
    if (planPieCanvas && typeof Chart !== 'undefined') {
      if (state.charts && state.charts.planPriorityPie) {
        state.charts.planPriorityPie.destroy();
      }
      const planCats = [
        { label: 'أساسيات', value: essTotal, color: '#10b981' },
        { label: 'كماليات', value: luxTotal, color: '#f59e0b' },
        { label: 'استثمار وادخار', value: savTotal, color: '#6366f1' },
        { label: 'احتياطي وتدوير', value: contTotal, color: '#a855f7' }
      ].filter(c => c.value > 0);
      const planGrand = planCats.reduce((s, c) => s + c.value, 0) || wAvg;

      if (!state.charts) state.charts = {};
      state.charts.planPriorityPie = new Chart(planPieCanvas, {
        type: 'doughnut',
        data: {
          labels: planCats.length ? planCats.map(c => c.label) : ['لا توجد بيانات'],
          datasets: [{
            data: planCats.length ? planCats.map(c => c.value) : [1],
            backgroundColor: planCats.length ? planCats.map(c => c.color) : ['#e2e8f0'],
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          onClick: (_, elements) => {
            if (elements && elements.length > 0 && planCats[elements[0].index]) {
              setFeedingRefCategoryFilter(planCats[elements[0].index].label);
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  if (!planCats.length) return ' لا توجد بيانات';
                  const val = Number(ctx.raw) || 0;
                  const pct = planGrand > 0 ? ((val / planGrand) * 100).toFixed(1) : '0.0';
                  return ` ${ctx.label}: ${formatDZD(val)} (${pct}%)`;
                }
              }
            }
          }
        }
      });
    }
  }

  // عرض الأظرفة المرجعية كبطاقات حديثة قابلة للتوسيع عند النقر (بدلاً من الجدول العريض)
  const refContainer = document.getElementById('sheet1ReferenceTableBody');
  if (refContainer) {
    const allCategories = ['أساسيات', 'كماليات', 'استثمار وادخار', 'احتياطي وتدوير'];
    const categoriesToShow = state.feedingRefCategoryFilter === 'ALL'
      ? allCategories
      : [state.feedingRefCategoryFilter];

    let cardSeq = 0;
    refContainer.innerHTML = categoriesToShow.map(majorCat => {
      const catEnvs = state.data.envelopes.filter(e => {
        const cat = e.majorCategory || MAJOR_CATEGORY_MAP[e.name] || 'أساسيات';
        if (majorCat === 'استثمار وادخار') return cat === 'استثمار وادخار' || cat === 'إدخار';
        return cat === majorCat;
      });
      if (catEnvs.length === 0) return '';

      const catTotalMonthlySum = catEnvs.reduce((s, e) => s + (Number(e.totalMonthlyAllocated) || 0), 0);

      const catAccent = majorCat === 'أساسيات'
        ? '#10b981'
        : majorCat === 'كماليات'
          ? '#f59e0b'
          : majorCat === 'استثمار وادخار'
            ? '#6366f1'
            : '#a855f7';
      const catHeaderStyle = majorCat === 'أساسيات'
        ? 'bg-emerald-50/80 text-emerald-900 border-emerald-100'
        : majorCat === 'كماليات'
          ? 'bg-amber-50/80 text-amber-900 border-amber-100'
          : majorCat === 'استثمار وادخار'
            ? 'bg-indigo-50/80 text-indigo-900 border-indigo-100'
            : 'bg-purple-50/80 text-purple-900 border-purple-100';

      const cardsHtml = catEnvs.map(env => {
        const cid = ++cardSeq;
        const hasBonus = (Number(env.bonusMonthlyRef) || 0) > 0;
        const acc = env.accountType || ENVELOPE_ACCOUNT_MAP[env.name] || 'كاش';
        const accBadge = acc.includes('كاش')
          ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80">💵 كاش</span>'
          : '<span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80">🏦 حساب جاري</span>';
        const envTypeBadge = (Number(env.accumulationMonths) > 0 || env.group === 'الإدخار والتراكم')
          ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">🎯 إدخار وتراكم</span>'
          : '<span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">🔄 صرف دوري</span>';
        const durationText = Number(env.accumulationMonths) > 0 ? `${env.accumulationMonths} أشهر` : 'صرف شهري';

        return `
          <div onclick="togglePlanEnvDetails(${cid})"
            class="p-3 sm:px-4 sm:py-3 hover:bg-slate-50/70 transition cursor-pointer select-none flex items-stretch gap-2.5">
            <div class="w-1 rounded-full shrink-0" style="background-color: ${catAccent}"></div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-slate-800 text-sm leading-snug break-words">${escapeHtml(env.name)}</span>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="text-sm font-extrabold text-emerald-700 whitespace-nowrap">${formatDZD(env.totalMonthlyAllocated)}</span>
                  <i id="planEnvChevron-${cid}" class="fa-solid fa-chevron-down text-slate-400 text-[10px] transition-transform duration-200"></i>
                </div>
              </div>

              <div id="planEnvDetails-${cid}" class="hidden pt-2.5 mt-2 border-t border-slate-100 space-y-2.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  ${envTypeBadge}
                  ${accBadge}
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">⏱ ${durationText}</span>
                </div>
                <div class="grid grid-cols-3 gap-1.5 text-center bg-slate-50 rounded-xl p-2 border border-slate-100">
                  <div>
                    <div class="text-[10px] text-slate-400">من الراتب</div>
                    <div class="text-xs font-extrabold text-slate-800 mt-0.5">${formatDZD(env.salaryRef)}</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-slate-400">مردودية / شهر</div>
                    <div class="text-xs font-extrabold ${hasBonus ? 'text-purple-700' : 'text-slate-400'} mt-0.5">${hasBonus ? formatDZD(env.bonusMonthlyRef) : '—'}</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-slate-400">فصلية (×3)</div>
                    <div class="text-xs font-extrabold ${hasBonus ? 'text-indigo-700' : 'text-slate-400'} mt-0.5">${hasBonus ? formatDZD(env.bonusRef) : '—'}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div class="px-3.5 py-2.5 border-b ${catHeaderStyle} flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 text-xs font-extrabold">
              <span>${escapeHtml(majorCat)}</span>
              <span class="text-[10px] font-bold bg-white/70 px-1.5 py-0.5 rounded-full">${catEnvs.length}</span>
            </div>
            <span class="text-xs font-extrabold whitespace-nowrap">${formatDZD(catTotalMonthlySum)} / شهر</span>
          </div>
          <div class="divide-y divide-slate-100">
            ${cardsHtml}
          </div>
        </div>
      `;
    }).join('');
  }

  const container = document.getElementById('feedingCyclesContainer');
  container.innerHTML = state.data.feedingCycles.map(cycle => {
    const isFed = Number(cycle.receivedAmount) > 0 || Number(cycle.distributedTotal) > 0;
    const isBonus = cycle.incomeType === 'مردودية';
    const isSalary = cycle.incomeType === 'راتب شهري' || cycle.incomeType === 'راتب';

    let badgeClass = 'bg-slate-100 text-slate-600';
    if (cycle.status.includes('✅')) badgeClass = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    else if (cycle.status.includes('⚠️')) badgeClass = 'bg-amber-50 text-amber-700 border border-amber-200';
    else if (cycle.status.includes('❌')) badgeClass = 'bg-red-50 text-red-700 border border-red-200';

    const typeBadgeClass = isBonus
      ? 'bg-purple-100 text-purple-700'
      : isSalary
        ? 'bg-blue-100 text-blue-700'
        : 'bg-amber-100 text-amber-800';

    return `
      <div class="p-4 rounded-2xl border ${isFed ? 'bg-white border-emerald-200 shadow-xs' : 'bg-slate-50/70 border-slate-200/70'} flex items-center justify-between gap-3">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-extrabold text-slate-800 text-base">${escapeHtml(cycle.monthName)} ${cycle.year}</span>
            <span class="text-xs font-bold px-2 py-0.5 rounded-md ${typeBadgeClass}">
              ${escapeHtml(cycle.incomeType)}
            </span>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-md ${badgeClass}">${escapeHtml(cycle.status)}</span>
          </div>
          <div class="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span>المستلم: <b class="text-slate-800">${cycle.receivedAmount === '' ? '—' : formatDZD(cycle.receivedAmount)}</b></span>
            <span>الموزع: <b class="text-emerald-700">${formatDZD(cycle.distributedTotal)}</b></span>
            <span>المتبقي: <b class="${cycle.remainingBalance === 0 ? 'text-slate-600' : 'text-rose-600'}">${formatDZD(cycle.remainingBalance)}</b></span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function findMatchingFeedingCycle(monthName, year, incomeCat, customName = '') {
  return state.data.feedingCycles.find(c => {
    if (c.monthName !== monthName || Number(c.year) !== Number(year)) return false;
    if (incomeCat === 'راتب') {
      return c.incomeType === 'راتب شهري' || c.incomeType === 'راتب';
    }
    if (incomeCat === 'مردودية') {
      return c.incomeType === 'مردودية';
    }
    const cleanCustom = String(customName || '').trim();
    if (!cleanCustom) return false;
    return c.incomeType === cleanCustom;
  });
}

function openAddEnvelopeModal() {
  const modal = document.getElementById('addEnvelopeModal');
  if (!modal) return;
  document.getElementById('newEnvName').value = '';
  document.getElementById('newEnvMajorCategory').value = 'أساسيات';
  document.getElementById('newEnvAccountType').value = 'كاش';
  document.getElementById('newEnvGroup').value = 'الصرف الدوري';
  document.getElementById('newEnvAccMonths').value = '12';
  document.getElementById('newEnvSalaryRef').value = '0';
  document.getElementById('newEnvBonusRef').value = '0';
  onNewEnvelopeGroupChange();
  modal.classList.remove('hidden');
}

function closeAddEnvelopeModal() {
  const modal = document.getElementById('addEnvelopeModal');
  if (modal) modal.classList.add('hidden');
}

function onNewEnvelopeGroupChange() {
  const grp = document.getElementById('newEnvGroup')?.value || 'الصرف الدوري';
  const isAccum = grp === 'الإدخار والتراكم';
  const monthsWrap = document.getElementById('newEnvAccMonthsWrap');
  const targetWrap = document.getElementById('newEnvTargetPreviewWrap');
  if (monthsWrap) monthsWrap.classList.toggle('hidden', !isAccum);
  if (targetWrap) targetWrap.classList.toggle('hidden', !isAccum);
  updateNewEnvelopePreview();
}

function updateNewEnvelopePreview() {
  const sal = Number(document.getElementById('newEnvSalaryRef')?.value) || 0;
  const bonus = Number(document.getElementById('newEnvBonusRef')?.value) || 0;
  const grp = document.getElementById('newEnvGroup')?.value || 'الصرف الدوري';
  const months = grp === 'الإدخار والتراكم' ? Math.max(1, Number(document.getElementById('newEnvAccMonths')?.value) || 12) : 0;

  const weighted = sal + Math.round(bonus / 3);
  const target = months > 0 ? weighted * months : 0;

  const wEl = document.getElementById('newEnvWeightedPreview');
  const tEl = document.getElementById('newEnvTargetPreview');
  if (wEl) wEl.textContent = formatDZD(weighted);
  if (tEl) tEl.textContent = formatDZD(target);
}

async function handleSaveNewEnvelope(event) {
  event.preventDefault();
  const name = document.getElementById('newEnvName').value.trim();
  const majorCategory = document.getElementById('newEnvMajorCategory').value;
  const accountType = document.getElementById('newEnvAccountType').value;
  const group = document.getElementById('newEnvGroup').value;
  const accumulationMonths = group === 'الإدخار والتراكم'
    ? Math.max(1, Number(document.getElementById('newEnvAccMonths').value) || 12)
    : 0;
  const salaryRef = Number(document.getElementById('newEnvSalaryRef').value) || 0;
  const bonusRef = Number(document.getElementById('newEnvBonusRef').value) || 0;
  const bonusMonthlyRef = Math.round(bonusRef / 3);
  const totalMonthlyAllocated = salaryRef + bonusMonthlyRef;

  if (!name) {
    showToast('يرجى إدخال اسم الظرف الجديد', true);
    return;
  }

  const alreadyExists = (state.data.envelopes || []).some(e => String(e.name || '').trim() === name);
  if (alreadyExists) {
    showToast(`الظرف "${name}" موجود مسبقاً!`, true);
    return;
  }

  const newEnvObj = {
    colIndex: 8 + (state.data.envelopes ? state.data.envelopes.length : 0),
    keyIndex: state.data.envelopes ? state.data.envelopes.length : 0,
    name,
    group,
    majorCategory,
    accountType,
    salaryRef,
    bonusRef,
    bonusMonthlyRef,
    totalMonthlyAllocated,
    accumulationMonths,
    targetAmount: accumulationMonths > 0 ? totalMonthlyAllocated * accumulationMonths : 0,
    annualFed: 0,
    netBalance: 0
  };

  if (!state.data.envelopes) state.data.envelopes = [];
  state.data.envelopes.push(newEnvObj);

  // تحديث الخرائط الافتراضية محلياً
  MAJOR_CATEGORY_MAP[name] = majorCategory;
  ENVELOPE_ACCOUNT_MAP[name] = accountType;
  if (accumulationMonths > 0) {
    SAVINGS_ACCUMULATION_MAP[name] = accumulationMonths;
  }

  saveToLocal();
  closeAddEnvelopeModal();
  renderAll();
  showToast(`✅ تمت إضافة الظرف الجديد "${name}" بنجاح`);

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'addEnvelope',
      envelope: {
        name,
        majorCategory,
        accountType,
        group,
        accumulationMonths,
        salaryRef,
        bonusRef
      }
    });
  }
}

function openFeedingModal() {
  const monthSel = document.getElementById('feedMonthSelect');
  const yearSel = document.getElementById('feedYearSelect');
  const catSel = document.getElementById('feedIncomeCategory');
  const customInp = document.getElementById('feedCustomIncomeName');

  // ضبط الشهر والسنة الافتراضية بناءً على الشهر المحدد حالياً إن وجد
  if (state.selectedPeriod && state.selectedPeriod !== 'ALL') {
    const [y, m] = state.selectedPeriod.split('-');
    const foundMonthName = Object.keys(MONTH_NAME_TO_NUM).find(k => MONTH_NAME_TO_NUM[k] === m);
    if (foundMonthName && monthSel) monthSel.value = foundMonthName;
    if (y && yearSel) yearSel.value = y;
  } else {
    if (monthSel) monthSel.value = 'نوفمبر';
    if (yearSel) yearSel.value = '2026';
  }

  if (catSel) catSel.value = 'راتب';
  if (customInp) customInp.value = '';

  onFeedingHeaderChange();
  document.getElementById('feedingModal').classList.remove('hidden');
}

function onCustomIncomeNameInput() {
  const monthName = document.getElementById('feedMonthSelect').value;
  const year = Number(document.getElementById('feedYearSelect').value) || 2026;
  const customName = document.getElementById('feedCustomIncomeName').value.trim();
  const matched = findMatchingFeedingCycle(monthName, year, 'مدخول آخر', customName);
  state.editingCycleRowIndex = matched ? Number(matched.rowIndex) : null;
  if (matched) {
    document.getElementById('feedReceivedInput').value = matched.receivedAmount === '' ? '' : matched.receivedAmount;
    document.querySelectorAll('.feed-env-input').forEach(inp => {
      const envName = inp.getAttribute('data-env-name');
      const v = matched.allocations && matched.allocations[envName] !== undefined ? matched.allocations[envName] : '';
      inp.value = v === '' ? '' : v;
    });
    recalcFeedingModalLive();
  }
}

function onFeedingHeaderChange() {
  const monthName = document.getElementById('feedMonthSelect').value;
  const year = Number(document.getElementById('feedYearSelect').value) || 2026;
  const incomeCat = document.getElementById('feedIncomeCategory').value; // 'راتب' | 'مردودية' | 'مدخول آخر'
  const customWrap = document.getElementById('feedCustomIncomeWrap');
  const customInp = document.getElementById('feedCustomIncomeName');
  const autoFillBtn = document.getElementById('btnAutoFillFeeding');
  const autoFillText = document.getElementById('btnAutoFillFeedingText');

  // إظهار أو إخفاء حقل اسم المدخول الآخر وزر التعبئة التلقائية
  if (incomeCat === 'مدخول آخر') {
    customWrap.classList.remove('hidden');
    autoFillBtn.classList.add('hidden');
  } else {
    customWrap.classList.add('hidden');
    autoFillBtn.classList.remove('hidden');
    autoFillText.textContent = incomeCat === 'مردودية'
      ? 'تعبئة تلقائية بالمبلغ المرصود من المردودية'
      : 'تعبئة تلقائية بالمبلغ المرصود من الراتب';
  }

  const customName = customInp ? customInp.value.trim() : '';
  const cycle = findMatchingFeedingCycle(monthName, year, incomeCat, customName);
  state.editingCycleRowIndex = cycle ? Number(cycle.rowIndex) : null;

  document.getElementById('feedReceivedInput').value = cycle && cycle.receivedAmount !== '' ? cycle.receivedAmount : '';

  const listEl = document.getElementById('feedingModalEnvelopesList');
  listEl.innerHTML = ['أساسيات', 'كماليات', 'استثمار وادخار', 'احتياطي وتدوير'].map(majorCat => {
    const envs = state.data.envelopes.filter(e => {
      const cat = e.majorCategory || MAJOR_CATEGORY_MAP[e.name] || 'أساسيات';
      if (majorCat === 'استثمار وادخار') {
        return cat === 'استثمار وادخار' || cat === 'إدخار' || cat === 'ادخار';
      }
      return cat === majorCat;
    });
    if (envs.length === 0) return '';
    const catHeaderStyle = majorCat === 'أساسيات'
      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
      : majorCat === 'كماليات'
        ? 'text-amber-800 bg-amber-50 border-amber-200'
        : majorCat === 'استثمار وادخار'
          ? 'text-indigo-800 bg-indigo-50 border-indigo-200'
          : 'text-purple-800 bg-purple-50 border-purple-200';
    const catIcon = majorCat === 'أساسيات' ? '🟢' : majorCat === 'كماليات' ? '🟠' : majorCat === 'استثمار وادخار' ? '🔵' : '🟣';

    return `
      <div class="space-y-2.5">
        <h4 class="text-xs font-extrabold px-3 py-1.5 rounded-xl border flex items-center justify-between ${catHeaderStyle}">
          <span>${catIcon} التصنيف الكبير: ${majorCat} (${envs.length} أظرفة)</span>
        </h4>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          ${envs.map(env => {
      const val = cycle && cycle.allocations && cycle.allocations[env.name] !== undefined
        ? cycle.allocations[env.name]
        : '';

      // تحديد ما يظهر بجانب الظرف حسب نوع المدخول المختار:
      // 1. راتب -> المبلغ المرصود من الراتب
      // 2. مردودية -> المبلغ المرصود من المردودية
      // 3. مدخول آخر -> بدون ظهور أي مبلغ مرصود
      let refHtml = '';
      if (incomeCat === 'راتب') {
        refHtml = `<div class="text-[11px] font-bold text-blue-600 mt-0.5">المبلغ المرصود من الراتب: ${formatDZD(env.salaryRef)}</div>`;
      } else if (incomeCat === 'مردودية') {
        refHtml = `<div class="text-[11px] font-bold text-purple-600 mt-0.5">المبلغ المرصود من المردودية: ${formatDZD(env.bonusRef)}</div>`;
      }

      return `
              <div class="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-bold text-slate-800 leading-snug break-words">${escapeHtml(env.name)}</span>
                    <span class="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/70 text-slate-600 shrink-0">${escapeHtml(env.group)}</span>
                  </div>
                  ${refHtml}
                </div>
                <input
                  type="number"
                  data-env-name="${escapeHtml(env.name)}"
                  oninput="recalcFeedingModalLive()"
                  value="${val === '' ? '' : val}"
                  placeholder="0"
                  class="feed-env-input w-24 border border-slate-300 rounded-lg px-2 py-1 text-sm font-bold text-slate-800 bg-white focus:outline-none focus:border-blue-500 text-left"
                />
              </div>
            `;
    }).join('')}
        </div>
      </div>
    `;
  }).join('');

  recalcFeedingModalLive();
}

function closeFeedingModal() {
  document.getElementById('feedingModal').classList.add('hidden');
}

function fillFeedingFromReference() {
  const incomeCat = document.getElementById('feedIncomeCategory').value;
  if (incomeCat === 'مدخول آخر') return;
  const isBonus = incomeCat === 'مردودية';

  // تعبئة المبلغ المستلم المرجعي
  const defaultReceived = isBonus
    ? (state.data.overview.quarterlyBonusMonthlyAvg * 3)
    : state.data.overview.monthlySalary;
  document.getElementById('feedReceivedInput').value = defaultReceived;

  // تعبئة حقول الأظرفة الـ 23 من المبلغ المرصود (الراتب أو المردودية)
  document.querySelectorAll('.feed-env-input').forEach(inp => {
    const envName = inp.getAttribute('data-env-name');
    const env = state.data.envelopes.find(e => e.name === envName);
    if (env) {
      inp.value = isBonus ? env.bonusRef : env.salaryRef;
    }
  });

  recalcFeedingModalLive();
  showToast('تمت التعبئة التلقائية بالمبالغ المرصودة، يمكنك الآن تعديل أي ظرف قبل الحفظ');
}

function clearFeedingModalInputs() {
  document.getElementById('feedReceivedInput').value = '';
  document.querySelectorAll('.feed-env-input').forEach(inp => {
    inp.value = '';
  });
  recalcFeedingModalLive();
}

function recalcFeedingModalLive() {
  const recStr = document.getElementById('feedReceivedInput').value;
  const hasRec = recStr !== '' && recStr !== null;
  const D = Number(recStr) || 0;

  let E = 0;
  let countAlloc = 0;
  document.querySelectorAll('.feed-env-input').forEach(inp => {
    if (inp.value !== '') {
      countAlloc++;
      E += Number(inp.value) || 0;
    }
  });

  const F = (!hasRec && countAlloc === 0) ? 0 : (D - E);
  let status = '⚪ غير مسجل';
  if (!hasRec && countAlloc === 0) status = '⚪ غير مسجل';
  else if (!hasRec) status = '⚠️ بدون دخل مسجل';
  else if (F === 0) status = '✅ متوازنة 100%';
  else if (F > 0) status = '⚠️ يوجد فائض';
  else status = '❌ عجز مالي';

  document.getElementById('feedLiveDistributed').textContent = formatDZD(E);
  const remEl = document.getElementById('feedLiveRemaining');
  remEl.textContent = formatDZD(F);
  remEl.className = `font-extrabold text-sm ${F === 0 ? 'text-emerald-600' : 'text-rose-600'}`;
  document.getElementById('feedLiveStatus').textContent = status;
}

async function handleSaveFeedingCycle() {
  const monthName = document.getElementById('feedMonthSelect').value;
  const year = Number(document.getElementById('feedYearSelect').value) || 2026;
  const incomeCat = document.getElementById('feedIncomeCategory').value;
  const customName = document.getElementById('feedCustomIncomeName').value.trim();

  if (incomeCat === 'مدخول آخر' && !customName) {
    const errMsg = 'يرجى كتابة اسم المدخول الآخر في الحقل المخصص';
    showToast(errMsg, true);
    alert(errMsg);
    document.getElementById('feedCustomIncomeName').focus();
    return;
  }

  const finalIncomeType = incomeCat === 'راتب'
    ? 'راتب شهري'
    : incomeCat === 'مردودية'
      ? 'مردودية'
      : customName;

  const recStr = document.getElementById('feedReceivedInput').value;
  const receivedAmount = recStr === '' ? '' : Number(recStr);

  const newAllocations = {};
  document.querySelectorAll('.feed-env-input').forEach(inp => {
    const envName = inp.getAttribute('data-env-name');
    newAllocations[envName] = inp.value === '' ? '' : Number(inp.value);
  });

  let cycle = findMatchingFeedingCycle(monthName, year, incomeCat, customName);
  const maxRow = state.data.feedingCycles.reduce((m, c) => Math.max(m, Number(c.rowIndex) || 11), 11);

  const updatedCycleObj = cycle
    ? { ...cycle, monthName, year, incomeType: finalIncomeType, receivedAmount, allocations: newAllocations }
    : {
      rowIndex: maxRow + 1,
      monthName,
      year,
      incomeType: finalIncomeType,
      receivedAmount,
      distributedTotal: 0,
      remainingBalance: 0,
      status: '⚪ غير مسجل',
      allocations: newAllocations
    };

  // محاكاة للتأكد من عدم تحول أي ظرف إلى رصيد سالب
  const simData = JSON.parse(JSON.stringify(state.data));
  const simIdx = simData.feedingCycles.findIndex(c => Number(c.rowIndex) === Number(updatedCycleObj.rowIndex));
  if (simIdx !== -1) simData.feedingCycles[simIdx] = updatedCycleObj;
  else simData.feedingCycles.push(updatedCycleObj);
  recalculateSheetFormulasLocally(simData);
  const negEnv = simData.envelopes.find(e => Number(e.netBalance) < 0);
  if (negEnv) {
    const errMsg = `❌ عملية مرفوضة: هذا التعديل سيجعل رصيد ظرف "${negEnv.name}" سالباً (${formatDZD(negEnv.netBalance)}) بسبب وجود مصاريف أو سلف مسحوبة منه!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  if (cycle) {
    const idx = state.data.feedingCycles.findIndex(c => Number(c.rowIndex) === Number(cycle.rowIndex));
    if (idx !== -1) state.data.feedingCycles[idx] = updatedCycleObj;
  } else {
    state.data.feedingCycles.push(updatedCycleObj);
  }

  saveToLocal();
  populateMonthSelector();
  closeFeedingModal();
  renderAll();
  showToast(`تم حفظ تغذية الأظرفة: ${monthName} ${year} (${finalIncomeType})`);

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'saveFeedingCycle',
      cycle: {
        rowIndex: updatedCycleObj.rowIndex,
        monthName: updatedCycleObj.monthName,
        year: updatedCycleObj.year,
        incomeType: updatedCycleObj.incomeType,
        receivedAmount: updatedCycleObj.receivedAmount,
        allocations: updatedCycleObj.allocations
      }
    });
  }
}

// ==================== تصفية أظرفة الصرف الدوري وتحويلها إلى الإدخار ====================

function updateSweepCardSummary() {
  const sweepSummaryEl = document.getElementById('sweepAvailableSummary');
  if (sweepSummaryEl && state.data && state.data.envelopes) {
    const totalAvail = state.data.envelopes
      .filter(e => e.group === 'الصرف الدوري')
      .reduce((sum, e) => sum + Math.max(0, Number(e.netBalance) || 0), 0);
    sweepSummaryEl.textContent = formatDZD(totalAvail);
  }
}

function openSweepModal() {
  const modal = document.getElementById('sweepModal');
  const container = document.getElementById('sweepEnvelopesListContainer');
  const dateInput = document.getElementById('sweepDateInput');
  const reasonInput = document.getElementById('sweepReasonInput');

  // تعيين التاريخ الافتراضي
  const todayStr = new Date().toISOString().split('T')[0];
  if (dateInput) dateInput.value = todayStr;
  if (reasonInput) reasonInput.value = 'تصفية وفائض نهاية الشهر إلى الادخار';

  // أظرفة الصرف الدوري الـ 13
  const spendingEnvs = (state.data.envelopes || []).filter(e => e.group === 'الصرف الدوري');

  if (spendingEnvs.length === 0) {
    container.innerHTML = '<div class="text-center py-8 text-slate-400">لا توجد أظرفة صرف دوري مسجلة.</div>';
    modal.classList.remove('hidden');
    return;
  }

  container.innerHTML = spendingEnvs.map(env => {
    const available = Math.max(0, Number(env.netBalance) || 0);
    const hasBalance = available > 0;
    const isChecked = hasBalance;

    return `
      <div class="p-3 rounded-xl border ${hasBalance ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200/60 opacity-60'} flex flex-wrap items-center justify-between gap-3 transition hover:border-emerald-300">
        <div class="flex items-center gap-2.5 min-w-0">
          <input
            type="checkbox"
            id="sweepCheck-${escapeHtml(env.name)}"
            data-env="${escapeHtml(env.name)}"
            ${isChecked ? 'checked' : ''}
            ${!hasBalance ? 'disabled' : ''}
            onchange="onSweepCheckChange('${escapeHtml(env.name)}')"
            class="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
          >
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${env.color}"></span>
              <span class="font-bold text-slate-800 text-sm leading-snug break-words">${escapeHtml(env.name)}</span>
            </div>
            <div class="text-[11px] text-slate-500 mt-0.5">
              الرصيد المتبقي: <b class="${available > 0 ? 'text-emerald-700' : 'text-slate-400'}">${formatDZD(available)}</b>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <div class="relative w-36">
            <input
              type="number"
              id="sweepAmt-${escapeHtml(env.name)}"
              data-env="${escapeHtml(env.name)}"
              data-max="${available}"
              value="${available}"
              min="0"
              max="${available}"
              ${!hasBalance ? 'disabled' : ''}
              oninput="onSweepAmountInput('${escapeHtml(env.name)}')"
              class="w-full bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-2 text-left font-black text-slate-800 text-xs focus:outline-none focus:border-emerald-500 focus:bg-white transition"
              placeholder="0"
            >
            <span class="absolute right-2 top-2 text-[10px] text-slate-400 pointer-events-none">دج</span>
          </div>

          <div class="flex items-center gap-1">
            <button
              type="button"
              onclick="setSweepAmtFull('${escapeHtml(env.name)}', ${available})"
              ${!hasBalance ? 'disabled' : ''}
              class="px-2 py-1 rounded bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-[10px] font-bold text-slate-600 transition"
              title="سحب كامل الرصيد المتبقي"
            >
              الكل
            </button>
            <button
              type="button"
              onclick="setSweepAmtZero('${escapeHtml(env.name)}')"
              ${!hasBalance ? 'disabled' : ''}
              class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-400 transition"
              title="تصفير المبلغ"
            >
              0
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  updateSweepTotalDisplay();
  modal.classList.remove('hidden');
}

function closeSweepModal() {
  const modal = document.getElementById('sweepModal');
  if (modal) modal.classList.add('hidden');
}

function onSweepCheckChange(envName) {
  const chk = document.getElementById(`sweepCheck-${envName}`);
  const input = document.getElementById(`sweepAmt-${envName}`);
  if (chk && input) {
    if (chk.checked) {
      const maxVal = Number(input.dataset.max) || 0;
      if (Number(input.value) === 0 && maxVal > 0) {
        input.value = maxVal;
      }
    } else {
      input.value = 0;
    }
  }
  updateSweepTotalDisplay();
}

function onSweepAmountInput(envName) {
  const chk = document.getElementById(`sweepCheck-${envName}`);
  const input = document.getElementById(`sweepAmt-${envName}`);
  if (chk && input) {
    const val = Number(input.value) || 0;
    const maxVal = Number(input.dataset.max) || 0;
    if (val > maxVal) {
      input.value = maxVal;
    }
    chk.checked = Number(input.value) > 0;
  }
  updateSweepTotalDisplay();
}

function setSweepAmtFull(envName, maxVal) {
  const chk = document.getElementById(`sweepCheck-${envName}`);
  const input = document.getElementById(`sweepAmt-${envName}`);
  if (chk && input) {
    input.value = maxVal;
    chk.checked = maxVal > 0;
    updateSweepTotalDisplay();
  }
}

function setSweepAmtZero(envName) {
  const chk = document.getElementById(`sweepCheck-${envName}`);
  const input = document.getElementById(`sweepAmt-${envName}`);
  if (chk && input) {
    input.value = 0;
    chk.checked = false;
    updateSweepTotalDisplay();
  }
}

function updateSweepTotalDisplay() {
  const inputs = document.querySelectorAll('#sweepEnvelopesListContainer input[type="number"]');
  let total = 0;
  let count = 0;

  inputs.forEach(inp => {
    const envName = inp.dataset.env;
    const chk = document.getElementById(`sweepCheck-${envName}`);
    if (chk && chk.checked) {
      const val = Math.max(0, Number(inp.value) || 0);
      total += val;
      if (val > 0) count++;
    }
  });

  const displayEl = document.getElementById('sweepTotalSumDisplay');
  if (displayEl) displayEl.textContent = formatDZD(total);

  const confirmBtn = document.getElementById('sweepConfirmBtn');
  if (confirmBtn) {
    confirmBtn.disabled = total <= 0;
    if (total <= 0) {
      confirmBtn.classList.add('opacity-50', 'cursor-not-allowed');
    } else {
      confirmBtn.classList.remove('opacity-50', 'cursor-not-allowed');
    }
  }
}

async function confirmEnvelopeSweep() {
  const dateVal = document.getElementById('sweepDateInput').value || new Date().toISOString().split('T')[0];
  const reasonVal = (document.getElementById('sweepReasonInput').value || '').trim() || 'تصفية وفائض نهاية الشهر إلى الادخار';

  const inputs = document.querySelectorAll('#sweepEnvelopesListContainer input[type="number"]');
  const itemsToSweep = [];

  inputs.forEach(inp => {
    const envName = inp.dataset.env;
    const chk = document.getElementById(`sweepCheck-${envName}`);
    if (chk && chk.checked) {
      const amt = Math.max(0, Number(inp.value) || 0);
      if (amt > 0) {
        itemsToSweep.push({
          fromEnvelope: envName,
          amount: amt
        });
      }
    }
  });

  if (itemsToSweep.length === 0) {
    alert('يرجى تحديد ظرف واحد على الأقل بمبلغ أكبر من 0 دج للتصفية.');
    return;
  }

  const totalSwept = itemsToSweep.reduce((s, it) => s + it.amount, 0);

  if (!confirm(`هل أنت متأكد من تصفية ${itemsToSweep.length} أظرفة وتحويل إجمالي ${formatDZD(totalSwept)} إلى ظرف الإدخار؟\nسيتم تسجيل هذه التحويلات مباشرة في صفحة "استلاف الأظرفة".`)) {
    return;
  }

  const loansToAdd = [];
  itemsToSweep.forEach(it => {
    const nextRowIndex = (state.data.loans.length > 0 ? Math.max(...state.data.loans.map(l => Number(l.rowIndex) || 0)) : 1) + 1;
    const loanObj = {
      rowIndex: nextRowIndex,
      date: dateVal,
      type: 'تحويل للادخار',
      fromEnvelope: it.fromEnvelope,
      toEnvelope: 'إدخار',
      amount: it.amount,
      reason: reasonVal,
      dueDate: '',
      status: 'تم التحويل',
      repaidAmount: 0,
      remainingAmount: 0,
      note: 'تصفية نهاية الشهر'
    };
    state.data.loans.push(loanObj);
    loansToAdd.push(loanObj);
  });

  recalculateSheetFormulasLocally(state.data);
  saveToLocal();
  renderAll();
  closeSweepModal();
  showToast(`🎉 تمت تصفية ${loansToAdd.length} أظرفة بنجاح وتحويل ${formatDZD(totalSwept)} إلى ظرف الإدخار`);

  if (state.scriptUrl) {
    postToGoogleSheet({
      action: 'batchAddLoans',
      loans: loansToAdd
    });
  }
}

// ==================== التحكم في الشريط الجانبي القابل للفتح والإغلاق ====================
function openMobileSidebar() {
  const drawer = document.getElementById('mobileSidebarDrawer');
  const backdrop = document.getElementById('mobileSidebarBackdrop');
  if (!drawer || !backdrop) return;
  backdrop.classList.remove('hidden');
  requestAnimationFrame(() => {
    backdrop.classList.remove('opacity-0');
    drawer.classList.remove('translate-x-full');
  });
}

function closeMobileSidebar() {
  const drawer = document.getElementById('mobileSidebarDrawer');
  const backdrop = document.getElementById('mobileSidebarBackdrop');
  if (!drawer || !backdrop) return;
  drawer.classList.add('translate-x-full');
  backdrop.classList.add('opacity-0');
  setTimeout(() => {
    if (drawer.classList.contains('translate-x-full')) {
      backdrop.classList.add('hidden');
    }
  }, 220);
}

function toggleMobileSidebar() {
  const drawer = document.getElementById('mobileSidebarDrawer');
  if (!drawer) return;
  if (drawer.classList.contains('translate-x-full')) {
    openMobileSidebar();
  } else {
    closeMobileSidebar();
  }
}

// ==================== التنقل بين الصفحات ====================
const ALL_APP_TABS = ['dashboard', 'envelopes', 'expenses', 'recurring', 'bills', 'stats', 'loans', 'feeding', 'plan', 'goals'];
const TAB_DISPLAY_NAMES = {
  dashboard: 'الرئيسية (الحسابات)',
  envelopes: 'الأظرفة المالية',
  expenses: 'المصاريف اليومية',
  recurring: 'المصاريف الدورية',
  bills: 'الفواتير الدورية',
  stats: 'الإحصائيات والرسوم',
  loans: 'استلاف الأظرفة',
  feeding: 'تغذية الأظرفة',
  plan: 'الخطة المرجعية',
  goals: 'الأهداف المالية'
};

function cycleToPrevTab() {
  const current = state.currentTab || 'dashboard';
  const idx = ALL_APP_TABS.indexOf(current);
  const prevIdx = idx <= 0 ? ALL_APP_TABS.length - 1 : idx - 1;
  const prevTab = ALL_APP_TABS[prevIdx];
  switchTab(prevTab);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast(`📄 ${TAB_DISPLAY_NAMES[prevTab] || prevTab}`);
}

function cycleToNextTab() {
  const current = state.currentTab || 'dashboard';
  const idx = ALL_APP_TABS.indexOf(current);
  const nextTab = ALL_APP_TABS[(idx + 1) % ALL_APP_TABS.length];
  switchTab(nextTab);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast(`📄 ${TAB_DISPLAY_NAMES[nextTab] || nextTab}`);
}

function switchTab(tabName) {
  if (!ALL_APP_TABS.includes(tabName)) tabName = 'dashboard';
  state.currentTab = tabName;

  ALL_APP_TABS.forEach(t => {
    const view = document.getElementById(`view-${t}`);
    const deskTab = document.getElementById(`deskTab-${t}`);
    const sideTab = document.getElementById(`sideTab-${t}`);

    if (t === tabName) {
      if (view) view.classList.remove('hidden');
      if (deskTab) deskTab.className = 'py-3 px-1.5 tab-active flex items-center gap-1.5 transition shrink-0';
      if (sideTab) {
        sideTab.classList.add('sidebar-nav-active');
        sideTab.classList.remove('text-slate-300');
      }
    } else {
      if (view) view.classList.add('hidden');
      if (deskTab) deskTab.className = 'py-3 px-1.5 text-slate-300 hover:text-white flex items-center gap-1.5 transition shrink-0';
      if (sideTab) {
        sideTab.classList.remove('sidebar-nav-active');
        sideTab.classList.add('text-slate-300');
      }
    }
  });

  closeMobileSidebar();
  updateFloatingButtonsVisibility(tabName);

  if (tabName === 'stats') {
    renderSummaryCards();
    renderCharts();
  } else if (tabName === 'envelopes') {
    renderDashboardEnvelopesGrid();
  } else if (tabName === 'bills') {
    renderRecurringBillsSection();
  } else if (tabName === 'recurring') {
    renderRecurringExpensesPage();
  } else if (tabName === 'loans') {
    renderLoansList();
  } else if (tabName === 'feeding' || tabName === 'plan') {
    renderFeedingView();
  } else if (tabName === 'goals') {
    renderGoalsPage();
  } else if (tabName === 'dashboard') {
    renderAccountCards();
  }
}

// ==================== المزامنة مع Google Sheets ====================
function openSettingsModal() {
  document.getElementById('scriptUrlInput').value = state.scriptUrl;
  document.getElementById('settingsModal').classList.remove('hidden');
}

function closeSettingsModal() {
  document.getElementById('settingsModal').classList.add('hidden');
}

async function saveSettings() {
  const url = document.getElementById('scriptUrlInput').value.trim();
  state.scriptUrl = url;
  localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, url);
  updateConnectionStatusUI();
  closeSettingsModal();

  if (url) {
    await syncWithGoogleSheets();
  } else {
    showToast('تم حفظ الإعدادات');
  }
}

async function syncWithGoogleSheets(silent = false) {
  if (!state.scriptUrl) {
    if (!silent) openSettingsModal();
    return;
  }

  const syncIcon = document.getElementById('syncIcon');
  syncIcon.classList.add('fa-spin');

  try {
    const response = await fetch(state.scriptUrl, { method: 'GET' });
    const resData = await response.json();

    if (resData && resData.status === 'success') {
      state.data = {
        overview: resData.overview || state.data.overview,
        annualSummary: resData.annualSummary || state.data.annualSummary,
        envelopes: resData.envelopes || state.data.envelopes,
        feedingCycles: resData.feedingCycles || state.data.feedingCycles,
        expenses: resData.expenses || state.data.expenses,
        loans: resData.loans || state.data.loans,
        accounts: resData.accounts || (state.data && state.data.accounts),
        accountsList: Array.isArray(resData.accountsList) ? resData.accountsList : (state.data && state.data.accountsList),
        accountInflows: resData.accountInflows || (state.data && state.data.accountInflows),
        transfers: resData.transfers || (state.data && state.data.transfers),
        beneficiaries: Array.isArray(resData.beneficiaries) ? resData.beneficiaries : ((state.data && state.data.beneficiaries) || []),
        recurringExpenses: Array.isArray(resData.recurringExpenses) ? resData.recurringExpenses : ((state.data && state.data.recurringExpenses) || []),
        recurringBills: Array.isArray(resData.recurringBills) ? resData.recurringBills : ((state.data && state.data.recurringBills) || []),
        goals: Array.isArray(resData.goals) ? resData.goals : ((state.data && state.data.goals) || [])
      };
      saveToLocal();
      populateMonthSelector();
      renderAll();
      if (!silent) showToast('تمت المزامنة مع ملف "ميزانية العائلة" بنجاح!');
    } else {
      if (!silent) showToast('تعذر قراءة الشيت، تأكد من نشر السكربت بصلاحية Anyone');
    }
  } catch (err) {
    console.error('Sync error:', err);
    if (!silent) showToast('تعذر الاتصال برابط Google Apps Script');
  } finally {
    syncIcon.classList.remove('fa-spin');
  }
}

async function postToGoogleSheet(payload) {
  if (!state.scriptUrl) return;
  const syncIcon = document.getElementById('syncIcon');
  syncIcon.classList.add('fa-spin');

  try {
    const response = await fetch(state.scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const resData = await response.json();
    if (resData && resData.status === 'success') {
      state.data = {
        overview: resData.overview || state.data.overview,
        annualSummary: resData.annualSummary || state.data.annualSummary,
        envelopes: resData.envelopes || state.data.envelopes,
        feedingCycles: resData.feedingCycles || state.data.feedingCycles,
        expenses: resData.expenses || state.data.expenses,
        loans: resData.loans || state.data.loans,
        accounts: resData.accounts || (state.data && state.data.accounts),
        accountsList: Array.isArray(resData.accountsList) ? resData.accountsList : (state.data && state.data.accountsList),
        accountInflows: resData.accountInflows || (state.data && state.data.accountInflows),
        transfers: resData.transfers || (state.data && state.data.transfers),
        beneficiaries: Array.isArray(resData.beneficiaries) ? resData.beneficiaries : ((state.data && state.data.beneficiaries) || []),
        recurringExpenses: Array.isArray(resData.recurringExpenses) ? resData.recurringExpenses : ((state.data && state.data.recurringExpenses) || []),
        recurringBills: Array.isArray(resData.recurringBills) ? resData.recurringBills : ((state.data && state.data.recurringBills) || []),
        goals: Array.isArray(resData.goals) ? resData.goals : ((state.data && state.data.goals) || [])
      };
      saveToLocal();
      populateMonthSelector();
      renderAll();
    } else if (resData && resData.status === 'error') {
      showToast(resData.message || 'تعذر تنفيذ العملية في الشيت', true);
    }
  } catch (err) {
    console.error('Post error:', err);
    showToast('تم الحفظ محلياً، وتعذر الإرسال للشيت');
  } finally {
    syncIcon.classList.remove('fa-spin');
  }
}

function resetToSheetSnapshot() {
  if (!confirm('هل تريد استعادة نسخة بيانات ملفك الأصلية؟')) return;
  state.data = getInitialSheetSnapshot();
  saveToLocal();
  populateMonthSelector();
  renderAll();
  closeSettingsModal();
  showToast('تمت استعادة البيانات المطابقة لملفك');
}

function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');
  toastMsg.textContent = msg;
  toast.className = `fixed top-16 left-1/2 -translate-x-1/2 z-50 ${isError ? 'bg-red-700' : 'bg-slate-900'} text-white text-xs sm:text-sm font-bold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 max-w-md text-center`;
  toast.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, isError ? 4500 : 3200);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toggleSmartAlertsSection(event) {
  if (event && event.target && event.target.closest('button, [data-alert-item]')) return;
  const wrap = document.getElementById('smartAlertsBodyWrap');
  const header = document.getElementById('smartAlertsHeaderBar');
  const chevron = document.getElementById('smartAlertsChevron');
  if (!wrap) return;

  const isHidden = wrap.classList.toggle('hidden');
  if (chevron) chevron.classList.toggle('rotate-180', !isHidden);
  if (header) {
    if (isHidden) {
      header.classList.remove('border-b', 'border-slate-100', 'pb-3');
    } else {
      header.classList.add('border-b', 'border-slate-100', 'pb-3');
    }
  }
}

function handleSmartAlertClick(actionType) {
  if (actionType === 'inflows') {
    openAccountInflowsListModal();
    return;
  }
  if (['bills', 'envelopes', 'loans', 'feeding', 'expenses', 'stats', 'plan'].includes(actionType)) {
    switchTab(actionType);
  }
}

const DISMISSED_ALERTS_KEY = 'budget_dismissed_alerts_v1';

function getDismissedAlertIds() {
  try {
    const raw = localStorage.getItem(DISMISSED_ALERTS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch (e) {
    return new Set();
  }
}

function dismissSmartAlert(alertId) {
  if (!alertId) return;
  const set = getDismissedAlertIds();
  set.add(String(alertId));
  try {
    // الاحتفاظ بآخر 200 تنبيه مخفي فقط لمنع تضخم التخزين
    const trimmed = Array.from(set).slice(-200);
    localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(trimmed));
  } catch (e) {}
  renderSmartAlerts();
  showToast('تم إخفاء التنبيه');
}

function restoreDismissedSmartAlerts() {
  try {
    localStorage.removeItem(DISMISSED_ALERTS_KEY);
  } catch (e) {}
  renderSmartAlerts();
  showToast('تم استعادة كافة التنبيهات المخفية');
}

function renderSmartAlerts() {
  const bodyWrap = document.getElementById('smartAlertsBodyWrap');
  const countBadge = document.getElementById('smartAlertsCountBadge');
  const pillsWrap = document.getElementById('smartAlertsSeverityPills');
  const iconWrap = document.getElementById('smartAlertsIconWrap');
  if (!bodyWrap) return;

  const { matchingCycles, envStats } = getPeriodEnvelopeStats();
  const isAllPeriods = state.selectedPeriod === 'ALL';
  const periodKey = String(state.selectedPeriod || 'ALL');
  const today = new Date();
  const todayDay = today.getDate();
  const todayIso = today.toISOString().slice(0, 10);

  const alerts = []; // { id, level, priority, icon, title, detail, action, actionLabel }
  const overBudgetNames = new Set();

  // 1. 🔴 ظرف تجاوز مخصصه (للصرف الدوري: المخصص الشهري | للتراكم: الهدف التراكمي الكامل فقط)
  if (!isAllPeriods) {
    envStats.forEach(e => {
      const spent = Number(e.periodSpent) || 0;
      if (spent <= 0) return;

      if (e.group === 'الإدخار والتراكم') {
        const target = Number(e.targetAmount) || 0;
        if (target > 0 && spent > target) {
          overBudgetNames.add(e.name);
          const pct = Math.round((spent / target) * 100);
          const excess = spent - target;
          alerts.push({
            id: `over-accum::${periodKey}::${e.name}`,
            level: 'danger',
            priority: 1,
            icon: 'fa-fire',
            title: `تجاوز الهدف التراكمي: ${e.name}`,
            detail: `صُرف ${formatDZD(spent)} بينما الهدف التراكمي ${formatDZD(target)} (${pct}% — بزيادة ${formatDZD(excess)})`,
            action: 'envelopes',
            actionLabel: 'الأظرفة'
          });
        }
      } else {
        const alloc = Number(e.totalMonthlyAllocated) || 0;
        if (alloc > 0 && spent > alloc) {
          overBudgetNames.add(e.name);
          const pct = Math.round((spent / alloc) * 100);
          const excess = spent - alloc;
          alerts.push({
            id: `over-spend::${periodKey}::${e.name}`,
            level: 'danger',
            priority: 1,
            icon: 'fa-fire',
            title: `تجاوز المخصص: ${e.name}`,
            detail: `صُرف ${formatDZD(spent)} من أصل ${formatDZD(alloc)} (${pct}% — بزيادة ${formatDZD(excess)})`,
            action: 'envelopes',
            actionLabel: 'الأظرفة'
          });
        }
      }
    });
  }

  // 2 & 3 & 4. 🔴🟠 تنبيهات الفواتير الدورية (متأخرة / قادمة بدون تغطية / قادمة قريباً)
  const bills = (state.data && Array.isArray(state.data.recurringBills)) ? state.data.recurringBills : [];
  bills.forEach(b => {
    const isPaid = String(b.status || '').trim() === 'مدفوع';
    if (isPaid) return;
    const amt = Number(b.amount) || 0;
    const dueDay = Number(b.dueDay) || 1;
    const envObj = envStats.find(e => e.name === b.envelope);
    const envBal = envObj ? (Number(envObj.netBalance) || 0) : 0;
    const billKey = `${todayIso.slice(0, 7)}::${b.rowIndex || b.statement}`;

    if (todayDay > dueDay) {
      const lateDays = todayDay - dueDay;
      alerts.push({
        id: `bill-late::${billKey}`,
        level: 'danger',
        priority: 0,
        icon: 'fa-file-invoice-dollar',
        title: `فاتورة متأخرة: ${b.statement}`,
        detail: `تأخرت ${lateDays === 1 ? 'بيوم واحد' : lateDays === 2 ? 'بيومين' : `${lateDays} أيام`} (يوم ${dueDay}) — المبلغ ${formatDZD(amt)}`,
        action: 'bills',
        actionLabel: 'الفواتير'
      });
    } else if (dueDay - todayDay <= 5) {
      const diff = dueDay - todayDay;
      const daysText = diff === 0 ? 'اليوم' : diff === 1 ? 'غداً' : diff === 2 ? 'بعد يومين' : `خلال ${diff} أيام`;
      if (amt > 0 && envBal < amt) {
        alerts.push({
          id: `bill-short::${billKey}`,
          level: 'danger',
          priority: 1,
          icon: 'fa-triangle-exclamation',
          title: `عجز تغطية فاتورة: ${b.statement}`,
          detail: `موعدها ${daysText} — المطلوب ${formatDZD(amt)} والمتوفر في «${b.envelope}» هو ${formatDZD(envBal)} فقط (ينقص ${formatDZD(amt - envBal)})`,
          action: 'bills',
          actionLabel: 'الفواتير'
        });
      } else {
        alerts.push({
          id: `bill-soon::${billKey}`,
          level: 'warning',
          priority: 2,
          icon: 'fa-clock',
          title: `اقتراب فاتورة: ${b.statement}`,
          detail: `تستحق ${daysText} (يوم ${dueDay}) — المبلغ ${formatDZD(amt)} (الظرف يغطيها ✅)`,
          action: 'bills',
          actionLabel: 'الفواتير'
        });
      }
    }
  });

  // 5. 🟠 ظرف صرف دوري قارب على النفاد (<= 15% أو 0 دج)
  envStats.forEach(e => {
    if (e.group !== 'الصرف الدوري') return;
    if (overBudgetNames.has(e.name)) return;
    const base = (Number(e.periodFed) > 0 ? Number(e.periodFed) : Number(e.totalMonthlyAllocated)) || 0;
    const netBal = Number(e.netBalance) || 0;
    if (base <= 0) return;
    if (netBal <= 0) {
      alerts.push({
        id: `env-empty::${periodKey}::${e.name}`,
        level: 'warning',
        priority: 3,
        icon: 'fa-battery-empty',
        title: `نفاد رصيد الظرف: ${e.name}`,
        detail: `المتاح حالياً ${formatDZD(netBal)} من أصل ${formatDZD(base)}`,
        action: 'envelopes',
        actionLabel: 'الأظرفة'
      });
    } else if ((netBal / base) <= 0.15) {
      const remPct = Math.round((netBal / base) * 100);
      alerts.push({
        id: `env-low::${periodKey}::${e.name}`,
        level: 'warning',
        priority: 3,
        icon: 'fa-battery-quarter',
        title: `قرب نفاد الظرف: ${e.name}`,
        detail: `المتبقي ${formatDZD(netBal)} فقط (${remPct}% من ${formatDZD(base)})`,
        action: 'envelopes',
        actionLabel: 'الأظرفة'
      });
    }
  });

  // 6. 🟠 سلف مؤقتة معلّقة أو متأخرة عن الإرجاع
  const loans = (state.data && Array.isArray(state.data.loans)) ? state.data.loans : [];
  const pendingLoans = loans.filter(l => l.type === 'سلفة مؤقتة' && (Number(l.remainingAmount) || 0) > 0);
  if (pendingLoans.length > 0) {
    const overdueLoans = pendingLoans.filter(l => l.dueDate && String(l.dueDate) < todayIso);
    const totalPendingRem = pendingLoans.reduce((s, l) => s + (Number(l.remainingAmount) || 0), 0);
    alerts.push({
      id: `loans-pending::${overdueLoans.length}::${pendingLoans.length}::${totalPendingRem}`,
      level: overdueLoans.length > 0 ? 'danger' : 'warning',
      priority: overdueLoans.length > 0 ? 1 : 3,
      icon: 'fa-right-left',
      title: overdueLoans.length > 0
        ? `سلف مؤقتة متأخرة الإرجاع (${overdueLoans.length})`
        : `سلف مؤقتة معلّقة (${pendingLoans.length})`,
      detail: `إجمالي المبلغ المتبقي إرجاعه: ${formatDZD(totalPendingRem)}`,
      action: 'loans',
      actionLabel: 'الاستلاف'
    });
  }

  // 7. 🔵 عدم تغذية الشهر المعروض بعد
  if (!isAllPeriods) {
    const totalReceivedInMonth = matchingCycles.reduce((s, c) => s + (Number(c.receivedAmount) || 0), 0);
    if (matchingCycles.length === 0 || totalReceivedInMonth <= 0) {
      alerts.push({
        id: `no-feeding::${periodKey}`,
        level: 'info',
        priority: 4,
        icon: 'fa-sack-dollar',
        title: `تغذية الشهر غير مسجلة بعد`,
        detail: `لم يتم تسجيل تغذية الراتب لفترة ${state.selectedPeriod} في ورقة «تغذية الأظرفة»`,
        action: 'feeding',
        actionLabel: 'التغذية'
      });
    }
  }

  // 8. 🟡 انخفاض السيولة في أحد الحسابات الرئيسية بالدينار (< 5,000 دج)
  const accList = getAccountsList();
  accList.forEach(acc => {
    if (String(acc.currency || 'دج') !== 'دج') return;
    const bal = Number(acc.balance) || 0;
    if (bal < 5000) {
      alerts.push({
        id: `low-acc::${periodKey}::${acc.name}`,
        level: bal <= 0 ? 'danger' : 'warning',
        priority: bal <= 0 ? 2 : 4,
        icon: 'fa-wallet',
        title: `انخفاض السيولة: ${acc.name}`,
        detail: `الرصيد الحالي ${formatAccountAmount(bal, acc.currency)} (أقل من 5,000 دج)`,
        action: 'inflows',
        actionLabel: 'إيداع'
      });
    }
  });

  // 9. 🟢 اكتمال هدف تراكمي (100%)
  envStats.forEach(e => {
    if (e.group !== 'الإدخار والتراكم') return;
    const target = Number(e.targetAmount) || 0;
    const netBal = Number(e.netBalance) || 0;
    if (target > 0 && netBal >= target) {
      alerts.push({
        id: `goal-done::${e.name}::${target}`,
        level: 'success',
        priority: 5,
        icon: 'fa-trophy',
        title: `اكتمل هدف: ${e.name} 🎉`,
        detail: `بلغ الرصيد ${formatDZD(netBal)} وحقق 100% من الهدف (${formatDZD(target)})`,
        action: 'envelopes',
        actionLabel: 'الأظرفة'
      });
    }
  });

  alerts.sort((a, b) => a.priority - b.priority);

  const dismissedSet = getDismissedAlertIds();
  const visibleAlerts = alerts.filter(a => !dismissedSet.has(a.id));
  const dismissedCount = alerts.length - visibleAlerts.length;

  const dangerCount = visibleAlerts.filter(a => a.level === 'danger').length;
  const warningCount = visibleAlerts.filter(a => a.level === 'warning').length;

  if (countBadge) {
    countBadge.textContent = visibleAlerts.length;
    countBadge.className = dangerCount > 0
      ? 'text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700'
      : warningCount > 0
        ? 'text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800'
        : 'text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700';
  }

  if (iconWrap) {
    iconWrap.className = dangerCount > 0
      ? 'w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center text-sm font-bold shrink-0'
      : warningCount > 0
        ? 'w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center text-sm font-bold shrink-0'
        : 'w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm font-bold shrink-0';
  }

  if (pillsWrap) {
    const pills = [];
    if (dangerCount > 0) pills.push(`<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">🔴 ${dangerCount}</span>`);
    if (warningCount > 0) pills.push(`<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">🟠 ${warningCount}</span>`);
    pillsWrap.innerHTML = pills.join('');
  }

  const restoreBarHtml = dismissedCount > 0
    ? `
      <div class="flex items-center justify-between pt-1.5 text-[11px] text-slate-400">
        <span><i class="fa-regular fa-eye-slash ml-1"></i>تم إخفاء ${dismissedCount === 1 ? 'تنبيه واحد مقروء' : dismissedCount === 2 ? 'تنبيهين مقروءين' : `${dismissedCount} تنبيهات مقروءة`}</span>
        <button type="button" onclick="event.stopPropagation(); restoreDismissedSmartAlerts()"
          class="text-emerald-600 hover:text-emerald-700 font-bold hover:underline">
          إظهار الكل
        </button>
      </div>
    `
    : '';

  if (visibleAlerts.length === 0) {
    bodyWrap.innerHTML = `
      <div class="flex items-center gap-2.5 bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 text-emerald-800 text-xs font-bold">
        <i class="fa-solid fa-circle-check text-emerald-600 text-base shrink-0"></i>
        <span>${dismissedCount > 0 ? 'تمت قراءة وإخفاء كافة التنبيهات الحالية.' : 'وضعك المالي مستقر — لا توجد تنبيهات عاجلة حالياً.'}</span>
      </div>
      ${restoreBarHtml}
    `;
    return;
  }

  const levelStyles = {
    danger: {
      wrap: 'bg-rose-50/70 border-rose-200/80 hover:border-rose-300',
      icon: 'bg-rose-100 text-rose-600',
      title: 'text-rose-900',
      detail: 'text-rose-700/90',
      btn: 'bg-rose-100 text-rose-700'
    },
    warning: {
      wrap: 'bg-amber-50/70 border-amber-200/80 hover:border-amber-300',
      icon: 'bg-amber-100 text-amber-600',
      title: 'text-amber-950',
      detail: 'text-amber-800/90',
      btn: 'bg-amber-100 text-amber-800'
    },
    info: {
      wrap: 'bg-blue-50/70 border-blue-200/80 hover:border-blue-300',
      icon: 'bg-blue-100 text-blue-600',
      title: 'text-blue-950',
      detail: 'text-blue-800/90',
      btn: 'bg-blue-100 text-blue-800'
    },
    success: {
      wrap: 'bg-emerald-50/70 border-emerald-200/80 hover:border-emerald-300',
      icon: 'bg-emerald-100 text-emerald-600',
      title: 'text-emerald-950',
      detail: 'text-emerald-800/90',
      btn: 'bg-emerald-100 text-emerald-800'
    }
  };

  bodyWrap.innerHTML = visibleAlerts.map(a => {
    const st = levelStyles[a.level] || levelStyles.info;
    const safeIdAttr = escapeHtml(a.id).replace(/'/g, '&#39;');
    return `
      <div data-alert-item="1" onclick="event.stopPropagation(); handleSmartAlertClick('${escapeHtml(a.action)}')"
        class="flex items-start justify-between gap-2 p-2.5 sm:p-3 rounded-xl border ${st.wrap} transition cursor-pointer active:scale-[0.99]">
        <div class="flex items-start gap-2.5 min-w-0 flex-1">
          <span class="w-7 h-7 rounded-lg ${st.icon} flex items-center justify-center text-xs shrink-0 mt-0.5">
            <i class="fa-solid ${escapeHtml(a.icon)}"></i>
          </span>
          <div class="min-w-0 flex-1">
            <div class="text-xs sm:text-sm font-extrabold ${st.title} leading-snug break-words">${escapeHtml(a.title)}</div>
            <div class="text-[11px] ${st.detail} mt-0.5 leading-snug break-words">${escapeHtml(a.detail)}</div>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0 self-center">
          <span class="text-[10px] font-bold px-2 py-1 rounded-lg ${st.btn}">
            ${escapeHtml(a.actionLabel)} <i class="fa-solid fa-chevron-left text-[9px] mr-0.5"></i>
          </span>
          <button type="button" onclick="event.stopPropagation(); dismissSmartAlert('${safeIdAttr}')"
            class="w-7 h-7 rounded-lg bg-white/80 hover:bg-white border border-slate-200/80 text-slate-400 hover:text-emerald-600 flex items-center justify-center transition active:scale-90"
            title="تمت القراءة — إخفاء هذا التنبيه">
            <i class="fa-solid fa-check text-xs"></i>
          </button>
        </div>
      </div>
    `;
  }).join('') + restoreBarHtml;
}

function toggleAccountsSection(event) {
  if (event && event.target && event.target.closest('button')) return;
  const wrap = document.getElementById('accountsGridWrap');
  const header = document.getElementById('accountsHeaderBar');
  const chevron = document.getElementById('accountsCollapseChevron');
  if (!wrap) return;

  const isHidden = wrap.classList.toggle('hidden');
  if (chevron) {
    chevron.classList.toggle('rotate-180', !isHidden);
  }
  if (header) {
    if (isHidden) {
      header.classList.remove('border-b', 'border-slate-100', 'pb-2.5');
    } else {
      header.classList.add('border-b', 'border-slate-100', 'pb-2.5');
    }
  }
}

// ==================== لوحة متابعة الفواتير الدورية الشهرية ====================
function toggleRecurringBillsSection(event) {
  if (event && event.target && event.target.closest('button')) return;
  const wrap = document.getElementById('recurringBillsBodyWrap');
  const header = document.getElementById('recurringBillsHeaderBar');
  const chevron = document.getElementById('recurringBillsChevron');
  if (!wrap) return;

  const isHidden = wrap.classList.toggle('hidden');
  if (chevron) {
    chevron.classList.toggle('rotate-180', !isHidden);
  }
  if (header) {
    if (isHidden) {
      header.classList.remove('border-b', 'border-slate-100', 'pb-2.5');
    } else {
      header.classList.add('border-b', 'border-slate-100', 'pb-2.5');
    }
  }
}

function renderRecurringBillsSection() {
  const container = document.getElementById('recurringBillsListContainer');
  if (!container) return;

  const bills = (state.data && Array.isArray(state.data.recurringBills)) ? state.data.recurringBills : [];
  const totalEl = document.getElementById('billsTotalAmount');
  const paidEl = document.getElementById('billsPaidAmount');
  const remEl = document.getElementById('billsRemainingAmount');
  const barEl = document.getElementById('billsProgressBar');
  const countBadge = document.getElementById('billsCountBadge');
  const alertBadge = document.getElementById('billsAlertBadge');

  const todayDay = new Date().getDate();
  let totalAmount = 0;
  let paidAmount = 0;
  let paidCount = 0;
  let overdueCount = 0;
  let soonCount = 0;

  bills.forEach(b => {
    const amt = Number(b.amount) || 0;
    const isPaid = String(b.status || '').trim() === 'مدفوع';
    const dueDay = Number(b.dueDay) || 1;
    totalAmount += amt;
    if (isPaid) {
      paidAmount += amt;
      paidCount++;
    } else if (todayDay > dueDay) {
      overdueCount++;
    } else if (dueDay - todayDay <= 5) {
      soonCount++;
    }
  });

  const remainingAmount = Math.max(0, totalAmount - paidAmount);
  const pct = totalAmount > 0 ? Math.min(100, Math.round((paidAmount / totalAmount) * 100)) : 0;

  if (totalEl) totalEl.textContent = formatDZD(totalAmount);
  if (paidEl) paidEl.textContent = formatDZD(paidAmount);
  if (remEl) remEl.textContent = formatDZD(remainingAmount);
  if (barEl) barEl.style.width = `${pct}%`;
  if (countBadge) countBadge.textContent = `${paidCount} / ${bills.length} مدفوعة`;

  if (alertBadge) {
    if (overdueCount > 0) {
      alertBadge.textContent = `🔴 ${overdueCount} متأخرة`;
      alertBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200';
    } else if (soonCount > 0) {
      alertBadge.textContent = `🟠 ${soonCount} قريباً`;
      alertBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200';
    } else {
      alertBadge.className = 'hidden';
    }
  }

  if (bills.length === 0) {
    container.innerHTML = `
      <div class="text-center py-4 px-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
        لا توجد فواتير دورية محمّلة حالياً. اضغط على زر <b>مزامنة</b> بالأعلى لجلب جدول "الفواتير الدورية" من Google Sheets.
      </div>
    `;
    return;
  }

  const sorted = [...bills].sort((a, b) => (Number(a.dueDay) || 1) - (Number(b.dueDay) || 1));
  container.innerHTML = sorted.map(bill => {
    const isPaid = String(bill.status || '').trim() === 'مدفوع';
    const dueDay = Number(bill.dueDay) || 1;
    const isOverdue = !isPaid && todayDay > dueDay;
    const isSoon = !isPaid && !isOverdue && (dueDay - todayDay <= 5);

    let statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">⚪ قيد الانتظار</span>';
    let cardBorder = 'border-slate-200/80 bg-white';
    if (isPaid) {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">🟢 مدفوع</span>';
      cardBorder = 'border-emerald-200/70 bg-emerald-50/30';
    } else if (isOverdue) {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">🔴 متأخرة</span>';
      cardBorder = 'border-rose-200 bg-rose-50/30';
    } else if (isSoon) {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">🟠 قريباً</span>';
      cardBorder = 'border-amber-200 bg-amber-50/30';
    }

    const benList = Array.isArray(bill.beneficiaries) ? bill.beneficiaries : [];
    const benHtml = benList.length > 0
      ? `<span class="text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded font-semibold">${escapeHtml(benList.join('، '))}</span>`
      : '';
    const noteHtml = bill.note
      ? `<span class="text-[10px] text-slate-400 truncate">• ${escapeHtml(bill.note)}</span>`
      : '';

    // مقارنة قيمة الفاتورة مع الرصيد المتوفر حالياً في الظرف بشريط تقدم
    const billAmount = Number(bill.amount) || 0;
    const envObj = (state.data && Array.isArray(state.data.envelopes))
      ? state.data.envelopes.find(e => String(e.name || '').trim() === String(bill.envelope || '').trim())
      : null;
    const envAvailable = envObj ? Math.max(0, Number(envObj.netBalance) || 0) : 0;
    const coveragePct = billAmount > 0 ? Math.min(100, Math.round((envAvailable / billAmount) * 100)) : 100;
    const isCovered = envAvailable >= billAmount;
    const shortfall = Math.max(0, billAmount - envAvailable);
    const barColorClass = isCovered
      ? 'bg-emerald-500'
      : (coveragePct >= 50 ? 'bg-amber-500' : 'bg-rose-500');
    const coverageTextClass = isCovered
      ? 'text-emerald-700'
      : (coveragePct >= 50 ? 'text-amber-700' : 'text-rose-700');

    const coverageBarHtml = !isPaid
      ? `
        <div class="pt-2 mt-1 border-t border-slate-100/90 space-y-1">
          <div class="flex items-center justify-between gap-2 text-[10px] font-bold">
            <span class="${coverageTextClass} leading-snug">
              ${isCovered
                ? `✅ الظرف يغطي الفاتورة (المتوفر: ${formatDZD(envAvailable)})`
                : `⚠️ ينقص ${formatDZD(shortfall)} (المتوفر بالظرف: ${formatDZD(envAvailable)})`}
            </span>
            <span class="${coverageTextClass} shrink-0">${coveragePct}%</span>
          </div>
          <div class="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div class="${barColorClass} h-1.5 rounded-full transition-all duration-300" style="width: ${coveragePct}%"></div>
          </div>
        </div>
      `
      : '';

    const actionsHtml = isPaid
      ? `
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="handleToggleRecurringBillStatus(${bill.rowIndex})"
            class="text-[11px] font-bold text-slate-500 hover:text-amber-700 bg-white hover:bg-amber-50 border border-slate-200 px-2.5 py-1.5 rounded-xl transition shrink-0"
            title="إرجاع الحالة إلى قيد الانتظار">
            <i class="fa-solid fa-rotate-left text-[10px]"></i>
            <span class="mr-1 hidden sm:inline">إلغاء الدفع</span>
          </button>
          <button type="button" onclick="openRecurringBillModal(${bill.rowIndex})"
            class="text-[11px] font-bold text-slate-500 hover:text-blue-700 bg-slate-100 hover:bg-blue-50 px-2 py-1.5 rounded-xl transition"
            title="تعديل الفاتورة">
            <i class="fa-solid fa-pen text-[10px]"></i>
          </button>
          <button type="button" onclick="handleDeleteRecurringBill(${bill.rowIndex})"
            class="text-[11px] font-bold text-slate-500 hover:text-rose-700 bg-slate-100 hover:bg-rose-50 px-2 py-1.5 rounded-xl transition"
            title="حذف الفاتورة">
            <i class="fa-solid fa-trash text-[10px]"></i>
          </button>
        </div>
      `
      : `
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="handlePayRecurringBill(${bill.rowIndex})"
            class="${isCovered ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-400 hover:bg-slate-500'} active:scale-95 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1 shadow-2xs transition">
            <i class="fa-solid fa-check-double text-[10px]"></i>
            <span>دفع وتسجيل</span>
          </button>
          <button type="button" onclick="handleToggleRecurringBillStatus(${bill.rowIndex})"
            class="text-[11px] font-bold text-slate-500 hover:text-emerald-700 bg-slate-100 hover:bg-emerald-50 px-2 py-1.5 rounded-xl transition"
            title="تحديد كمدفوع فقط بدون تسجيل مصروف جديد">
            <i class="fa-solid fa-check text-[10px]"></i>
          </button>
          <button type="button" onclick="openRecurringBillModal(${bill.rowIndex})"
            class="text-[11px] font-bold text-slate-500 hover:text-blue-700 bg-slate-100 hover:bg-blue-50 px-2 py-1.5 rounded-xl transition"
            title="تعديل الفاتورة">
            <i class="fa-solid fa-pen text-[10px]"></i>
          </button>
          <button type="button" onclick="handleDeleteRecurringBill(${bill.rowIndex})"
            class="text-[11px] font-bold text-slate-500 hover:text-rose-700 bg-slate-100 hover:bg-rose-50 px-2 py-1.5 rounded-xl transition"
            title="حذف الفاتورة">
            <i class="fa-solid fa-trash text-[10px]"></i>
          </button>
        </div>
      `;

    const statusDotClass = isPaid
      ? 'bg-emerald-500'
      : isOverdue
        ? 'bg-rose-500'
        : isSoon
          ? 'bg-amber-500'
          : 'bg-slate-300';

    return `
      <div onclick="toggleRecurringBillDetails(${bill.rowIndex}, event)"
        class="rounded-xl p-3 border ${cardBorder} cursor-pointer select-none hover:border-indigo-300 transition">
        <!-- العرض المختصر: العنوان والسعر فقط -->
        <div class="flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2 min-w-0 flex-1">
            <span class="w-2.5 h-2.5 rounded-full shrink-0 ${statusDotClass}"></span>
            <span class="text-sm font-extrabold text-slate-800 leading-snug break-words ${isPaid ? 'line-through opacity-75' : ''}">${escapeHtml(bill.statement)}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-sm sm:text-base font-extrabold ${isPaid ? 'text-emerald-700' : 'text-slate-900'} whitespace-nowrap">${formatDZD(bill.amount)}</span>
            <i id="billChevron-${bill.rowIndex}" class="fa-solid fa-chevron-down text-slate-400 text-[11px] transition-transform duration-200"></i>
          </div>
        </div>

        <!-- التفاصيل الكاملة والأزرار تظهر عند النقر -->
        <div id="billDetails-${bill.rowIndex}" class="hidden pt-2.5 mt-2.5 border-t border-slate-100 space-y-2.5" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between flex-wrap gap-1.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">📅 يوم ${dueDay}</span>
              ${statusBadge}
              <span class="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">${escapeHtml(bill.envelope)}</span>
              <span class="text-[10px] text-slate-500 bg-slate-50 border border-slate-200/70 px-1.5 py-0.5 rounded">${escapeHtml(bill.paymentMethod || 'كاش')}</span>
              ${benHtml}
            </div>
            ${bill.date ? `<span class="text-[10px] text-slate-400" dir="ltr">${escapeHtml(bill.date)}</span>` : ''}
          </div>
          ${noteHtml ? `<div class="text-[11px] text-slate-400 leading-snug">📝 ${escapeHtml(bill.note)}</div>` : ''}
          ${coverageBarHtml}
          <div class="flex items-center justify-end gap-1.5 pt-1">
            ${actionsHtml}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleRecurringBillDetails(rowIndex, event) {
  if (event && event.target && event.target.closest('button')) return;
  const details = document.getElementById(`billDetails-${rowIndex}`);
  const chevron = document.getElementById(`billChevron-${rowIndex}`);
  if (!details) return;
  const wasHidden = details.classList.contains('hidden');
  document.querySelectorAll('[id^="billDetails-"]').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('[id^="billChevron-"]').forEach(el => el.classList.remove('rotate-180'));
  if (wasHidden) {
    details.classList.remove('hidden');
    if (chevron) chevron.classList.add('rotate-180');
  }
}

async function handlePayRecurringBill(rowIndex) {
  const bills = (state.data && Array.isArray(state.data.recurringBills)) ? state.data.recurringBills : [];
  const bill = bills.find(b => Number(b.rowIndex) === Number(rowIndex));
  if (!bill) return;

  const input = prompt(
    `تأكيد دفع وتسجيل الفاتورة في المصاريف اليومية:\n"${bill.statement}" — ظرف: ${bill.envelope}\n\nأدخل المبلغ المدفوع (دج):`,
    String(Number(bill.amount) || 0)
  );
  if (input === null) return;

  const amount = Number(String(input).replace(/[^\d.-]/g, ''));
  if (!amount || amount <= 0) {
    showToast('يرجى إدخال مبلغ صحيح أكبر من الصفر', true);
    return;
  }

  const available = getAvailableBalanceForExpense(bill.envelope, '');
  if (available <= 0 || amount > available) {
    const errMsg = `❌ عملية مرفوضة: المبلغ المطلوب (${formatDZD(amount)}) أكبر من الرصيد الموجود في ظرف "${bill.envelope}" (${formatDZD(available)}). لا يُسمح بظهور الظرف بقيمة سالبة!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const maxRow = state.data.expenses.reduce((m, e) => Math.max(m, Number(e.rowIndex) || 1), 1);
  const expenseObj = {
    rowIndex: maxRow + 1,
    date: todayStr,
    envelope: bill.envelope,
    statement: bill.statement,
    amount: amount,
    paymentMethod: bill.paymentMethod || 'كاش',
    note: bill.note || '',
    beneficiaries: Array.isArray(bill.beneficiaries) ? [...bill.beneficiaries] : []
  };

  // محاكاة للتأكد من عدم تحول أي ظرف لرصيد سالب
  const simData = JSON.parse(JSON.stringify(state.data));
  simData.expenses.push(expenseObj);
  recalculateSheetFormulasLocally(simData);
  const negEnv = simData.envelopes.find(e => e.name === bill.envelope && Number(e.netBalance) < 0);
  if (negEnv) {
    const errMsg = `❌ عملية مرفوضة: هذه العملية ستجعل رصيد ظرف "${negEnv.name}" سالباً (${formatDZD(negEnv.netBalance)})!`;
    showToast(errMsg, true);
    alert(errMsg);
    return;
  }

  // تحديث فوري محلي للمصاريف والحسابات وحالة الفاتورة
  state.data.expenses.push(expenseObj);
  adjustLocalAccountBalance(expenseObj.paymentMethod || 'كاش', 0, amount);
  bill.status = 'مدفوع';
  bill.date = todayStr;

  saveToLocal();
  populateMonthSelector();
  renderAll();
  showToast(`✅ تم دفع وتسجيل فاتورة "${bill.statement}" (${formatDZD(amount)})`);

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'payRecurringBill',
      bill: {
        rowIndex: bill.rowIndex,
        date: todayStr,
        envelope: bill.envelope,
        statement: bill.statement,
        amount: amount,
        paymentMethod: bill.paymentMethod || 'كاش',
        note: bill.note || '',
        beneficiaries: Array.isArray(bill.beneficiaries) ? bill.beneficiaries : []
      }
    });
  }
}

async function handleToggleRecurringBillStatus(rowIndex) {
  const bills = (state.data && Array.isArray(state.data.recurringBills)) ? state.data.recurringBills : [];
  const bill = bills.find(b => Number(b.rowIndex) === Number(rowIndex));
  if (!bill) return;

  const currentlyPaid = String(bill.status || '').trim() === 'مدفوع';
  const newStatus = currentlyPaid ? 'قيد الانتظار' : 'مدفوع';
  const todayStr = new Date().toISOString().slice(0, 10);

  let matchedExpense = null;
  if (currentlyPaid) {
    const expenses = (state.data && Array.isArray(state.data.expenses)) ? state.data.expenses : [];
    const targetEnv = String(bill.envelope || '').trim();
    const targetStmt = String(bill.statement || '').trim();
    const targetDate = String(bill.date || '').trim();

    // البحث من الأحدث للأقدم عن المصروف المطابق لهذه الفاتورة (بنفس التاريخ أولاً ثم بنفس الظرف والبيان)
    for (let i = expenses.length - 1; i >= 0; i--) {
      const e = expenses[i];
      if (String(e.envelope || '').trim() === targetEnv && String(e.statement || '').trim() === targetStmt) {
        if (targetDate && String(e.date || '').trim() === targetDate) {
          matchedExpense = e;
          break;
        }
        if (!matchedExpense) matchedExpense = e;
      }
    }

    const confirmMsg = matchedExpense
      ? `هل تريد إلغاء دفع "${bill.statement}" وحذف المصروف المسجل (${formatDZD(matchedExpense.amount)} بتاريخ ${matchedExpense.date}) من المصاريف اليومية؟`
      : `هل تريد إرجاع حالة فاتورة "${bill.statement}" إلى "قيد الانتظار"؟`;
    if (!confirm(confirmMsg)) return;

    if (matchedExpense) {
      // استرجاع رصيد الحساب محلياً وحذف المصروف من القائمة
      adjustLocalAccountBalance(matchedExpense.paymentMethod || 'كاش', 0, -(Number(matchedExpense.amount) || 0));
      state.data.expenses = state.data.expenses.filter(e => Number(e.rowIndex) !== Number(matchedExpense.rowIndex));
    }
  }

  bill.status = newStatus;
  if (newStatus === 'مدفوع') bill.date = todayStr;

  saveToLocal();
  populateMonthSelector();
  renderAll();
  if (newStatus === 'مدفوع') {
    showToast(`تم تحديد "${bill.statement}" كمدفوع`);
  } else if (matchedExpense) {
    showToast(`↩️ تم إلغاء دفع "${bill.statement}" وحذف المصروف من المصاريف اليومية`);
  } else {
    showToast(`تم إرجاع "${bill.statement}" إلى قيد الانتظار`);
  }

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'toggleRecurringBillStatus',
      rowIndex: bill.rowIndex,
      status: newStatus,
      date: todayStr,
      deleteExpenseRowIndex: matchedExpense ? matchedExpense.rowIndex : null,
      billEnvelope: bill.envelope,
      billStatement: bill.statement,
      billDate: bill.date || ''
    });
  }
}

async function resetRecurringBillsForNewMonth() {
  const bills = (state.data && Array.isArray(state.data.recurringBills)) ? state.data.recurringBills : [];
  if (bills.length === 0) {
    showToast('لا توجد فواتير لتصفيرها', true);
    return;
  }
  if (!confirm('هل تريد بدء شهر جديد وإرجاع حالة جميع الفواتير الدورية إلى "قيد الانتظار"؟')) return;

  bills.forEach(b => {
    b.status = 'قيد الانتظار';
  });

  saveToLocal();
  renderRecurringBillsSection();
  showToast('🔄 تم تصفير حالة الفواتير الدورية لبدء شهر جديد');

  if (state.scriptUrl) {
    await postToGoogleSheet({ action: 'resetRecurringBillsMonth' });
  }
}

function openRecurringBillModal(rowIndex = null) {
  populateEnvelopeSelects();
  const modal = document.getElementById('recurringBillModal');
  if (!modal) return;

  const rowInput = document.getElementById('billRowIndex');
  const titleEl = document.getElementById('recurringBillModalTitle');
  const btnTextEl = document.getElementById('billSubmitBtnText');
  const btnIconEl = document.getElementById('billSubmitBtnIcon');
  const envEl = document.getElementById('billEnvelope');
  const dueEl = document.getElementById('billDueDay');
  const stmtEl = document.getElementById('billStatement');
  const amtEl = document.getElementById('billAmount');
  const payEl = document.getElementById('billPaymentMethod');
  const noteEl = document.getElementById('billNote');

  const bills = (state.data && Array.isArray(state.data.recurringBills)) ? state.data.recurringBills : [];
  const editing = rowIndex ? bills.find(b => Number(b.rowIndex) === Number(rowIndex)) : null;

  if (editing) {
    if (rowInput) rowInput.value = editing.rowIndex;
    if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-file-invoice-dollar text-indigo-600"></i><span>تعديل فاتورة دورية</span>';
    if (btnTextEl) btnTextEl.textContent = 'حفظ التعديلات';
    if (btnIconEl) btnIconEl.className = 'fa-solid fa-check';

    if (envEl && editing.envelope) {
      const targetEnv = String(editing.envelope).trim();
      if (![...envEl.options].some(o => o.value === targetEnv)) {
        const opt = document.createElement('option');
        opt.value = targetEnv;
        opt.textContent = targetEnv;
        envEl.appendChild(opt);
      }
      envEl.value = targetEnv;
    }
    if (dueEl) dueEl.value = Number(editing.dueDay) || 1;
    if (stmtEl) stmtEl.value = editing.statement || '';
    if (amtEl) amtEl.value = Number(editing.amount) || '';
    if (payEl && editing.paymentMethod && [...payEl.options].some(o => o.value === editing.paymentMethod)) {
      payEl.value = editing.paymentMethod;
    }
    if (noteEl) noteEl.value = editing.note || '';
    renderBillBeneficiaryCheckboxes(editing.beneficiaries || []);
  } else {
    if (rowInput) rowInput.value = '';
    if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-file-invoice-dollar text-indigo-600"></i><span>إضافة فاتورة دورية جديدة</span>';
    if (btnTextEl) btnTextEl.textContent = 'حفظ الفاتورة';
    if (btnIconEl) btnIconEl.className = 'fa-solid fa-plus';

    if (envEl && envEl.value) onBillEnvelopeChange(envEl.value);
    if (dueEl) dueEl.value = new Date().getDate();
    if (stmtEl) stmtEl.value = '';
    if (amtEl) amtEl.value = '';
    if (noteEl) noteEl.value = 'فاتورة شهرية';
    renderBillBeneficiaryCheckboxes(['العائلة']);
  }

  modal.classList.remove('hidden');
}

function closeRecurringBillModal() {
  const modal = document.getElementById('recurringBillModal');
  if (modal) modal.classList.add('hidden');
}

function onBillEnvelopeChange(envName) {
  if (!envName) return;
  const foundEnv = state.data && state.data.envelopes ? state.data.envelopes.find(e => e.name === envName) : null;
  const accType = (foundEnv && foundEnv.accountType) || ENVELOPE_ACCOUNT_MAP[envName] || 'كاش';
  const select = document.getElementById('billPaymentMethod');
  if (!select) return;
  if (accType === 'كاش') select.value = 'كاش';
  else if (accType.includes('USDT') || accType.includes('$')) select.value = 'حساب USDT';
  else if (accType.includes('أورو') || accType.includes('يورو') || accType.includes('€')) select.value = 'حساب أورو';
  else select.value = 'بريدي موب';
}

function renderBillBeneficiaryCheckboxes(selectedList = []) {
  const container = document.getElementById('billBeneficiariesContainer');
  if (!container) return;
  const selectedSet = new Set(parseBeneficiaries(selectedList));
  const allBens = getAllBeneficiariesList();
  if (allBens.length === 0) {
    container.innerHTML = `<span class="text-[11px] text-slate-400">لا يوجد مستفيدون محمّلون بعد</span>`;
    return;
  }
  container.innerHTML = allBens.map(name => {
    const checked = selectedSet.has(name) ? 'checked' : '';
    return `
      <label class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:border-teal-400 cursor-pointer transition text-[11px] font-bold text-slate-700 select-none has-[:checked]:bg-teal-50 has-[:checked]:border-teal-500 has-[:checked]:text-teal-800">
        <input type="checkbox" class="bill-beneficiary-checkbox accent-teal-600 w-3 h-3 rounded" value="${escapeHtml(name)}" ${checked} />
        <span>${escapeHtml(name)}</span>
      </label>
    `;
  }).join('');
}

async function handleSaveRecurringBill(event) {
  event.preventDefault();
  const rowIndexInput = document.getElementById('billRowIndex')?.value || '';
  const isUpdate = Boolean(rowIndexInput);
  const envelope = String(document.getElementById('billEnvelope')?.value || '').trim();
  const dueDay = Math.max(1, Math.min(31, parseInt(document.getElementById('billDueDay')?.value, 10) || 1));
  const statement = String(document.getElementById('billStatement')?.value || '').trim();
  const amount = Number(document.getElementById('billAmount')?.value) || 0;
  const paymentMethod = String(document.getElementById('billPaymentMethod')?.value || 'كاش').trim();
  const note = String(document.getElementById('billNote')?.value || '').trim();
  const beneficiaries = Array.from(document.querySelectorAll('.bill-beneficiary-checkbox:checked'))
    .map(cb => String(cb.value || '').trim())
    .filter(Boolean);

  if (!envelope || !statement || amount <= 0) {
    showToast('يرجى إدخال الظرف والبيان والمبلغ بشكل صحيح', true);
    return;
  }

  if (!state.data.recurringBills) state.data.recurringBills = [];
  const todayStr = new Date().toISOString().slice(0, 10);
  const maxRow = state.data.recurringBills.reduce((m, b) => Math.max(m, Number(b.rowIndex) || 5), 5);
  const existing = isUpdate ? state.data.recurringBills.find(b => Number(b.rowIndex) === Number(rowIndexInput)) : null;

  const billObj = {
    rowIndex: isUpdate ? Number(rowIndexInput) : maxRow + 1,
    date: existing ? (existing.date || todayStr) : todayStr,
    dueDay,
    envelope,
    statement,
    amount,
    paymentMethod,
    status: existing ? (existing.status || 'قيد الانتظار') : 'قيد الانتظار',
    note,
    beneficiaries
  };

  if (isUpdate) {
    const idx = state.data.recurringBills.findIndex(b => Number(b.rowIndex) === Number(rowIndexInput));
    if (idx !== -1) state.data.recurringBills[idx] = billObj;
  } else {
    state.data.recurringBills.push(billObj);
  }

  saveToLocal();
  closeRecurringBillModal();
  renderRecurringBillsSection();
  showToast(isUpdate ? `✅ تم تعديل فاتورة "${statement}"` : `📄 تمت إضافة فاتورة "${statement}"`);

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: isUpdate ? 'editRecurringBill' : 'addRecurringBill',
      bill: billObj
    });
  }
}

async function handleDeleteRecurringBill(rowIndex) {
  if (!confirm('هل تريد حذف هذه الفاتورة من جدول الفواتير الدورية؟')) return;
  if (!state.data.recurringBills) return;
  state.data.recurringBills = state.data.recurringBills.filter(b => Number(b.rowIndex) !== Number(rowIndex));
  saveToLocal();
  renderRecurringBillsSection();
  showToast('تم حذف الفاتورة الدورية');

  if (state.scriptUrl) {
    await postToGoogleSheet({ action: 'deleteRecurringBill', rowIndex });
  }
}

function openEnvelopeExpenses(envName, event) {
  if (event) event.stopPropagation();
  const filterEnv = document.getElementById('filterEnvelopeSelect');
  if (filterEnv) {
    filterEnv.value = envName;
  }
  const filterBen = document.getElementById('filterBeneficiarySelect');
  if (filterBen) {
    filterBen.value = 'ALL';
  }
  const filterDay = document.getElementById('filterDaySelect');
  if (filterDay) {
    filterDay.value = 'ALL';
  }
  const searchInput = document.getElementById('searchExpenseInput');
  if (searchInput) {
    searchInput.value = '';
  }
  const paySelect = document.getElementById('filterPaymentSelect');
  if (paySelect) {
    paySelect.value = 'ALL';
  }
  switchTab('expenses');
  renderExpensesList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast(`🧾 عرض مصاريف ظرف: ${envName}`);
}

// ربط الدوال العامة بالكائن window لضمان عمل كافة عناصر HTML
window.openEnvelopeExpenses = openEnvelopeExpenses;
window.openBeneficiaryExpenses = openBeneficiaryExpenses;
window.toggleAccountsSection = toggleAccountsSection;
window.toggleExpenseRowActions = toggleExpenseRowActions;
window.openMobileSidebar = openMobileSidebar;
window.closeMobileSidebar = closeMobileSidebar;
window.toggleMobileSidebar = toggleMobileSidebar;
window.cycleToPrevTab = cycleToPrevTab;
window.cycleToNextTab = cycleToNextTab;
window.toggleRecurringBillsSection = toggleRecurringBillsSection;
window.toggleRecurringBillDetails = toggleRecurringBillDetails;
function togglePlanEnvDetails(cid) {
  const details = document.getElementById(`planEnvDetails-${cid}`);
  const chevron = document.getElementById(`planEnvChevron-${cid}`);
  if (!details) return;
  const wasHidden = details.classList.contains('hidden');
  document.querySelectorAll('[id^="planEnvDetails-"]').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('[id^="planEnvChevron-"]').forEach(el => el.classList.remove('rotate-180'));
  if (wasHidden) {
    details.classList.remove('hidden');
    if (chevron) chevron.classList.add('rotate-180');
  }
}
window.togglePlanEnvDetails = togglePlanEnvDetails;
window.handlePayRecurringBill = handlePayRecurringBill;
window.handleToggleRecurringBillStatus = handleToggleRecurringBillStatus;
window.resetRecurringBillsForNewMonth = resetRecurringBillsForNewMonth;
window.openRecurringBillModal = openRecurringBillModal;
window.closeRecurringBillModal = closeRecurringBillModal;
window.onBillEnvelopeChange = onBillEnvelopeChange;
window.handleSaveRecurringBill = handleSaveRecurringBill;
window.handleDeleteRecurringBill = handleDeleteRecurringBill;
window.toggleLoansDebtSummary = toggleLoansDebtSummary;
window.selectLoanEnvelopeFilter = selectLoanEnvelopeFilter;
window.toggleSmartAlertsSection = toggleSmartAlertsSection;
window.handleSmartAlertClick = handleSmartAlertClick;
window.dismissSmartAlert = dismissSmartAlert;
window.restoreDismissedSmartAlerts = restoreDismissedSmartAlerts;
window.setBeneficiaryStatsFilter = setBeneficiaryStatsFilter;
window.openAddAccountModal = openAddAccountModal;
window.closeAddAccountModal = closeAddAccountModal;
window.handleSaveNewAccount = handleSaveNewAccount;
window.handleDeleteAccount = handleDeleteAccount;
window.handleDeleteAccountIncome = handleDeleteAccountIncome;
window.openAccountInflowsListModal = openAccountInflowsListModal;
window.closeAccountInflowsListModal = closeAccountInflowsListModal;
window.openAccountIncomeModal = openAccountIncomeModal;
window.closeAccountIncomeModal = closeAccountIncomeModal;
window.onAccountIncomeAccountChange = onAccountIncomeAccountChange;
window.handleSaveAccountIncome = handleSaveAccountIncome;
window.openTransferModal = openTransferModal;
window.closeTransferModal = closeTransferModal;
window.openTransfersListModal = openTransfersListModal;
window.closeTransfersListModal = closeTransfersListModal;
window.handleSaveTransfer = handleSaveTransfer;
window.onExpenseEnvelopeChange = onExpenseEnvelopeChange;
window.applyRecurringExpenseTemplate = applyRecurringExpenseTemplate;
window.openRecurringExpenseModal = openRecurringExpenseModal;
window.closeRecurringExpenseModal = closeRecurringExpenseModal;
window.onRecurringEnvelopeChange = onRecurringEnvelopeChange;
window.handleSaveRecurringExpense = handleSaveRecurringExpense;
window.handleDeleteRecurringExpense = handleDeleteRecurringExpense;
window.renderRecurringExpensesPage = renderRecurringExpensesPage;
window.toggleRecurringExpenseDetails = toggleRecurringExpenseDetails;
window.quickRecordRecurringExpense = quickRecordRecurringExpense;
window.openExpenseModal = openExpenseModal;
window.closeExpenseModal = closeExpenseModal;
window.handleSaveExpense = handleSaveExpense;
window.openLoanModal = openLoanModal;
window.onLoanModalTypeChange = onLoanModalTypeChange;
window.onLoanFromEnvelopeChange = onLoanFromEnvelopeChange;
window.closeLoanModal = closeLoanModal;
window.handleSaveLoan = handleSaveLoan;
window.handleDeleteLoan = handleDeleteLoan;
window.quickRepayLoan = quickRepayLoan;
window.toggleLoanCardDetails = toggleLoanCardDetails;
window.openSweepModal = openSweepModal;
window.closeSweepModal = closeSweepModal;
window.confirmEnvelopeSweep = confirmEnvelopeSweep;
window.openAddEnvelopeModal = openAddEnvelopeModal;
window.closeAddEnvelopeModal = closeAddEnvelopeModal;
window.onNewEnvelopeGroupChange = onNewEnvelopeGroupChange;
window.updateNewEnvelopePreview = updateNewEnvelopePreview;
window.handleSaveNewEnvelope = handleSaveNewEnvelope;
window.resetToSheetSnapshot = resetToSheetSnapshot;
window.toggleEnvelopeExpand = toggleEnvelopeExpand;
window.toggleCategoryCollapse = toggleCategoryCollapse;
window.cycleEnvelopeCategoryFilter = cycleEnvelopeCategoryFilter;
window.cycleLoanTypeFilter = cycleLoanTypeFilter;
window.onLoanTypeFilterChange = onLoanTypeFilterChange;
window.onLoanStatusFilterChange = onLoanStatusFilterChange;
window.resetLoansFilters = resetLoansFilters;
window.handleFloatingAddClick = handleFloatingAddClick;
window.updateFloatingButtonsVisibility = updateFloatingButtonsVisibility;

// ==================== صفحة وإدارة الأهداف المالية (ورقة الأهداف) ====================
const ARABIC_MONTH_NAMES_GOAL = [
  'جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان',
  'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

function formatGoalDurationMonths(totalMonths) {
  const m = Math.max(0, Math.ceil(Number(totalMonths) || 0));
  if (m === 0) return 'الآن';
  const years = Math.floor(m / 12);
  const remMonths = m % 12;

  const formatYears = (y) => {
    if (y === 1) return 'سنة واحدة';
    if (y === 2) return 'سنتان';
    if (y >= 3 && y <= 10) return `${y} سنوات`;
    return `${y} سنة`;
  };

  const formatMonths = (mo) => {
    if (mo === 1) return 'شهر واحد';
    if (mo === 2) return 'شهران';
    if (mo >= 3 && mo <= 10) return `${mo} أشهر`;
    return `${mo} شهراً`;
  };

  if (years > 0 && remMonths > 0) {
    return `${formatYears(years)} و ${formatMonths(remMonths)}`;
  }
  if (years > 0) {
    return formatYears(years);
  }
  return formatMonths(remMonths);
}

function getGoalEstimatedCompletionDate(monthsToAdd) {
  const m = Math.max(0, Math.ceil(Number(monthsToAdd) || 0));
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + m, 1);
  return `${ARABIC_MONTH_NAMES_GOAL[target.getMonth()]} ${target.getFullYear()}`;
}

function setGoalStatusFilter(filterKey) {
  state.goalStatusFilter = filterKey || 'ALL';
  const btnMap = {
    'ALL': { id: 'goalFilter-ALL', active: 'px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 text-white transition', inactive: 'px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition' },
    'لم يتم الشراء': { id: 'goalFilter-PENDING', active: 'px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-600 text-white transition', inactive: 'px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 transition' },
    'تم الشراء': { id: 'goalFilter-DONE', active: 'px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white transition', inactive: 'px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition' }
  };
  Object.keys(btnMap).forEach(k => {
    const el = document.getElementById(btnMap[k].id);
    if (el) el.className = (state.goalStatusFilter === k) ? btnMap[k].active : btnMap[k].inactive;
  });
  renderGoalsPage();
}

function renderGoalBeneficiaryCheckboxes(selectedList = []) {
  const container = document.getElementById('goalBeneficiariesContainer');
  if (!container) return;
  const selectedSet = new Set(parseBeneficiaries(selectedList));
  const allBens = getAllBeneficiariesList();
  container.innerHTML = allBens.map(name => {
    const checked = selectedSet.has(name) ? 'checked' : '';
    return `
      <label class="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:border-emerald-400 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer select-none transition">
        <input type="checkbox" name="goalBeneficiaryCheck" value="${escapeHtml(name)}" ${checked}
          class="rounded text-emerald-600 focus:ring-emerald-500" />
        <span>${escapeHtml(name)}</span>
      </label>
    `;
  }).join('');
}

function renderGoalsPage() {
  const container = document.getElementById('goalsListContainer');
  if (!container) return;

  const goals = (state.data && Array.isArray(state.data.goals)) ? state.data.goals : [];
  const envelopes = (state.data && Array.isArray(state.data.envelopes)) ? state.data.envelopes : [];
  const envMap = {};
  envelopes.forEach(e => {
    envMap[String(e.name || '').trim()] = e;
  });

  // حساب مؤشرات KPI العامة لجميع الأهداف
  const totalCount = goals.length;
  const doneCount = goals.filter(g => g.status === 'تم الشراء').length;
  const pendingCount = totalCount - doneCount;
  const totalTargetVal = goals.reduce((s, g) => s + (Number(g.targetPrice) || 0), 0);

  let totalPendingRemaining = 0;
  let totalProgressSum = 0;
  const uniqueGoalEnvs = new Set();

  const enrichedGoals = goals.map(g => {
    const envName = String(g.envelope || '').trim();
    const env = envMap[envName] || null;
    const envBalance = env ? (Number(env.netBalance) || 0) : 0;
    const usableBalance = Math.max(0, envBalance);
    const monthlyRate = env
      ? (Number(env.totalMonthlyAllocated) || ((Number(env.salaryRef) || 0) + (Number(env.bonusMonthlyRef) || 0)))
      : 0;
    const targetPrice = Math.max(0, Number(g.targetPrice) || 0);
    const isDone = g.status === 'تم الشراء';
    const remaining = isDone ? 0 : Math.max(0, targetPrice - usableBalance);
    const rawPct = isDone
      ? 100
      : (targetPrice > 0 ? Math.min(100, (usableBalance / targetPrice) * 100) : 0);
    const pctLabel = rawPct > 0 && rawPct < 1 ? `${rawPct.toFixed(1)}%` : `${Math.round(rawPct)}%`;
    const isReady = !isDone && targetPrice > 0 && usableBalance >= targetPrice;
    const monthsRemaining = (!isDone && remaining > 0 && monthlyRate > 0)
      ? Math.ceil(remaining / monthlyRate)
      : 0;

    if (!isDone) totalPendingRemaining += remaining;
    totalProgressSum += rawPct;
    if (envName) uniqueGoalEnvs.add(envName);

    return {
      ...g,
      env,
      envBalance,
      usableBalance,
      monthlyRate,
      targetPrice,
      isDone,
      isReady,
      remaining,
      rawPct,
      pctLabel,
      monthsRemaining
    };
  });

  // مجموع المتوفر في الأظرفة المرتبطة بالأهداف (بدون تكرار نفس الظرف)
  let totalAvailableInGoalEnvs = 0;
  uniqueGoalEnvs.forEach(name => {
    const e = envMap[name];
    if (e) totalAvailableInGoalEnvs += Math.max(0, Number(e.netBalance) || 0);
  });

  const avgProgress = totalCount > 0 ? Math.round(totalProgressSum / totalCount) : 0;

  const kpiCount = document.getElementById('goalsKpiCount');
  const kpiCountSub = document.getElementById('goalsKpiCountSub');
  const kpiTotalTarget = document.getElementById('goalsKpiTotalTarget');
  const kpiRemaining = document.getElementById('goalsKpiRemaining');
  const kpiAvailable = document.getElementById('goalsKpiAvailable');
  const kpiProgress = document.getElementById('goalsKpiProgress');
  const kpiProgressBar = document.getElementById('goalsKpiProgressBar');

  if (kpiCount) kpiCount.textContent = totalCount;
  if (kpiCountSub) kpiCountSub.textContent = `${totalCount} هدف (${pendingCount} قيد الجمع • ${doneCount} منجز) — انقر لعرض التفاصيل`;

  // تطبيق الفلتر حسب الحالة
  const activeFilter = state.goalStatusFilter || 'ALL';
  const filtered = activeFilter === 'ALL'
    ? enrichedGoals
    : enrichedGoals.filter(g => g.status === activeFilter);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center space-y-2.5">
        <div class="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto text-xl">
          <i class="fa-solid fa-bullseye"></i>
        </div>
        <h3 class="text-sm font-extrabold text-slate-700">لا توجد أهداف مطابقة حالياً</h3>
        <p class="text-xs text-slate-500">أضف هدفاً مالياً جديداً واربطه بالظرف المخصص له.</p>
        <button type="button" onclick="openGoalModal()"
          class="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-2xs transition">
          <i class="fa-solid fa-plus"></i>
          <span>إضافة هدف جديد</span>
        </button>
      </div>
    `;
    return;
  }

  // ترتيب: الأهداف قيد الجمع أولاً (الأقرب للإنجاز أولاً)، ثم الأهداف المنجزة
  const sorted = [...filtered].sort((a, b) => {
    if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
    return b.rawPct - a.rawPct;
  });

  if (!state.expandedGoals) state.expandedGoals = new Set();

  container.innerHTML = sorted.map(g => {
    const isExpanded = state.expandedGoals.has(Number(g.rowIndex));
    const barColor = g.isDone
      ? 'bg-emerald-500'
      : g.isReady
        ? 'bg-teal-500'
        : g.rawPct >= 60
          ? 'bg-emerald-500'
          : g.rawPct >= 25
            ? 'bg-gradient-to-l from-indigo-500 to-blue-500'
            : 'bg-gradient-to-l from-amber-500 to-orange-500';

    const priceBadgeClass = g.isDone
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : g.isReady
        ? 'text-teal-700 bg-teal-50 border-teal-200'
        : 'text-indigo-950 bg-indigo-50 border-indigo-200';

    let etaHtml = '';
    if (g.isDone) {
      etaHtml = `
        <div class="bg-emerald-50 border border-emerald-200/70 rounded-xl px-3 py-2 flex items-center gap-2 text-xs text-emerald-800 font-bold">
          <i class="fa-solid fa-circle-check text-emerald-600 shrink-0"></i>
          <span>تم تحقيق وشراء هذا الهدف بنجاح 🎉</span>
        </div>
      `;
    } else if (g.isReady) {
      etaHtml = `
        <div class="bg-teal-50 border border-teal-200/70 rounded-xl px-3 py-2 flex items-center gap-2 text-xs text-teal-800 font-bold">
          <i class="fa-solid fa-champagne-glasses text-teal-600 shrink-0"></i>
          <span>رصيد الظرف يغطي قيمة الهدف بالكامل — جاهز للشراء الآن!</span>
        </div>
      `;
    } else if (g.monthlyRate > 0) {
      const durationStr = formatGoalDurationMonths(g.monthsRemaining);
      const estDateStr = getGoalEstimatedCompletionDate(g.monthsRemaining);
      etaHtml = `
        <div class="bg-indigo-50/75 border border-indigo-200/70 rounded-xl px-3 py-2 space-y-1">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-xs font-extrabold text-indigo-900 flex items-center gap-1.5">
              <i class="fa-solid fa-hourglass-half text-indigo-600"></i>
              <span>المدة المتبقية: ${durationStr}</span>
            </span>
            <span class="text-[10px] font-bold bg-white/90 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-lg">
              ${g.monthsRemaining} ${g.monthsRemaining === 1 ? 'شهر' : (g.monthsRemaining === 2 ? 'شهران' : (g.monthsRemaining <= 10 ? 'أشهر' : 'شهراً'))}
            </span>
          </div>
          <div class="flex items-center justify-between gap-2 flex-wrap text-[11px] text-indigo-700/90 font-semibold">
            <span>التوفير الشهري للظرف: <b>${formatDZD(g.monthlyRate)}/شهر</b></span>
            <span>المتوقع: <b>${estDateStr}</b></span>
          </div>
        </div>
      `;
    } else {
      etaHtml = `
        <div class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] text-slate-600 font-semibold">
          <i class="fa-solid fa-circle-info text-slate-400 shrink-0"></i>
          <span>لا يوجد مخصص شهري مسجل لظرف "${escapeHtml(g.envelope || 'غير محدد')}" لحساب مدة الجمع</span>
        </div>
      `;
    }

    const benBadges = parseBeneficiaries(g.beneficiaries).map(b =>
      `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200/70"><i class="fa-solid fa-user text-[9px] ml-1"></i>${escapeHtml(b)}</span>`
    ).join('');

    const expandedHtml = isExpanded ? `
      <div class="pt-2.5 mt-2 border-t border-slate-100 space-y-2.5" onclick="event.stopPropagation()">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80">
            <i class="fa-solid fa-envelope-open text-emerald-600 text-[9px] ml-1"></i>الظرف: ${escapeHtml(g.envelope || 'غير محدد')}
          </span>
          ${benBadges}
        </div>

        <div class="grid grid-cols-3 gap-1.5 text-center text-[11px] bg-slate-50 rounded-xl p-2 border border-slate-100">
          <div>
            <span class="text-slate-400 block text-[10px]">في الظرف حالياً</span>
            <b class="text-emerald-700">${formatDZD(g.envBalance)}</b>
          </div>
          <div>
            <span class="text-slate-400 block text-[10px]">سعر الهدف</span>
            <b class="text-slate-800">${formatDZD(g.targetPrice)}</b>
          </div>
          <div>
            <span class="text-slate-400 block text-[10px]">المتبقي</span>
            <b class="text-rose-600">${formatDZD(g.remaining)}</b>
          </div>
        </div>

        ${etaHtml}

        ${g.note ? `<p class="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100"><i class="fa-regular fa-note-sticky ml-1 text-slate-400"></i>${escapeHtml(g.note)}</p>` : ''}

        <div class="flex items-center justify-between gap-2 pt-1">
          <button type="button" onclick="handleToggleGoalStatus(${g.rowIndex})"
            class="flex-1 ${g.isDone ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-emerald-600 hover:bg-emerald-500 text-white'} text-xs font-bold py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition active:scale-95">
            <i class="fa-solid ${g.isDone ? 'fa-rotate-left' : 'fa-check'}"></i>
            <span>${g.isDone ? 'إرجاع لقيد الجمع' : 'تحديد كـ تم الشراء'}</span>
          </button>
          <button type="button" onclick="openGoalModal(${g.rowIndex})"
            class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 flex items-center justify-center transition"
            title="تعديل الهدف">
            <i class="fa-solid fa-pen text-xs"></i>
          </button>
          <button type="button" onclick="handleDeleteGoal(${g.rowIndex})"
            class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center transition"
            title="حذف الهدف">
            <i class="fa-solid fa-trash text-xs"></i>
          </button>
        </div>
      </div>
    ` : '';

    return `
      <div onclick="toggleGoalExpand(${g.rowIndex}, event)"
        class="p-3 sm:px-4 sm:py-3 hover:bg-slate-50/70 cursor-pointer transition select-none space-y-2 ${g.isDone ? 'bg-emerald-50/25' : ''}">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-start gap-2 min-w-0 flex-1">
            <span class="text-sm shrink-0 leading-snug">${g.isDone ? '✅' : '🎯'}</span>
            <h3 class="font-bold text-slate-900 text-sm sm:text-base leading-snug break-words">${escapeHtml(g.name)}</h3>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="text-xs sm:text-sm font-extrabold ${priceBadgeClass} px-2.5 py-0.5 rounded-lg border whitespace-nowrap">
              ${formatDZD(g.targetPrice)}
            </span>
            <i class="fa-solid fa-chevron-down text-slate-400 text-[10px] transition-transform duration-200 ${isExpanded ? 'rotate-180 text-emerald-600' : ''}"></i>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <div class="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
            <div class="${barColor} h-full rounded-full transition-all duration-300" style="width: ${Math.max(g.rawPct > 0 ? 2 : 0, Math.min(100, g.rawPct))}%"></div>
          </div>
          <span class="text-[11px] font-bold ${g.isDone || g.isReady ? 'text-emerald-700' : 'text-slate-600'} shrink-0 min-w-[32px] text-left">${g.pctLabel}</span>
        </div>

        ${expandedHtml}
      </div>
    `;
  }).join('');
}

function toggleGoalExpand(rowIndex, event) {
  if (event) event.stopPropagation();
  if (!state.expandedGoals) state.expandedGoals = new Set();
  const key = Number(rowIndex);
  if (state.expandedGoals.has(key)) {
    state.expandedGoals.delete(key);
  } else {
    state.expandedGoals.add(key);
  }
  renderGoalsPage();
}

function openGoalModal(rowIndex = null) {
  const modal = document.getElementById('goalModal');
  if (!modal) return;
  populateEnvelopeSelects();

  const titleEl = document.getElementById('goalModalTitle');
  const rowEl = document.getElementById('goalRowIndex');
  const nameEl = document.getElementById('goalName');
  const envEl = document.getElementById('goalEnvelope');
  const priceEl = document.getElementById('goalTargetPrice');
  const statusEl = document.getElementById('goalStatus');
  const noteEl = document.getElementById('goalNote');

  const goals = (state.data && Array.isArray(state.data.goals)) ? state.data.goals : [];
  const existing = rowIndex ? goals.find(g => Number(g.rowIndex) === Number(rowIndex)) : null;

  if (existing) {
    if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-pen-to-square text-blue-500"></i><span>تعديل الهدف المالي</span>';
    if (rowEl) rowEl.value = existing.rowIndex;
    if (nameEl) nameEl.value = existing.name || '';
    if (envEl && existing.envelope) envEl.value = existing.envelope;
    if (priceEl) priceEl.value = existing.targetPrice || '';
    if (statusEl) statusEl.value = existing.status === 'تم الشراء' ? 'تم الشراء' : 'لم يتم الشراء';
    if (noteEl) noteEl.value = existing.note || '';
    renderGoalBeneficiaryCheckboxes(existing.beneficiaries || '');
  } else {
    if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-bullseye text-rose-500"></i><span>إضافة هدف مالي جديد</span>';
    if (rowEl) rowEl.value = '';
    if (nameEl) nameEl.value = '';
    if (priceEl) priceEl.value = '';
    if (statusEl) statusEl.value = 'لم يتم الشراء';
    if (noteEl) noteEl.value = '';
    renderGoalBeneficiaryCheckboxes(['العائلة']);
  }

  modal.classList.remove('hidden');
}

function closeGoalModal() {
  const modal = document.getElementById('goalModal');
  if (modal) modal.classList.add('hidden');
}

async function handleSaveGoal(event) {
  event.preventDefault();
  const rowIndexVal = document.getElementById('goalRowIndex')?.value;
  const rowIndex = rowIndexVal ? Number(rowIndexVal) : null;
  const name = (document.getElementById('goalName')?.value || '').trim();
  const envelope = (document.getElementById('goalEnvelope')?.value || '').trim();
  const targetPrice = Number(document.getElementById('goalTargetPrice')?.value) || 0;
  const status = document.getElementById('goalStatus')?.value === 'تم الشراء' ? 'تم الشراء' : 'لم يتم الشراء';
  const note = (document.getElementById('goalNote')?.value || '').trim();

  const checkedBens = Array.from(document.querySelectorAll('input[name="goalBeneficiaryCheck"]:checked'))
    .map(cb => cb.value)
    .filter(Boolean);
  const beneficiaries = checkedBens.join(', ');

  if (!name) {
    showToast('يرجى إدخال اسم الهدف', true);
    return;
  }
  if (targetPrice <= 0) {
    showToast('يرجى إدخال سعر مستهدف صحيح', true);
    return;
  }

  const goalObj = { name, envelope, targetPrice, beneficiaries, status, note };
  if (!state.data.goals) state.data.goals = [];

  if (rowIndex) {
    const idx = state.data.goals.findIndex(g => Number(g.rowIndex) === rowIndex);
    if (idx !== -1) {
      state.data.goals[idx] = { rowIndex, ...goalObj };
    }
  } else {
    const nextRow = state.data.goals.reduce((m, g) => Math.max(m, Number(g.rowIndex) || 7), 7) + 1;
    state.data.goals.push({ rowIndex: nextRow, ...goalObj });
  }

  saveToLocal();
  closeGoalModal();
  renderGoalsPage();
  showToast(rowIndex ? '✅ تم تعديل الهدف بنجاح' : '🎯 تمت إضافة الهدف الجديد بنجاح');

  if (state.scriptUrl) {
    await postToGoogleSheet(rowIndex
      ? { action: 'editGoal', rowIndex, goal: goalObj }
      : { action: 'addGoal', goal: goalObj }
    );
  }
}

async function handleToggleGoalStatus(rowIndex) {
  const goals = (state.data && Array.isArray(state.data.goals)) ? state.data.goals : [];
  const target = goals.find(g => Number(g.rowIndex) === Number(rowIndex));
  if (!target) return;

  const newStatus = target.status === 'تم الشراء' ? 'لم يتم الشراء' : 'تم الشراء';
  target.status = newStatus;
  saveToLocal();
  renderGoalsPage();
  showToast(newStatus === 'تم الشراء' ? '🎉 مبارك! تم تحديث الهدف إلى "تم الشراء"' : '⏳ تم إرجاع الهدف إلى "قيد الجمع"');

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'toggleGoalStatus',
      rowIndex: Number(rowIndex),
      status: newStatus
    });
  }
}

async function handleDeleteGoal(rowIndex) {
  const goals = (state.data && Array.isArray(state.data.goals)) ? state.data.goals : [];
  const target = goals.find(g => Number(g.rowIndex) === Number(rowIndex));
  if (!target) return;
  if (!confirm(`هل تريد حذف الهدف "${target.name}"؟`)) return;

  state.data.goals = goals.filter(g => Number(g.rowIndex) !== Number(rowIndex));
  saveToLocal();
  renderGoalsPage();
  showToast('🗑️ تم حذف الهدف');

  if (state.scriptUrl) {
    await postToGoogleSheet({
      action: 'deleteGoal',
      rowIndex: Number(rowIndex)
    });
  }
}

window.renderGoalsPage = renderGoalsPage;
window.toggleGoalExpand = toggleGoalExpand;
window.setGoalStatusFilter = setGoalStatusFilter;
window.openGoalModal = openGoalModal;
window.closeGoalModal = closeGoalModal;
window.handleSaveGoal = handleSaveGoal;
window.handleToggleGoalStatus = handleToggleGoalStatus;
window.handleDeleteGoal = handleDeleteGoal;
