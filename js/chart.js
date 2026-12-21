// Dainiki (दैनिकी) — Simple SVG bar chart (Income in green, Expense in red)
// No external chart library.

import { formatMoney, t } from './i18n.js';

export function renderBarChartSVG(income, expense, settings) {
  const lang = settings.lang;
  const maxVal = Math.max(income, expense, 1);
  const barMaxHeight = 130;

  const incHeight = Math.round((income / maxVal) * barMaxHeight);
  const expHeight = Math.round((expense / maxVal) * barMaxHeight);

  const baselineY = 165;
  const incY = baselineY - incHeight;
  const expY = baselineY - expHeight;

  const incText = formatMoney(income, settings, { forceSign: '+' });
  const expText = formatMoney(expense, settings, { forceSign: '-' });
  const incLabel = t(lang, 'income');
  const expLabel = t(lang, 'expense');
  const title = t(lang, 'chartTitle');

  return `
    <svg
      viewBox="0 0 360 205"
      width="100%"
      height="205"
      role="img"
      aria-label="${escapeXml(`${title}: ${incLabel} ${incText}, ${expLabel} ${expText}`)}"
      style="display:block; max-width:100%;"
    >
      <title>${escapeXml(title)}</title>
      <!-- Baseline -->
      <line x1="28" y1="${baselineY}" x2="332" y2="${baselineY}" stroke="#CBD5E1" stroke-width="2" />

      <!-- Income bar -->
      <rect
        x="68"
        y="${incY}"
        width="82"
        height="${Math.max(incHeight, income > 0 ? 4 : 0)}"
        rx="10"
        fill="#15803D"
      />
      <text
        x="109"
        y="${Math.max(incY - 10, 18)}"
        text-anchor="middle"
        fill="#15803D"
        font-size="14"
        font-weight="800"
      >${escapeXml(incText)}</text>
      <text
        x="109"
        y="190"
        text-anchor="middle"
        fill="#14181F"
        font-size="15"
        font-weight="700"
      >+ ${escapeXml(incLabel)}</text>

      <!-- Expense bar -->
      <rect
        x="210"
        y="${expY}"
        width="82"
        height="${Math.max(expHeight, expense > 0 ? 4 : 0)}"
        rx="10"
        fill="#B91C1C"
      />
      <text
        x="251"
        y="${Math.max(expY - 10, 18)}"
        text-anchor="middle"
        fill="#B91C1C"
        font-size="14"
        font-weight="800"
      >${escapeXml(expText)}</text>
      <text
        x="251"
        y="190"
        text-anchor="middle"
        fill="#14181F"
        font-size="15"
        font-weight="700"
      >- ${escapeXml(expLabel)}</text>
    </svg>
  `;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
