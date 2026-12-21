// Dainiki (दैनिकी) — Backup (JSON) export/import and clean PDF report printing

import { summarizeEntries } from './db.js';
import {
  formatDateHeading,
  formatMoney,
  formatPeriodLabel,
  formatTime,
  getYearMonthForDate,
  t
} from './i18n.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Offer Web Share API if supported for files, otherwise download directly.
 */
export async function shareOrDownloadFile(file) {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        title: file.name,
        files: [file]
      });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}

export async function exportJsonBackup(settings, entries) {
  const payload = {
    app: 'Dainiki',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    startingBalance: Number(settings.startingBalance) || 0,
    startingBalanceDate: settings.startingBalanceDate || null,
    settings: {
      ...settings,
      // Do not export PIN hash/salt or lockout state so backups can always be restored safely
      pinEnabled: false,
      pinHash: null,
      pinSalt: null,
      pinFailedAttempts: 0,
      pinLockoutUntil: 0
    },
    entries
  };

  const json = JSON.stringify(payload, null, 2);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `dainiki-backup-${dateStamp}.json`;
  const file = new File([json], filename, { type: 'application/json' });
  return shareOrDownloadFile(file);
}

export function parseBackupJson(rawText) {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.entries)) {
    throw new Error('Invalid backup structure');
  }

  const cleanEntries = parsed.entries
    .filter((item) => item && typeof item === 'object' && Number(item.amount) > 0 && item.date)
    .map((item) => ({
      id: String(item.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
      type: item.type === 'income' ? 'income' : 'expense',
      amount: Math.round(Number(item.amount) * 100) / 100,
      note: String(item.note || '').trim(),
      date: String(item.date).slice(0, 10),
      createdAt: item.createdAt ? String(item.createdAt) : new Date().toISOString()
    }));

  const rawSettings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
  const lang = ['ne', 'en', 'hi'].includes(rawSettings.lang) ? rawSettings.lang : 'en';
  const defaultDateSystem = lang === 'ne' ? 'bs' : 'ad';

  const startingBalance = parsed.startingBalance !== undefined
    ? (Number(parsed.startingBalance) || 0)
    : (Number(rawSettings.startingBalance) || 0);

  const startingBalanceDate = parsed.startingBalanceDate
    || rawSettings.startingBalanceDate
    || (cleanEntries.length > 0 ? cleanEntries[cleanEntries.length - 1].date : null);

  const cleanSettings = {
    onboarded: true,
    lang,
    dateSystem: ['ad', 'bs'].includes(rawSettings.dateSystem) ? rawSettings.dateSystem : defaultDateSystem,
    useWesternDigits: Boolean(rawSettings.useWesternDigits),
    fontSize: ['small', 'medium', 'large'].includes(rawSettings.fontSize) ? rawSettings.fontSize : 'medium',
    currency: ['Rs', '₹', '£', '$'].includes(rawSettings.currency) ? rawSettings.currency : 'Rs',
    startingBalance: Math.max(0, Math.round(startingBalance * 100) / 100),
    startingBalanceDate: startingBalanceDate ? String(startingBalanceDate).slice(0, 10) : null,
    pinEnabled: false,
    pinHash: null,
    pinSalt: null,
    pinFailedAttempts: 0,
    pinLockoutUntil: 0
  };

  return { settings: cleanSettings, entries: cleanEntries };
}

function groupByDate(entries) {
  const map = new Map();
  for (const e of entries) {
    if (!map.has(e.date)) map.set(e.date, []);
    map.get(e.date).push(e);
  }
  return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
}

function buildReportHtml({ title, subtitle, entries, settings, emptyKey }) {
  const lang = settings.lang;
  const dateSystem = settings.dateSystem || 'ad';
  const totals = summarizeEntries(entries);
  const groups = groupByDate(entries);
  const startingStr = formatMoney(settings.startingBalance || 0, settings);
  const startingDateText = settings.startingBalanceDate
    ? ` (${formatDateHeading(settings.startingBalanceDate, lang, settings.useWesternDigits, dateSystem)})`
    : '';

  const daysHtml = groups.length === 0
    ? `<p class="empty">${escapeHtml(t(lang, emptyKey))}</p>`
    : groups.map(([date, list]) => {
      const dayTotals = summarizeEntries(list);
      const rows = list.map((item) => {
        const isInc = item.type === 'income';
        const amt = formatMoney(item.amount, settings, { forceSign: isInc ? '+' : '-' });
        const noteText = item.note || t(lang, 'noNote');
        const timeText = formatTime(item.createdAt, lang, settings.useWesternDigits);
        return `
          <tr>
            <td>${escapeHtml(noteText)}</td>
            <td class="time">${escapeHtml(timeText)}</td>
            <td class="amt ${isInc ? 'inc' : 'exp'}">${escapeHtml(amt)}</td>
          </tr>
        `;
      }).join('');

      return `
        <section class="day">
          <div class="day-head">
            <strong>${escapeHtml(formatDateHeading(date, lang, settings.useWesternDigits, dateSystem))}</strong>
            <span>
              <span class="inc">${escapeHtml(formatMoney(dayTotals.income, settings, { forceSign: '+' }))}</span>
              &nbsp;|&nbsp;
              <span class="exp">${escapeHtml(formatMoney(dayTotals.expense, settings, { forceSign: '-' }))}</span>
            </span>
          </div>
          <table>
            <tbody>${rows}</tbody>
          </table>
        </section>
      `;
    }).join('');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)} — ${escapeHtml(subtitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, "Segoe UI", "Noto Sans Devanagari", "Nirmala UI", Arial, sans-serif;
      color: #14181F;
      margin: 24px;
      line-height: 1.45;
    }
    header {
      border-bottom: 2px solid #15803D;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    h1 { margin: 0 0 4px; font-size: 24px; }
    .sub { margin: 0; color: #4B5563; font-size: 16px; }
    .start-row { margin: 6px 0 0; font-size: 14px; color: #14532D; font-weight: 700; }
    .summary {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 22px;
    }
    .sum-box {
      border: 1px solid #D9DFE6;
      border-radius: 10px;
      padding: 12px;
      background: #F8FAFC;
    }
    .sum-label { font-size: 13px; color: #4B5563; margin-bottom: 4px; }
    .sum-val { font-size: 18px; font-weight: 800; }
    .inc { color: #15803D; }
    .exp { color: #B91C1C; }
    .day { margin-bottom: 16px; page-break-inside: avoid; }
    .day-head {
      display: flex;
      justify-content: space-between;
      border-bottom: 1px solid #CBD5E1;
      padding: 6px 0;
      font-size: 15px;
    }
    table { width: 100%; border-collapse: collapse; }
    td {
      padding: 7px 4px;
      border-bottom: 1px solid #F1F5F9;
      font-size: 14px;
      vertical-align: top;
    }
    td.time { color: #64748B; white-space: nowrap; width: 90px; }
    td.amt { text-align: right; font-weight: 700; white-space: nowrap; width: 130px; }
    .empty { color: #64748B; font-style: italic; }
    footer {
      margin-top: 28px;
      font-size: 12px;
      color: #64748B;
      border-top: 1px solid #E2E8F0;
      padding-top: 10px;
    }
    @media print {
      body { margin: 12px; }
    }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(title)}</h1>
    <p class="sub">${escapeHtml(subtitle)}</p>
    <p class="start-row">${escapeHtml(t(lang, 'startingBalance'))}: ${escapeHtml(startingStr)}${escapeHtml(startingDateText)}</p>
  </header>

  <div class="summary">
    <div class="sum-box">
      <div class="sum-label">${escapeHtml(t(lang, 'totalIncome'))}</div>
      <div class="sum-val inc">${escapeHtml(formatMoney(totals.income, settings, { forceSign: '+' }))}</div>
    </div>
    <div class="sum-box">
      <div class="sum-label">${escapeHtml(t(lang, 'totalExpense'))}</div>
      <div class="sum-val exp">${escapeHtml(formatMoney(totals.expense, settings, { forceSign: '-' }))}</div>
    </div>
    <div class="sum-box">
      <div class="sum-label">${escapeHtml(t(lang, 'net'))}</div>
      <div class="sum-val ${totals.net < 0 ? 'exp' : 'inc'}">${escapeHtml(formatMoney(totals.net, settings, { showSign: true }))}</div>
    </div>
  </div>

  ${daysHtml}

  <footer>
    ${escapeHtml(t(lang, 'appName'))} (${escapeHtml(t(lang, 'appNative'))}) — ${escapeHtml(t(lang, 'privacyNote'))}
  </footer>
</body>
</html>`;
}

/**
 * Open a clean print-friendly report so the user can save directly as PDF with full Devanagari and BS/AD support.
 */
export function exportReportPdf({ mode, year, monthIndex, entries, settings }) {
  const lang = settings.lang;
  const dateSystem = settings.dateSystem || 'ad';

  let filtered;
  let subtitle;
  let emptyKey;
  if (mode === 'year') {
    filtered = entries.filter((e) => getYearMonthForDate(e.date, dateSystem).year === year);
    subtitle = formatPeriodLabel(year, monthIndex, lang, settings.useWesternDigits, dateSystem, true);
    emptyKey = 'noEntriesYear';
  } else {
    filtered = entries.filter((e) => {
      const ym = getYearMonthForDate(e.date, dateSystem);
      return ym.year === year && ym.month === monthIndex;
    });
    subtitle = formatPeriodLabel(year, monthIndex, lang, settings.useWesternDigits, dateSystem, false);
    emptyKey = 'noEntriesMonth';
  }

  const html = buildReportHtml({
    title: `${t(lang, 'appName')} (${t(lang, 'appNative')})`,
    subtitle,
    entries: filtered,
    settings,
    emptyKey
  });

  const win = window.open('', '_blank', 'width=820,height=700');
  if (!win) {
    return false;
  }

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();

  setTimeout(() => {
    try {
      win.print();
    } catch {
      // Ignore if print dialog was dismissed
    }
  }, 300);

  return true;
}
