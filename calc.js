'use strict';

// Single-source-of-truth adapter delegating all Brazil 2026 CLT Vale-Transporte
// (Lei nº 7.418/1985 & Decreto nº 10.854/2021 arts. 114-117) 6% salary deduction cap
// vs direct pay calculations (including São Paulo differential VT vs Comum fares)
// to calculator-kit + descriptor (exact BigInt BRL centavos, HALF_UP / FLOOR).
const BrValeTransporteCalc = (() => {
const isNodeCjs = typeof module !== 'undefined' && typeof require === 'function';
const CK = isNodeCjs
  ? require('./calc-kit.js')
  : (typeof CalculatorKit !== 'undefined' ? CalculatorKit : null);
const DESCRIPTOR = isNodeCjs
  ? require('./calc-descriptor.js')
  : (typeof CalculatorDescriptor !== 'undefined' ? CalculatorDescriptor : null);

if (!CK || !DESCRIPTOR) {
  throw new Error('CalculatorKit runtime and CalculatorDescriptor must be loaded before calc.js');
}

const kitEngine = CK.createCalculatorEngine(DESCRIPTOR);
const VT_PARAMS = DESCRIPTOR.params.cltVt2026;
const ACTIVE_RULESET = DESCRIPTOR.ruleSets[0];

// Annual statutory checkpoint, not a hard lockout (R130/R196).
const LAW_META = Object.freeze({
  region: 'BR',
  jurisdiction: DESCRIPTOR.LAW_META.jurisdiction,
  taxYear: Number(DESCRIPTOR.LAW_META.taxYear),
  effectiveFrom: DESCRIPTOR.LAW_META.effectiveFrom,
  effectiveTo: DESCRIPTOR.LAW_META.effectiveTo,
  reviewDue: DESCRIPTOR.LAW_META.reviewDue,
  timeZone: DESCRIPTOR.LAW_META.timeZone,
  authority: DESCRIPTOR.LAW_META.authority,
  officialUrl: DESCRIPTOR.LAW_META.officialUrl
});

function getSaoPauloIsoDate(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: LAW_META.timeZone || 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(now).map(p => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function isLawReviewDue(now = new Date()) {
  return getSaoPauloIsoDate(now) >= LAW_META.reviewDue;
}

const FARE_PRESETS = Object.freeze(['sp-bus', 'sp-metro', 'sp-integ', 'rj-metro', 'custom']);
const QUICK_FARES = Object.freeze([
  Object.freeze({ key: 'sp-bus', directDailyFareCents: 1060, vtDailyFareCents: 1164 }),
  Object.freeze({ key: 'sp-metro', directDailyFareCents: 1080, vtDailyFareCents: 1184 }),
  Object.freeze({ key: 'sp-integ', directDailyFareCents: 1876, vtDailyFareCents: 2264 }),
  Object.freeze({ key: 'rj-metro', directDailyFareCents: 1580, vtDailyFareCents: 1580 })
]);
const QUICK_DAYS = Object.freeze([8, 12, 20, 22]);

const MIN_SALARY_CENTS = Number(VT_PARAMS.minBaseSalaryCents);
const MAX_SALARY_CENTS = Number(VT_PARAMS.maxBaseSalaryCents);
const MIN_FARE_CENTS = Number(VT_PARAMS.minRoundTripFareCents);
const MAX_FARE_CENTS = Number(VT_PARAMS.maxRoundTripFareCents);
const MAX_COMMUTE_DAYS = Number(VT_PARAMS.maxCommuteDays);

const DEFAULT_STATE = Object.freeze({
  farePreset: 'sp-bus',
  baseSalaryCents: 162100,
  directDailyFareCents: 1060,
  vtDailyFareCents: 1164,
  commuteDaysPerMonth: 22
});

const PRESET_SCENARIOS = Object.freeze({
  'min-wage-sp-bus': Object.freeze({
    farePreset: 'sp-bus',
    baseSalaryCents: 162100,
    directDailyFareCents: 1060,
    vtDailyFareCents: 1164,
    commuteDaysPerMonth: 22
  }),
  'mid-salary-sp-integ': Object.freeze({
    farePreset: 'sp-integ',
    baseSalaryCents: 500000,
    directDailyFareCents: 1876,
    vtDailyFareCents: 2264,
    commuteDaysPerMonth: 22
  }),
  'high-salary-sp-direct': Object.freeze({
    farePreset: 'sp-metro',
    baseSalaryCents: 800000,
    directDailyFareCents: 1080,
    vtDailyFareCents: 1184,
    commuteDaysPerMonth: 22
  }),
  'hybrid-12d-rj-metro': Object.freeze({
    farePreset: 'rj-metro',
    baseSalaryCents: 300000,
    directDailyFareCents: 1580,
    vtDailyFareCents: 1580,
    commuteDaysPerMonth: 12
  })
});

function inferFarePreset(farePreset, directCents, vtCents) {
  const hit = QUICK_FARES.find(
    f => f.directDailyFareCents === directCents && f.vtDailyFareCents === vtCents
  );
  if (farePreset === 'custom') return 'custom';
  if (hit && (!farePreset || farePreset === hit.key)) return hit.key;
  if (hit && FARE_PRESETS.includes(farePreset)) return hit.key;
  return 'custom';
}

function formatCentsToDescriptorInput(cents) {
  const n = Math.max(0, Math.round(Number(cents) || 0));
  const reais = Math.floor(n / 100);
  const rem = String(n % 100).padStart(2, '0');
  return `${reais},${rem}`;
}

// Accepts either comma (pt-BR: 11,64) or dot (en: 11.64) as a single decimal separator,
// while strictly rejecting thousands grouping (1.621,00 / 1,621.00 / 1 621), sub-cent precision, and negatives.
function parseStrictMoneyCents(raw, { min = 100, max = 10000000 } = {}) {
  if (typeof raw !== 'string') {
    return { ok: false, status: 'invalid', reason: 'not-string', value: null };
  }
  const norm = raw.trim().replace(/[\uFF10-\uFF19]/g, ch => String(ch.charCodeAt(0) - 0xFF10));
  if (!norm) {
    return { ok: false, status: 'missing', reason: 'empty', value: null };
  }
  if (/[\s_]/.test(norm)) {
    return { ok: false, status: 'invalid', reason: 'whitespace-disabled', value: null };
  }
  const sepCount = (norm.match(/[.,]/g) || []).length;
  if (sepCount > 1) {
    return { ok: false, status: 'invalid', reason: 'grouping-disabled', value: null };
  }
  const canonical = norm.replace('.', ',');
  const parsed = CK.parseStrictInputNumber(canonical, {
    digits: 2,
    decimal: ',',
    allowGrouping: false,
    allowSpaceGrouping: false,
    signed: false,
    min: BigInt(min),
    max: BigInt(max)
  });
  if (parsed.status !== 'ok') {
    return { ok: false, status: parsed.status, reason: parsed.reason || parsed.status, value: null };
  }
  return {
    ok: true,
    status: 'ok',
    reason: null,
    value: CK.toSafeIntegerOrThrow(parsed.value)
  };
}

function parseStrictQuantityInt(raw, { min = 0, max = MAX_COMMUTE_DAYS } = {}) {
  if (typeof raw !== 'string') {
    return { ok: false, status: 'invalid', reason: 'not-string', value: null };
  }
  const norm = raw.trim().replace(/[\uFF10-\uFF19]/g, ch => String(ch.charCodeAt(0) - 0xFF10));
  if (!norm) {
    return { ok: false, status: 'missing', reason: 'empty', value: null };
  }
  if (/[\s,._]/.test(norm)) {
    return { ok: false, status: 'invalid', reason: 'grouping-or-decimal-disabled', value: null };
  }
  const parsed = CK.parseStrictInputNumber(norm, {
    digits: 0,
    decimal: ',',
    allowGrouping: false,
    allowSpaceGrouping: false,
    signed: false,
    min: BigInt(min),
    max: BigInt(max)
  });
  if (parsed.status !== 'ok') {
    return { ok: false, status: parsed.status, reason: parsed.reason || parsed.status, value: null };
  }
  return {
    ok: true,
    status: 'ok',
    reason: null,
    value: CK.toSafeIntegerOrThrow(parsed.value)
  };
}

function fmtBrlCents(cents, { signed = false, lang = 'pt-BR' } = {}) {
  if (lang === 'en') {
    return CK.formatMoneyBidi(cents, {
      symbol: 'R$\u00A0',
      suffix: '',
      digits: 2,
      forceDecimals: true,
      signed,
      locale: 'en-US',
      isRtl: false
    });
  }
  return CK.formatMoneyBidi(cents, {
    symbol: 'R$\u00A0',
    suffix: '',
    digits: 2,
    forceDecimals: true,
    signed,
    locale: 'pt-BR',
    isRtl: false
  });
}

function fmtSignedBrlCents(cents, { lang = 'pt-BR' } = {}) {
  return fmtBrlCents(cents, { signed: true, lang });
}

function fmtInt(n, { lang = 'pt-BR' } = {}) {
  const num = Math.round(Number(n) || 0);
  const mag = Math.abs(num);
  const neg = num < 0 && mag > 0 ? '−' : '';
  const locale = lang === 'en' ? 'en-US' : 'pt-BR';
  return `${neg}${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(mag)}`;
}

function clampInt(val, min, max, fallback) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function normalizeStateRuntime(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const sal = clampInt(obj.baseSalaryCents, MIN_SALARY_CENTS, MAX_SALARY_CENTS, DEFAULT_STATE.baseSalaryCents);
  const directFare = clampInt(obj.directDailyFareCents, MIN_FARE_CENTS, MAX_FARE_CENTS, DEFAULT_STATE.directDailyFareCents);
  const vtFare = clampInt(obj.vtDailyFareCents, MIN_FARE_CENTS, MAX_FARE_CENTS, directFare);
  const rawPreset = FARE_PRESETS.includes(obj.farePreset) ? obj.farePreset : null;
  const farePreset = inferFarePreset(rawPreset, directFare, vtFare);
  return {
    farePreset,
    baseSalaryCents: sal,
    directDailyFareCents: directFare,
    vtDailyFareCents: vtFare,
    commuteDaysPerMonth: clampInt(obj.commuteDaysPerMonth, 0, MAX_COMMUTE_DAYS, DEFAULT_STATE.commuteDaysPerMonth)
  };
}

function detectMatchingPreset(st) {
  if (!st || typeof st !== 'object') return null;
  for (const [key, p] of Object.entries(PRESET_SCENARIOS)) {
    if (
      st.farePreset === p.farePreset &&
      st.baseSalaryCents === p.baseSalaryCents &&
      st.directDailyFareCents === p.directDailyFareCents &&
      st.vtDailyFareCents === p.vtDailyFareCents &&
      st.commuteDaysPerMonth === p.commuteDaysPerMonth
    ) {
      return key;
    }
  }
  return null;
}

function encodeScenarioHash(cleanState) {
  const s = normalizeStateRuntime(cleanState);
  const p = new URLSearchParams({
    fp: s.farePreset,
    sal: String(s.baseSalaryCents),
    df: String(s.directDailyFareCents),
    vf: String(s.vtDailyFareCents),
    d: String(s.commuteDaysPerMonth)
  });
  return '#' + p.toString();
}

function parseScenarioHash(hashStr) {
  if (typeof hashStr !== 'string' || hashStr.length < 2) return null;
  try {
    const raw = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
    const p = new URLSearchParams(raw);
    if (!p.has('sal') && !p.has('df') && !p.has('vf') && !p.has('d') && !p.has('fp')) return null;

    const fp = p.get('fp') ?? DEFAULT_STATE.farePreset;
    if (!FARE_PRESETS.includes(fp)) return null;

    const parseBoundedIntParam = (key, min, max, fallback) => {
      if (!p.has(key)) return fallback;
      const v = p.get(key);
      if (!/^\d+$/.test(v)) return null;
      const n = Number(v);
      if (!Number.isSafeInteger(n) || n < min || n > max) return null;
      return n;
    };

    const sal = parseBoundedIntParam('sal', MIN_SALARY_CENTS, MAX_SALARY_CENTS, DEFAULT_STATE.baseSalaryCents);
    const df = parseBoundedIntParam('df', MIN_FARE_CENTS, MAX_FARE_CENTS, DEFAULT_STATE.directDailyFareCents);
    const vf = parseBoundedIntParam('vf', MIN_FARE_CENTS, MAX_FARE_CENTS, df ?? DEFAULT_STATE.vtDailyFareCents);
    const d = parseBoundedIntParam('d', 0, MAX_COMMUTE_DAYS, DEFAULT_STATE.commuteDaysPerMonth);
    if ([sal, df, vf, d].some(x => x === null)) return null;

    return normalizeStateRuntime({
      farePreset: fp,
      baseSalaryCents: sal,
      directDailyFareCents: df,
      vtDailyFareCents: vf,
      commuteDaysPerMonth: d
    });
  } catch {
    return null;
  }
}

const RUNTIME_FIELD_SPECS = Object.freeze([
  {
    stateKey: 'baseSalaryCents',
    domId: 'baseSalaryInput',
    kind: 'money',
    min: MIN_SALARY_CENTS,
    max: MAX_SALARY_CENTS
  },
  {
    stateKey: 'directDailyFareCents',
    domId: 'directDailyFareInput',
    kind: 'money',
    min: MIN_FARE_CENTS,
    max: MAX_FARE_CENTS
  },
  {
    stateKey: 'vtDailyFareCents',
    domId: 'vtDailyFareInput',
    kind: 'money',
    min: MIN_FARE_CENTS,
    max: MAX_FARE_CENTS
  },
  {
    stateKey: 'commuteDaysPerMonth',
    domId: 'commuteDaysInput',
    kind: 'int',
    min: 0,
    max: MAX_COMMUTE_DAYS
  }
]);

function optionKeyFromCode(code) {
  if (code === 2) return 'vt';
  if (code === 1) return 'direct';
  return 'tie';
}

function projectSnapshotToResult(cleanState, snapshot, dateCtx) {
  const out = snapshot.outputs;
  const intOut = k => CK.toSafeIntegerOrThrow(out[k]);
  const bestOptionCode = intOut('bestOptionCode');
  const bestOption = optionKeyFromCode(bestOptionCode);
  const isOfficialFare = cleanState.farePreset !== 'custom';
  return {
    ok: true,
    status: 'ok',
    actionsAllowed: true,
    state: cleanState,
    snapshot,
    dateCtx,
    isOfficialFare,
    effectiveDirectFareCents: intOut('effectiveDirectFareCents'),
    effectiveVtFareCents: intOut('effectiveVtFareCents'),
    directMonthlyCostCents: intOut('directMonthlyCostCents'),
    vtMonthlyCostCents: intOut('vtMonthlyCostCents'),
    cap6PctCents: intOut('cap6PctCents'),
    vtEmployeeCostCents: intOut('vtEmployeeCostCents'),
    employerSubsidyCents: intOut('employerSubsidyCents'),
    annualEmployerSubsidyCents: intOut('annualEmployerSubsidyCents'),
    bestOptionSavingsCents: intOut('bestOptionSavingsCents'),
    annualBestSavingsCents: intOut('annualBestSavingsCents'),
    breakEvenSalaryCents: intOut('breakEvenSalaryCents'),
    breakEvenDailyFareCents: intOut('breakEvenDailyFareCents'),
    breakEvenDays: intOut('breakEvenDays'),
    bestOptionCode,
    bestOption
  };
}

function evaluateRuntimeWithDrafts(state = DEFAULT_STATE, drafts = {}, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  const dateCtx = CK.resolveUiEvaluationDate(DESCRIPTOR, options.evaluationDate, now);
  if (dateCtx.status === 'notApplicable') {
    return {
      ok: false,
      status: 'notApplicable',
      errorDomId: null,
      errorKind: 'date',
      reason: dateCtx.reason,
      actionsAllowed: false,
      snapshot: null,
      dateCtx
    };
  }

  const cleanRuntime = normalizeStateRuntime(state);

  for (const fSpec of RUNTIME_FIELD_SPECS) {
    if (Object.hasOwn(drafts, fSpec.stateKey)) {
      const rawDraft = drafts[fSpec.stateKey] === '__BAD_INPUT__' ? '' : String(drafts[fSpec.stateKey]);
      const parsed = fSpec.kind === 'money'
        ? parseStrictMoneyCents(rawDraft, { min: fSpec.min, max: fSpec.max })
        : parseStrictQuantityInt(rawDraft, { min: fSpec.min, max: fSpec.max });
      if (!parsed.ok) {
        return {
          ok: false,
          status: parsed.status,
          errorDomId: fSpec.domId,
          errorKind: fSpec.kind,
          reason: parsed.reason,
          actionsAllowed: false,
          snapshot: null,
          dateCtx
        };
      }
      cleanRuntime[fSpec.stateKey] = parsed.value;
    }
  }

  cleanRuntime.farePreset = inferFarePreset(
    cleanRuntime.farePreset,
    cleanRuntime.directDailyFareCents,
    cleanRuntime.vtDailyFareCents
  );

  const engineInputs = {
    farePreset: cleanRuntime.farePreset,
    baseSalaryCents: formatCentsToDescriptorInput(cleanRuntime.baseSalaryCents),
    directDailyFareCents: formatCentsToDescriptorInput(cleanRuntime.directDailyFareCents),
    vtDailyFareCents: formatCentsToDescriptorInput(cleanRuntime.vtDailyFareCents),
    commuteDaysPerMonth: String(cleanRuntime.commuteDaysPerMonth)
  };

  const evalRes = kitEngine.evaluate(engineInputs, {
    evaluationDate: dateCtx.evaluationDate,
    now
  });
  if (!evalRes.actionsAllowed || !evalRes.snapshot) {
    return {
      ok: false,
      status: evalRes.status,
      errorDomId: null,
      errorKind: 'engine',
      reason: evalRes.reason,
      actionsAllowed: false,
      snapshot: null,
      dateCtx
    };
  }
  return projectSnapshotToResult(cleanRuntime, evalRes.snapshot, dateCtx);
}

function computeValeTransporte(input = {}, options = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const farePreset = src.farePreset !== undefined ? String(src.farePreset) : undefined;
  if (farePreset !== undefined && !FARE_PRESETS.includes(farePreset)) {
    return { ok: false, status: 'invalid', errorField: 'farePreset', actionsAllowed: false, snapshot: null };
  }

  const officialHit = farePreset && farePreset !== 'custom'
    ? QUICK_FARES.find(f => f.key === farePreset)
    : null;

  const runtimePatch = {
    ...DEFAULT_STATE,
    farePreset: farePreset ?? DEFAULT_STATE.farePreset,
    directDailyFareCents: officialHit ? officialHit.directDailyFareCents : DEFAULT_STATE.directDailyFareCents,
    vtDailyFareCents: officialHit ? officialHit.vtDailyFareCents : DEFAULT_STATE.vtDailyFareCents
  };

  for (const fSpec of RUNTIME_FIELD_SPECS) {
    const rawVal = src[fSpec.stateKey];
    if (rawVal === undefined) continue;
    if (typeof rawVal === 'string') {
      const parsed = fSpec.kind === 'money'
        ? parseStrictMoneyCents(rawVal, { min: fSpec.min, max: fSpec.max })
        : parseStrictQuantityInt(rawVal, { min: fSpec.min, max: fSpec.max });
      if (!parsed.ok) {
        return {
          ok: false,
          status: parsed.status,
          errorField: fSpec.stateKey,
          reason: parsed.reason,
          actionsAllowed: false,
          snapshot: null
        };
      }
      runtimePatch[fSpec.stateKey] = parsed.value;
    } else if (typeof rawVal === 'number') {
      if (!Number.isSafeInteger(rawVal) || rawVal < fSpec.min || rawVal > fSpec.max) {
        return { ok: false, status: 'outOfRange', errorField: fSpec.stateKey, actionsAllowed: false, snapshot: null };
      }
      runtimePatch[fSpec.stateKey] = rawVal;
    } else {
      return { ok: false, status: 'invalid', errorField: fSpec.stateKey, actionsAllowed: false, snapshot: null };
    }
  }

  if (farePreset === 'custom') {
    runtimePatch.farePreset = 'custom';
    if (src.vtDailyFareCents === undefined && src.directDailyFareCents !== undefined) {
      runtimePatch.vtDailyFareCents = runtimePatch.directDailyFareCents;
    }
  }

  const hasExplicitDateOrClock = src.evaluationDate !== undefined || options.evaluationDate !== undefined || options.now !== undefined;
  return evaluateRuntimeWithDrafts(runtimePatch, {}, {
    evaluationDate: src.evaluationDate ?? options.evaluationDate ?? (hasExplicitDateOrClock ? undefined : ACTIVE_RULESET.from),
    now: options.now
  });
}

return Object.freeze({
  LAW_META,
  isLawReviewDue,
  FARE_PRESETS,
  QUICK_FARES,
  QUICK_DAYS,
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
  fmtSignedBrlCents,
  fmtInt,
  normalizeStateRuntime,
  detectMatchingPreset,
  encodeScenarioHash,
  parseScenarioHash,
  evaluateRuntimeWithDrafts,
  computeValeTransporte
});
})();

if (typeof module !== 'undefined') {
  module.exports = BrValeTransporteCalc;
}
