'use strict';

(() => {
const isNodeCjs = typeof module !== 'undefined' && typeof require === 'function';
const vtCalcMod = isNodeCjs
  ? require('./calc.js')
  : (typeof BrValeTransporteCalc !== 'undefined' ? BrValeTransporteCalc : null);

if (!vtCalcMod) {
  throw new Error('BrValeTransporteCalc (calc.js) must be loaded before app.js');
}

const {
  LAW_META,
  isLawReviewDue,
  FARE_PRESETS,
  QUICK_FARES,
  MIN_SALARY_CENTS,
  MAX_SALARY_CENTS,
  MIN_FARE_CENTS,
  MAX_FARE_CENTS,
  MAX_COMMUTE_DAYS,
  DEFAULT_STATE,
  PRESET_SCENARIOS,
  formatCentsToDescriptorInput,
  parseStrictMoneyCents,
  parseStrictQuantityInt,
  fmtBrlCents,
  fmtInt,
  normalizeStateRuntime,
  detectMatchingPreset,
  encodeScenarioHash,
  parseScenarioHash,
  evaluateRuntimeWithDrafts
} = vtCalcMod;

if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);

  const stateSchema = CalculatorKit.createStrictStateSchema({
    farePreset: {
      type: 'enum',
      options: [...FARE_PRESETS],
      default: DEFAULT_STATE.farePreset
    },
    baseSalaryCents: {
      type: 'int',
      min: MIN_SALARY_CENTS,
      max: MAX_SALARY_CENTS,
      default: DEFAULT_STATE.baseSalaryCents,
      v2String: true
    },
    directDailyFareCents: {
      type: 'int',
      min: MIN_FARE_CENTS,
      max: MAX_FARE_CENTS,
      default: DEFAULT_STATE.directDailyFareCents,
      v2String: true
    },
    vtDailyFareCents: {
      type: 'int',
      min: MIN_FARE_CENTS,
      max: MAX_FARE_CENTS,
      default: DEFAULT_STATE.vtDailyFareCents,
      v2String: true
    },
    commuteDaysPerMonth: {
      type: 'int',
      min: 0,
      max: MAX_COMMUTE_DAYS,
      default: DEFAULT_STATE.commuteDaysPerMonth,
      v2String: true
    }
  }, {
    normalizeState: normalizeStateRuntime
  });

  const PRESET_BTN_MAP = [
    ['min-wage-sp-bus', 'presetMinWageBtn'],
    ['mid-salary-sp-integ', 'presetMidIntegBtn'],
    ['high-salary-sp-direct', 'presetHighDirectBtn'],
    ['hybrid-12d-rj-metro', 'presetHybridRjBtn']
  ];

  const DERIVED_OUTPUT_IDS = [
    'heroVerdictOut',
    'heroSubCompareOut',
    'barVtVal',
    'barDirectVal',
    'barEmployerVal',
    'employerOut',
    'employerSub',
    'cap6Out',
    'cap6Sub',
    'breakEvenSalaryOut',
    'breakEvenSalarySub',
    'breakEvenFareOut',
    'breakEvenFareSub',
    'traceRuleVal'
  ];

  function statusLabel(bestOption, t) {
    if (bestOption === 'vt') return t.statusVtWins;
    if (bestOption === 'direct') return t.statusDirectWins;
    return t.statusTie;
  }

  const workbench = CalculatorKit.mountCalculatorWorkbench({
    appId: 'br-vale-transporte',
    release: typeof RELEASE === 'string' ? RELEASE : '',
    messages,
    matchLanguage,
    detectLanguage,
    stateSchema,
    normalizeState: normalizeStateRuntime,
    parseHashState: () => parseScenarioHash(location.hash),
    isLawReviewDue,
    derivedOutputIds: DERIVED_OUTPUT_IDS,
    inputs: [
      {
        id: 'baseSalaryInput',
        field: 'baseSalaryCents',
        parse: raw => parseStrictMoneyCents(raw, { min: MIN_SALARY_CENTS, max: MAX_SALARY_CENTS }),
        formatDisplay: val => formatCentsToDescriptorInput(val),
        formatFocus: val => formatCentsToDescriptorInput(val),
        stepDownId: 'baseSalaryDown',
        stepUpId: 'baseSalaryUp',
        stepDelta: 25000,
        stepMin: MIN_SALARY_CENTS,
        stepMax: MAX_SALARY_CENTS
      },
      {
        id: 'directDailyFareInput',
        field: 'directDailyFareCents',
        parse: raw => parseStrictMoneyCents(raw, { min: MIN_FARE_CENTS, max: MAX_FARE_CENTS }),
        formatDisplay: val => formatCentsToDescriptorInput(val),
        formatFocus: val => formatCentsToDescriptorInput(val),
        stepDownId: 'directDailyFareDown',
        stepUpId: 'directDailyFareUp',
        stepDelta: 100,
        stepMin: MIN_FARE_CENTS,
        stepMax: MAX_FARE_CENTS
      },
      {
        id: 'vtDailyFareInput',
        field: 'vtDailyFareCents',
        parse: raw => parseStrictMoneyCents(raw, { min: MIN_FARE_CENTS, max: MAX_FARE_CENTS }),
        formatDisplay: val => formatCentsToDescriptorInput(val),
        formatFocus: val => formatCentsToDescriptorInput(val),
        stepDownId: 'vtDailyFareDown',
        stepUpId: 'vtDailyFareUp',
        stepDelta: 100,
        stepMin: MIN_FARE_CENTS,
        stepMax: MAX_FARE_CENTS
      },
      {
        id: 'commuteDaysInput',
        field: 'commuteDaysPerMonth',
        parse: raw => parseStrictQuantityInt(raw, { min: 0, max: MAX_COMMUTE_DAYS }),
        formatDisplay: val => String(val),
        formatFocus: val => String(val),
        stepDownId: 'commuteDaysDown',
        stepUpId: 'commuteDaysUp',
        stepDelta: 1,
        stepMin: 0,
        stepMax: MAX_COMMUTE_DAYS
      }
    ],
    segmented: [],
    renderView({ state, drafts, hasDraftError, lang, t }) {
      const langToggleBtn = el('langToggleBtn');
      if (langToggleBtn) {
        langToggleBtn.textContent = t.langSwitchLabel;
        langToggleBtn.setAttribute('aria-label', t.langSwitchAria);
      }

      const activeDraftKeys = Object.keys(drafts);
      const matchedPreset = activeDraftKeys.length > 0 ? null : detectMatchingPreset(state);
      for (const [key, btnId] of PRESET_BTN_MAP) {
        const btn = el(btnId);
        if (btn) btn.setAttribute('aria-pressed', String(matchedPreset === key));
      }

      for (const chip of document.querySelectorAll('[data-quick-fare]')) {
        const isMatch = activeDraftKeys.length === 0 && state.farePreset === chip.dataset.quickFare;
        chip.setAttribute('aria-pressed', String(isMatch));
      }

      for (const chip of document.querySelectorAll('[data-quick-days]')) {
        const d = Number(chip.dataset.quickDays);
        chip.textContent = `${d}\u00A0d`;
        chip.setAttribute('aria-pressed', String(activeDraftKeys.length === 0 && state.commuteDaysPerMonth === d));
      }

      const previousInvalid = document.querySelector('input[aria-invalid]');
      if (previousInvalid) {
        previousInvalid.removeAttribute('aria-invalid');
        previousInvalid.removeAttribute('aria-describedby');
      }
      const existingErr = el('fieldError');

      const res = evaluateRuntimeWithDrafts(state, drafts);
      const lawBannerEl = el('lawReview');
      if (lawBannerEl) {
        lawBannerEl.hidden = !(
          isLawReviewDue() ||
          Boolean(res?.dateCtx?.staleRuleFallback) ||
          Boolean(res?.dateCtx?.reviewDue)
        );
      }

      const fareHintEl = el('fareHintEl');
      if (fareHintEl) {
        fareHintEl.textContent = state.farePreset === 'custom'
          ? t.fareHintCustom
          : t.fareHintOfficial;
      }

      const pill = el('statusPill');
      const banner = el('insightBanner');
      const heroOut = el('heroVerdictOut');

      if (!res.ok || (hasDraftError && activeDraftKeys.length > 0)) {
        const badInput = res.errorDomId ? el(res.errorDomId) : null;
        const minAttr = badInput?.dataset.min || '0';
        const maxAttr = badInput?.dataset.max || '';
        let errMsg;
        if (res.status === 'notApplicable') {
          errMsg = t.dateNotApplicableHint;
        } else if (res.errorKind === 'money') {
          errMsg = t.invalidMoneyFmt.replaceAll('{min}', minAttr).replaceAll('{max}', maxAttr);
        } else {
          errMsg = t.invalidIntFmt.replaceAll('{min}', minAttr).replaceAll('{max}', maxAttr);
        }

        if (badInput) {
          const errorNode = existingErr || document.createElement('small');
          errorNode.id = 'fieldError';
          errorNode.className = 'field-error';
          errorNode.setAttribute('role', 'alert');
          errorNode.textContent = errMsg;
          badInput.closest('.field').append(errorNode);
          badInput.setAttribute('aria-invalid', 'true');
          badInput.setAttribute('aria-describedby', errorNode.id);
        } else if (existingErr) {
          existingErr.remove();
        }

        for (const fillId of ['barVtFill', 'barDirectFill', 'barEmployerFill']) {
          const fNode = el(fillId);
          if (fNode) fNode.style.width = '0%';
        }
        for (const rowId of ['barRowVt', 'barRowDirect', 'barRowEmployer']) {
          el(rowId)?.classList.remove('is-winner');
        }
        heroOut.dataset.winner = 'paused';
        pill.dataset.status = 'warn';
        pill.textContent = t.statusPaused;
        banner.dataset.tone = 'warn';
        banner.textContent = errMsg;
        return { actionsAllowed: false, snapshot: null };
      }

      if (existingErr) existingErr.remove();

      const traceNode = el('traceRuleVal');
      if (traceNode && res.snapshot) {
        const modeTag = res.isOfficialFare ? res.state.farePreset : 'custom';
        traceNode.textContent = `${res.snapshot.ruleSetId} (${modeTag}) · ${res.snapshot.evaluationDate}`;
      }

      const fmt = cents => fmtBrlCents(cents, { lang });
      const salaryStr = fmt(res.state.baseSalaryCents);
      const directFareStr = fmt(res.effectiveDirectFareCents);
      const vtFareStr = fmt(res.effectiveVtFareCents);
      const directStr = fmt(res.directMonthlyCostCents);
      const vtTotalStr = fmt(res.vtMonthlyCostCents);
      const cap6Str = fmt(res.cap6PctCents);
      const vtStr = fmt(res.vtEmployeeCostCents);
      const empStr = fmt(res.employerSubsidyCents);
      const empAnnualStr = fmt(res.annualEmployerSubsidyCents);
      const savingsStr = fmt(res.bestOptionSavingsCents);
      const annualSavingsStr = fmt(res.annualBestSavingsCents);
      const beSalaryStr = fmt(res.breakEvenSalaryCents);
      const daysStr = fmtInt(res.state.commuteDaysPerMonth, { lang });

      pill.dataset.status = res.bestOption;
      pill.textContent = statusLabel(res.bestOption, t);

      heroOut.dataset.winner = res.bestOption;
      if (res.state.commuteDaysPerMonth === 0) {
        heroOut.textContent = t.heroZeroDaysFmt;
      } else if (res.bestOption === 'vt') {
        heroOut.textContent = t.heroVtWinsFmt.replaceAll('{savings}', savingsStr);
      } else if (res.bestOption === 'direct') {
        heroOut.textContent = t.heroDirectWinsFmt.replaceAll('{savings}', savingsStr);
      } else {
        heroOut.textContent = t.heroTieFmt.replaceAll('{cost}', directStr);
      }

      el('heroSubCompareOut').textContent = t.heroSubCompareFmt
        .replaceAll('{vt}', vtStr)
        .replaceAll('{direct}', directStr)
        .replaceAll('{employer}', empStr);

      const maxBar = Math.max(res.directMonthlyCostCents, res.vtEmployeeCostCents, res.employerSubsidyCents, 100);
      const pctW = v => (v > 0 ? Math.min(100, Math.max(5, (v / maxBar) * 100)) : 0);

      el('barVtFill').style.width = `${pctW(res.vtEmployeeCostCents).toFixed(1)}%`;
      el('barDirectFill').style.width = `${pctW(res.directMonthlyCostCents).toFixed(1)}%`;
      el('barEmployerFill').style.width = `${pctW(res.employerSubsidyCents).toFixed(1)}%`;

      el('barVtVal').textContent = vtStr;
      el('barDirectVal').textContent = directStr;
      el('barEmployerVal').textContent = empStr;

      el('barRowVt')?.classList.toggle('is-winner', res.bestOption === 'vt');
      el('barRowDirect')?.classList.toggle('is-winner', res.bestOption === 'direct');
      el('barRowEmployer')?.classList.remove('is-winner');

      el('employerOut').textContent = empStr;
      el('employerSub').textContent = res.employerSubsidyCents > 0
        ? t.kpiEmployerSubFmt.replaceAll('{annual}', empAnnualStr)
        : t.kpiEmployerZeroSub;

      el('cap6Out').textContent = cap6Str;
      el('cap6Sub').textContent = t.kpiCap6SubFmt.replaceAll('{effective}', vtStr);

      el('breakEvenSalaryOut').textContent = res.state.commuteDaysPerMonth > 0
        ? t.kpiBreakEvenSalaryFmt.replaceAll('{salary}', beSalaryStr)
        : beSalaryStr;
      el('breakEvenSalarySub').textContent = res.state.commuteDaysPerMonth > 0
        ? t.kpiBreakEvenSalarySubFmt.replaceAll('{salary}', beSalaryStr)
        : t.kpiBreakEvenSalaryZeroSub;

      el('breakEvenFareOut').textContent = res.breakEvenDailyFareCents < 0
        ? t.kpiBreakEvenFareNone
        : t.kpiBreakEvenFareFmt.replaceAll('{fare}', fmt(res.breakEvenDailyFareCents));
      el('breakEvenFareSub').textContent = res.breakEvenDays < 0
        ? t.kpiBreakEvenDaysUnreach
        : t.kpiBreakEvenDaysSubFmt.replaceAll('{days}', fmtInt(res.breakEvenDays, { lang }));

      banner.dataset.tone = res.bestOption === 'vt' ? 'ok' : (res.bestOption === 'direct' ? 'direct' : 'tie');
      if (res.state.commuteDaysPerMonth === 0) {
        const beDaysTxt = res.breakEvenDays < 0 ? '31+' : fmtInt(res.breakEvenDays, { lang });
        banner.textContent = t.insightZeroDaysFmt.replaceAll('{beDays}', beDaysTxt);
      } else if (res.bestOption === 'vt') {
        banner.textContent = t.insightVtWinsFmt
          .replaceAll('{salary}', salaryStr)
          .replaceAll('{cap6}', cap6Str)
          .replaceAll('{days}', daysStr)
          .replaceAll('{direct}', directStr)
          .replaceAll('{vtTotal}', vtTotalStr)
          .replaceAll('{savings}', savingsStr)
          .replaceAll('{annual}', annualSavingsStr)
          .replaceAll('{employer}', empStr);
      } else if (res.bestOption === 'direct') {
        banner.textContent = t.insightDirectWinsFmt
          .replaceAll('{vtFare}', vtFareStr)
          .replaceAll('{vtTotal}', vtTotalStr)
          .replaceAll('{directFare}', directFareStr)
          .replaceAll('{direct}', directStr)
          .replaceAll('{vt}', vtStr)
          .replaceAll('{savings}', savingsStr)
          .replaceAll('{annual}', annualSavingsStr)
          .replaceAll('{employer}', empStr);
      } else {
        banner.textContent = t.insightTieFmt
          .replaceAll('{salary}', salaryStr)
          .replaceAll('{cap6}', cap6Str)
          .replaceAll('{vt}', vtStr)
          .replaceAll('{direct}', directStr);
      }

      return res;
    },
    buildSharePayload({ evalResult: res, state, lang, t, includePrivateScenario, isShareAction }) {
      const isHttp = typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
      const baseUrl = isHttp ? location.origin + location.pathname : '';

      // Default-deny Share privacy: zero salary or commute schedule unless explicitly opted in.
      if (isShareAction && !includePrivateScenario) {
        const pubText = t.sharePublicText;
        const copyText = baseUrl ? `${pubText}\n${baseUrl}` : pubText;
        return {
          title: document.title,
          text: pubText,
          url: baseUrl,
          copyText,
          copiedMessage: t.shareCopied
        };
      }

      const fmt = cents => fmtBrlCents(cents, { lang });
      const verdict = statusLabel(res.bestOption, t);
      const summary = t.summaryTemplate
        .replaceAll('{days}', fmtInt(state.commuteDaysPerMonth, { lang }))
        .replaceAll('{salary}', fmt(state.baseSalaryCents))
        .replaceAll('{directFare}', fmt(res.effectiveDirectFareCents))
        .replaceAll('{vtFare}', fmt(res.effectiveVtFareCents))
        .replaceAll('{verdict}', verdict)
        .replaceAll('{savings}', fmt(res.bestOptionSavingsCents))
        .replaceAll('{vt}', fmt(res.vtEmployeeCostCents))
        .replaceAll('{direct}', fmt(res.directMonthlyCostCents))
        .replaceAll('{employer}', fmt(res.employerSubsidyCents))
        .replaceAll('{beSalary}', fmt(res.breakEvenSalaryCents));

      const shareUrl = isHttp && includePrivateScenario ? baseUrl + encodeScenarioHash(state) : '';
      const bodyWithDisclaimer = `${summary}\n${t.disclaimerShort}`;
      const copyText = shareUrl ? `${bodyWithDisclaimer}\n${shareUrl}` : bodyWithDisclaimer;

      return {
        title: document.title,
        text: bodyWithDisclaimer,
        url: shareUrl,
        copyText,
        copiedMessage: shareUrl ? t.copiedSuccess : t.copied
      };
    },
    buildCsvRows({ evalResult: res, state, t, lang }) {
      const isEn = lang === 'en';
      const uMonth = isEn ? 'BRL/mo' : 'R$/mês';
      const uYear = isEn ? 'BRL/yr' : 'R$/ano';
      const uDay = isEn ? 'BRL/day' : 'R$/dia';
      const uDays = isEn ? 'days/mo' : 'dias/mês';

      const beFareRow = res.breakEvenDailyFareCents < 0
        ? [{ kind: 'text', value: t.csvBreakEvenDailyFare }, { kind: 'text', value: t.kpiBreakEvenFareNone }, { kind: 'text', value: uDay }]
        : [{ kind: 'text', value: t.csvBreakEvenDailyFare }, { kind: 'validated-number', minor: BigInt(res.breakEvenDailyFareCents), digits: 2 }, { kind: 'text', value: uDay }];

      const beDaysRow = res.breakEvenDays < 0
        ? [{ kind: 'text', value: t.csvBreakEvenDays }, { kind: 'text', value: t.kpiBreakEvenDaysUnreach }, { kind: 'text', value: uDays }]
        : [{ kind: 'text', value: t.csvBreakEvenDays }, { kind: 'validated-number', minor: BigInt(res.breakEvenDays), digits: 0 }, { kind: 'text', value: uDays }];

      return [
        [{ kind: 'text', value: t.csvColItem }, { kind: 'text', value: t.csvColValue }, { kind: 'text', value: t.csvColUnit }],
        [{ kind: 'text', value: t.csvBaseSalary }, { kind: 'validated-number', minor: BigInt(state.baseSalaryCents), digits: 2 }, { kind: 'text', value: uMonth }],
        [{ kind: 'text', value: t.csvDirectDailyFare }, { kind: 'validated-number', minor: BigInt(res.effectiveDirectFareCents), digits: 2 }, { kind: 'text', value: uDay }],
        [{ kind: 'text', value: t.csvVtDailyFare }, { kind: 'validated-number', minor: BigInt(res.effectiveVtFareCents), digits: 2 }, { kind: 'text', value: uDay }],
        [{ kind: 'text', value: t.csvCommuteDays }, { kind: 'validated-number', minor: BigInt(state.commuteDaysPerMonth), digits: 0 }, { kind: 'text', value: uDays }],
        [{ kind: 'text', value: t.csvDirectMonthly }, { kind: 'validated-number', minor: BigInt(res.directMonthlyCostCents), digits: 2 }, { kind: 'text', value: uMonth }],
        [{ kind: 'text', value: t.csvVtMonthly }, { kind: 'validated-number', minor: BigInt(res.vtMonthlyCostCents), digits: 2 }, { kind: 'text', value: uMonth }],
        [{ kind: 'text', value: t.csvCap6Pct }, { kind: 'validated-number', minor: BigInt(res.cap6PctCents), digits: 2 }, { kind: 'text', value: uMonth }],
        [{ kind: 'text', value: t.csvVtEmployee }, { kind: 'validated-number', minor: BigInt(res.vtEmployeeCostCents), digits: 2 }, { kind: 'text', value: uMonth }],
        [{ kind: 'text', value: t.csvEmployerSubsidy }, { kind: 'validated-number', minor: BigInt(res.employerSubsidyCents), digits: 2 }, { kind: 'text', value: uMonth }],
        [{ kind: 'text', value: t.csvBestSavings }, { kind: 'validated-number', minor: BigInt(res.bestOptionSavingsCents), digits: 2 }, { kind: 'text', value: uMonth }],
        [{ kind: 'text', value: t.csvAnnualBestSavings }, { kind: 'validated-number', minor: BigInt(res.annualBestSavingsCents), digits: 2 }, { kind: 'text', value: uYear }],
        [{ kind: 'text', value: t.csvBreakEvenSalary }, { kind: 'validated-number', minor: BigInt(res.breakEvenSalaryCents), digits: 2 }, { kind: 'text', value: uMonth }],
        beFareRow,
        beDaysRow
      ];
    }
  });

  // Wire 1-tap PT-BR <-> EN topbar toggle via #language select
  const langToggleBtn = el('langToggleBtn');
  const langSelect = el('language');
  if (langToggleBtn && langSelect) {
    langToggleBtn.onclick = () => {
      const cur = workbench.getLang();
      const nextLang = cur === 'pt-BR' ? 'en' : 'pt-BR';
      langSelect.value = nextLang;
      if (typeof langSelect.onchange === 'function') {
        langSelect.onchange();
      }
    };
  }

  // Wire 4 Brazil CLT preset buttons
  for (const [key, btnId] of PRESET_BTN_MAP) {
    const btn = el(btnId);
    if (!btn) continue;
    btn.onclick = () => {
      const preset = PRESET_SCENARIOS[key];
      if (!preset) return;
      workbench.applyExternalState(
        { ...preset },
        { persist: true, pushToHistory: true, historyLabel: `preset-${key}` }
      );
    };
  }

  // Wire 4 verified 2026 SP/RJ round-trip fare chips (sets both Direct Comum & VT fares)
  for (const chip of document.querySelectorAll('[data-quick-fare]')) {
    chip.onclick = () => {
      const fare = QUICK_FARES.find(x => x.key === chip.dataset.quickFare);
      if (!fare) return;
      const cur = workbench.getState();
      workbench.applyExternalState(
        {
          ...cur,
          farePreset: fare.key,
          directDailyFareCents: fare.directDailyFareCents,
          vtDailyFareCents: fare.vtDailyFareCents
        },
        { persist: true, pushToHistory: true, historyLabel: `fare-${fare.key}` }
      );
    };
  }

  // Wire 4 quick monthly commute-day chips
  for (const chip of document.querySelectorAll('[data-quick-days]')) {
    chip.onclick = () => {
      const days = Number(chip.dataset.quickDays);
      if (!Number.isSafeInteger(days) || days < 0 || days > MAX_COMMUTE_DAYS) return;
      const cur = workbench.getState();
      workbench.applyExternalState(
        { ...cur, commuteDaysPerMonth: days },
        { persist: true, pushToHistory: true, historyLabel: `days-${days}` }
      );
    };
  }

  globalThis.webAppCanReload = () => Object.keys(workbench.getDrafts()).length === 0;
}

if (typeof module !== 'undefined') {
  module.exports = vtCalcMod;
}
})();
