import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';
import { loadProfile } from './test-profile.mjs';

const require = createRequire(import.meta.url);
const { messages, matchLanguage, detectLanguage } = require('../locales.js');
const {
  LAW_META,
  isLawReviewDue,
  DEFAULT_STATE,
  PRESET_SCENARIOS,
  parseStrictMoneyCents,
  parseStrictQuantityInt,
  fmtBrlCents,
  fmtSignedBrlCents,
  encodeScenarioHash,
  parseScenarioHash,
  evaluateRuntimeWithDrafts,
  computeValeTransporte
} = require('../app.js');
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('R219 test scope is versioned, linked and distinguishes draft from verified coverage', t => {
  const plan = loadProfile(process.cwd());
  assert.ok(!plan.reasons.includes('missing'), 'Restore tools/test-profile.json');
  assert.match(read('docs/HANDOFF.md'), /\]\(\.\.\/tools\/test-profile\.json\)/);
  if (plan.status !== 'planned') t.diagnostic('R219 scope pending. Structural verification only. Run test-profile.mjs --require-confirmed before delivery.');
});

test('manual update instructions require a visible update control and BR data-region', () => {
  const page = read('index.html');
  assert.match(page, /<html\b[^>]*\blang="pt-BR"[^>]*\bdata-region="BR"/);
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('(A) class BR region UI: pt-BR + en locales, complete labels, safe fallback to pt-BR', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['en', 'pt-BR']);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages['pt-BR'])) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-text="([^"]+)"/g)) assert.ok(t[field], field);
  }
  assert.equal(matchLanguage('pt-BR'), 'pt-BR');
  assert.equal(matchLanguage('pt-PT'), 'pt-BR');
  assert.equal(matchLanguage('pt'), 'pt-BR');
  assert.equal(matchLanguage('en-US'), 'en');
  assert.equal(detectLanguage(['pt-BR']), 'pt-BR');
  assert.equal(detectLanguage(['en-GB']), 'en');
  assert.equal(detectLanguage(['es-ES']), 'pt-BR');
  assert.equal(detectLanguage([], 'en-US'), 'en');
  assert.equal(detectLanguage([], 'ja-JP'), 'pt-BR');
});

test('Brazil 2026 CLT Vale-Transporte 6% cap vs direct pay exact matrix accuracy (incl. SP VT surcharge)', () => {
  // 1. Default min-wage-sp-bus: R$ 1.621,00 (6% = R$ 97,26), SP Bus Comum R$ 10,60 / VT R$ 11,64 x 22d
  const def = computeValeTransporte({});
  assert.equal(def.ok, true);
  assert.equal(def.isOfficialFare, true);
  assert.equal(def.directMonthlyCostCents, 23320);
  assert.equal(def.vtMonthlyCostCents, 25608);
  assert.equal(def.cap6PctCents, 9726);
  assert.equal(def.vtEmployeeCostCents, 9726);
  assert.equal(def.employerSubsidyCents, 15882);
  assert.equal(def.bestOptionSavingsCents, 13594);
  assert.equal(def.annualBestSavingsCents, 163128);
  assert.equal(def.breakEvenSalaryCents, 388667);
  assert.equal(def.breakEvenDailyFareCents, 442);
  assert.equal(def.breakEvenDays, 10);
  assert.equal(def.bestOption, 'vt');

  // 2. SP Bus 22d at R$ 4.000,00 salary: Direct Pay wins by R$ 6,80/mo despite R$ 16,08 employer subsidy!
  const sp4k = computeValeTransporte({ farePreset: 'sp-bus', baseSalaryCents: 400000, commuteDaysPerMonth: 22 });
  assert.equal(sp4k.directMonthlyCostCents, 23320);
  assert.equal(sp4k.vtMonthlyCostCents, 25608);
  assert.equal(sp4k.vtEmployeeCostCents, 24000);
  assert.equal(sp4k.employerSubsidyCents, 1608);
  assert.equal(sp4k.bestOptionSavingsCents, 680);
  assert.equal(sp4k.bestOption, 'direct');

  // 3. mid-salary-sp-integ: R$ 5.000,00 (6% = R$ 300,00), SP Integração Comum R$ 18,76 / VT R$ 22,64 x 22d
  const mid = computeValeTransporte(PRESET_SCENARIOS['mid-salary-sp-integ']);
  assert.equal(mid.directMonthlyCostCents, 41272);
  assert.equal(mid.vtMonthlyCostCents, 49808);
  assert.equal(mid.vtEmployeeCostCents, 30000);
  assert.equal(mid.employerSubsidyCents, 19808);
  assert.equal(mid.bestOptionSavingsCents, 11272);
  assert.equal(mid.breakEvenSalaryCents, 687867);
  assert.equal(mid.breakEvenDays, 16);
  assert.equal(mid.bestOption, 'vt');

  // 4. high-salary-sp-direct: R$ 8.000,00, SP Metrô Comum R$ 10,80 / VT R$ 11,84 x 22d -> Direct wins by R$ 22,88/mo
  const high = computeValeTransporte(PRESET_SCENARIOS['high-salary-sp-direct']);
  assert.equal(high.directMonthlyCostCents, 23760);
  assert.equal(high.vtMonthlyCostCents, 26048);
  assert.equal(high.vtEmployeeCostCents, 26048);
  assert.equal(high.employerSubsidyCents, 0);
  assert.equal(high.bestOptionSavingsCents, 2288);
  assert.equal(high.breakEvenDays, -1);
  assert.equal(high.bestOption, 'direct');

  // 5. hybrid-12d-rj-metro: R$ 3.000,00, RJ MetrôRio R$ 15,80 x 12d -> VT wins by R$ 9,60
  const hyb = computeValeTransporte(PRESET_SCENARIOS['hybrid-12d-rj-metro']);
  assert.equal(hyb.directMonthlyCostCents, 18960);
  assert.equal(hyb.vtEmployeeCostCents, 18000);
  assert.equal(hyb.employerSubsidyCents, 960);
  assert.equal(hyb.breakEvenDays, 12);
  assert.equal(hyb.bestOption, 'vt');

  // 6. Exact tie: RJ Metrô R$ 5.000,00 x 12d -> employer pays 0 -> exact tie
  const tie = computeValeTransporte({ farePreset: 'rj-metro', baseSalaryCents: 500000, commuteDaysPerMonth: 12 });
  assert.equal(tie.employerSubsidyCents, 0);
  assert.equal(tie.bestOptionSavingsCents, 0);
  assert.equal(tie.bestOption, 'tie');

  // 7. Zero commute days -> 0 cost, breakEvenDailyFare = -1, tie
  const zero = computeValeTransporte({ farePreset: 'sp-bus', baseSalaryCents: 162100, commuteDaysPerMonth: 0 });
  assert.equal(zero.directMonthlyCostCents, 0);
  assert.equal(zero.vtEmployeeCostCents, 0);
  assert.equal(zero.breakEvenDailyFareCents, -1);
  assert.equal(zero.bestOption, 'tie');
});

test('strict money/integer parsing (both comma & dot decimals) & BRL formatters (pt-BR, en; no -R$ 0,00)', () => {
  assert.equal(parseStrictMoneyCents('1621,00', { min: 100, max: 10000000 }).value, 162100);
  assert.equal(parseStrictMoneyCents('1621.00', { min: 100, max: 10000000 }).value, 162100);
  assert.equal(parseStrictMoneyCents('11,64', { min: 100, max: 50000 }).value, 1164);
  assert.equal(parseStrictMoneyCents('11.64', { min: 100, max: 50000 }).value, 1164);
  for (const bad of ['', '0,99', '-10', '1.621,00', '1,621.00', '1 621,00', '10,605', '10.605', '100000,01']) {
    assert.equal(parseStrictMoneyCents(bad, { min: 100, max: 10000000 }).ok, false, 'should reject ' + bad);
  }
  assert.equal(parseStrictQuantityInt('22', { min: 0, max: 31 }).value, 22);
  for (const bad of ['', '-1', '22,5', '32', '2 2']) {
    assert.equal(parseStrictQuantityInt(bad, { min: 0, max: 31 }).ok, false, 'should reject ' + bad);
  }
  assert.match(fmtBrlCents(162100, { lang: 'pt-BR' }), /^R\$\s1\.621,00$/);
  assert.match(fmtBrlCents(162100, { lang: 'en' }), /^R\$\s1,621\.00$/);
  assert.match(fmtSignedBrlCents(0, { lang: 'pt-BR' }), /^R\$\s0,00$/);
  assert.match(fmtSignedBrlCents(-0, { lang: 'en' }), /^R\$\s0\.00$/);
});

test('draft retraction, scenario hash round-trip & default-deny privacy', () => {
  const bad = evaluateRuntimeWithDrafts(DEFAULT_STATE, { commuteDaysPerMonth: '35' });
  assert.equal(bad.ok, false);
  assert.equal(bad.actionsAllowed, false);
  assert.equal(bad.errorDomId, 'commuteDaysInput');

  const hash = encodeScenarioHash(PRESET_SCENARIOS['mid-salary-sp-integ']);
  const parsed = parseScenarioHash(hash);
  assert.deepEqual(parsed, PRESET_SCENARIOS['mid-salary-sp-integ']);
  assert.equal(parseScenarioHash('#fp=invalid'), null);
  assert.equal(parseScenarioHash('#d=99'), null);

  const appCode = read('app.js');
  assert.match(appCode, /if\s*\(\s*isShareAction\s*&&\s*!includePrivateScenario\s*\)/);
  assert.match(appCode, /url:\s*baseUrl/);
  assert.match(appCode, /derivedOutputIds:\s*DERIVED_OUTPUT_IDS/);
  assert.match(appCode, /'traceRuleVal'/);
});

test('LAW_META statutory metadata & America/Sao_Paulo reviewDue boundary', () => {
  assert.equal(LAW_META.region, 'BR');
  assert.equal(LAW_META.jurisdiction, 'BR-SP');
  assert.equal(LAW_META.effectiveFrom, '2026-01-06');
  assert.equal(LAW_META.reviewDue, '2027-01-01');
  assert.equal(LAW_META.timeZone, 'America/Sao_Paulo');
  // BRT is UTC-3: 2027-01-01T02:59:59Z is 2026-12-31T23:59:59 Sao Paulo; 03:00:00Z is 2027-01-01T00:00:00 Sao Paulo
  assert.equal(isLawReviewDue(new Date('2027-01-01T02:59:59Z')), false);
  assert.equal(isLawReviewDue(new Date('2027-01-01T03:00:00Z')), true);
});

test('one portable file with same version and full license', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  const release = read('version.js').trim().match(/^const RELEASE = '(v(?:\d{3}|[1-9]\d{3,}))';$/)?.[1];
  assert.ok(release, 'Unrecognized version.js');
  assert.ok(html.includes(read('version.js').trim()));
  const homeUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/?$/;
  const feedbackUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?/;
  const staticHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => m.slice(0, m.indexOf('>') + 1))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const badRefs = [];
  for (const m of staticHtml.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase();
    for (const am of m[2].matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
      const val = (am[2] ?? am[3] ?? am[4] ?? '').trim();
      if (!val || val.startsWith('#') || val.startsWith('data:') || val.startsWith('blob:')) continue;
      if (tag === 'a' && am[1].toLowerCase() === 'href' && (homeUrlRe.test(val) || feedbackUrlRe.test(val))) continue;
      badRefs.push(`${tag}[${am[1]}=${val}]`);
    }
  }
  assert.deepEqual(badRefs, [], 'Unexpected external/local href or src in offline.html');
  assert.doesNotMatch(staticHtml, /google-site-verification/i);
  assert.doesNotMatch(html, /goatcounter/i);
  assert.match(html, /id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=[^"&]+&amp;lang=pt-BR"/);
  const indexHtml = read('index.html');
  const fbVerMatch = /https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"'<>]*?(?:\?|&amp;|&)v=(v\d{3,})/.exec(indexHtml);
  if (fbVerMatch) assert.equal(fbVerMatch[1], release, 'feedback ?v= must match version.js (R142)');
  assert.match(indexHtml, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="moreApps"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(indexHtml.replace(/<dialog\b[\s\S]*?<\/dialog>/, ''), /id="moreApps"|https:\/\/peterkuo\.github\.io\/webApps\//);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(indexHtml, /href="\.\/offline.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {
    document: {
      addEventListener(type, fn) { if (type === 'keydown') keydown = fn; },
      getElementById(id) { assert.equal(id, 'offline'); return { click() { calls++; } }; }
    }
  });
  for (const [ctrlKey, metaKey] of [[false, true], [true, false], [false, false]]) {
    keydown({ ctrlKey, metaKey, key: 's', cancelable: true, preventDefault() {} });
  }
  assert.equal(calls, 2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking', 'latest', 'updated', 'updateFailed', 'checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.equal(messages.en.checkUpdate, 'Check for updates and install');
  assert.equal(messages['pt-BR'].checkUpdate, 'Verificar e instalar atualizações');
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
  assert.match(messages.en.fixedVersion, /never updates itself/);
  assert.match(messages['pt-BR'].fixedVersion, /nunca se atualiza/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true, false]) {
    const link = { href: './offline.html' };
    const urls = [];
    runInNewContext(read('version.js') + '\n' + read('download.js'), {
      document: { getElementById: () => link, addEventListener() {} },
      installedMode: true, window: { caches: {} }, navigator: { serviceWorker: { ready: Promise.resolve({ scope: 'https://example.org/app/' }) } },
      caches: {
        match: async (url, options) => {
          assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
          return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
        }
      },
      URL: { createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; } }
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match: async () => version(installed),
    addAll: async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = {
    registration: { scope: 'https://example.org/app/' },
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting() {}, clients: { claim() {} }
  };
  runInNewContext(read('sw.js'), {
    self, Request: class {},
    caches: { open: async () => cache, keys: async () => ['webapp:https://example.org/other/:manual'] },
    fetch: async url => { calls.push(url); return version(online); }
  });
  let ready;
  const event = { waitUntil(p) { ready = p; }, ports: [{ postMessage: n => replies.push(n) }] };
  for (const stage of ['install', 'activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2, 3, 4]) {
    events.message({ ...event, data: 'check-and-update' });
    await ready;
  }
  assert.deepEqual(calls, ['./version.js', './version.js', 'install', './version.js', 'install']);
  assert.deepEqual(replies, [2, 3, null]);
  assert.equal(installed, 3);
});

test('only a click checks for updates and work in progress prevents a reload', async () => {
  for (const [guard, expected] of [[undefined, 0], [() => true, 1], [() => false, 0], [() => { throw Error('busy'); }, 0]]) {
    let checks = 0, reloads = 0;
    const hint = { dataset: { text: 'browserUpdates' } };
    const elements = { update: {}, updateStatus: { dataset: {} }, language: { addEventListener() {} } };
    const document = {
      documentElement: { lang: 'pt-BR' }, visibilityState: 'visible',
      getElementById: id => elements[id], querySelector: q => q === '[data-text="browserUpdates"]' ? hint : q === 'dialog' ? { open: true } : null
    };
    const active = {
      postMessage(message, [port]) {
        assert.equal(message, 'check-and-update');
        checks++;
        port.postMessage(10);
      }
    };
    const navigator = { standalone: true, serviceWorker: { controller: active, register: async () => ({}), ready: Promise.resolve({ active }) } };
    runInNewContext(read('site.js'), {
      document, navigator, messages, RELEASE: 'v009', webAppCanReload: guard,
      matchLanguage: () => null, URLSearchParams, MessageChannel, setTimeout, clearTimeout,
      location: { protocol: 'https:', search: '', reload: () => reloads++ }
    });
    assert.equal(hint.dataset.text, 'updates');
    assert.equal(hint.textContent, messages['pt-BR'].updates);
    assert.equal(checks, 0);
    await elements.update.onclick();
    assert.equal(checks, 1);
    assert.equal(reloads, expected);
    assert.equal(elements.updateStatus.textContent, messages['pt-BR'].updated);
  }
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names (all 18 languages)', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  validateDirectoryNames(names, 'br-vale-transporte');
});

test('browser launches advance independently from installed windows, including offline retries', async () => {
  const scope = 'https://example.org/app/';
  const events = {}, state = { manual: 1, browser: 1 };
  let online = 2, checks = 0, broken = false;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const mode = key => key.split(':').at(-1);
  const caches = {
    open: async key => ({
      match: async () => version(state[mode(key)]),
      addAll: async () => { if (broken) throw Error('offline'); state[mode(key)] = online; }
    }),
    match: async (file, { cacheName }) => new Response('<head></head><script src="./app.js"></script>' + state[mode(cacheName)])
  };
  const self = { registration: { scope }, addEventListener(k, fn) { events[k] = fn; } };
  runInNewContext(read('sw.js'), {
    self, caches, Request: class {}, Response, URL, setTimeout, clearTimeout,
    fetch: async () => { checks++; return version(online); }
  });
  async function open(search) {
    let result;
    events.fetch({ request: { url: scope + search, mode: 'navigate', method: 'GET' }, respondWith(p) { result = p; } });
    return (await result).text();
  }
  assert.match(await open('?lang=en'), /navigator.standalone/);
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 0);
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 1);
  online = 3; broken = true;
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 2);
  broken = false;
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 2);
  assert.match(await open('?__launch=browser'), /__assets=browser.*3$/);
  assert.deepEqual(state, { manual: 1, browser: 3 });
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/br-vale-transporte/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location: new URL(url), navigator: { onLine: online }, window: { self, top: frame ? {} : self },
      document, fetch: (u, options) => { hits.push([new URL(u), options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length, 0);
    document.visibilityState = 'visible';
    for (let i = 0; i < 2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=en&room=private#private', 'index.html']) {
    const hits = simulate(entry + suffix);
    assert.equal(hits.length, 1);
    const [[u, options]] = hits;
    assert.equal(u.origin + u.pathname, 'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()], ['p', 't', 'rnd']);
    assert.equal(u.searchParams.get('p'), '/br-vale-transporte/');
    assert.equal(u.searchParams.get('t'), 'br-vale-transporte');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'origin');
  }
  for (const addr of ['file:///br-vale-transporte/index.html', 'http://localhost/br-vale-transporte/',
    'https://example.org/br-vale-transporte/', entry + 'other.html', entry + 'offline.html', entry + 'nested/']) {
    assert.equal(simulate(addr).length, 0);
  }
  assert.equal(simulate(entry, false).length, 0);
  assert.equal(simulate(entry, true, true).length, 0);
});

test('history stays on demand, separate from offline files and automatic upgrades', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.match(page, /src="\.\/versions\.js"/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker, /\.\/history\//);
  assert.doesNotMatch(read('offline.html'), /id="versions"|\.\/history\/|src="\.\/versions\.js"/);
  for (const t of Object.values(messages)) {
    for (const key of ['pastTitle', 'pastCurrent', 'pastHint', 'openPast', 'savePast', 'pastAll',
      'pastLoading', 'pastEmpty', 'pastUnavailable']) assert.ok(t[key]?.trim(), key);
  }
});

test('archive index is complete, newest first, with isolated, fixed, licensed copies', () => {
  const rows = JSON.parse(read('history/index.json'));
  const blocked = JSON.parse(read('tools/blocked-versions.json'));
  assert.ok(Array.isArray(rows) && Array.isArray(blocked));
  const files = ['index.json'];
  let previous = Infinity;
  for (const version of blocked) assert.match(version, /^v\d{3,}$/);
  for (const { version, date, commit } of rows) {
    assert.match(version, /^v\d{3,}$/);
    assert.ok(!blocked.includes(version), version + ' is blocked');
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(commit, /^[0-9a-f]{40}$/);
    const number = Number(version.slice(1));
    assert.ok(number > 0 && number < previous);
    previous = number;
    const file = version + '.html';
    files.push(file);
    const html = read('history/' + file);
    assert.ok(html.includes("const RELEASE = '" + version + "';"));
    assert.match(html, /Content-Security-Policy.*default-src 'none'/);
    assert.match(html, /MIT License/);
    assert.doesNotMatch(html, /serviceWorker|goatcounter|sessionStorage|\bfetch\s*\(/i);
    for (const call of html.matchAll(/(?:localStorage\.\w+|indexedDB\.open)\((.*)/g)) {
      assert.ok(call[1].startsWith("'archive:br-vale-transporte:" + version + ":' + "), file);
    }
  }
  assert.deepEqual(readdirSync('history').sort(), files.sort());
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html, version, license), /Content-Security-Policy/);
  assert.throws(() => fixedHTML(html.replace('</body>', '<script>fetch(url)</script></body>'), version, license));
  assert.throws(() => fixedHTML(html, version, ''));
  assert.throws(() => fixedHTML(html.replace('</body>', '<script>localStorage.clear()</script></body>'), version, license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const tag of read('index.html').replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b[^>]*>/gi)) {
    const src = /\ssrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(tag[0]);
    if (!src) continue;
    const url = src[1] || src[2] || src[3];
    if (/^(?:https?:|data:|\/\/)/i.test(url)) continue;
    const rel = decodeURIComponent(url.split(/[?#]/)[0]).replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel) && existsSync(rel), 'Missing or blocked local script: ' + rel);
  }
  for (const f of files) {
    if (f === './') continue;
    const rel = f.split(/[?#]/)[0].replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});
