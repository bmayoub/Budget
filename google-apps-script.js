/**
 * كود Google Apps Script المخصص لملف "ميزانية العائلة"
 * مطابق 100% لهيكل الصفحات ومعادلاتها دون أي تغيير على تصميم الملف:
 * 1. الأظرفة الموحدة (الورقة1 سابقاً - المرجع الأساسي الموحد للأظرفة والرواتب والحسابات)
 * 2. تغذية الأظرفة (قراءة الأرصدة والتغذيات وتوزيع الحصص)
 * 3. المصاريف اليومية (إضافة / تعديل / حذف مع الحفاظ على الرصيد)
 * 4. استلاف الأظرفة (إضافة سلفة أو تحويل / تسديد / مسح مع حماية المعادلات)
 * 5. إدارة الحسابات (أرصدة الحسابات الأربعة: CCP، كاش، أورو، USDT وسجل الدخل)
 * 6. التحويلات المالية (سجل التحويل والصرف بين الحسابات وسحب السيولة والرسوم)
 */

const SHEET_NAMES = {
  OVERVIEW: 'الأظرفة الموحدة',
  OVERVIEW_FALLBACK: 'الورقة1',
  EXPENSES: 'المصاريف اليومية',
  LOANS: 'استلاف الأظرفة',
  FEEDING: 'تغذية الأظرفة',
  ACCOUNTS: 'إدارة الحسابات',
  DEPOSITS: 'سجل الإيداعات',
  TRANSFERS: 'التحويلات المالية',
  BENEFICIARIES: 'تقرير المستفيدين',
  BENEFICIARIES_FALLBACK: 'المستفيدين',
  RECURRING_EXPENSES: 'المصاريف الدورية',
  RECURRING_BILLS: 'الفواتير الدورية',
  GOALS: 'الأهداف'
};

// البحث المرن عن ورقة الأهداف المالية
function getGoalsSheet(ss) {
  return ss.getSheetByName(SHEET_NAMES.GOALS)
    || ss.getSheets().find(s => String(s.getName() || '').includes('أهداف') || String(s.getName() || '').includes('الأهداف'))
    || null;
}

// البحث المرن عن ورقة سجل الإيداعات
function getDepositsSheet(ss) {
  return ss.getSheetByName(SHEET_NAMES.DEPOSITS)
    || ss.getSheets().find(s => String(s.getName() || '').includes('إيداع'))
    || null;
}

// استنتاج مفتاح وأيقونة الحساب بشكل ديناميكي
function inferAccountMeta(name, type, currency, rowIndex) {
  const n = String(name || '').toLowerCase();
  const t = String(type || '').toLowerCase();
  const c = String(currency || '').toLowerCase();

  if (n.includes('ccp') || n.includes('بريد') || t.includes('بريد')) {
    return { key: 'ccp', icon: 'fa-building-columns' };
  }
  if (n.includes('كاش') || n.includes('نقد') || t.includes('نقد')) {
    return { key: 'cash', icon: 'fa-money-bill-wave' };
  }
  if (n.includes('أورو') || n.includes('اورو') || n.includes('euro') || c.includes('€') || c.includes('eur')) {
    return { key: 'euro', icon: 'fa-euro-sign' };
  }
  if (n.includes('usdt') || n.includes('دولار') || c.includes('$') || c.includes('usd')) {
    return { key: 'usdt', icon: 'fa-coins' };
  }
  if (n.includes('بنك') || t.includes('بنك')) {
    return { key: 'acc_' + rowIndex, icon: 'fa-landmark' };
  }
  if (t.includes('رقم') || t.includes('إلكترون') || t.includes('الكترون')) {
    return { key: 'acc_' + rowIndex, icon: 'fa-credit-card' };
  }
  return { key: 'acc_' + rowIndex, icon: 'fa-wallet' };
}

// البحث المرن عن ورقة المصاريف الدورية (دون الخلط مع ورقة الفواتير الدورية)
function getRecurringExpensesSheet(ss) {
  return ss.getSheetByName(SHEET_NAMES.RECURRING_EXPENSES)
    || ss.getSheets().find(s => {
      const n = String(s.getName() || '');
      if (n.includes('فواتير') || n.includes('الفواتير')) return false;
      return n.includes('الدورية') || n.includes('المتكررة');
    })
    || null;
}

// البحث المرن عن ورقة الفواتير الدورية
function getRecurringBillsSheet(ss) {
  return ss.getSheetByName(SHEET_NAMES.RECURRING_BILLS)
    || ss.getSheets().find(s => {
      const n = String(s.getName() || '');
      return (n.includes('فواتير') || n.includes('الفواتير')) && (n.includes('الدورية') || n.includes('الشهرية'));
    })
    || null;
}

// البحث المرن عن ورقة المستفيدين / تقرير المستفيدين
function getBeneficiariesSheet(ss) {
  return ss.getSheetByName(SHEET_NAMES.BENEFICIARIES)
    || ss.getSheetByName(SHEET_NAMES.BENEFICIARIES_FALLBACK)
    || ss.getSheetByName('المستفيدون')
    || ss.getSheets().find(s => String(s.getName() || '').includes('مستفيد'))
    || null;
}

// اكتشاف عمود "المستفيد" في شيت المصاريف اليومية (أو استخدام العمود G افتراضياً)
function getExpenseBeneficiaryColIndex(expSheet) {
  if (!expSheet) return 7;
  const lastCol = Math.max(7, expSheet.getLastColumn());
  const headers = expSheet.getRange(1, 1, 1, lastCol).getValues()[0];
  for (let c = 0; c < headers.length; c++) {
    const h = String(headers[c] || '').trim();
    if (h.includes('مستفيد') || h.toLowerCase().includes('beneficiar')) {
      return c + 1; // 1-based column index
    }
  }
  return 7; // العمود G افتراضياً
}

function normalizeBeneficiariesText(val) {
  if (Array.isArray(val)) {
    return val.map(v => String(v || '').trim()).filter(Boolean).join(', ');
  }
  const str = String(val || '').trim();
  if (!str || str === '0') return '';
  return str.split(/[،,]+/).map(v => v.trim()).filter(Boolean).join(', ');
}

// تحويل أي قيمة رقمية أو نص يحتوي على "دج" أو "€" أو "$" وفواصل إلى رقم صافي
function parseNum(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const cleaned = String(val)
    .replace(/[^\d.-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

// تنسيق التاريخ إلى yyyy-MM-dd
function formatDateVal(val, tz) {
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  return String(val).trim();
}

// قراءة كافة بيانات الملف من كافة الصفحات
function readAllBudgetData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tz = ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'GMT+1';

  const overviewSheet = ss.getSheetByName(SHEET_NAMES.OVERVIEW) || ss.getSheetByName(SHEET_NAMES.OVERVIEW_FALLBACK);
  const expSheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
  const loanSheet = ss.getSheetByName(SHEET_NAMES.LOANS);
  const feedSheet = ss.getSheetByName(SHEET_NAMES.FEEDING);
  const accountsSheet = ss.getSheetByName(SHEET_NAMES.ACCOUNTS);
  const transfersSheet = ss.getSheetByName(SHEET_NAMES.TRANSFERS);

  // 1. قراءة شيت "الأظرفة الموحدة" (المرجع الأساسي المحدث)
  const overview = {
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
    totalEnvelopesText: '23 ظرفاً',
    envelopesConfig: {},
    savingsGoals: {}
  };

  if (overviewSheet) {
    const ovVals = overviewSheet.getDataRange().getValues();
    if (ovVals.length >= 2) {
      overview.monthlySalary = parseNum(ovVals[1][1]) || 104200; // B2
      const quarterlyBonus = parseNum(ovVals[1][3]) || 52350;     // D2
      overview.quarterlyBonusTotal = quarterlyBonus;
      overview.quarterlyBonusMonthlyAvg = Math.round(quarterlyBonus / 3);
      overview.weightedMonthlyAvg = parseNum(ovVals[1][5]) || (overview.monthlySalary + overview.quarterlyBonusMonthlyAvg); // F2
      overview.totalEnvelopesText = String(ovVals[1][7] || '23 ظرفاً').trim(); // H2
    }

    // ملخص الفئات من الأعمدة L..N (الصفوف 7..10 -> index 6..9)
    if (ovVals.length >= 10) {
      overview.essentialsTotal = parseNum(ovVals[6][12]) || 72150; // M7
      overview.luxuriesTotal = parseNum(ovVals[7][12]) || 25000;   // M8
      overview.savingsTotal = parseNum(ovVals[8][12]) || 24500;    // M9
      overview.contingencyTotal = parseNum(ovVals[9][12]) || 0;    // M10
    }

    // قراءة ملخص نوع الحساب (السيولة) بدقة بالبحث في العمود L
    for (let r = 0; r < ovVals.length; r++) {
      const lbl = String(ovVals[r][11] || '').trim(); // العمود L
      if (lbl === 'كاش') {
        overview.cashTotal = parseNum(ovVals[r][12]) || 69150; // العمود M
      } else if (lbl === 'حساب جاري' || lbl.includes('جاري')) {
        overview.currentAccountTotal = parseNum(ovVals[r][12]) || 52500; // العمود M
      }
    }

    // قراءة جدول الأظرفة الموحدة بدءاً من الصف 7 (index 6)
    // الأعمدة: B (فئة)، C (اسم الظرف)، D (نوع الظرف)، E (نوع الحساب)، F (مخصص راتب)، G (مردودية شهري)، H (موزون)، J (دورة التجميع)
    for (let r = 6; r < ovVals.length; r++) {
      const row = ovVals[r];
      const envName = String(row[2] || '').trim(); // العمود C
      if (!envName || envName === 'المجموع الإجمالي' || envName === 'اسم الظرف') continue;

      const rawCat = String(row[1] || '').trim(); // العمود B
      const cleanCategory = rawCat.includes('استثمار') ? 'استثمار وادخار'
        : rawCat.includes('احتياطي') ? 'احتياطي وتدوير'
          : rawCat.includes('كماليات') ? 'كماليات'
            : 'أساسيات';
      const envType = String(row[3] || '').trim();  // العمود D (صرف دوري / إدخار وتراكم)
      const accType = String(row[4] || '').trim();  // العمود E (كاش / حساب جاري / إلخ)
      const salRef = parseNum(row[5]);              // العمود F
      const bonusRefMonthly = parseNum(row[6]);     // G
      const weightedMonthly = parseNum(row[7]);     // H
      const rawMonths = row[9]; // العمود J (دورة التجميع)
      const parsedMonths = (rawMonths !== '' && rawMonths !== null && !isNaN(Number(rawMonths))) ? Number(rawMonths) : 0;
      const accMonths = Math.max(0, parsedMonths);

      // الأظرفة التي أشهر تراكمها 0 هي أظرفة صرف دوري وليس لها هدف
      const isSpending = accMonths === 0 || envType.includes('صرف');
      const groupName = isSpending ? 'الصرف الدوري' : 'الإدخار والتراكم';

      overview.envelopesConfig[envName] = {
        name: envName,
        majorCategory: cleanCategory,
        originalCategory: rawCat,
        group: groupName,
        accountType: accType || 'كاش',
        salaryRef: salRef,
        bonusMonthlyRef: bonusRefMonthly,
        totalMonthlyAllocated: weightedMonthly || (salRef + bonusRefMonthly),
        accumulationMonths: accMonths
      };

      if (accMonths > 0) {
        overview.savingsGoals[envName] = accMonths;
      }
    }
  }

  // 2. قراءة شيت "إدارة الحسابات" (جدول الحسابات الديناميكي بدءاً من الصف 5: B..I)
  const accountsList = [];
  const accounts = {};

  if (accountsSheet) {
    const accVals = accountsSheet.getDataRange().getValues();
    for (let r = 4; r < accVals.length; r++) {
      const row = accVals[r];
      const name = String(row[1] || '').trim(); // B: اسم الحساب
      if (!name || name === 'اسم الحساب' || name.includes('المجموع')) continue;

      const type = String(row[2] || '').trim();          // C: النوع
      const currency = String(row[3] || 'دج').trim();    // D: العملة
      const openingBalance = parseNum(row[4]);           // E: الرصيد الافتتاحي
      const paymentMethod = String(row[5] || '').trim(); // F: طريقة الدفع المرتبطة
      const totalIn = parseNum(row[6]);                  // G: إجمالي الوارد
      const totalOut = parseNum(row[7]);                 // H: إجمالي المنصرف
      const balance = parseNum(row[8]);                  // I: الرصيد الحالي

      const meta = inferAccountMeta(name, type, currency, r + 1);
      const uniqueKey = accounts[meta.key] ? ('acc_' + (r + 1)) : meta.key;

      const accObj = {
        rowIndex: r + 1,
        key: uniqueKey,
        name: name,
        fullName: type ? `${name} (${type})` : name,
        type: type || 'حساب مالي',
        currency: currency || 'دج',
        openingBalance: openingBalance,
        paymentMethod: paymentMethod || name,
        totalIn: totalIn,
        totalOut: totalOut,
        balance: balance,
        icon: meta.icon
      };

      accountsList.push(accObj);
      accounts[uniqueKey] = accObj;
    }
  }

  // قراءة شيت "سجل الإيداعات" (بدءاً من الصف 8: B..H)
  const accountInflows = [];
  const depositsSheet = getDepositsSheet(ss);
  if (depositsSheet) {
    const depVals = depositsSheet.getDataRange().getValues();
    for (let r = 7; r < depVals.length; r++) {
      const row = depVals[r];
      const dateVal = formatDateVal(row[1], tz);         // B: التاريخ
      const statement = String(row[2] || '').trim();     // C: مصدر الدخل / البيان
      const amount = parseNum(row[5]);                   // F: المبلغ المودع
      if (!statement && !amount) continue;

      accountInflows.push({
        rowIndex: r + 1,
        date: dateVal,
        statement: statement,
        incomeType: String(row[3] || '').trim(),         // D: نوع الدخل
        toAccount: String(row[4] || '').trim(),          // E: الحساب المستلم
        amount: amount,
        currency: String(row[6] || 'دج').trim(),         // G: العملة
        note: String(row[7] || '').trim()                // H: ملاحظات
      });
    }
  }

  // 3. قراءة شيت "التحويلات المالية" (سجل التحويلات والصرف بين الحسابات)
  const transfers = [];
  if (transfersSheet) {
    const trVals = transfersSheet.getDataRange().getValues();
    for (let r = 3; r < trVals.length; r++) {
      const row = trVals[r];
      const dateVal = formatDateVal(row[1], tz);
      const fromAcc = String(row[2] || '').trim();
      const toAcc = String(row[3] || '').trim();
      const amount = parseNum(row[4]);
      if (!fromAcc && !amount) continue;

      transfers.push({
        rowIndex: r + 1,
        date: dateVal,
        fromAccount: fromAcc,
        toAccount: toAcc,
        amount: amount,
        fromCurrency: String(row[5] || 'دج').trim(),
        exchangeRate: parseNum(row[6]) || 1,
        fee: parseNum(row[7]) || 0,
        netReceived: parseNum(row[8]) || (amount - (parseNum(row[7]) || 0)),
        toCurrency: String(row[9] || 'دج').trim(),
        note: String(row[10] || '').trim()
      });
    }
  }

  // 4. قراءة "تغذية الأظرفة" (الأظرفة الـ 23 + المرجع + التغذية السنوية + صافي الرصيد + دورات الأشهر)
  const envelopes = [];
  const feedingCycles = [];
  let annualSummary = {};

  if (feedSheet) {
    const feedVals = feedSheet.getDataRange().getValues();
    const groupRow = feedVals[5] || [];      // الصف 6: مجموعات الأظرفة
    const headerRow = feedVals[6] || [];     // الصف 7: أسماء الأظرفة من H7 إلى AD7 (index 7..29)
    const salaryRefRow = feedVals[7] || [];  // الصف 8: الحصة المخصصة (راتب شهري)
    const bonusRefRow = feedVals[8] || [];   // الصف 9: الحصة المخصصة (منحة المردودية)
    const annualFedRow = feedVals[9] || [];  // الصف 10: إجمالي التغذية السنوية
    const netBalanceRow = feedVals[10] || []; // الصف 11: صافي رصيد كل ظرف

    annualSummary = {
      year: feedVals[2] ? feedVals[2][2] : 2026,
      totalAnnualIncome: feedVals[2] ? parseNum(feedVals[2][5]) : 0,
      totalAnnualDistributed: feedVals[2] ? parseNum(feedVals[2][6]) : 0,
      totalAnnualRemaining: feedVals[2] ? parseNum(feedVals[2][7]) : 0,
      budgetStatus: feedVals[2] ? String(feedVals[2][8] || '') : '',
      totalNetAvailable: parseNum(netBalanceRow[3]), // D11
      totalSpentAll: parseNum(netBalanceRow[4]),     // E11
      totalPendingLoans: parseNum(netBalanceRow[5]), // F11
      netStatus: String(netBalanceRow[6] || '')      // G11
    };

    let currentGroup = 'الصرف الدوري';
    for (let col = 7; col < headerRow.length; col++) {
      const name = String(headerRow[col] || '').trim();
      if (!name) continue;

      const groupCell = String(groupRow[col] || '').trim();
      if (groupCell.includes('الصرف الدوري')) currentGroup = 'الصرف الدوري';
      else if (groupCell.includes('الإدخار والتراكم')) currentGroup = 'الإدخار والتراكم';
      else if (groupCell.includes('احتياطي وتدوير')) currentGroup = 'احتياطي وتدوير';

      // استخدام إعدادات الظرف الدقيقة من جدول "الأظرفة الموحدة"
      const cfg = overview.envelopesConfig[name] || {};
      const group = cfg.group || currentGroup;
      const majorCategory = cfg.majorCategory || (group === 'الصرف الدوري' ? 'أساسيات' : 'استثمار وادخار');
      const accountType = cfg.accountType || 'كاش';

      const salaryRef = cfg.salaryRef !== undefined ? cfg.salaryRef : parseNum(salaryRefRow[col]);
      const bonusQuarterlyRef = parseNum(bonusRefRow[col]);
      const bonusMonthlyRef = cfg.bonusMonthlyRef !== undefined ? cfg.bonusMonthlyRef : Math.round(bonusQuarterlyRef / 3);
      const totalMonthlyAlloc = cfg.totalMonthlyAllocated || (salaryRef + bonusMonthlyRef);

      const accumulationMonths = cfg.accumulationMonths !== undefined
        ? Number(cfg.accumulationMonths)
        : ((overview.savingsGoals && overview.savingsGoals[name]) ? Number(overview.savingsGoals[name]) : 0);
      const targetAmount = accumulationMonths > 0 ? (totalMonthlyAlloc * accumulationMonths) : 0;
      const finalGroup = accumulationMonths > 0 ? 'الإدخار والتراكم' : 'الصرف الدوري';

      envelopes.push({
        colIndex: col + 1, // 1-based column (8 = H .. 30 = AD)
        keyIndex: col - 7, // 0..22
        name: name,
        group: finalGroup,
        majorCategory: majorCategory,
        accountType: accountType,
        salaryRef: salaryRef,
        bonusMonthlyRef: bonusMonthlyRef,
        totalMonthlyAllocated: totalMonthlyAlloc,
        bonusRef: bonusQuarterlyRef,
        annualFed: parseNum(annualFedRow[col]),
        netBalance: parseNum(netBalanceRow[col]),
        accumulationMonths: accumulationMonths,
        targetAmount: targetAmount
      });
    }

    // قراءة الصفوف 12 إلى 27 (دورات التغذية الشهرية ومنح المردودية)
    for (let r = 11; r < feedVals.length; r++) {
      const row = feedVals[r];
      const monthName = String(row[0] || '').trim();
      if (!monthName) continue;

      const allocations = {};
      envelopes.forEach(env => {
        const rawCell = row[env.colIndex - 1];
        allocations[env.name] = rawCell === '' || rawCell === null ? '' : parseNum(rawCell);
      });

      feedingCycles.push({
        rowIndex: r + 1,
        monthName: monthName,
        year: Number(row[1]) || 2026,
        incomeType: String(row[2] || '').trim(),
        receivedAmount: row[3] === '' || row[3] === null ? '' : parseNum(row[3]),
        totalAllocated: parseNum(row[4]),
        remainingToAllocate: parseNum(row[5]),
        allocationStatus: String(row[6] || '').trim(),
        allocations: allocations
      });
    }
  }

  // 5. قراءة "المصاريف اليومية"
  const expenses = [];
  if (expSheet) {
    const expVals = expSheet.getDataRange().getValues();
    const benColIdx = getExpenseBeneficiaryColIndex(expSheet) - 1; // 0-based
    for (let i = 1; i < expVals.length; i++) {
      const row = expVals[i];
      const d = formatDateVal(row[0], tz);
      const env = String(row[1] || '').trim();
      const amount = parseNum(row[3]);
      if (!d && !env && !amount) continue;

      let rawBen = (benColIdx >= 0 && benColIdx < row.length) ? String(row[benColIdx] || '').trim() : '';
      if (rawBen === '0') rawBen = '';
      const benList = rawBen
        ? rawBen.split(/[،,+/]+/).map(s => s.trim()).filter(Boolean)
        : [];

      expenses.push({
        rowIndex: i + 1,
        date: d,
        envelope: env,
        statement: String(row[2] || '').trim(),
        amount: amount,
        paymentMethod: String(row[4] || 'كاش').trim(),
        note: String(row[5] || '').trim(),
        beneficiaries: benList
      });
    }
  }

  // 5ب. قراءة صفحة "تقرير المستفيدين" (أو "المستفيدين")
  const beneficiaries = [];
  const benSheet = getBeneficiariesSheet(ss);
  if (benSheet) {
    const benVals = benSheet.getDataRange().getValues();
    if (benVals.length > 0) {
      // البحث عن صف العناوين في أول 10 صفوف (مثلاً الصف 6 العمود B في "تقرير المستفيدين")
      let nameCol = 0;
      let startRow = 0;
      let foundHeader = false;
      const scanLimit = Math.min(10, benVals.length);
      for (let r = 0; r < scanLimit && !foundHeader; r++) {
        const row = benVals[r] || [];
        for (let c = 0; c < row.length; c++) {
          const h = String(row[c] || '').trim();
          if (h === 'المستفيد' || h === 'اسم المستفيد' || h.includes('اسم') || h.toLowerCase() === 'name') {
            nameCol = c;
            startRow = r + 1;
            foundHeader = true;
            break;
          }
        }
      }
      if (!foundHeader && benVals[0] && benVals[0].length >= 2) {
        const h0 = String(benVals[0][0] || '').trim();
        const r1c0 = benVals.length > 1 ? String(benVals[1][0] || '').trim() : '';
        if (h0 === '#' || h0 === 'م' || h0.includes('رقم') || (/^\d+$/.test(r1c0) && String(benVals[1][1] || '').trim())) {
          nameCol = 1;
          startRow = 1;
        }
      }
      const seen = {};
      for (let r = startRow; r < benVals.length; r++) {
        const val = String((benVals[r] && benVals[r][nameCol]) || '').trim();
        if (!val) {
          if (beneficiaries.length > 0) break;
          continue;
        }
        if (val === 'المجموع' || val === 'الإجمالي' || val === 'المجموع الإجمالي') break;
        if (/^\d+$/.test(val)) continue;
        if (!seen[val]) {
          seen[val] = true;
          beneficiaries.push(val);
        }
      }
    }
  }

  // 5ج. قراءة صفحة "المصاريف الدورية" (قوالب التعبئة السريعة حسب الظرف)
  const recurringExpenses = [];
  const recSheet = getRecurringExpensesSheet(ss);
  if (recSheet) {
    const recVals = recSheet.getDataRange().getValues();
    if (recVals.length >= 2) {
      const headers = (recVals[0] || []).map(h => String(h || '').trim());
      const findCol = (patterns, fallback) => {
        for (let c = 0; c < headers.length; c++) {
          const h = headers[c].toLowerCase();
          if (patterns.some(p => h.includes(p))) return c;
        }
        return fallback;
      };

      const envCol = findCol(['ظرف', 'envelope'], 0);
      const stmtCol = findCol(['بيان', 'وصف', 'بند', 'اسم', 'مصروف', 'statement'], 1);
      const amtCol = findCol(['مبلغ', 'قيمة', 'سعر', 'amount'], 2);
      const payCol = findCol(['دفع', 'حساب', 'طريقة', 'payment'], -1);
      const benCol = findCol(['مستفيد', 'beneficiar'], -1);
      const noteCol = findCol(['ملاحظ', 'note'], -1);

      for (let r = 1; r < recVals.length; r++) {
        const row = recVals[r];
        const envName = (envCol >= 0 && envCol < row.length) ? String(row[envCol] || '').trim() : '';
        const stmt = (stmtCol >= 0 && stmtCol < row.length) ? String(row[stmtCol] || '').trim() : '';
        const amt = (amtCol >= 0 && amtCol < row.length) ? parseNum(row[amtCol]) : 0;
        if (!envName && !stmt) continue;

        const payMethod = (payCol >= 0 && payCol < row.length) ? String(row[payCol] || '').trim() : '';
        const rawBen = (benCol >= 0 && benCol < row.length) ? String(row[benCol] || '').trim() : '';
        const benList = rawBen
          ? rawBen.split(/[،,+/]+/).map(s => s.trim()).filter(Boolean)
          : [];
        const note = (noteCol >= 0 && noteCol < row.length) ? String(row[noteCol] || '').trim() : '';

        recurringExpenses.push({
          rowIndex: r + 1,
          envelope: envName,
          statement: stmt || envName,
          amount: amt,
          paymentMethod: payMethod,
          beneficiaries: benList,
          note: note
        });
      }
    }
  }

  // 5د. قراءة صفحة "الفواتير الدورية" (لوحة متابعة الفواتير الشهرية)
  const recurringBills = [];
  const billsSheet = getRecurringBillsSheet(ss);
  if (billsSheet) {
    const billVals = billsSheet.getDataRange().getValues();
    // الصف 5 (index 4) هو صف العناوين: A التاريخ | B يوم الدفعة | C الظرف | D البيان | E المبلغ | F طريقة الدفع | G الحالة | H ملاحظات | I المستفيد
    for (let r = 5; r < billVals.length; r++) {
      const row = billVals[r];
      const envelope = String(row[2] || '').trim();
      const statement = String(row[3] || '').trim();
      const amount = parseNum(row[4]);
      if (!envelope && !statement && !amount) continue;

      let rawBen = String(row[8] || '').trim();
      if (rawBen === '0') rawBen = '';
      const benList = rawBen
        ? rawBen.split(/[،,+/]+/).map(s => s.trim()).filter(Boolean)
        : [];

      recurringBills.push({
        rowIndex: r + 1,
        date: formatDateVal(row[0], tz),
        dueDay: Math.max(1, Math.min(31, parseInt(row[1], 10) || 1)),
        envelope: envelope,
        statement: statement || envelope,
        amount: amount,
        paymentMethod: String(row[5] || 'كاش').trim(),
        status: String(row[6] || 'قيد الانتظار').trim() || 'قيد الانتظار',
        note: String(row[7] || '').trim(),
        beneficiaries: benList
      });
    }
  }

  // 6. قراءة "استلاف الأظرفة"
  const loans = [];
  if (loanSheet) {
    const loanVals = loanSheet.getDataRange().getValues();
    for (let i = 1; i < loanVals.length; i++) {
      const row = loanVals[i];
      const d = formatDateVal(row[0], tz);
      const fromEnv = String(row[2] || '').trim();
      const toEnv = String(row[3] || '').trim();
      const amount = parseNum(row[4]);
      if (!d && !fromEnv && !toEnv && !amount) continue;

      loans.push({
        rowIndex: i + 1,
        date: formatDateVal(row[0], tz),
        type: String(row[1] || 'سلفة مؤقتة').trim(),
        fromEnvelope: String(row[2] || '').trim(),
        toEnvelope: String(row[3] || '').trim(),
        amount: parseNum(row[4]),
        reason: String(row[5] || '').trim(),
        dueDate: formatDateVal(row[6], tz),
        status: String(row[7] || '').trim(),
        repaidAmount: parseNum(row[8]),
        remainingAmount: parseNum(row[9]),
        note: String(row[10] || '').trim()
      });
    }
  }

  // 7. قراءة ورقة "الأهداف" (تبدأ البيانات من الصف 8، الأعمدة B..G)
  const goals = [];
  const goalsSheet = getGoalsSheet(ss);
  if (goalsSheet) {
    const gVals = goalsSheet.getDataRange().getValues();
    for (let r = 7; r < gVals.length; r++) {
      const row = gVals[r];
      const name = String(row[1] || '').trim();
      const envelope = String(row[2] || '').trim();
      const targetPrice = parseNum(row[3]);
      if (!name && !envelope && !targetPrice) continue;
      if (name === 'اسم الهدف' || name.includes('المجموع')) continue;

      const rawStatus = String(row[5] || '').trim();
      const status = (rawStatus === 'تم الشراء' || (rawStatus.includes('تم الشراء') && !rawStatus.includes('لم'))) ? 'تم الشراء' : 'لم يتم الشراء';

      goals.push({
        rowIndex: r + 1,
        name: name,
        envelope: envelope,
        targetPrice: targetPrice,
        beneficiaries: String(row[4] || '').trim(),
        status: status,
        note: String(row[6] || '').trim()
      });
    }
  }

  return {
    status: 'success',
    overview,
    annualSummary,
    envelopes,
    feedingCycles,
    expenses,
    loans,
    accounts,
    accountsList,
    accountInflows,
    transfers,
    beneficiaries,
    recurringExpenses,
    recurringBills,
    goals
  };
}

// استقبال طلب القراءة (GET)
function doGet(e) {
  try {
    return createJsonResponse(readAllBudgetData());
  } catch (err) {
    return createJsonResponse({ status: 'error', message: err.toString() });
  }
}

// استقبال طلبات الإضافة والتعديل والحذف (POST) مع إرجاع البيانات المحدثة فوراً
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tz = ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'GMT+1';
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;

    // ==================== 1. عمليات المصاريف اليومية ====================
    if (action === 'addExpense') {
      const expSheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      const feedSheet = ss.getSheetByName(SHEET_NAMES.FEEDING);
      const item = payload.expense;

      // التحقق من أن مبلغ المصروف لا يتجاوز الرصيد المتاح في الظرف (حتى لا يصبح الظرف سالباً)
      if (feedSheet) {
        const numEnvCols = Math.max(23, feedSheet.getLastColumn() - 7);
        const headerNames = feedSheet.getRange(7, 8, 1, numEnvCols).getValues()[0];
        const netBalances = feedSheet.getRange(11, 8, 1, numEnvCols).getValues()[0];
        const envIdx = headerNames.findIndex(n => String(n || '').trim() === String(item.envelope || '').trim());
        if (envIdx !== -1) {
          const availableInEnv = parseNum(netBalances[envIdx]);
          if (Number(item.amount) > availableInEnv) {
            return createJsonResponse({
              status: 'error',
              message: `عملية مرفوضة: المبلغ (${item.amount}) أكبر من الرصيد المتاح في ظرف "${item.envelope}" (${availableInEnv})`
            });
          }
        }
      }

      const lastRow = expSheet.getLastRow();
      let targetRow = Math.max(2, lastRow + 1);
      const existing = expSheet.getRange('A2:A' + Math.max(2, lastRow + 1)).getValues();
      for (let i = 0; i < existing.length; i++) {
        if (!existing[i][0]) {
          targetRow = i + 2;
          break;
        }
      }

      expSheet.getRange(targetRow, 1, 1, 6).setValues([[
        item.date,
        item.envelope,
        item.statement || '',
        Number(item.amount) || 0,
        item.paymentMethod || 'كاش',
        item.note || ''
      ]]);

      const benCol = getExpenseBeneficiaryColIndex(expSheet);
      const benText = normalizeBeneficiariesText(item.beneficiaries);
      if (benCol > 6) {
        if (!expSheet.getRange(1, benCol).getValue()) {
          expSheet.getRange(1, benCol).setValue('المستفيد');
        }
        expSheet.getRange(targetRow, benCol).setValue(benText);
      }
    }

    else if (action === 'addExpenseWithLoans') {
      const expSheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      const loanSheet = ss.getSheetByName(SHEET_NAMES.LOANS);
      const feedSheet = ss.getSheetByName(SHEET_NAMES.FEEDING);
      const loansList = Array.isArray(payload.loans) ? payload.loans : [];
      const item = payload.expense || {};

      // 1. تسجيل السلف المؤقتة التلقائية أولاً (عبر ظرف الإدخار)
      if (loanSheet && loansList.length > 0) {
        loansList.forEach(loanItem => {
          const lastLoanRow = loanSheet.getLastRow();
          let targetLoanRow = Math.max(2, lastLoanRow + 1);
          const existingLoans = loanSheet.getRange('A2:A' + Math.max(2, lastLoanRow + 1)).getValues();
          for (let i = 0; i < existingLoans.length; i++) {
            if (!existingLoans[i][0]) {
              targetLoanRow = i + 2;
              break;
            }
          }

          loanSheet.getRange(targetLoanRow, 1, 1, 7).setValues([[
            loanItem.date || item.date,
            loanItem.type || 'سلفة مؤقتة',
            loanItem.fromEnvelope,
            loanItem.toEnvelope,
            Number(loanItem.amount) || 0,
            loanItem.reason || '',
            loanItem.dueDate || ''
          ]]);
          loanSheet.getRange(targetLoanRow, 9).setValue(Number(loanItem.repaidAmount) || 0);
          loanSheet.getRange(targetLoanRow, 11).setValue(loanItem.note || '');

          if (!loanSheet.getRange(targetLoanRow, 8).getFormula()) {
            loanSheet.getRange(targetLoanRow, 8).setFormula(
              `=IF(E${targetLoanRow}="","", IF(B${targetLoanRow}="تحويل للادخار", "تم التحويل", IF(I${targetLoanRow}>E${targetLoanRow}, "خطأ", IF(N(I${targetLoanRow})=0, "معلق", IF(J${targetLoanRow}<=0, "تم الإرجاع", "مسترجع جزئيا")))))`
            );
          }
          if (!loanSheet.getRange(targetLoanRow, 10).getFormula()) {
            loanSheet.getRange(targetLoanRow, 10).setFormula(
              `=IF(E${targetLoanRow}="","", IF(B${targetLoanRow}="تحويل للادخار", 0, E${targetLoanRow}-N(I${targetLoanRow})))`
            );
          }
        });
        SpreadsheetApp.flush();
      }

      // 2. التحقق بعد تحديث الأرصدة من توفر المبلغ في الظرف المستهدف
      if (feedSheet) {
        const numEnvCols = Math.max(23, feedSheet.getLastColumn() - 7);
        const headerNames = feedSheet.getRange(7, 8, 1, numEnvCols).getValues()[0];
        const netBalances = feedSheet.getRange(11, 8, 1, numEnvCols).getValues()[0];
        const envIdx = headerNames.findIndex(n => String(n || '').trim() === String(item.envelope || '').trim());
        if (envIdx !== -1) {
          const availableInEnv = parseNum(netBalances[envIdx]);
          if (Number(item.amount) > availableInEnv) {
            return createJsonResponse({
              status: 'error',
              message: `عملية مرفوضة: المبلغ (${item.amount}) لا يزال أكبر من الرصيد المتاح في ظرف "${item.envelope}" (${availableInEnv}) بعد السلفة`
            });
          }
        }
      }

      // 3. تسجيل المصروف اليومي
      if (expSheet) {
        const lastRow = expSheet.getLastRow();
        let targetRow = Math.max(2, lastRow + 1);
        const existing = expSheet.getRange('A2:A' + Math.max(2, lastRow + 1)).getValues();
        for (let i = 0; i < existing.length; i++) {
          if (!existing[i][0]) {
            targetRow = i + 2;
            break;
          }
        }

        expSheet.getRange(targetRow, 1, 1, 6).setValues([[
          item.date,
          item.envelope,
          item.statement || '',
          Number(item.amount) || 0,
          item.paymentMethod || 'كاش',
          item.note || ''
        ]]);

        const benCol = getExpenseBeneficiaryColIndex(expSheet);
        const benText = normalizeBeneficiariesText(item.beneficiaries);
        if (benCol > 6) {
          if (!expSheet.getRange(1, benCol).getValue()) {
            expSheet.getRange(1, benCol).setValue('المستفيد');
          }
          expSheet.getRange(targetRow, benCol).setValue(benText);
        }
      }
    }

    else if (action === 'editExpense' || action === 'updateExpense') {
      const expSheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      const item = payload.expense;
      const rowIndex = Number(item.rowIndex);
      if (rowIndex >= 2) {
        expSheet.getRange(rowIndex, 1, 1, 6).setValues([[
          item.date,
          item.envelope,
          item.statement || '',
          Number(item.amount) || 0,
          item.paymentMethod || 'كاش',
          item.note || ''
        ]]);

        const benCol = getExpenseBeneficiaryColIndex(expSheet);
        const benText = normalizeBeneficiariesText(item.beneficiaries);
        if (benCol > 6) {
          if (!expSheet.getRange(1, benCol).getValue()) {
            expSheet.getRange(1, benCol).setValue('المستفيد');
          }
          expSheet.getRange(rowIndex, benCol).setValue(benText);
        }
      }
    }

    else if (action === 'deleteExpense') {
      const expSheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      const rowIndex = Number(payload.rowIndex);
      if (rowIndex >= 2) {
        const benCol = getExpenseBeneficiaryColIndex(expSheet);
        expSheet.getRange(rowIndex, 1, 1, Math.max(6, benCol)).clearContent();
      }
    }

    // ==================== 1ب. عمليات المصاريف الدورية ====================
    else if (action === 'addRecurringExpense') {
      let recSheet = getRecurringExpensesSheet(ss);
      if (!recSheet) {
        recSheet = ss.insertSheet(SHEET_NAMES.RECURRING_EXPENSES);
        recSheet.getRange(1, 1, 1, 6).setValues([['الظرف', 'البيان', 'المبلغ', 'طريقة الدفع', 'المستفيد', 'ملاحظات']]);
      }

      const item = payload.recurring || {};
      const lastCol = Math.max(6, recSheet.getLastColumn());
      const headers = recSheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
      const findCol = (patterns, fallback) => {
        for (let c = 0; c < headers.length; c++) {
          const h = headers[c].toLowerCase();
          if (patterns.some(p => h.includes(p))) return c + 1; // 1-based
        }
        return fallback;
      };

      const envCol = findCol(['ظرف', 'envelope'], 1);
      const stmtCol = findCol(['بيان', 'وصف', 'بند', 'اسم', 'مصروف', 'statement'], 2);
      const amtCol = findCol(['مبلغ', 'قيمة', 'سعر', 'amount'], 3);
      const payCol = findCol(['دفع', 'حساب', 'طريقة', 'payment'], -1);
      const benCol = findCol(['مستفيد', 'beneficiar'], -1);
      const noteCol = findCol(['ملاحظ', 'note'], -1);

      const lastRow = recSheet.getLastRow();
      let targetRow = Math.max(2, lastRow + 1);
      const checkColLetter = columnToLetter(envCol);
      const existing = recSheet.getRange(`${checkColLetter}2:${checkColLetter}${Math.max(2, lastRow + 1)}`).getValues();
      for (let i = 0; i < existing.length; i++) {
        if (!existing[i][0]) {
          targetRow = i + 2;
          break;
        }
      }

      if (envCol > 0) recSheet.getRange(targetRow, envCol).setValue(item.envelope || '');
      if (stmtCol > 0) recSheet.getRange(targetRow, stmtCol).setValue(item.statement || '');
      if (amtCol > 0) recSheet.getRange(targetRow, amtCol).setValue(Number(item.amount) || 0);
      if (payCol > 0) recSheet.getRange(targetRow, payCol).setValue(item.paymentMethod || '');
      if (benCol > 0) recSheet.getRange(targetRow, benCol).setValue(normalizeBeneficiariesText(item.beneficiaries));
      if (noteCol > 0) recSheet.getRange(targetRow, noteCol).setValue(item.note || '');
    }

    else if (action === 'editRecurringExpense') {
      const recSheet = getRecurringExpensesSheet(ss);
      const item = payload.recurring || {};
      const rowIndex = Number(item.rowIndex);
      if (recSheet && rowIndex >= 2) {
        const lastCol = Math.max(6, recSheet.getLastColumn());
        const headers = recSheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
        const findCol = (patterns, fallback) => {
          for (let c = 0; c < headers.length; c++) {
            const h = headers[c].toLowerCase();
            if (patterns.some(p => h.includes(p))) return c + 1;
          }
          return fallback;
        };

        const envCol = findCol(['ظرف', 'envelope'], 1);
        const stmtCol = findCol(['بيان', 'وصف', 'بند', 'اسم', 'مصروف', 'statement'], 2);
        const amtCol = findCol(['مبلغ', 'قيمة', 'سعر', 'amount'], 3);
        const payCol = findCol(['دفع', 'حساب', 'طريقة', 'payment'], -1);
        const benCol = findCol(['مستفيد', 'beneficiar'], -1);
        const noteCol = findCol(['ملاحظ', 'note'], -1);

        if (envCol > 0) recSheet.getRange(rowIndex, envCol).setValue(item.envelope || '');
        if (stmtCol > 0) recSheet.getRange(rowIndex, stmtCol).setValue(item.statement || '');
        if (amtCol > 0) recSheet.getRange(rowIndex, amtCol).setValue(Number(item.amount) || 0);
        if (payCol > 0) recSheet.getRange(rowIndex, payCol).setValue(item.paymentMethod || '');
        if (benCol > 0) recSheet.getRange(rowIndex, benCol).setValue(normalizeBeneficiariesText(item.beneficiaries));
        if (noteCol > 0) recSheet.getRange(rowIndex, noteCol).setValue(item.note || '');
      }
    }

    else if (action === 'deleteRecurringExpense') {
      const recSheet = getRecurringExpensesSheet(ss);
      const rowIndex = Number(payload.rowIndex);
      if (recSheet && rowIndex >= 2) {
        const lastCol = Math.max(6, recSheet.getLastColumn());
        recSheet.getRange(rowIndex, 1, 1, lastCol).clearContent();
      }
    }

    // ==================== 1ج. عمليات الفواتير الدورية ====================
    else if (action === 'payRecurringBill') {
      const billsSheet = getRecurringBillsSheet(ss);
      const expSheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      const feedSheet = ss.getSheetByName(SHEET_NAMES.FEEDING);
      const bill = payload.bill || {};
      const rowIndex = Number(bill.rowIndex);
      const amount = Number(bill.amount) || 0;
      const dateStr = bill.date || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
      const envName = String(bill.envelope || '').trim();

      if (amount <= 0 || !envName) {
        return createJsonResponse({ status: 'error', message: 'بيانات الفاتورة غير مكتملة' });
      }

      // التحقق من توفر الرصيد في الظرف قبل تسجيل المصروف
      if (feedSheet) {
        const numEnvCols = Math.max(23, feedSheet.getLastColumn() - 7);
        const headerNames = feedSheet.getRange(7, 8, 1, numEnvCols).getValues()[0];
        const netBalances = feedSheet.getRange(11, 8, 1, numEnvCols).getValues()[0];
        const envIdx = headerNames.findIndex(n => String(n || '').trim() === envName);
        if (envIdx !== -1) {
          const availableInEnv = parseNum(netBalances[envIdx]);
          if (amount > availableInEnv) {
            return createJsonResponse({
              status: 'error',
              message: `عملية مرفوضة: المبلغ (${amount}) أكبر من الرصيد المتاح في ظرف "${envName}" (${availableInEnv})`
            });
          }
        }
      }

      // 1. تسجيل الفاتورة كمصروف في "المصاريف اليومية"
      if (expSheet) {
        const lastRow = expSheet.getLastRow();
        let targetRow = Math.max(2, lastRow + 1);
        const existing = expSheet.getRange('A2:A' + Math.max(2, lastRow + 1)).getValues();
        for (let i = 0; i < existing.length; i++) {
          if (!existing[i][0]) {
            targetRow = i + 2;
            break;
          }
        }

        expSheet.getRange(targetRow, 1, 1, 6).setValues([[
          dateStr,
          envName,
          bill.statement || '',
          amount,
          bill.paymentMethod || 'كاش',
          bill.note || ''
        ]]);

        const benCol = getExpenseBeneficiaryColIndex(expSheet);
        const benText = normalizeBeneficiariesText(bill.beneficiaries);
        if (benCol > 6) {
          if (!expSheet.getRange(1, benCol).getValue()) {
            expSheet.getRange(1, benCol).setValue('المستفيد');
          }
          expSheet.getRange(targetRow, benCol).setValue(benText);
        }
      }

      // 2. تحديث حالة وتاريخ الفاتورة في شيت "الفواتير الدورية" (مع الحفاظ على المبلغ المرجعي في العمود E)
      if (billsSheet && rowIndex >= 6) {
        billsSheet.getRange(rowIndex, 1).setValue(dateStr);
        billsSheet.getRange(rowIndex, 7).setValue('مدفوع');
      }
    }

    else if (action === 'toggleRecurringBillStatus') {
      const billsSheet = getRecurringBillsSheet(ss);
      const expSheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
      const rowIndex = Number(payload.rowIndex);
      const newStatus = String(payload.status || 'قيد الانتظار').trim();
      if (billsSheet && rowIndex >= 6) {
        billsSheet.getRange(rowIndex, 7).setValue(newStatus);
        if (newStatus === 'مدفوع' && payload.date) {
          billsSheet.getRange(rowIndex, 1).setValue(payload.date);
        }
      }

      // عند إلغاء الدفع (الرجوع إلى "قيد الانتظار")، حذف المصروف المطابق من "المصاريف اليومية"
      if (newStatus === 'قيد الانتظار' && expSheet) {
        const benCol = getExpenseBeneficiaryColIndex(expSheet);
        const targetEnv = String(payload.billEnvelope || '').trim();
        const targetStmt = String(payload.billStatement || '').trim();
        const targetDate = String(payload.billDate || '').trim();
        let rowToDelete = Number(payload.deleteExpenseRowIndex) || 0;

        // التحقق من تطابق الصف المرسل أو البحث من الأسفل للأعلى عن أحدث صف مطابق
        let confirmedRow = 0;
        if (rowToDelete >= 2 && rowToDelete <= expSheet.getLastRow()) {
          const checkVals = expSheet.getRange(rowToDelete, 1, 1, 3).getValues()[0];
          const rEnv = String(checkVals[1] || '').trim();
          const rStmt = String(checkVals[2] || '').trim();
          if ((!targetEnv || rEnv === targetEnv) && (!targetStmt || rStmt === targetStmt)) {
            confirmedRow = rowToDelete;
          }
        }
        if (!confirmedRow && targetEnv && targetStmt) {
          const expVals = expSheet.getDataRange().getValues();
          for (let i = expVals.length - 1; i >= 1; i--) {
            const rDate = formatDateVal(expVals[i][0], tz);
            const rEnv = String(expVals[i][1] || '').trim();
            const rStmt = String(expVals[i][2] || '').trim();
            if (rEnv === targetEnv && rStmt === targetStmt) {
              if (targetDate && rDate === targetDate) {
                confirmedRow = i + 1;
                break;
              }
              if (!confirmedRow) confirmedRow = i + 1;
            }
          }
        }

        if (confirmedRow >= 2) {
          expSheet.getRange(confirmedRow, 1, 1, Math.max(6, benCol)).clearContent();
        }
      }
    }

    else if (action === 'resetRecurringBillsMonth') {
      const billsSheet = getRecurringBillsSheet(ss);
      if (billsSheet) {
        const lastRow = billsSheet.getLastRow();
        if (lastRow >= 6) {
          const stmts = billsSheet.getRange(6, 4, lastRow - 5, 1).getValues();
          for (let i = 0; i < stmts.length; i++) {
            if (String(stmts[i][0] || '').trim()) {
              billsSheet.getRange(6 + i, 7).setValue('قيد الانتظار');
            }
          }
        }
      }
    }

    else if (action === 'addRecurringBill') {
      const billsSheet = getRecurringBillsSheet(ss);
      const bill = payload.bill || {};
      if (billsSheet) {
        const lastRow = Math.max(5, billsSheet.getLastRow());
        let targetRow = Math.max(6, lastRow + 1);
        const existing = billsSheet.getRange('D6:D' + Math.max(6, lastRow + 1)).getValues();
        for (let i = 0; i < existing.length; i++) {
          if (!String(existing[i][0] || '').trim()) {
            targetRow = 6 + i;
            break;
          }
        }
        const dateStr = bill.date || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
        billsSheet.getRange(targetRow, 1, 1, 9).setValues([[
          dateStr,
          Math.max(1, Math.min(31, parseInt(bill.dueDay, 10) || 1)),
          String(bill.envelope || '').trim(),
          String(bill.statement || '').trim(),
          Number(bill.amount) || 0,
          String(bill.paymentMethod || 'كاش').trim(),
          'قيد الانتظار',
          String(bill.note || '').trim(),
          normalizeBeneficiariesText(bill.beneficiaries)
        ]]);
      }
    }

    else if (action === 'editRecurringBill') {
      const billsSheet = getRecurringBillsSheet(ss);
      const bill = payload.bill || {};
      const rowIndex = Number(bill.rowIndex);
      if (billsSheet && rowIndex >= 6) {
        billsSheet.getRange(rowIndex, 2, 1, 5).setValues([[
          Math.max(1, Math.min(31, parseInt(bill.dueDay, 10) || 1)),
          String(bill.envelope || '').trim(),
          String(bill.statement || '').trim(),
          Number(bill.amount) || 0,
          String(bill.paymentMethod || 'كاش').trim()
        ]]);
        billsSheet.getRange(rowIndex, 8, 1, 2).setValues([[
          String(bill.note || '').trim(),
          normalizeBeneficiariesText(bill.beneficiaries)
        ]]);
      }
    }

    else if (action === 'deleteRecurringBill') {
      const billsSheet = getRecurringBillsSheet(ss);
      const rowIndex = Number(payload.rowIndex);
      if (billsSheet && rowIndex >= 6) {
        billsSheet.getRange(rowIndex, 1, 1, 9).clearContent();
      }
    }

    // ==================== 2. عمليات استلاف الأظرفة ====================
    else if (action === 'addLoan') {
      const loanSheet = ss.getSheetByName(SHEET_NAMES.LOANS);
      const feedSheet = ss.getSheetByName(SHEET_NAMES.FEEDING);
      const item = payload.loan;

      // منع الاستلاف أو التحويل إذا كان رصيد الظرف المصدر غير كافٍ
      if (feedSheet && item.type !== 'إرجاع سلفة') {
        const numEnvCols = Math.max(23, feedSheet.getLastColumn() - 7);
        const headerNames = feedSheet.getRange(7, 8, 1, numEnvCols).getValues()[0];
        const netBalances = feedSheet.getRange(11, 8, 1, numEnvCols).getValues()[0];
        const envIdx = headerNames.findIndex(n => String(n || '').trim() === String(item.fromEnvelope || '').trim());
        if (envIdx !== -1) {
          const availableInFrom = parseNum(netBalances[envIdx]);
          if (Number(item.amount) > availableInFrom) {
            return createJsonResponse({
              status: 'error',
              message: `عملية مرفوضة: رصيد الظرف المصدر "${item.fromEnvelope}" (${availableInFrom}) غير كافٍ لسحب (${item.amount})`
            });
          }
        }
      }

      const lastRow = loanSheet.getLastRow();
      let targetRow = Math.max(2, lastRow + 1);
      const existing = loanSheet.getRange('A2:A' + Math.max(2, lastRow + 1)).getValues();
      for (let i = 0; i < existing.length; i++) {
        if (!existing[i][0]) {
          targetRow = i + 2;
          break;
        }
      }

      loanSheet.getRange(targetRow, 1, 1, 7).setValues([[
        item.date,
        item.type || 'سلفة مؤقتة',
        item.fromEnvelope,
        item.toEnvelope,
        Number(item.amount) || 0,
        item.reason || '',
        item.dueDate || ''
      ]]);
      loanSheet.getRange(targetRow, 9).setValue(Number(item.repaidAmount) || 0);
      loanSheet.getRange(targetRow, 11).setValue(item.note || '');

      // الحفاظ على صيغ المعادلات في H و J
      const hFormula = loanSheet.getRange(targetRow, 8).getFormula();
      if (!hFormula) {
        loanSheet.getRange(targetRow, 8).setFormula(
          `=IF(E${targetRow}="","", IF(B${targetRow}="تحويل للادخار", "تم التحويل", IF(I${targetRow}>E${targetRow}, "خطأ", IF(N(I${targetRow})=0, "معلق", IF(J${targetRow}<=0, "تم الإرجاع", "مسترجع جزئيا")))))`
        );
      }
      const jFormula = loanSheet.getRange(targetRow, 10).getFormula();
      if (!jFormula) {
        loanSheet.getRange(targetRow, 10).setFormula(
          `=IF(E${targetRow}="","", IF(B${targetRow}="تحويل للادخار", 0, E${targetRow}-N(I${targetRow})))`
        );
      }
    }

    else if (action === 'batchAddLoans') {
      const loanSheet = ss.getSheetByName(SHEET_NAMES.LOANS);
      const items = payload.loans || [];
      if (loanSheet && items.length > 0) {
        let lastRow = loanSheet.getLastRow();
        for (let k = 0; k < items.length; k++) {
          const item = items[k];
          let r = Math.max(2, lastRow + 1);
          const existing = loanSheet.getRange('A2:A' + Math.max(2, lastRow + 1)).getValues();
          for (let i = 0; i < existing.length; i++) {
            if (!existing[i][0]) {
              r = i + 2;
              break;
            }
          }
          if (r > lastRow) lastRow = r;

          loanSheet.getRange(r, 1, 1, 7).setValues([[
            item.date,
            item.type || 'تحويل للادخار',
            item.fromEnvelope,
            item.toEnvelope || 'إدخار',
            Number(item.amount) || 0,
            item.reason || 'تصفية نهاية الشهر',
            item.dueDate || ''
          ]]);
          loanSheet.getRange(r, 9).setValue(Number(item.repaidAmount) || 0);
          loanSheet.getRange(r, 11).setValue(item.note || 'تصفية آلية');

          const hFormula = loanSheet.getRange(r, 8).getFormula();
          if (!hFormula) {
            loanSheet.getRange(r, 8).setFormula(
              `=IF(E${r}="","", IF(B${r}="تحويل للادخار", "تم التحويل", IF(I${r}>E${r}, "خطأ", IF(N(I${r})=0, "معلق", IF(J${r}<=0, "تم الإرجاع", "مسترجع جزئيا")))))`
            );
          }
          const jFormula = loanSheet.getRange(r, 10).getFormula();
          if (!jFormula) {
            loanSheet.getRange(r, 10).setFormula(
              `=IF(E${r}="","", IF(B${r}="تحويل للادخار", 0, E${r}-N(I${r})))`
            );
          }
        }
      }
    }

    else if (action === 'editLoan' || action === 'updateLoan') {
      const loanSheet = ss.getSheetByName(SHEET_NAMES.LOANS);
      const item = payload.loan;
      const r = Number(item.rowIndex);
      if (r >= 2) {
        loanSheet.getRange(r, 1, 1, 7).setValues([[
          item.date,
          item.type || 'سلفة مؤقتة',
          item.fromEnvelope,
          item.toEnvelope,
          Number(item.amount) || 0,
          item.reason || '',
          item.dueDate || ''
        ]]);
        loanSheet.getRange(r, 9).setValue(Number(item.repaidAmount) || 0);
        loanSheet.getRange(r, 11).setValue(item.note || '');
      }
    }

    else if (action === 'repayLoan') {
      const loanSheet = ss.getSheetByName(SHEET_NAMES.LOANS);
      const r = Number(payload.rowIndex);
      const repaidAmount = Number(payload.repaidAmount);
      if (r >= 2) {
        loanSheet.getRange(r, 9).setValue(repaidAmount);
      }
    }

    else if (action === 'deleteLoan') {
      const loanSheet = ss.getSheetByName(SHEET_NAMES.LOANS);
      const r = Number(payload.rowIndex);
      if (r >= 2) {
        loanSheet.getRange(r, 1, 1, 7).clearContent();
        loanSheet.getRange(r, 9).clearContent();
        loanSheet.getRange(r, 11).clearContent();
      }
    }

    // ==================== 3. عمليات التحويلات المالية بين الحسابات ====================
    else if (action === 'addTransfer') {
      const transfersSheet = ss.getSheetByName(SHEET_NAMES.TRANSFERS);
      if (transfersSheet) {
        const item = payload.transfer || {};
        const lastRow = transfersSheet.getLastRow();
        let targetRow = Math.max(4, lastRow + 1);
        const existing = transfersSheet.getRange('B4:B' + Math.max(4, lastRow + 1)).getValues();
        for (let i = 0; i < existing.length; i++) {
          if (!existing[i][0]) {
            targetRow = i + 4;
            break;
          }
        }

        const tDate = item.date || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
        const fromAcc = item.fromAccount || 'حساب CCP';
        const toAcc = item.toAccount || 'كاش';
        const amount = Number(item.amount) || 0;
        const fee = Number(item.fee) || 0;
        const rate = Number(item.exchangeRate) || 1;
        const fromCur = item.fromCurrency || 'دج';
        const toCur = item.toCurrency || 'دج';
        const note = item.note || '';

        transfersSheet.getRange(targetRow, 2, 1, 10).setValues([[
          tDate,
          fromAcc,
          toAcc,
          amount,
          fromCur,
          rate,
          fee,
          '', // سيتم وضع المعادلة في العمود I (9)
          toCur,
          note
        ]]);

        transfersSheet.getRange(targetRow, 9).setFormula(
          `=IF(OR(ISBLANK(E${targetRow}),E${targetRow}=""),"",IF(C${targetRow}=D${targetRow},"خطأ: نفس الحساب",(E${targetRow}-N(H${targetRow}))*IF(IFERROR(VALUE(G${targetRow}),0)>0,IFERROR(VALUE(G${targetRow}),1),1)))`
        );
      }
    }

    // ==================== 4. تغذية الحسابات بالدخل والإيداعات (ورقة سجل الإيداعات) ====================
    else if (action === 'addAccountIncome') {
      const depositsSheet = getDepositsSheet(ss);
      if (!depositsSheet) {
        return createJsonResponse({ status: 'error', message: 'ورقة "سجل الإيداعات" غير موجودة في الملف' });
      }
      const item = payload.income || {};
      const lastRow = Math.max(8, depositsSheet.getLastRow());
      let targetRow = lastRow + 1;
      const existing = depositsSheet.getRange('B8:C' + Math.max(8, lastRow + 1)).getValues();
      for (let i = 0; i < existing.length; i++) {
        if (!existing[i][0] && !existing[i][1]) {
          targetRow = i + 8;
          break;
        }
      }

      depositsSheet.getRange(targetRow, 2, 1, 7).setValues([[
        item.date || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'),
        item.statement || '',
        item.incomeType || 'راتب شهري',
        item.toAccount || 'حساب CCP',
        Number(item.amount) || 0,
        item.currency || 'دج',
        item.note || ''
      ]]);
    }

    else if (action === 'deleteAccountIncome') {
      const depositsSheet = getDepositsSheet(ss);
      const r = Number(payload.rowIndex);
      if (depositsSheet && r >= 8) {
        depositsSheet.getRange(r, 2, 1, 7).clearContent();
      }
    }

    // ==================== 4b. إدارة الحسابات (إضافة / حذف حساب مع حماية المعادلات) ====================
    else if (action === 'addAccount') {
      const accountsSheet = ss.getSheetByName(SHEET_NAMES.ACCOUNTS);
      if (!accountsSheet) {
        return createJsonResponse({ status: 'error', message: 'ورقة "إدارة الحسابات" غير موجودة في الملف' });
      }
      const acc = payload.account || {};
      const name = String(acc.name || '').trim();
      if (!name) {
        return createJsonResponse({ status: 'error', message: 'يرجى إدخال اسم الحساب' });
      }

      const lastRow = Math.max(5, accountsSheet.getLastRow());
      const existingNames = accountsSheet.getRange('B5:B' + Math.max(20, lastRow + 1)).getValues();
      let targetRow = -1;
      for (let i = 0; i < existingNames.length; i++) {
        const cellName = String(existingNames[i][0] || '').trim();
        if (cellName === name) {
          return createJsonResponse({ status: 'error', message: `الحساب "${name}" موجود بالفعل` });
        }
        if (!cellName && targetRow === -1) {
          targetRow = i + 5;
        }
      }
      if (targetRow === -1) {
        targetRow = Math.max(5, lastRow + 1);
      }

      const type = String(acc.type || 'حساب مالي').trim();
      const currency = String(acc.currency || 'دج').trim();
      const openingBalance = Number(acc.openingBalance) || 0;
      const paymentMethod = String(acc.paymentMethod || name).trim();

      // كتابة الأعمدة B..F فقط للحفاظ على معادلات G..I
      accountsSheet.getRange(targetRow, 2, 1, 5).setValues([[
        name,
        type,
        currency,
        openingBalance,
        paymentMethod
      ]]);

      // التأكد من وجود المعادلات في G و H و I لهذا الصف
      if (!accountsSheet.getRange(targetRow, 7).getFormula()) {
        accountsSheet.getRange(targetRow, 7).setFormula(
          `=IF(B${targetRow}="", "", IFERROR(SUMIFS('سجل الإيداعات'!$F$8:$F$100, 'سجل الإيداعات'!$E$8:$E$100, B${targetRow}) + SUMIFS('التحويلات المالية'!$I$4:$I$100, 'التحويلات المالية'!$D$4:$D$100, B${targetRow}), 0))`
        );
      }
      if (!accountsSheet.getRange(targetRow, 8).getFormula()) {
        accountsSheet.getRange(targetRow, 8).setFormula(
          `=IF(B${targetRow}="", "", IFERROR(SUMIFS('التحويلات المالية'!$E$4:$E$100, 'التحويلات المالية'!$C$4:$C$100, B${targetRow}) + SUMIFS('المصاريف اليومية'!$D$2:$D$998, 'المصاريف اليومية'!$E$2:$E$998, IF(F${targetRow}="", B${targetRow}, F${targetRow})), 0))`
        );
      }
      if (!accountsSheet.getRange(targetRow, 9).getFormula()) {
        accountsSheet.getRange(targetRow, 9).setFormula(
          `=IF(B${targetRow}="", "", IFERROR(N(E${targetRow})+G${targetRow}-H${targetRow}, 0))`
        );
      }
    }

    else if (action === 'deleteAccount') {
      const accountsSheet = ss.getSheetByName(SHEET_NAMES.ACCOUNTS);
      if (accountsSheet) {
        let r = Number(payload.rowIndex);
        if ((!r || r < 5) && payload.name) {
          const lastRow = Math.max(5, accountsSheet.getLastRow());
          const names = accountsSheet.getRange('B5:B' + lastRow).getValues();
          for (let i = 0; i < names.length; i++) {
            if (String(names[i][0] || '').trim() === String(payload.name).trim()) {
              r = i + 5;
              break;
            }
          }
        }
        if (r >= 5) {
          // مسح الأعمدة B..F فقط مع إبقاء معادلات G..I سليمة
          accountsSheet.getRange(r, 2, 1, 5).clearContent();
        }
      }
    }

    // ==================== 5. عمليات تغذية الأظرفة ====================
    else if (action === 'saveFeedingCycle') {
      const feedSheet = ss.getSheetByName(SHEET_NAMES.FEEDING);
      const cycle = payload.cycle;
      const allVals = feedSheet.getDataRange().getValues();
      let targetRow = -1;

      for (let r = 11; r < allVals.length; r++) {
        const mName = String(allVals[r][0] || '').trim();
        const yVal = Number(allVals[r][1]) || 0;
        const iType = String(allVals[r][2] || '').trim();
        if (mName === String(cycle.monthName || '').trim() && yVal === Number(cycle.year)) {
          if (
            iType === String(cycle.incomeType || '').trim() ||
            ((cycle.incomeType === 'راتب شهري' || cycle.incomeType === 'راتب') && (iType === 'راتب شهري' || iType === 'راتب'))
          ) {
            targetRow = r + 1;
            break;
          }
        }
      }

      const numEnvCols = Math.max(23, feedSheet.getLastColumn() - 7);
      const lastEnvColNum = 7 + numEnvCols;
      const lastEnvColLetter = columnToLetter(lastEnvColNum);

      if (targetRow === -1) {
        targetRow = Math.max(allVals.length + 1, 12);
        feedSheet.getRange(targetRow, 1, 1, 3).setValues([[
          cycle.monthName || '',
          Number(cycle.year) || 2026,
          cycle.incomeType || ''
        ]]);
        feedSheet.getRange(targetRow, 5).setFormula(`=IF(COUNT(H${targetRow}:${lastEnvColLetter}${targetRow})=0, 0, SUM(H${targetRow}:${lastEnvColLetter}${targetRow}))`);
        feedSheet.getRange(targetRow, 6).setFormula(`=IF(AND(D${targetRow}="", E${targetRow}=0), 0, N(D${targetRow})-E${targetRow})`);
        feedSheet.getRange(targetRow, 7).setFormula(`=IF(AND(D${targetRow}="", E${targetRow}=0), "⚪ غير مسجل", IF(D${targetRow}="", "⚠️ بدون دخل مسجل", IF(F${targetRow}=0, "✅ متوازنة 100%", IF(F${targetRow}>0, "⚠️ يوجد فائض", "❌ عجز مالي"))))`);

        if (targetRow > 27) {
          for (let col = 8; col <= lastEnvColNum; col++) {
            const colLetter = columnToLetter(col);
            feedSheet.getRange(10, col).setFormula(`=SUM(${colLetter}12:${colLetter}${targetRow})`);
          }
        }
      }

      const recVal = cycle.receivedAmount === '' || cycle.receivedAmount === null ? '' : Number(cycle.receivedAmount);
      feedSheet.getRange(targetRow, 4).setValue(recVal);

      const envNames = feedSheet.getRange(7, 8, 1, numEnvCols).getValues()[0];
      const rowAllocations = envNames.map(name => {
        const cleanName = String(name || '').trim();
        if (!cleanName) return '';
        const val = cycle.allocations ? cycle.allocations[cleanName] : '';
        return (val === '' || val === null || val === undefined) ? '' : Number(val);
      });
      feedSheet.getRange(targetRow, 8, 1, numEnvCols).setValues([rowAllocations]);
    }

    // ==================== 6. إضافة ظرف جديد ====================
    else if (action === 'addEnvelope') {
      const feedSheet = ss.getSheetByName(SHEET_NAMES.FEEDING);
      const overviewSheet = ss.getSheetByName(SHEET_NAMES.OVERVIEW) || ss.getSheetByName(SHEET_NAMES.OVERVIEW_FALLBACK);
      const env = payload.envelope || {};
      const envName = String(env.name || '').trim();
      if (!envName) {
        return createJsonResponse({ status: 'error', message: 'يرجى إدخال اسم الظرف الجديد' });
      }

      const majorCategory = String(env.majorCategory || 'أساسيات').trim();
      const accMonths = Math.max(0, Number(env.accumulationMonths) || 0);
      const groupName = accMonths > 0 ? 'الإدخار والتراكم' : 'الصرف الدوري';
      const accountType = String(env.accountType || 'كاش').trim();
      const salaryRef = Number(env.salaryRef) || 0;
      const bonusRef = Number(env.bonusRef) || 0;
      const bonusMonthlyRef = Math.round(bonusRef / 3);
      const weightedMonthly = salaryRef + bonusMonthlyRef;

      // 1. إضافة العمود الجديد في شيت "تغذية الأظرفة"
      if (feedSheet) {
        const lastCol = Math.max(30, feedSheet.getLastColumn());
        const headerRow = feedSheet.getRange(7, 8, 1, lastCol - 7).getValues()[0];
        const exists = headerRow.some(h => String(h || '').trim() === envName);
        if (exists) {
          return createJsonResponse({ status: 'error', message: `الظرف "${envName}" موجود مسبقاً في الشيت!` });
        }

        // إيجاد أول عمود فارغ في الصف 7 بدءاً من H (8)
        let newCol = lastCol + 1;
        for (let i = 0; i < headerRow.length; i++) {
          if (!String(headerRow[i] || '').trim()) {
            newCol = 8 + i;
            break;
          }
        }
        const newColLetter = columnToLetter(newCol);
        const maxCycleRow = Math.max(27, feedSheet.getLastRow());

        feedSheet.getRange(6, newCol).setValue(groupName);
        feedSheet.getRange(7, newCol).setValue(envName);
        feedSheet.getRange(8, newCol).setValue(salaryRef);
        feedSheet.getRange(9, newCol).setValue(bonusRef);
        feedSheet.getRange(10, newCol).setFormula(`=SUM(${newColLetter}12:${newColLetter}${maxCycleRow})`);

        // نسخ معادلة صافي الرصيد (الصف 11) من العمود السابق للحفاظ على نفس صيغة الشيت بدقة
        if (newCol > 8) {
          feedSheet.getRange(11, newCol - 1).copyTo(feedSheet.getRange(11, newCol), SpreadsheetApp.CopyPasteType.PASTE_FORMULA, false);
        }

        // تحديث معادلة العمود E (إجمالي الموزع) في صفوف الدورات لتشمل العمود الجديد
        const finalLastColLetter = columnToLetter(Math.max(newCol, feedSheet.getLastColumn()));
        for (let r = 12; r <= maxCycleRow; r++) {
          const mCell = feedSheet.getRange(r, 1).getValue();
          if (mCell) {
            feedSheet.getRange(r, 5).setFormula(`=IF(COUNT(H${r}:${finalLastColLetter}${r})=0, 0, SUM(H${r}:${finalLastColLetter}${r}))`);
          }
        }
      }

      // 2. إضافة الصف الجديد في شيت "الأظرفة الموحدة" (إن وُجد)
      if (overviewSheet) {
        const ovVals = overviewSheet.getDataRange().getValues();
        let insertAtRow = -1;
        for (let r = 6; r < ovVals.length; r++) {
          const cVal = String(ovVals[r][2] || '').trim();
          if (cVal === envName) {
            insertAtRow = -2; // موجود بالفعل
            break;
          }
          if (cVal === 'المجموع الإجمالي') {
            insertAtRow = r + 1; // 1-based row to insert before
            break;
          }
        }

        if (insertAtRow !== -2) {
          if (insertAtRow > 0) {
            overviewSheet.insertRowBefore(insertAtRow);
          } else {
            insertAtRow = Math.max(7, ovVals.length + 1);
          }
          const envTypeLabel = accMonths > 0 ? 'إدخار وتراكم' : 'صرف دوري';
          overviewSheet.getRange(insertAtRow, 2, 1, 9).setValues([[
            majorCategory,
            envName,
            envTypeLabel,
            accountType,
            salaryRef,
            bonusMonthlyRef,
            weightedMonthly,
            '',
            accMonths
          ]]);
        }
      }
    }

    // ==================== إدارة الأهداف المالية (ورقة الأهداف) ====================
    else if (action === 'addGoal') {
      const goalsSheet = getGoalsSheet(ss);
      if (!goalsSheet) throw new Error('لم يتم العثور على ورقة "الأهداف" في ملف Google Sheet');
      const g = payload.goal || {};
      const name = String(g.name || '').trim();
      const envelope = String(g.envelope || '').trim();
      const targetPrice = Number(g.targetPrice) || 0;
      const beneficiaries = normalizeBeneficiariesText(g.beneficiaries || '');
      const status = String(g.status || '').trim() === 'تم الشراء' ? 'تم الشراء' : 'لم يتم الشراء';
      const note = String(g.note || '').trim();
      if (!name) throw new Error('يرجى إدخال اسم الهدف');

      // البحث عن أول صف فارغ ابتداءً من الصف 8 للحفاظ على معادلات الصف 5 (B8:G50)
      const maxCheckRows = Math.max(goalsSheet.getLastRow(), 50);
      const colBVals = goalsSheet.getRange(8, 2, maxCheckRows - 7, 1).getValues();
      let targetRow = -1;
      for (let i = 0; i < colBVals.length; i++) {
        if (!String(colBVals[i][0] || '').trim()) {
          targetRow = 8 + i;
          break;
        }
      }
      if (targetRow < 8) targetRow = maxCheckRows + 1;

      goalsSheet.getRange(targetRow, 2, 1, 6).setValues([[
        name,
        envelope,
        targetPrice,
        beneficiaries,
        status,
        note
      ]]);
    }

    else if (action === 'editGoal') {
      const goalsSheet = getGoalsSheet(ss);
      if (!goalsSheet) throw new Error('لم يتم العثور على ورقة "الأهداف" في ملف Google Sheet');
      const rowIndex = Number(payload.rowIndex) || 0;
      if (rowIndex < 8) throw new Error('رقم صف الهدف غير صالح');
      const g = payload.goal || {};
      const name = String(g.name || '').trim();
      const envelope = String(g.envelope || '').trim();
      const targetPrice = Number(g.targetPrice) || 0;
      const beneficiaries = normalizeBeneficiariesText(g.beneficiaries || '');
      const status = String(g.status || '').trim() === 'تم الشراء' ? 'تم الشراء' : 'لم يتم الشراء';
      const note = String(g.note || '').trim();
      if (!name) throw new Error('يرجى إدخال اسم الهدف');

      goalsSheet.getRange(rowIndex, 2, 1, 6).setValues([[
        name,
        envelope,
        targetPrice,
        beneficiaries,
        status,
        note
      ]]);
    }

    else if (action === 'toggleGoalStatus') {
      const goalsSheet = getGoalsSheet(ss);
      if (!goalsSheet) throw new Error('لم يتم العثور على ورقة "الأهداف" في ملف Google Sheet');
      const rowIndex = Number(payload.rowIndex) || 0;
      if (rowIndex < 8) throw new Error('رقم صف الهدف غير صالح');
      const status = String(payload.status || '').trim() === 'تم الشراء' ? 'تم الشراء' : 'لم يتم الشراء';
      goalsSheet.getRange(rowIndex, 6).setValue(status);
    }

    else if (action === 'deleteGoal') {
      const goalsSheet = getGoalsSheet(ss);
      if (!goalsSheet) throw new Error('لم يتم العثور على ورقة "الأهداف" في ملف Google Sheet');
      const rowIndex = Number(payload.rowIndex) || 0;
      if (rowIndex < 8) throw new Error('رقم صف الهدف غير صالح');
      // مسح محتوى الأعمدة B..G فقط دون حذف الصف لحماية معادلات B8:G50
      goalsSheet.getRange(rowIndex, 2, 1, 6).clearContent();
    }

    SpreadsheetApp.flush();
    return createJsonResponse(readAllBudgetData());
  } catch (err) {
    return createJsonResponse({ status: 'error', message: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

function columnToLetter(column) {
  let temp, letter = '';
  while (column > 0) {
    temp = (column - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    column = (column - temp - 1) / 26;
  }
  return letter;
}

function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
