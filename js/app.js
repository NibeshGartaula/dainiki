// Dainiki (दैनिकी) — Main application module (plain ES modules, zero frameworks)

import {
  addEntry,
  calculateBalance,
  deleteEntry,
  getAllEntries,
  getSettings,
  replaceAllData,
  requestPersistentStorage,
  saveSettings,
  summarizeEntries,
  updateEntry,
  wipeAllData
} from './db.js';
import {
  BS_MAX_YEAR,
  BS_MIN_YEAR,
  formatDateHeading,
  formatDigits,
  formatMoney,
  formatPeriodLabel,
  formatTime,
  getMonthNames,
  getYearMonthForDate,
  normalizeDigits,
  t,
  todayISO
} from './i18n.js';
import { renderBarChartSVG } from './chart.js';
import { generateSalt, hashPin, verifyPin } from './lock.js';
import { isVoiceSupported, startVoiceInput } from './voice.js';
import { exportJsonBackup, exportReportPdf, parseBackupJson } from './export.js';

const APP_VERSION = '1.0';
const WEBSITE_DISPLAY = 'nibeshgartaula.com.np';
const WEBSITE_URL = 'https://nibeshgartaula.com.np';
const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 30 * 1000;

const todayStart = todayISO();
const initYm = getYearMonthForDate(todayStart, 'ad');

const state = {
  settings: null,
  entries: [],
  screen: 'home', // 'onboarding' | 'pin-unlock' | 'pin-setup' | 'pin-verify' | 'home' | 'entry' | 'history' | 'settings' | 'starting-balance'
  entryMode: 'income',
  editingEntry: null,
  historyMode: 'month',
  historyYear: initYm.year,
  historyMonth: initYm.month,
  unlocked: false,
  pinBuffer: '',
  pinFirst: '',
  pinSetupStep: 'choose', // 'choose' | 'confirm'
  pinVerifyAction: null, // 'disable' | 'change' | 'starting-balance'
  pinError: '',
  pinLockTimer: null,
  activeVoice: null,
  toastTimer: null
};

const appEl = document.getElementById('app');
const toastEl = document.getElementById('toast');
const modalRootEl = document.getElementById('modal-root');
const importInputEl = document.getElementById('import-file-input');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tr(key) {
  return t(state.settings?.lang || 'en', key);
}

/**
 * Apply root html font-size (Small 15px, Medium 18px, Large 22px) and document language.
 */
function applyAppearance() {
  if (!state.settings) return;
  const size = ['small', 'medium', 'large'].includes(state.settings.fontSize)
    ? state.settings.fontSize
    : 'medium';
  document.documentElement.lang = state.settings.lang;
  document.documentElement.setAttribute('data-font-size', size);
  document.body.setAttribute('data-font-size', size);
}

function showToast(message) {
  if (state.toastTimer) clearTimeout(state.toastTimer);
  toastEl.textContent = message;
  toastEl.hidden = false;
  state.toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

function stopVoiceIfActive() {
  if (state.activeVoice) {
    state.activeVoice.stop();
    state.activeVoice = null;
  }
}

function clearPinLockTimer() {
  if (state.pinLockTimer) {
    clearInterval(state.pinLockTimer);
    state.pinLockTimer = null;
  }
}

function getLockoutRemainingSeconds() {
  const until = Number(state.settings?.pinLockoutUntil) || 0;
  const diff = until - Date.now();
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

function syncHistoryToToday() {
  const ym = getYearMonthForDate(todayISO(), state.settings.dateSystem || 'ad');
  state.historyYear = ym.year;
  state.historyMonth = ym.month;
}

function getStartingBalanceDate() {
  if (state.settings.startingBalanceDate) return state.settings.startingBalanceDate;
  if (state.entries.length > 0) {
    return state.entries[state.entries.length - 1].date;
  }
  return todayISO();
}

function closeModal() {
  modalRootEl.innerHTML = '';
}

function openModal(html) {
  modalRootEl.innerHTML = `
    <div class="modal-backdrop" role="dialog" aria-modal="true">
      <div class="modal-card">${html}</div>
    </div>
  `;
  const backdrop = modalRootEl.querySelector('.modal-backdrop');
  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {
        // Silently ignore in unsupported preview contexts
      });
    });
  }
}

async function init() {
  registerServiceWorker();
  await requestPersistentStorage();

  state.settings = await getSettings();
  state.entries = await getAllEntries();

  // Ensure default dateSystem for older installs missing this key
  if (!['ad', 'bs'].includes(state.settings.dateSystem)) {
    state.settings.dateSystem = state.settings.lang === 'ne' ? 'bs' : 'ad';
  }

  // Ensure startingBalanceDate exists for older installs
  if (state.settings.onboarded && !state.settings.startingBalanceDate) {
    state.settings.startingBalanceDate = getStartingBalanceDate();
    await saveSettings({ startingBalanceDate: state.settings.startingBalanceDate });
  }

  // Apply text size & language BEFORE rendering the first screen
  applyAppearance();
  syncHistoryToToday();

  if (!state.settings.onboarded) {
    state.screen = 'onboarding';
  } else if (state.settings.pinEnabled && state.settings.pinHash) {
    state.screen = 'pin-unlock';
    state.unlocked = false;
  } else {
    state.screen = 'home';
    state.unlocked = true;
  }

  importInputEl.addEventListener('change', handleImportFileSelected);
  render();
}

function renderBottomNav(active) {
  return `
    <nav class="bottom-nav" aria-label="Main navigation">
      <button type="button" class="nav-btn ${active === 'home' ? 'nav-btn--active' : ''}" data-nav="home">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20h14V9.5" />
        </svg>
        <span>${escapeHtml(tr('navHome'))}</span>
      </button>
      <button type="button" class="nav-btn ${active === 'history' ? 'nav-btn--active' : ''}" data-nav="history">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <path d="M8 2v4M16 2v4M3 9h18" />
          <path d="M8 14h4M8 17h8" />
        </svg>
        <span>${escapeHtml(tr('navHistory'))}</span>
      </button>
      <button type="button" class="nav-btn ${active === 'settings' ? 'nav-btn--active' : ''}" data-nav="settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3.5" />
          <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" />
        </svg>
        <span>${escapeHtml(tr('navSettings'))}</span>
      </button>
    </nav>
  `;
}

function bindBottomNav() {
  appEl.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopVoiceIfActive();
      clearPinLockTimer();
      state.screen = btn.dataset.nav;
      render();
    });
  });
}

function render() {
  clearPinLockTimer();
  applyAppearance();
  switch (state.screen) {
    case 'onboarding':
      renderOnboarding();
      break;
    case 'pin-unlock':
      renderPinScreen('unlock');
      break;
    case 'pin-verify':
      renderPinScreen('verify');
      break;
    case 'pin-setup':
      renderPinScreen('setup');
      break;
    case 'starting-balance':
      renderStartingBalanceScreen();
      break;
    case 'entry':
      renderEntryScreen();
      break;
    case 'history':
      renderHistoryScreen();
      break;
    case 'settings':
      renderSettingsScreen();
      break;
    case 'home':
    default:
      renderHomeScreen();
      break;
  }
}

/* ==================== 1. First Launch ==================== */
function renderOnboarding() {
  const { lang } = state.settings;

  appEl.innerHTML = `
    <main class="screen screen--no-nav welcome-screen">
      <div class="welcome-hero">
        <img src="./icons/icon.svg" alt="Dainiki" class="welcome-logo">
        <h1 class="welcome-title">${escapeHtml(tr('welcomeTitle'))}</h1>
        <p class="welcome-subtitle">${escapeHtml(tr('welcomeSubtitle'))}</p>
      </div>

      <section class="card form-stack">
        <div class="field">
          <span class="field-label">${escapeHtml(tr('chooseLanguage'))}</span>
          <div class="pill-group">
            <button type="button" class="pill-btn ${lang === 'ne' ? 'pill-btn--active' : ''}" data-lang="ne">नेपाली</button>
            <button type="button" class="pill-btn ${lang === 'en' ? 'pill-btn--active' : ''}" data-lang="en">English</button>
            <button type="button" class="pill-btn ${lang === 'hi' ? 'pill-btn--active' : ''}" data-lang="hi">हिन्दी</button>
          </div>
        </div>

        <form id="onboarding-form" class="form-stack" novalidate>
          <div class="field">
            <label for="starting-balance" class="field-label">${escapeHtml(tr('startingBalanceQ'))}</label>
            <div class="amount-prefix-wrap">
              <span class="amount-prefix">${escapeHtml(state.settings.currency)}</span>
              <input
                id="starting-balance"
                class="input input--amount"
                type="text"
                inputmode="decimal"
                placeholder="${escapeHtml(tr('amountPlaceholder'))}"
                autocomplete="off"
              >
            </div>
            <p class="field-hint">${escapeHtml(tr('startingBalanceHint'))}</p>
          </div>

          <button type="submit" class="btn btn--primary btn--full">
            ${escapeHtml(tr('continueBtn'))}
          </button>
        </form>
      </section>
    </main>
  `;

  appEl.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = btn.dataset.lang;
      state.settings.lang = nextLang;
      // Default date system per language on first launch only
      state.settings.dateSystem = nextLang === 'ne' ? 'bs' : 'ad';
      if (nextLang === 'hi') state.settings.currency = '₹';
      else if (nextLang === 'ne') state.settings.currency = 'Rs';
      renderOnboarding();
    });
  });

  document.getElementById('onboarding-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = document.getElementById('starting-balance').value.trim();
    const normalized = normalizeDigits(raw).replace(/,/g, '');
    const parsed = normalized === '' ? 0 : Number(normalized);
    const startingBalance = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : 0;

    state.settings = {
      ...state.settings,
      startingBalance,
      startingBalanceDate: todayISO(),
      onboarded: true
    };
    await saveSettings(state.settings);
    syncHistoryToToday();
    state.unlocked = true;
    state.screen = 'home';
    render();
  });
}

/* ==================== 2. Home Screen ==================== */
function renderEntryRow(entry) {
  const isInc = entry.type === 'income';
  const amountStr = formatMoney(entry.amount, state.settings, { forceSign: isInc ? '+' : '-' });
  const noteStr = entry.note || tr('noNote');
  const timeStr = formatTime(entry.createdAt, state.settings.lang, state.settings.useWesternDigits);

  return `
    <li>
      <button type="button" class="entry-item" data-entry-id="${escapeHtml(entry.id)}">
        <div class="entry-main">
          <span class="entry-note">${escapeHtml(noteStr)}</span>
          <span class="entry-time">${escapeHtml(timeStr)}</span>
        </div>
        <span class="entry-amount ${isInc ? 'entry-amount--income' : 'entry-amount--expense'}">
          ${escapeHtml(amountStr)}
        </span>
      </button>
    </li>
  `;
}

function bindEntryClicks() {
  appEl.querySelectorAll('[data-entry-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const entry = state.entries.find((e) => e.id === btn.dataset.entryId);
      if (entry) openEntryActions(entry);
    });
  });
}

function openEntryActions(entry) {
  const isInc = entry.type === 'income';
  const amtStr = formatMoney(entry.amount, state.settings, { forceSign: isInc ? '+' : '-' });
  const dateDisplay = formatDateHeading(
    entry.date,
    state.settings.lang,
    state.settings.useWesternDigits,
    state.settings.dateSystem || 'ad'
  );

  openModal(`
    <h2 class="modal-title">${escapeHtml(amtStr)} — ${escapeHtml(entry.note || tr('noNote'))}</h2>
    <p class="modal-text">${escapeHtml(dateDisplay)}</p>
    <div class="stack-btns">
      <button type="button" class="btn btn--primary btn--full" id="modal-edit-btn">${escapeHtml(tr('edit'))}</button>
      <button type="button" class="btn btn--danger btn--full" id="modal-delete-btn">${escapeHtml(tr('delete'))}</button>
      <button type="button" class="btn btn--outline btn--full" id="modal-close-btn">${escapeHtml(tr('close'))}</button>
    </div>
  `);

  document.getElementById('modal-edit-btn')?.addEventListener('click', () => {
    closeModal();
    state.editingEntry = entry;
    state.entryMode = entry.type;
    state.screen = 'entry';
    render();
  });

  document.getElementById('modal-delete-btn')?.addEventListener('click', () => {
    openDeleteConfirm(entry);
  });

  document.getElementById('modal-close-btn')?.addEventListener('click', closeModal);
}

function openStartingBalanceActions() {
  const sbDate = getStartingBalanceDate();
  const dateDisplay = formatDateHeading(
    sbDate,
    state.settings.lang,
    state.settings.useWesternDigits,
    state.settings.dateSystem || 'ad'
  );
  const amtStr = formatMoney(state.settings.startingBalance || 0, state.settings);

  // Starting balance has Edit only (no Delete)
  openModal(`
    <h2 class="modal-title">${escapeHtml(tr('startingBalance'))}: ${escapeHtml(amtStr)}</h2>
    <p class="modal-text">${escapeHtml(dateDisplay)}</p>
    <div class="stack-btns">
      <button type="button" class="btn btn--primary btn--full" id="modal-edit-sb-btn">${escapeHtml(tr('edit'))}</button>
      <button type="button" class="btn btn--outline btn--full" id="modal-close-sb-btn">${escapeHtml(tr('close'))}</button>
    </div>
  `);

  document.getElementById('modal-edit-sb-btn')?.addEventListener('click', () => {
    closeModal();
    startStartingBalanceEdit();
  });
  document.getElementById('modal-close-sb-btn')?.addEventListener('click', closeModal);
}

function startStartingBalanceEdit() {
  if (state.settings.pinEnabled && state.settings.pinHash) {
    state.pinBuffer = '';
    state.pinError = '';
    state.pinVerifyAction = 'starting-balance';
    state.screen = 'pin-verify';
  } else {
    state.screen = 'starting-balance';
  }
  render();
}

function openDeleteConfirm(entry) {
  openModal(`
    <h2 class="modal-title">${escapeHtml(tr('areYouSure'))}</h2>
    <div class="action-row">
      <button type="button" class="btn btn--outline" id="confirm-no-btn">${escapeHtml(tr('no'))}</button>
      <button type="button" class="btn btn--danger" id="confirm-yes-btn">${escapeHtml(tr('yes'))}</button>
    </div>
  `);

  document.getElementById('confirm-no-btn')?.addEventListener('click', closeModal);
  document.getElementById('confirm-yes-btn')?.addEventListener('click', async () => {
    await deleteEntry(entry.id);
    state.entries = await getAllEntries();
    closeModal();
    showToast(tr('deletedToast'));
    render();
  });
}

function renderHomeScreen() {
  const balance = calculateBalance(state.settings.startingBalance, state.entries);
  const today = todayISO();
  const todayDisplay = formatDateHeading(
    today,
    state.settings.lang,
    state.settings.useWesternDigits,
    state.settings.dateSystem || 'ad'
  );
  const todayEntries = state.entries.filter((e) => e.date === today);

  appEl.innerHTML = `
    <main class="screen">
      <header class="screen-header">
        <div class="brand-row">
          <img src="./icons/icon.svg" alt="" class="brand-logo" aria-hidden="true">
          <h1 class="brand-name">${escapeHtml(tr('appName'))}</h1>
        </div>
        <p class="header-date">${escapeHtml(todayDisplay)}</p>
      </header>

      <section class="balance-card" aria-label="${escapeHtml(tr('totalSavings'))}">
        <p class="balance-label">${escapeHtml(tr('totalSavings'))}</p>
        <p class="balance-amount ${balance < 0 ? 'balance-amount--negative' : ''}">
          ${escapeHtml(formatMoney(balance, state.settings))}
        </p>
      </section>

      <section class="action-row">
        <button type="button" class="btn big-action-btn big-action-btn--income" id="btn-add-income">
          <span class="big-action-sign" aria-hidden="true">+</span>
          <span>${escapeHtml(tr('income'))}</span>
        </button>
        <button type="button" class="btn big-action-btn big-action-btn--expense" id="btn-add-expense">
          <span class="big-action-sign" aria-hidden="true">-</span>
          <span>${escapeHtml(tr('expense'))}</span>
        </button>
      </section>

      <section class="form-stack" style="gap:0.55rem;">
        <h2 class="section-heading">${escapeHtml(tr('today'))} · ${escapeHtml(todayDisplay)}</h2>
        ${todayEntries.length === 0
          ? `<div class="empty-state">${escapeHtml(tr('noEntriesToday'))}</div>`
          : `<ul class="entry-list">${todayEntries.map(renderEntryRow).join('')}</ul>`}
      </section>
    </main>
    ${renderBottomNav('home')}
  `;

  document.getElementById('btn-add-income').addEventListener('click', () => {
    state.editingEntry = null;
    state.entryMode = 'income';
    state.screen = 'entry';
    render();
  });

  document.getElementById('btn-add-expense').addEventListener('click', () => {
    state.editingEntry = null;
    state.entryMode = 'expense';
    state.screen = 'entry';
    render();
  });

  bindEntryClicks();
  bindBottomNav();
}

/* ==================== 3. Add / Edit Entry Screen ==================== */
function renderEntryScreen() {
  const isEdit = Boolean(state.editingEntry);
  const isInc = state.entryMode === 'income';
  const heading = isEdit
    ? (isInc ? tr('editIncome') : tr('editExpense'))
    : (isInc ? tr('addIncome') : tr('addExpense'));
  const notePlaceholder = isInc ? tr('notePlaceholderIncome') : tr('notePlaceholderExpense');

  const initialAmount = isEdit ? String(state.editingEntry.amount) : '';
  const initialNote = isEdit ? state.editingEntry.note : '';
  const initialDate = isEdit ? state.editingEntry.date : todayISO();
  const dateDisplay = formatDateHeading(
    initialDate,
    state.settings.lang,
    state.settings.useWesternDigits,
    state.settings.dateSystem || 'ad'
  );

  const voiceAvailable = isVoiceSupported();
  const isOnline = navigator.onLine;

  appEl.innerHTML = `
    <main class="screen screen--no-nav">
      <div class="entry-type-banner ${isInc ? 'entry-type-banner--income' : 'entry-type-banner--expense'}">
        ${isInc ? '+' : '-'} ${escapeHtml(heading)}
      </div>

      <form id="entry-form" class="card form-stack" novalidate>
        <div class="field">
          <label for="entry-amount" class="field-label">${escapeHtml(tr('amount'))}</label>
          <div class="amount-prefix-wrap">
            <span class="amount-prefix">${escapeHtml(state.settings.currency)}</span>
            <input
              id="entry-amount"
              class="input input--amount"
              type="text"
              inputmode="decimal"
              value="${escapeHtml(initialAmount)}"
              placeholder="${escapeHtml(tr('amountPlaceholder'))}"
              autocomplete="off"
              autofocus
            >
          </div>
          <p id="entry-error" class="field-error" role="alert" hidden></p>
        </div>

        <div class="field">
          <label for="entry-note" class="field-label">${escapeHtml(tr('note'))}</label>
          <div class="note-row">
            <input
              id="entry-note"
              class="input"
              type="text"
              value="${escapeHtml(initialNote)}"
              placeholder="${escapeHtml(notePlaceholder)}"
              maxlength="120"
            >
            ${voiceAvailable ? `
              <button
                type="button"
                id="mic-btn"
                class="mic-btn"
                aria-label="${escapeHtml(tr('speak'))}"
                ${isOnline ? '' : 'disabled'}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0" />
                  <path d="M12 18v3" />
                </svg>
                <span id="mic-label">${escapeHtml(tr('speak'))}</span>
              </button>
            ` : ''}
          </div>
          <p id="voice-status" class="field-hint" ${(!voiceAvailable || !isOnline) ? '' : 'hidden'}>
            ${escapeHtml(!voiceAvailable ? tr('voiceUnavailable') : (!isOnline ? tr('voiceOffline') : ''))}
          </p>
        </div>

        <div class="field">
          <label for="entry-date" class="field-label">${escapeHtml(tr('date'))}</label>
          <input
            id="entry-date"
            class="input"
            type="date"
            value="${escapeHtml(initialDate)}"
          >
          <p id="entry-date-preview" class="field-hint">${escapeHtml(dateDisplay)}</p>
        </div>

        <button type="submit" class="btn ${isInc ? 'btn--primary' : 'btn--danger'} btn--full">
          ${escapeHtml(tr('save'))}
        </button>

        <button type="button" id="entry-cancel" class="btn btn--link btn--full">
          ${escapeHtml(tr('cancel'))}
        </button>
      </form>
    </main>
  `;

  const amountInput = document.getElementById('entry-amount');
  const noteInput = document.getElementById('entry-note');
  const dateInput = document.getElementById('entry-date');
  const datePreview = document.getElementById('entry-date-preview');
  const errorEl = document.getElementById('entry-error');
  const micBtn = document.getElementById('mic-btn');
  const micLabel = document.getElementById('mic-label');
  const voiceStatus = document.getElementById('voice-status');

  dateInput.addEventListener('change', () => {
    const val = dateInput.value || todayISO();
    datePreview.textContent = formatDateHeading(
      val,
      state.settings.lang,
      state.settings.useWesternDigits,
      state.settings.dateSystem || 'ad'
    );
  });

  setTimeout(() => amountInput?.focus(), 60);

  if (micBtn) {
    micBtn.addEventListener('click', () => {
      if (state.activeVoice) {
        stopVoiceIfActive();
        return;
      }

      voiceStatus.hidden = true;
      state.activeVoice = startVoiceInput({
        lang: state.settings.lang,
        currency: state.settings.currency,
        onStart: () => {
          micBtn.classList.add('mic-btn--listening');
          micLabel.textContent = tr('listening');
        },
        onResult: (text) => {
          noteInput.value = noteInput.value.trim()
            ? `${noteInput.value.trim()} ${text}`
            : text;
        },
        onError: (code) => {
          voiceStatus.textContent = code === 'offline' ? tr('voiceOffline') : tr('voiceError');
          voiceStatus.hidden = false;
        },
        onEnd: () => {
          state.activeVoice = null;
          micBtn.classList.remove('mic-btn--listening');
          micLabel.textContent = tr('speak');
        }
      });
    });
  }

  document.getElementById('entry-cancel').addEventListener('click', () => {
    stopVoiceIfActive();
    state.editingEntry = null;
    state.screen = 'home';
    render();
  });

  document.getElementById('entry-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    stopVoiceIfActive();

    const cleaned = normalizeDigits(amountInput.value).replace(/,/g, '').trim();
    const num = Number(cleaned);
    if (!cleaned || !Number.isFinite(num) || num <= 0) {
      errorEl.textContent = tr('amountError');
      errorEl.hidden = false;
      amountInput.focus();
      return;
    }

    errorEl.hidden = true;
    const note = noteInput.value.trim();
    const date = dateInput.value || todayISO();

    if (isEdit) {
      await updateEntry({
        ...state.editingEntry,
        amount: num,
        note,
        date
      });
      state.entries = await getAllEntries();
      state.editingEntry = null;
      state.screen = 'home';
      showToast(tr('updatedToast'));
    } else {
      await addEntry({
        type: state.entryMode,
        amount: num,
        note,
        date
      });
      state.entries = await getAllEntries();
      state.screen = 'home';
      showToast(tr('savedToast'));
    }

    render();
  });
}

/* ==================== 4. History Screen ==================== */
function renderHistoryScreen() {
  const { lang, useWesternDigits } = state.settings;
  const dateSystem = state.settings.dateSystem || 'ad';
  const monthNames = getMonthNames(lang, dateSystem);
  const isMonth = state.historyMode === 'month';

  const sbDate = getStartingBalanceDate();
  const sbYm = getYearMonthForDate(sbDate, dateSystem);
  const showStartingRow = isMonth && sbYm.year === state.historyYear && sbYm.month === state.historyMonth;

  const startingRowHtml = showStartingRow ? `
    <ul class="entry-list">
      <li>
        <button type="button" class="entry-item entry-item--starting" id="history-starting-row">
          <div class="entry-main">
            <span class="entry-note">${escapeHtml(tr('startingBalance'))}</span>
            <span class="entry-time">${escapeHtml(formatDateHeading(sbDate, lang, useWesternDigits, dateSystem))}</span>
          </div>
          <span class="entry-amount text-income">${escapeHtml(formatMoney(state.settings.startingBalance || 0, state.settings))}</span>
        </button>
      </li>
    </ul>
  ` : '';

  const periodLabel = formatPeriodLabel(
    state.historyYear,
    state.historyMonth,
    lang,
    useWesternDigits,
    dateSystem,
    !isMonth
  );

  let bodyHtml = '';
  let filtered = [];

  if (isMonth) {
    filtered = state.entries.filter((e) => {
      const ym = getYearMonthForDate(e.date, dateSystem);
      return ym.year === state.historyYear && ym.month === state.historyMonth;
    });

    const groupedMap = new Map();
    for (const e of filtered) {
      if (!groupedMap.has(e.date)) groupedMap.set(e.date, []);
      groupedMap.get(e.date).push(e);
    }
    const groups = Array.from(groupedMap.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));

    const entriesHtml = groups.length === 0
      ? (showStartingRow ? '' : `<div class="empty-state">${escapeHtml(tr('noEntriesMonth'))}</div>`)
      : groups.map(([date, list]) => {
        const dt = summarizeEntries(list);
        return `
          <div class="day-group">
            <div class="day-header">
              <span class="day-date">${escapeHtml(formatDateHeading(date, lang, useWesternDigits, dateSystem))}</span>
              <span class="day-totals">
                <span class="text-income">${escapeHtml(formatMoney(dt.income, state.settings, { forceSign: '+' }))}</span>
                <span class="text-expense">${escapeHtml(formatMoney(dt.expense, state.settings, { forceSign: '-' }))}</span>
              </span>
            </div>
            <ul class="entry-list">${list.map(renderEntryRow).join('')}</ul>
          </div>
        `;
      }).join('');

    bodyHtml = `${startingRowHtml}${entriesHtml}`;
  } else {
    filtered = state.entries.filter((e) => getYearMonthForDate(e.date, dateSystem).year === state.historyYear);

    const monthRows = monthNames.map((mName, idx) => {
      const mEntries = filtered.filter((e) => getYearMonthForDate(e.date, dateSystem).month === idx);
      const mt = summarizeEntries(mEntries);
      return `
        <li>
          <button type="button" class="month-row" data-jump-month="${idx}">
            <span class="month-row-name">${escapeHtml(mName)}</span>
            <span class="month-row-vals">
              <span class="text-income">${escapeHtml(formatMoney(mt.income, state.settings, { forceSign: '+' }))}</span>
              <span class="text-expense">${escapeHtml(formatMoney(mt.expense, state.settings, { forceSign: '-' }))}</span>
            </span>
          </button>
        </li>
      `;
    }).join('');

    bodyHtml = `<ul class="month-list">${monthRows}</ul>`;
  }

  const totals = summarizeEntries(filtered);

  appEl.innerHTML = `
    <main class="screen">
      <header class="screen-header">
        <h1 class="screen-title">${escapeHtml(tr('navHistory'))}</h1>
      </header>

      <div class="pill-group" role="tablist" aria-label="View mode">
        <button type="button" class="pill-btn ${isMonth ? 'pill-btn--active' : ''}" data-mode="month">${escapeHtml(tr('monthView'))}</button>
        <button type="button" class="pill-btn ${!isMonth ? 'pill-btn--active' : ''}" data-mode="year">${escapeHtml(tr('yearView'))}</button>
      </div>

      <div class="period-bar">
        <button type="button" class="period-btn" id="period-prev">&larr; ${escapeHtml(tr('prev'))}</button>
        <span class="period-label">${escapeHtml(periodLabel)}</span>
        <button type="button" class="period-btn" id="period-next">${escapeHtml(tr('next'))} &rarr;</button>
      </div>

      <section class="card">
        <div class="summary-grid">
          <div class="summary-box">
            <div class="summary-label">${escapeHtml(tr('totalIncome'))}</div>
            <div class="summary-value text-income">${escapeHtml(formatMoney(totals.income, state.settings, { forceSign: '+' }))}</div>
          </div>
          <div class="summary-box">
            <div class="summary-label">${escapeHtml(tr('totalExpense'))}</div>
            <div class="summary-value text-expense">${escapeHtml(formatMoney(totals.expense, state.settings, { forceSign: '-' }))}</div>
          </div>
          <div class="summary-box summary-box--full">
            <span class="summary-label">${escapeHtml(tr('net'))}</span>
            <span class="summary-value ${totals.net < 0 ? 'text-expense' : 'text-income'}">
              ${escapeHtml(formatMoney(totals.net, state.settings, { showSign: true }))}
            </span>
          </div>
        </div>

        <div class="chart-wrap">
          ${renderBarChartSVG(totals.income, totals.expense, state.settings)}
        </div>
      </section>

      <section class="form-stack" style="gap:0.8rem;">
        ${bodyHtml}
      </section>
    </main>
    ${renderBottomNav('history')}
  `;

  appEl.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.historyMode = btn.dataset.mode;
      renderHistoryScreen();
    });
  });

  document.getElementById('period-prev').addEventListener('click', () => {
    if (isMonth) {
      let nextM = state.historyMonth - 1;
      let nextY = state.historyYear;
      if (nextM < 0) {
        nextM = 11;
        nextY -= 1;
      }
      if (dateSystem === 'bs' && nextY < BS_MIN_YEAR) return;
      state.historyMonth = nextM;
      state.historyYear = nextY;
    } else {
      if (dateSystem === 'bs' && state.historyYear <= BS_MIN_YEAR) return;
      state.historyYear -= 1;
    }
    renderHistoryScreen();
  });

  document.getElementById('period-next').addEventListener('click', () => {
    if (isMonth) {
      let nextM = state.historyMonth + 1;
      let nextY = state.historyYear;
      if (nextM > 11) {
        nextM = 0;
        nextY += 1;
      }
      if (dateSystem === 'bs' && nextY > BS_MAX_YEAR) return;
      state.historyMonth = nextM;
      state.historyYear = nextY;
    } else {
      if (dateSystem === 'bs' && state.historyYear >= BS_MAX_YEAR) return;
      state.historyYear += 1;
    }
    renderHistoryScreen();
  });

  appEl.querySelectorAll('[data-jump-month]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.historyMonth = Number(btn.dataset.jumpMonth);
      state.historyMode = 'month';
      renderHistoryScreen();
    });
  });

  document.getElementById('history-starting-row')?.addEventListener('click', openStartingBalanceActions);

  bindEntryClicks();
  bindBottomNav();
}

/* ==================== 5. Edit Starting Balance Screen ==================== */
function renderStartingBalanceScreen() {
  const current = Number(state.settings.startingBalance) || 0;

  appEl.innerHTML = `
    <main class="screen screen--no-nav">
      <header class="screen-header">
        <h1 class="screen-title">${escapeHtml(tr('startingBalance'))}</h1>
      </header>

      <form id="sb-form" class="card form-stack" novalidate>
        <p class="field-hint">${escapeHtml(tr('startingBalanceExplain'))}</p>

        <div class="field">
          <label for="sb-amount" class="field-label">${escapeHtml(tr('amount'))}</label>
          <div class="amount-prefix-wrap">
            <span class="amount-prefix">${escapeHtml(state.settings.currency)}</span>
            <input
              id="sb-amount"
              class="input input--amount"
              type="text"
              inputmode="decimal"
              value="${escapeHtml(String(current))}"
              placeholder="${escapeHtml(tr('amountPlaceholder'))}"
              autocomplete="off"
              autofocus
            >
          </div>
          <p id="sb-error" class="field-error" role="alert" hidden></p>
        </div>

        <button type="submit" class="btn btn--primary btn--full">${escapeHtml(tr('save'))}</button>
        <button type="button" id="sb-cancel" class="btn btn--link btn--full">${escapeHtml(tr('cancel'))}</button>
      </form>
    </main>
  `;

  const input = document.getElementById('sb-amount');
  const errorEl = document.getElementById('sb-error');
  setTimeout(() => input?.focus(), 60);

  document.getElementById('sb-cancel').addEventListener('click', () => {
    state.screen = 'settings';
    render();
  });

  document.getElementById('sb-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cleaned = normalizeDigits(input.value).replace(/,/g, '').trim();
    const num = cleaned === '' ? 0 : Number(cleaned);
    if (!Number.isFinite(num) || num < 0) {
      errorEl.textContent = tr('startingBalanceInvalid');
      errorEl.hidden = false;
      input.focus();
      return;
    }

    const updatedVal = Math.round(num * 100) / 100;
    const sbDate = getStartingBalanceDate();
    state.settings.startingBalance = updatedVal;
    state.settings.startingBalanceDate = sbDate;
    await saveSettings({ startingBalance: updatedVal, startingBalanceDate: sbDate });

    state.screen = 'home';
    showToast(tr('savedToast'));
    render();
  });
}

/* ==================== 6. Settings Screen ==================== */
function renderSettingsScreen() {
  const { lang, dateSystem = 'ad', useWesternDigits, fontSize, currency, pinEnabled } = state.settings;
  const showDigitsToggle = lang === 'ne' || lang === 'hi';

  appEl.innerHTML = `
    <main class="screen">
      <header class="screen-header">
        <h1 class="screen-title">${escapeHtml(tr('navSettings'))}</h1>
      </header>

      <section class="card settings-group">
        <span class="field-label">${escapeHtml(tr('language'))}</span>
        <div class="pill-group">
          <button type="button" class="pill-btn ${lang === 'ne' ? 'pill-btn--active' : ''}" data-set-lang="ne">नेपाली</button>
          <button type="button" class="pill-btn ${lang === 'en' ? 'pill-btn--active' : ''}" data-set-lang="en">English</button>
          <button type="button" class="pill-btn ${lang === 'hi' ? 'pill-btn--active' : ''}" data-set-lang="hi">हिन्दी</button>
        </div>

        ${showDigitsToggle ? `
          <label class="toggle-row" for="toggle-western-digits">
            <span class="toggle-label">${escapeHtml(tr('digitsLabel'))}</span>
            <input id="toggle-western-digits" type="checkbox" style="width:1.4rem;height:1.4rem;" ${useWesternDigits ? 'checked' : ''}>
          </label>
        ` : ''}
      </section>

      <section class="card settings-group">
        <span class="field-label">${escapeHtml(tr('dateFormat'))}</span>
        <div class="pill-group pill-group--2">
          <button type="button" class="pill-btn ${dateSystem === 'ad' ? 'pill-btn--active' : ''}" data-set-date="ad">${escapeHtml(tr('dateAd'))}</button>
          <button type="button" class="pill-btn ${dateSystem === 'bs' ? 'pill-btn--active' : ''}" data-set-date="bs">${escapeHtml(tr('dateBs'))}</button>
        </div>
      </section>

      <section class="card settings-group">
        <span class="field-label">${escapeHtml(tr('textSize'))}</span>
        <div class="pill-group">
          <button type="button" class="pill-btn ${fontSize === 'small' ? 'pill-btn--active' : ''}" data-set-size="small">${escapeHtml(tr('sizeSmall'))}</button>
          <button type="button" class="pill-btn ${fontSize === 'medium' ? 'pill-btn--active' : ''}" data-set-size="medium">${escapeHtml(tr('sizeMedium'))}</button>
          <button type="button" class="pill-btn ${fontSize === 'large' ? 'pill-btn--active' : ''}" data-set-size="large">${escapeHtml(tr('sizeLarge'))}</button>
        </div>
      </section>

      <section class="card settings-group">
        <span class="field-label">${escapeHtml(tr('currency'))}</span>
        <div class="pill-group pill-group--4">
          <button type="button" class="pill-btn ${currency === 'Rs' ? 'pill-btn--active' : ''}" data-set-currency="Rs">Rs</button>
          <button type="button" class="pill-btn ${currency === '₹' ? 'pill-btn--active' : ''}" data-set-currency="₹">₹</button>
          <button type="button" class="pill-btn ${currency === '£' ? 'pill-btn--active' : ''}" data-set-currency="£">£</button>
          <button type="button" class="pill-btn ${currency === '$' ? 'pill-btn--active' : ''}" data-set-currency="$">$</button>
        </div>
      </section>

      <section class="card settings-group">
        <div class="toggle-row">
          <div>
            <div class="field-label">${escapeHtml(tr('startingBalance'))}</div>
            <div class="starting-balance-value">${escapeHtml(formatMoney(state.settings.startingBalance || 0, state.settings))}</div>
          </div>
          <button type="button" class="btn btn--outline" id="btn-change-sb">${escapeHtml(tr('change'))}</button>
        </div>
      </section>

      <section class="card settings-group">
        <div class="toggle-row">
          <span class="field-label">${escapeHtml(tr('pinLock'))}</span>
          <strong>${escapeHtml(pinEnabled ? tr('pinOn') : tr('pinOff'))}</strong>
        </div>
        ${pinEnabled ? `
          <div class="stack-btns">
            <button type="button" class="btn btn--primary btn--full" id="btn-pin-change">${escapeHtml(tr('changePin'))}</button>
            <button type="button" class="btn btn--outline btn--full" id="btn-pin-off">${escapeHtml(tr('turnOffPin'))}</button>
          </div>
        ` : `
          <button type="button" class="btn btn--primary btn--full" id="btn-pin-on">${escapeHtml(tr('turnOnPin'))}</button>
        `}
        <p class="warning-box">${escapeHtml(tr('pinWarning'))}</p>
      </section>

      <section class="card settings-group">
        <span class="field-label">${escapeHtml(tr('backupExport'))}</span>
        <div class="stack-btns">
          <button type="button" class="btn btn--outline btn--full" id="btn-export-month-pdf">${escapeHtml(tr('exportMonthPdf'))}</button>
          <button type="button" class="btn btn--outline btn--full" id="btn-export-year-pdf">${escapeHtml(tr('exportYearPdf'))}</button>
          <button type="button" class="btn btn--outline btn--full" id="btn-export-json">${escapeHtml(tr('exportJson'))}</button>
          <button type="button" class="btn btn--outline btn--full" id="btn-import-json">${escapeHtml(tr('importJson'))}</button>
        </div>
        <p class="backup-reminder">${escapeHtml(tr('backupReminder'))}</p>
      </section>

      <section class="card settings-group">
        <span class="field-label">${escapeHtml(tr('about'))}</span>
        <ul class="about-list">
          <li><strong>${escapeHtml(tr('appName'))} (${escapeHtml(tr('appNative'))})</strong></li>
          <li>${escapeHtml(tr('version'))}: ${APP_VERSION}</li>
          <li>${escapeHtml(tr('author'))}: Nibesh Gartaula</li>
          <li>${escapeHtml(tr('website'))}: <a href="${WEBSITE_URL}" target="_blank" rel="noopener">${WEBSITE_DISPLAY}</a></li>
          <li class="field-hint">${escapeHtml(tr('privacyNote'))}</li>
        </ul>
      </section>
    </main>
    ${renderBottomNav('settings')}
  `;

  appEl.querySelectorAll('[data-set-lang]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.settings.lang = btn.dataset.setLang;
      await saveSettings({ lang: state.settings.lang });
      renderSettingsScreen();
    });
  });

  appEl.querySelectorAll('[data-set-date]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.settings.dateSystem = btn.dataset.setDate;
      await saveSettings({ dateSystem: state.settings.dateSystem });
      syncHistoryToToday();
      renderSettingsScreen();
    });
  });

  document.getElementById('toggle-western-digits')?.addEventListener('change', async (e) => {
    state.settings.useWesternDigits = Boolean(e.target.checked);
    await saveSettings({ useWesternDigits: state.settings.useWesternDigits });
    renderSettingsScreen();
  });

  appEl.querySelectorAll('[data-set-size]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.settings.fontSize = btn.dataset.setSize;
      applyAppearance();
      await saveSettings({ fontSize: state.settings.fontSize });
      renderSettingsScreen();
    });
  });

  appEl.querySelectorAll('[data-set-currency]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.settings.currency = btn.dataset.setCurrency;
      await saveSettings({ currency: state.settings.currency });
      renderSettingsScreen();
    });
  });

  document.getElementById('btn-change-sb').addEventListener('click', startStartingBalanceEdit);

  document.getElementById('btn-pin-on')?.addEventListener('click', () => {
    state.pinBuffer = '';
    state.pinFirst = '';
    state.pinSetupStep = 'choose';
    state.pinError = '';
    state.screen = 'pin-setup';
    render();
  });

  document.getElementById('btn-pin-change')?.addEventListener('click', () => {
    state.pinBuffer = '';
    state.pinError = '';
    state.pinVerifyAction = 'change';
    state.screen = 'pin-verify';
    render();
  });

  document.getElementById('btn-pin-off')?.addEventListener('click', () => {
    state.pinBuffer = '';
    state.pinError = '';
    state.pinVerifyAction = 'disable';
    state.screen = 'pin-verify';
    render();
  });

  document.getElementById('btn-export-month-pdf').addEventListener('click', () => {
    const ok = exportReportPdf({
      mode: 'month',
      year: state.historyYear,
      monthIndex: state.historyMonth,
      entries: state.entries,
      settings: state.settings
    });
    showToast(ok ? tr('pdfHint') : tr('pdfNoPopup'));
  });

  document.getElementById('btn-export-year-pdf').addEventListener('click', () => {
    const ok = exportReportPdf({
      mode: 'year',
      year: state.historyYear,
      monthIndex: state.historyMonth,
      entries: state.entries,
      settings: state.settings
    });
    showToast(ok ? tr('pdfHint') : tr('pdfNoPopup'));
  });

  document.getElementById('btn-export-json').addEventListener('click', async () => {
    const result = await exportJsonBackup(state.settings, state.entries);
    if (result !== 'cancelled') {
      showToast(tr('exportReady'));
    }
  });

  document.getElementById('btn-import-json').addEventListener('click', () => {
    importInputEl.value = '';
    importInputEl.click();
  });

  bindBottomNav();
}

async function handleImportFileSelected(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const { settings, entries } = parseBackupJson(text);

    openModal(`
      <h2 class="modal-title">${escapeHtml(tr('importJson'))}</h2>
      <p class="modal-text">${escapeHtml(tr('importConfirm'))}</p>
      <div class="action-row">
        <button type="button" class="btn btn--outline" id="imp-no">${escapeHtml(tr('no'))}</button>
        <button type="button" class="btn btn--primary" id="imp-yes">${escapeHtml(tr('yes'))}</button>
      </div>
    `);

    document.getElementById('imp-no')?.addEventListener('click', closeModal);
    document.getElementById('imp-yes')?.addEventListener('click', async () => {
      state.settings = await replaceAllData(settings, entries);
      state.entries = await getAllEntries();
      syncHistoryToToday();
      closeModal();
      showToast(tr('importSuccess'));
      render();
    });
  } catch {
    showToast(tr('importError'));
  }
}

/* ==================== 7. PIN Lock Screens ==================== */
function renderPinScreen(mode) {
  const isSetup = mode === 'setup';
  const isVerify = mode === 'verify';
  const waitSecs = isSetup ? 0 : getLockoutRemainingSeconds();
  const isLockedOut = waitSecs > 0;

  let title = tr('enterPin');
  if (isVerify) title = tr('enterCurrentPin');
  if (isSetup) title = state.pinSetupStep === 'choose' ? tr('choosePin') : tr('confirmPin');

  const errorText = isLockedOut
    ? tr('pinLockedWait').replace('{s}', formatDigits(waitSecs, state.settings.lang, state.settings.useWesternDigits))
    : state.pinError;

  const dots = [0, 1, 2, 3].map((i) => (
    `<span class="pin-dot ${i < state.pinBuffer.length ? 'pin-dot--filled' : ''}"></span>`
  )).join('');

  appEl.innerHTML = `
    <main class="screen screen--no-nav welcome-screen">
      <div class="welcome-hero">
        <img src="./icons/icon.svg" alt="Dainiki" class="welcome-logo">
        <h1 class="welcome-title">${escapeHtml(tr('appName'))}</h1>
        <p class="welcome-subtitle">${escapeHtml(title)}</p>
      </div>

      <div class="pin-dots" aria-label="${state.pinBuffer.length} of 4 digits entered">
        ${dots}
      </div>

      ${errorText ? `<p class="field-error" id="pin-error-text" style="text-align:center;" role="alert">${escapeHtml(errorText)}</p>` : ''}

      <div class="keypad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `
          <button type="button" class="keypad-btn" data-key="${d}" ${isLockedOut ? 'disabled' : ''}>${escapeHtml(formatDigits(d, state.settings.lang, state.settings.useWesternDigits))}</button>
        `).join('')}
        <button type="button" class="keypad-btn keypad-btn--small" data-key="clear" ${isLockedOut ? 'disabled' : ''}>${escapeHtml(tr('clearKey'))}</button>
        <button type="button" class="keypad-btn" data-key="0" ${isLockedOut ? 'disabled' : ''}>${escapeHtml(formatDigits(0, state.settings.lang, state.settings.useWesternDigits))}</button>
        <button type="button" class="keypad-btn keypad-btn--small" data-key="back" ${isLockedOut ? 'disabled' : ''}>${escapeHtml(tr('backKey'))}</button>
      </div>

      ${(isSetup || isVerify) ? `
        <button type="button" class="btn btn--link btn--full" id="pin-cancel-btn">${escapeHtml(tr('cancel'))}</button>
      ` : ''}
      ${(!isSetup) ? `
        <button type="button" class="btn btn--link btn--full" id="forgot-pin-btn">${escapeHtml(tr('forgotPin'))}</button>
      ` : ''}
    </main>
  `;

  appEl.querySelectorAll('[data-key]').forEach((btn) => {
    btn.addEventListener('click', () => handlePinKey(mode, btn.dataset.key));
  });

  document.getElementById('pin-cancel-btn')?.addEventListener('click', () => {
    clearPinLockTimer();
    state.pinBuffer = '';
    state.pinError = '';
    state.pinVerifyAction = null;
    state.screen = 'settings';
    render();
  });

  document.getElementById('forgot-pin-btn')?.addEventListener('click', openForgotPinStep1);

  if (isLockedOut) {
    state.pinLockTimer = setInterval(() => {
      const rem = getLockoutRemainingSeconds();
      if (rem <= 0) {
        clearPinLockTimer();
        state.pinError = '';
        renderPinScreen(mode);
      } else {
        const el = document.getElementById('pin-error-text');
        if (el) {
          el.textContent = tr('pinLockedWait').replace('{s}', formatDigits(rem, state.settings.lang, state.settings.useWesternDigits));
        }
      }
    }, 1000);
  }
}

async function handleFailedPinAttempt(mode) {
  const attempts = (Number(state.settings.pinFailedAttempts) || 0) + 1;
  if (attempts >= PIN_MAX_ATTEMPTS) {
    const lockoutUntil = Date.now() + PIN_LOCKOUT_MS;
    state.settings.pinFailedAttempts = 0;
    state.settings.pinLockoutUntil = lockoutUntil;
    await saveSettings({ pinFailedAttempts: 0, pinLockoutUntil: lockoutUntil });
    state.pinError = '';
  } else {
    state.settings.pinFailedAttempts = attempts;
    await saveSettings({ pinFailedAttempts: attempts });
    state.pinError = tr('wrongPin');
  }
  state.pinBuffer = '';
  renderPinScreen(mode);
}

async function handlePinKey(mode, key) {
  if (mode !== 'setup' && getLockoutRemainingSeconds() > 0) return;
  state.pinError = '';

  if (key === 'clear') {
    state.pinBuffer = '';
    renderPinScreen(mode);
    return;
  }

  if (key === 'back') {
    state.pinBuffer = state.pinBuffer.slice(0, -1);
    renderPinScreen(mode);
    return;
  }

  if (state.pinBuffer.length >= 4) return;
  state.pinBuffer += key;

  if (state.pinBuffer.length < 4) {
    renderPinScreen(mode);
    return;
  }

  if (mode === 'unlock' || mode === 'verify') {
    const ok = await verifyPin(state.pinBuffer, state.settings.pinSalt, state.settings.pinHash);
    if (!ok) {
      await handleFailedPinAttempt(mode);
      return;
    }

    // Reset lockout counters on success
    state.settings.pinFailedAttempts = 0;
    state.settings.pinLockoutUntil = 0;
    await saveSettings({ pinFailedAttempts: 0, pinLockoutUntil: 0 });
    state.pinBuffer = '';

    if (mode === 'unlock') {
      state.unlocked = true;
      state.screen = 'home';
      render();
      return;
    }

    const action = state.pinVerifyAction;
    state.pinVerifyAction = null;

    if (action === 'disable') {
      state.settings.pinEnabled = false;
      state.settings.pinHash = null;
      state.settings.pinSalt = null;
      await saveSettings({ pinEnabled: false, pinHash: null, pinSalt: null });
      state.screen = 'settings';
      showToast(tr('savedToast'));
    } else if (action === 'change') {
      state.pinFirst = '';
      state.pinSetupStep = 'choose';
      state.screen = 'pin-setup';
    } else if (action === 'starting-balance') {
      state.screen = 'starting-balance';
    } else {
      state.screen = 'settings';
    }
    render();
    return;
  }

  // Setup mode
  if (state.pinSetupStep === 'choose') {
    state.pinFirst = state.pinBuffer;
    state.pinBuffer = '';
    state.pinSetupStep = 'confirm';
    renderPinScreen('setup');
  } else if (state.pinBuffer === state.pinFirst) {
    const salt = generateSalt();
    const hash = await hashPin(state.pinBuffer, salt);
    state.settings.pinEnabled = true;
    state.settings.pinSalt = salt;
    state.settings.pinHash = hash;
    state.settings.pinFailedAttempts = 0;
    state.settings.pinLockoutUntil = 0;
    await saveSettings({
      pinEnabled: true,
      pinSalt: salt,
      pinHash: hash,
      pinFailedAttempts: 0,
      pinLockoutUntil: 0
    });
    state.pinBuffer = '';
    state.pinFirst = '';
    state.screen = 'settings';
    showToast(tr('savedToast'));
    render();
  } else {
    state.pinBuffer = '';
    state.pinFirst = '';
    state.pinSetupStep = 'choose';
    state.pinError = tr('pinMismatch');
    renderPinScreen('setup');
  }
}

function openForgotPinStep1() {
  openModal(`
    <h2 class="modal-title">${escapeHtml(tr('forgotPinTitle'))}</h2>
    <p class="modal-text">${escapeHtml(tr('forgotPinMsg1'))}</p>
    <div class="action-row">
      <button type="button" class="btn btn--outline" id="fp-cancel">${escapeHtml(tr('cancel'))}</button>
      <button type="button" class="btn btn--danger" id="fp-next">${escapeHtml(tr('yes'))}</button>
    </div>
  `);

  document.getElementById('fp-cancel')?.addEventListener('click', closeModal);
  document.getElementById('fp-next')?.addEventListener('click', openForgotPinStep2);
}

function openForgotPinStep2() {
  openModal(`
    <h2 class="modal-title">${escapeHtml(tr('forgotPinTitle'))}</h2>
    <p class="modal-text">${escapeHtml(tr('forgotPinMsg2'))}</p>
    <div class="stack-btns">
      <button type="button" class="btn btn--danger btn--full" id="fp-erase">${escapeHtml(tr('eraseAndReset'))}</button>
      <button type="button" class="btn btn--outline btn--full" id="fp-cancel2">${escapeHtml(tr('cancel'))}</button>
    </div>
  `);

  document.getElementById('fp-cancel2')?.addEventListener('click', closeModal);
  document.getElementById('fp-erase')?.addEventListener('click', async () => {
    clearPinLockTimer();
    await wipeAllData();
    closeModal();
    state.settings = await getSettings();
    state.entries = [];
    state.unlocked = false;
    state.pinBuffer = '';
    state.pinVerifyAction = null;
    state.screen = 'onboarding';
    render();
  });
}

init();
