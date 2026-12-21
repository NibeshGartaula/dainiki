// Dainiki (दैनिकी) — Translations, Number Formatting & Offline AD↔BS Conversion
// Everyday, natural wording in Nepali (ne), English (en), and Hindi (hi).

export const BS_MONTHS_NE = [
  'बैशाख', 'जेठ', 'असार', 'श्रावण', 'भाद्र', 'अशोज',
  'कार्तिक', 'मङ्सिर', 'पुष', 'माघ', 'फाल्गुन', 'चैत'
];

// Built-in BS month lengths for BS 2070–2100 (anchored at BS 2070-01-01 = AD 2013-04-14).
// Calculated offline with zero external libraries using UTC day arithmetic.
const BS_START_YEAR = 2070;
const BS_ANCHOR_UTC = Date.UTC(2013, 3, 14); // 2013-04-14
const BS_MONTH_DAYS = [
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30], // 2070
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 2071
  [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30], // 2072
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31], // 2073
  [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30], // 2074
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 2075
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], // 2076
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31], // 2077
  [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30], // 2078
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 2079
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], // 2080
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31], // 2081
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 2082
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 2083
  [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30], // 2084
  [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30], // 2085
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 2086
  [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30], // 2087
  [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30], // 2088
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 2089
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 2090
  [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30], // 2091
  [30, 31, 32, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 2092
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 2093
  [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30], // 2094
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 30, 30, 30], // 2095
  [30, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30], // 2096
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31], // 2097
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30], // 2098
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 2099
  [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30]  // 2100
];

const MS_PER_DAY = 86400000;

export const BS_MIN_YEAR = BS_START_YEAR;
export const BS_MAX_YEAR = BS_START_YEAR + BS_MONTH_DAYS.length - 1;

/**
 * Convert an AD ISO date string (YYYY-MM-DD) to { year, month (0-11), day (1-32) } in BS.
 * Returns null if outside BS 2070–2100.
 */
export function adToBs(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;

  const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  let remainingDays = Math.floor((targetUtc - BS_ANCHOR_UTC) / MS_PER_DAY);
  if (remainingDays < 0) return null;

  for (let yIdx = 0; yIdx < BS_MONTH_DAYS.length; yIdx += 1) {
    const months = BS_MONTH_DAYS[yIdx];
    for (let mIdx = 0; mIdx < 12; mIdx += 1) {
      const daysInMonth = months[mIdx];
      if (remainingDays < daysInMonth) {
        return {
          year: BS_START_YEAR + yIdx,
          month: mIdx,
          day: remainingDays + 1
        };
      }
      remainingDays -= daysInMonth;
    }
  }
  return null;
}

/**
 * Convert a BS date { year, month (0-11), day (1-32) } to an AD ISO string (YYYY-MM-DD).
 */
export function bsToAd(bsYear, bsMonth, bsDay) {
  const yIdx = bsYear - BS_START_YEAR;
  if (yIdx < 0 || yIdx >= BS_MONTH_DAYS.length) return null;

  let offsetDays = 0;
  for (let i = 0; i < yIdx; i += 1) {
    for (let m = 0; m < 12; m += 1) offsetDays += BS_MONTH_DAYS[i][m];
  }
  for (let m = 0; m < bsMonth; m += 1) {
    offsetDays += BS_MONTH_DAYS[yIdx][m];
  }
  offsetDays += (bsDay - 1);

  const dt = new Date(BS_ANCHOR_UTC + offsetDays * MS_PER_DAY);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthNames(lang, dateSystem) {
  if (dateSystem === 'bs') return BS_MONTHS_NE;
  return (TRANSLATIONS[lang] || TRANSLATIONS.en).months;
}

export const TRANSLATIONS = {
  en: {
    appName: 'Dainiki',
    appNative: 'दैनिकी',
    navHome: 'Home',
    navHistory: 'History',
    navSettings: 'Settings',

    // First launch
    welcomeTitle: 'Welcome to Dainiki',
    welcomeSubtitle: 'Your simple daily money diary',
    chooseLanguage: 'Choose language',
    startingBalanceQ: 'How much money do you have right now?',
    startingBalanceHint: 'You can enter 0 if you want to start fresh.',
    continueBtn: 'Continue',

    // Home
    totalSavings: 'Total savings',
    income: 'Income',
    expense: 'Expense',
    today: 'Today',
    noEntriesToday: 'No entries for today yet.',
    noNote: 'No note',

    // Add / Edit entry
    addIncome: 'Add Income',
    addExpense: 'Add Expense',
    editIncome: 'Edit Income',
    editExpense: 'Edit Expense',
    amount: 'Amount',
    amountPlaceholder: '0',
    amountError: 'Please enter an amount greater than 0.',
    note: 'Note (optional)',
    notePlaceholderIncome: 'e.g. from Baba, salary, shop',
    notePlaceholderExpense: 'e.g. milk, school snack, bus',
    date: 'Date',
    save: 'Save',
    cancel: 'Cancel',
    savedToast: 'Saved',
    updatedToast: 'Updated',
    deletedToast: 'Deleted',

    // Voice typing
    speak: 'Speak',
    listening: 'Listening…',
    voiceUnavailable: 'Voice typing is not available on this browser.',
    voiceOffline: 'Voice typing needs internet. You can type instead.',
    voiceError: 'Could not hear clearly. Please try again or type.',

    // History
    monthView: 'Month',
    yearView: 'Year',
    prev: 'Prev',
    next: 'Next',
    totalIncome: 'Total income',
    totalExpense: 'Total expense',
    net: 'Net',
    noEntriesMonth: 'No entries for this month.',
    noEntriesYear: 'No entries for this year.',
    edit: 'Edit',
    delete: 'Delete',
    areYouSure: 'Are you sure you want to delete this entry?',
    yes: 'Yes',
    no: 'No',
    close: 'Close',
    chartTitle: 'Income vs Expense',

    // Starting balance
    startingBalance: 'Starting balance',
    change: 'Change',
    startingBalanceExplain: 'This is the money you had when you began using Dainiki. Total savings = this amount + income - expenses.',
    startingBalanceInvalid: 'Please enter 0 or a positive amount.',

    // Settings
    language: 'Language',
    dateFormat: 'Date',
    dateAd: 'English date (AD)',
    dateBs: 'Nepali date (BS)',
    digitsLabel: 'Use Western digits (0-9)',
    textSize: 'Text size',
    sizeSmall: 'Small',
    sizeMedium: 'Medium',
    sizeLarge: 'Large',
    currency: 'Currency symbol',
    pinLock: 'PIN lock',
    pinOff: 'Off',
    pinOn: 'On',
    turnOnPin: 'Turn on PIN lock',
    changePin: 'Change PIN',
    turnOffPin: 'Turn off PIN lock',
    pinWarning: 'If you forget this PIN, all your saved data will be lost. Please save a backup regularly.',
    backupExport: 'Backup & Export',
    exportMonthPdf: 'Export month as PDF',
    exportYearPdf: 'Export year as PDF',
    exportJson: 'Export all data (backup file)',
    importJson: 'Import from backup file',
    backupReminder: 'Save a backup now and then, so you never lose your records.',
    exportReady: 'Backup ready.',
    importSuccess: 'Backup imported.',
    importError: 'Could not read that backup file.',
    importConfirm: 'This will replace your current entries and settings with the backup file. Continue?',
    pdfHint: 'Choose "Save as PDF" in the print window to save a PDF file.',
    pdfNoPopup: 'Could not open print preview. Please allow popups and try again.',
    share: 'Share',

    // PIN screens
    enterPin: 'Enter your 4-digit PIN',
    enterCurrentPin: 'Enter your current PIN',
    choosePin: 'Choose a new 4-digit PIN',
    confirmPin: 'Confirm your 4-digit PIN',
    wrongPin: 'Wrong PIN. Please try again.',
    pinLockedWait: 'Too many wrong tries. Please wait {s} seconds.',
    pinMismatch: 'PINs did not match. Try again.',
    pinEnabledToast: 'Saved',
    pinDisabledToast: 'Saved',
    forgotPin: 'Forgot PIN',
    forgotPinTitle: 'Reset PIN and erase data?',
    forgotPinMsg1: 'Resetting your PIN will erase all your saved entries and settings on this device.',
    forgotPinMsg2: 'Are you really sure? This cannot be undone.',
    eraseAndReset: 'Yes, erase everything',
    clearKey: 'Clear',
    backKey: 'Del',

    // About
    about: 'About',
    version: 'Version',
    author: 'Author',
    website: 'Website',
    privacyNote: 'All your data stays safe on your device.',

    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ]
  },

  ne: {
    appName: 'दैनिकी',
    appNative: 'Dainiki',
    navHome: 'होम',
    navHistory: 'इतिहास',
    navSettings: 'सेटिङ',

    // First launch
    welcomeTitle: 'दैनिकीमा स्वागत छ',
    welcomeSubtitle: 'तपाईंको सजिलो दैनिक पैसाको डायरी',
    chooseLanguage: 'भाषा छान्नुहोस्',
    startingBalanceQ: 'अहिले तपाईंसँग कति पैसा छ?',
    startingBalanceHint: 'नयाँ सुरु गर्न ० लेख्न सक्नुहुन्छ।',
    continueBtn: 'अगाडि बढ्नुहोस्',

    // Home
    totalSavings: 'कुल बचत',
    income: 'कमाइ',
    expense: 'खर्च',
    today: 'आज',
    noEntriesToday: 'आजको लागि कुनै हिसाब राखिएको छैन।',
    noNote: 'कुनै टिप्पणी छैन',

    // Add / Edit entry
    addIncome: 'कमाइ थप्नुहोस्',
    addExpense: 'खर्च थप्नुहोस्',
    editIncome: 'कमाइ सच्याउनुहोस्',
    editExpense: 'खर्च सच्याउनुहोस्',
    amount: 'रकम',
    amountPlaceholder: '०',
    amountError: 'कृपया ० भन्दा बढी रकम लेख्नुहोस्।',
    note: 'टिप्पणी (ऐच्छिक)',
    notePlaceholderIncome: 'जस्तै: बाबाबाट, तलब, पसल',
    notePlaceholderExpense: 'जस्तै: दूध, खाजा, बस भाडा',
    date: 'मिति',
    save: 'राख्नुहोस्',
    cancel: 'रद्द गर्नुहोस्',
    savedToast: 'राखियो',
    updatedToast: 'सच्याइयो',
    deletedToast: 'हटाइयो',

    // Voice typing
    speak: 'बोल्नुहोस्',
    listening: 'सुन्दै छु…',
    voiceUnavailable: 'यो ब्राउजरमा बोलेर लेख्ने सुविधा छैन।',
    voiceOffline: 'बोलेर लेख्न इन्टरनेट चाहिन्छ। हातले टाइप गर्नुहोस्।',
    voiceError: 'राम्रोसँग सुनिएन। फेरि प्रयास गर्नुहोस् वा टाइप गर्नुहोस्।',

    // History
    monthView: 'महिना',
    yearView: 'वर्ष',
    prev: 'अघिल्लो',
    next: 'अर्को',
    totalIncome: 'कुल कमाइ',
    totalExpense: 'कुल खर्च',
    net: 'बाँकी',
    noEntriesMonth: 'यो महिनामा कुनै हिसाब छैन।',
    noEntriesYear: 'यो वर्षमा कुनै हिसाब छैन।',
    edit: 'सच्याउनुहोस्',
    delete: 'हटाउनुहोस्',
    areYouSure: 'के तपाईं पक्का यो हिसाब हटाउन चाहनुहुन्छ?',
    yes: 'हो',
    no: 'होइन',
    close: 'बन्द गर्नुहोस्',
    chartTitle: 'कमाइ र खर्च',

    // Starting balance
    startingBalance: 'सुरुको बचत',
    change: 'बदल्नुहोस्',
    startingBalanceExplain: 'यो तपाईंले दैनिकी चलाउन सुरु गर्दा तपाईंसँग भएको पैसा हो। कुल बचत = यो रकम + कमाइ - खर्च।',
    startingBalanceInvalid: 'कृपया ० वा त्योभन्दा बढी रकम लेख्नुहोस्।',

    // Settings
    language: 'भाषा',
    dateFormat: 'मिति',
    dateAd: 'अङ्ग्रेजी मिति (AD)',
    dateBs: 'नेपाली मिति (BS)',
    digitsLabel: 'अङ्ग्रेजी अङ्क प्रयोग गर्नुहोस् (0-9)',
    textSize: 'अक्षरको आकार',
    sizeSmall: 'सानो',
    sizeMedium: 'मझौला',
    sizeLarge: 'ठूलो',
    currency: 'मुद्रा चिन्ह',
    pinLock: 'पिन लक',
    pinOff: 'बन्द',
    pinOn: 'चालु',
    turnOnPin: 'पिन लक राख्नुहोस्',
    changePin: 'पिन बदल्नुहोस्',
    turnOffPin: 'पिन लक हटाउनुहोस्',
    pinWarning: 'यदि तपाईंले यो पिन बिर्सनुभयो भने, सबै बचत गरिएको डाटा हराउनेछ। कृपया नियमित रूपमा ब्याकअप राख्नुहोस्।',
    backupExport: 'ब्याकअप र निर्यात',
    exportMonthPdf: 'महिनाको PDF निकाल्नुहोस्',
    exportYearPdf: 'वर्षको PDF निकाल्नुहोस्',
    exportJson: 'सबै डाटा ब्याकअप गर्नुहोस् (JSON)',
    importJson: 'ब्याकअप फाइलबाट ल्याउनुहोस्',
    backupReminder: 'कहिलेकाहीं ब्याकअप राख्नुहोस्, ताकि तपाईंको हिसाब कहिल्यै नहराओस्।',
    exportReady: 'ब्याकअप तयार छ।',
    importSuccess: 'ब्याकअप राखियो।',
    importError: 'यो ब्याकअप फाइल पढ्न सकिएन।',
    importConfirm: 'यसो गर्दा अहिलेको हिसाब र सेटिङ ब्याकअप फाइलले साटिनेछ। अगाडि बढ्ने?',
    pdfHint: 'PDF बचत गर्न प्रिन्ट स्क्रिनमा "Save as PDF" छान्नुहोस्।',
    pdfNoPopup: 'प्रिन्ट स्क्रिन खोल्न सकिएन। कृपया पपअप अनुमति दिनुहोस्।',
    share: 'सेयर गर्नुहोस्',

    // PIN screens
    enterPin: 'आफ्नो ४ अङ्कको पिन राख्नुहोस्',
    enterCurrentPin: 'अहिलेको ४ अङ्कको पिन राख्नुहोस्',
    choosePin: 'नयाँ ४ अङ्कको पिन छान्नुहोस्',
    confirmPin: 'पिन फेरि राख्नुहोस्',
    wrongPin: 'पिन मिलेन। फेरि प्रयास गर्नुहोस्।',
    pinLockedWait: 'धेरै पटक गलत भयो। कृपया {s} सेकेन्ड पर्खनुहोस्।',
    pinMismatch: 'दुवै पिन मिलेन। फेरि सुरु गर्नुहोस्।',
    pinEnabledToast: 'राखियो',
    pinDisabledToast: 'राखियो',
    forgotPin: 'पिन बिर्सें',
    forgotPinTitle: 'पिन रिसेट गरी सबै डाटा हटाउने?',
    forgotPinMsg1: 'पिन रिसेट गर्दा यो डिभाइसमा भएका सबै हिसाब र सेटिङ हट्नेछन्।',
    forgotPinMsg2: 'के तपाईं साँच्चै पक्का हुनुहुन्छ? यो फिर्ता गर्न सकिँदैन।',
    eraseAndReset: 'हो, सबै हटाउनुहोस्',
    clearKey: 'मेट्नु',
    backKey: 'हटाउ',

    // About
    about: 'बारेमा',
    version: 'संस्करण',
    author: 'निर्माता',
    website: 'वेबसाइट',
    privacyNote: 'तपाईंको सबै डाटा यही डिभाइसमा सुरक्षित रहन्छ।',

    months: [
      'जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन',
      'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'
    ]
  },

  hi: {
    appName: 'दैनिकी',
    appNative: 'Dainiki',
    navHome: 'होम',
    navHistory: 'हिसाब',
    navSettings: 'सेटिंग',

    // First launch
    welcomeTitle: 'दैनिकी में स्वागत है',
    welcomeSubtitle: 'आपकी आसान रोज़ाना पैसों की डायरी',
    chooseLanguage: 'भाषा चुनें',
    startingBalanceQ: 'अभी आपके पास कितने पैसे हैं?',
    startingBalanceHint: 'नई शुरुआत के लिए ० लिख सकते हैं।',
    continueBtn: 'आगे बढ़ें',

    // Home
    totalSavings: 'कुल बचत',
    income: 'आमदनी',
    expense: 'खर्च',
    today: 'आज',
    noEntriesToday: 'आज के लिए अभी कोई हिसाब नहीं है।',
    noNote: 'कोई नोट नहीं',

    // Add / Edit entry
    addIncome: 'आमदनी जोड़ें',
    addExpense: 'खर्च जोड़ें',
    editIncome: 'आमदनी बदलें',
    editExpense: 'खर्च बदलें',
    amount: 'रकम',
    amountPlaceholder: '०',
    amountError: 'कृपया ० से ज़्यादा रकम लिखें।',
    note: 'नोट (वैकल्पिक)',
    notePlaceholderIncome: 'जैसे: पापा से, तनख्वाह, दुकान',
    notePlaceholderExpense: 'जैसे: दूध, नाश्ता, बस किराया',
    date: 'तारीख़',
    save: 'सेव करें',
    cancel: 'रद्द करें',
    savedToast: 'सेव हो गया',
    updatedToast: 'बदल दिया गया',
    deletedToast: 'हटा दिया गया',

    // Voice typing
    speak: 'बोलें',
    listening: 'सुन रहा हूँ…',
    voiceUnavailable: 'इस ब्राउज़र में बोलकर लिखने की सुविधा नहीं है।',
    voiceOffline: 'बोलकर लिखने के लिए इंटरनेट चाहिए। कृपया टाइप करें।',
    voiceError: 'साफ़ सुनाई नहीं दिया। फिर कोशिश करें या टाइप करें।',

    // History
    monthView: 'महीना',
    yearView: 'साल',
    prev: 'पिछला',
    next: 'अगला',
    totalIncome: 'कुल आमदनी',
    totalExpense: 'कुल खर्च',
    net: 'बचा हुआ',
    noEntriesMonth: 'इस महीने कोई हिसाब नहीं है।',
    noEntriesYear: 'इस साल कोई हिसाब नहीं है।',
    edit: 'बदलें',
    delete: 'हटाएँ',
    areYouSure: 'क्या आप सच में यह हिसाब हटाना चाहते हैं?',
    yes: 'हाँ',
    no: 'नहीं',
    close: 'बंद करें',
    chartTitle: 'आमदनी और खर्च',

    // Starting balance
    startingBalance: 'शुरुआती बचत',
    change: 'बदलें',
    startingBalanceExplain: 'यह वह पैसा है जो आपके पास दैनिकी शुरू करते समय था। कुल बचत = यह रकम + आमदनी - खर्च।',
    startingBalanceInvalid: 'कृपया ० या उससे ज़्यादा रकम लिखें।',

    // Settings
    language: 'भाषा',
    dateFormat: 'तारीख़',
    dateAd: 'अंग्रेज़ी तारीख़ (AD)',
    dateBs: 'नेपाली तारीख़ (BS)',
    digitsLabel: 'अंग्रेज़ी अंक इस्तेमाल करें (0-9)',
    textSize: 'अक्षर का आकार',
    sizeSmall: 'छोटा',
    sizeMedium: 'सामान्य',
    sizeLarge: 'बड़ा',
    currency: 'मुद्रा चिन्ह',
    pinLock: 'पिन लॉक',
    pinOff: 'बंद',
    pinOn: 'चालू',
    turnOnPin: 'पिन लॉक चालू करें',
    changePin: 'पिन बदलें',
    turnOffPin: 'पिन लॉक बंद करें',
    pinWarning: 'अगर आप यह पिन भूल जाते हैं, तो आपका सारा सेव किया डेटा खो जाएगा। कृपया नियमित रूप से बैकअप सेव करें।',
    backupExport: 'बैकअप और एक्सपोर्ट',
    exportMonthPdf: 'महीने का PDF निकालें',
    exportYearPdf: 'साल का PDF निकालें',
    exportJson: 'सारा डेटा बैकअप करें (JSON)',
    importJson: 'बैकअप फ़ाइल से वापस लाएँ',
    backupReminder: 'समय-समय पर बैकअप सेव करें, ताकि आपका हिसाब कभी न खोए।',
    exportReady: 'बैकअप तैयार है।',
    importSuccess: 'बैकअप लोड हो गया।',
    importError: 'यह बैकअप फ़ाइल पढ़ी नहीं जा सकी।',
    importConfirm: 'इससे आपका अभी का हिसाब और सेटिंग बैकअप फ़ाइल से बदल जाएँगे। आगे बढ़ें?',
    pdfHint: 'PDF सेव करने के लिए प्रिंट विंडो में "Save as PDF" चुनें।',
    pdfNoPopup: 'प्रिंट विंडो नहीं खुल सकी। कृपया पॉपअप की अनुमति दें।',
    share: 'शेयर करें',

    // PIN screens
    enterPin: 'अपना ४ अंकों का पिन डालें',
    enterCurrentPin: 'अपना अभी का ४ अंकों का पिन डालें',
    choosePin: 'नया ४ अंकों का पिन चुनें',
    confirmPin: 'पिन फिर से डालें',
    wrongPin: 'गलत पिन। कृपया फिर कोशिश करें।',
    pinLockedWait: 'बहुत बार गलत हुआ। कृपया {s} सेकंड इंतज़ार करें।',
    pinMismatch: 'दोनों पिन अलग हैं। फिर से कोशिश करें।',
    pinEnabledToast: 'सेव हो गया',
    pinDisabledToast: 'सेव हो गया',
    forgotPin: 'पिन भूल गए',
    forgotPinTitle: 'पिन रीसेट करके सारा डेटा मिटाएँ?',
    forgotPinMsg1: 'पिन रीसेट करने से इस फ़ोन पर सेव सारा हिसाब और सेटिंग मिट जाएँगे।',
    forgotPinMsg2: 'क्या आप सच में पक्का हैं? इसे वापस नहीं लाया जा सकता।',
    eraseAndReset: 'हाँ, सब मिटा दें',
    clearKey: 'साफ़',
    backKey: 'हटाएँ',

    // About
    about: 'बारे में',
    version: 'वर्ज़न',
    author: 'निर्माता',
    website: 'वेबसाइट',
    privacyNote: 'आपका सारा डेटा इसी डिवाइस पर सुरक्षित रहता है।',

    months: [
      'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
      'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'
    ]
  }
};

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toDevanagariDigits(str) {
  return String(str).replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
}

export function normalizeDigits(str) {
  return String(str).replace(/[०-९]/g, (ch) => String(DEVANAGARI_DIGITS.indexOf(ch)));
}

export function formatDigits(str, lang, useWesternDigits) {
  const out = String(str);
  if ((lang === 'ne' || lang === 'hi') && !useWesternDigits) {
    return toDevanagariDigits(out);
  }
  return out;
}

export function t(lang, key) {
  const pack = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return pack[key] !== undefined ? pack[key] : (TRANSLATIONS.en[key] ?? key);
}

/**
 * Format a numeric value with grouping.
 * Rs and ₹ use South Asian grouping (1,23,456).
 * £ and $ use Western grouping (123,456).
 */
export function formatNumber(value, currency, lang, useWesternDigits) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const hasDecimals = Math.round(abs * 100) % 100 !== 0;
  const locale = (currency === 'Rs' || currency === '₹') ? 'en-IN' : 'en-US';
  const formatted = abs.toLocaleString(locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2
  });
  return formatDigits(formatted, lang, useWesternDigits);
}

export function formatMoney(value, settings, options = {}) {
  const { showSign = false, forceSign = null } = options;
  const num = Number(value) || 0;
  const { currency = 'Rs', lang = 'en', useWesternDigits = false } = settings;
  const formattedNum = formatNumber(num, currency, lang, useWesternDigits);

  let sign = '';
  if (forceSign === '+') sign = '+';
  else if (forceSign === '-') sign = '-';
  else if (showSign) sign = num > 0 ? '+' : num < 0 ? '-' : '';
  else if (num < 0) sign = '-';

  const space = currency === 'Rs' ? ' ' : '';
  return `${sign}${currency}${space}${formattedNum}`;
}

/**
 * Format an AD ISO date string (YYYY-MM-DD) according to settings.dateSystem ('ad' or 'bs').
 */
export function formatDateHeading(isoDate, lang, useWesternDigits, dateSystem = 'ad') {
  if (dateSystem === 'bs') {
    const bs = adToBs(isoDate);
    if (bs) {
      const mName = BS_MONTHS_NE[bs.month] || '';
      const dStr = formatDigits(bs.day, lang, useWesternDigits);
      const yStr = formatDigits(bs.year, lang, useWesternDigits);
      return `${dStr} ${mName} ${yStr}`;
    }
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthName = (TRANSLATIONS[lang] || TRANSLATIONS.en).months[(m || 1) - 1] || '';
  const dayStr = formatDigits(d, lang, useWesternDigits);
  const yearStr = formatDigits(y, lang, useWesternDigits);
  return `${dayStr} ${monthName} ${yearStr}`;
}

/**
 * Get { year, month (0-11) } for an AD ISO date in the active dateSystem.
 */
export function getYearMonthForDate(isoDate, dateSystem = 'ad') {
  if (dateSystem === 'bs') {
    const bs = adToBs(isoDate);
    if (bs) return { year: bs.year, month: bs.month };
  }
  const [y, m] = isoDate.split('-').map(Number);
  return { year: y, month: (m || 1) - 1 };
}

export function formatPeriodLabel(year, monthIndex, lang, useWesternDigits, dateSystem = 'ad', isYearMode = false) {
  const yStr = formatDigits(year, lang, useWesternDigits);
  if (isYearMode) return dateSystem === 'bs' ? `${yStr} BS` : yStr;
  const mName = getMonthNames(lang, dateSystem)[monthIndex] || '';
  return `${mName} ${yStr}`;
}

export function formatTime(isoTimestamp, lang, useWesternDigits) {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '';
  const hours = dt.getHours();
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  return formatDigits(`${h12}:${minutes} ${suffix}`, lang, useWesternDigits);
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSpeechLang(lang, currency) {
  if (lang === 'ne') return 'ne-NP';
  if (lang === 'hi') return 'hi-IN';
  if (currency === 'Rs' || currency === '₹') return 'en-IN';
  return 'en-US';
}
