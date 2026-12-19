import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { registerBuiltinPacks } from '../src/checks/packs/index.mjs';
import { getPacks, resetPacks } from '../src/checks/pack-registry.mjs';
import {
  isVisualPresenter,
  isTestOrFixturePath,
  scanContent,
  scanRepo,
} from '../src/checks/scanner.mjs';

registerBuiltinPacks();

test('core pack catches multi-line empty catch with accurate CRLF line:col and ignores DEFAULT_TIMEOUT_MS', () => {
  const code = [
    'export const DEFAULT_TIMEOUT_MS = 5000;',
    'export function load() {',
    '  try {',
    '    return run();',
    '  } catch (err) {',
    '    // swallowed',
    '  }',
    '}',
  ].join('\r\n');
  const findings = scanContent('src/service.ts', code, { packs: getPacks(['core']) });
  assert.equal(findings.some((f) => f.ruleId === 'CORE-MOCK-DATA'), false);
  const emptyCatch = findings.find((f) => f.ruleId === 'CORE-EMPTY-CATCH');
  assert.ok(emptyCatch);
  assert.equal(emptyCatch.line, 5);
  assert.equal(emptyCatch.column, 5);
});

test('inline relay-ignore requires non-empty reason and works on preceding or same line', () => {
  const withoutReason = 'const x = eval("1+1"); // relay-ignore CORE-DANGEROUS-EVAL\n';
  const f1 = scanContent('src/a.ts', withoutReason, { packs: getPacks(['core']) });
  assert.equal(f1.length, 1);

  const withEmptyReason = 'const x = eval("1+1"); // relay-ignore CORE-DANGEROUS-EVAL:   \n';
  const fEmpty = scanContent('src/a.ts', withEmptyReason, { packs: getPacks(['core']) });
  assert.equal(fEmpty.length, 1);

  const withReasonAbove = [
    '// relay-ignore CORE-EMPTY-CATCH: intentional optional cleanup',
    'try { cleanup(); } catch (e) {',
    '}',
  ].join('\n');
  const f2 = scanContent('src/a.ts', withReasonAbove, { packs: getPacks(['core']) });
  assert.equal(f2.length, 0);

  const withBlockComment = [
    'export function View() {',
    '  {/* relay-ignore UI-UNTINTED-PURE-COLOR: brand ink token override */}',
    '  return <div style={{ color: "#000000" }} />;',
    '}',
  ].join('\n');
  const f3 = scanContent('src/components/View.tsx', withBlockComment, {
    packs: getPacks(['ui-presenter']),
  });
  assert.equal(f3.some((f) => f.ruleId === 'UI-UNTINTED-PURE-COLOR'), false);
});

test('ui-presenter pack checks presenters and forcePresenter mode covers plain .tsx files', () => {
  const code = 'export function Card() { fetch("/api"); return <div style={{ color: "#000000" }} />; }\n';
  const normal = scanContent('src/Card.tsx', code, { packs: getPacks(['ui-presenter']) });
  assert.equal(normal.some((f) => f.ruleId === 'UI-PRESENTER-FETCH'), false);

  const forced = scanContent('src/Card.tsx', code, {
    packs: getPacks(['ui-presenter']),
    forcePresenter: true,
  });
  assert.equal(forced.some((f) => f.ruleId === 'UI-PRESENTER-FETCH'), true);
  assert.equal(forced.some((f) => f.ruleId === 'UI-UNTINTED-PURE-COLOR'), true);
});

test('allowlist suppresses matching rule+glob pairs', () => {
  const code = 'const x = eval("1");\n';
  const findings = scanContent('src/legacy/calc.js', code, {
    packs: getPacks(['core']),
    allowlist: [{ ruleId: 'CORE-DANGEROUS-EVAL', path: 'src/legacy/**' }],
  });
  assert.equal(findings.length, 0);
});

test('core pack detects mock data, eval, unsanitized HTML, silent catch, nested scan, and unbounded subscribe', () => {
  const code = [
    'export const DEFAULT_TIMEOUT_MS = 5000;',
    'export const INITIAL_RETRY_COUNT = 3;',
    'const MOCK_USERS = [{ id: 1 }];',
    'const profileDummy = { name: "x" };',
    'const fakeOrders = [];',
    'const fn = new Function("return 1");',
    'const html = { dangerouslySetInnerHTML: { __html: "<b>hi</b>" } };',
    'try { work(); } catch (e) {',
    '  return null;',
    '}',
    'try { work2(); } catch (e) {',
    '  console.error("failed", e);',
    '}',
    'const paired = items.map((item) => {',
    '  return others.find((o) => o.id === item.id);',
    '});',
    'const chained = items.filter((x) => x.ok).map((x) => x.id);',
    'stream$.subscribe((v) => console.log(v));',
  ].join('\n');

  const findings = scanContent('src/app.ts', code, { packs: getPacks(['core']) });
  const ids = findings.map((f) => f.ruleId);

  assert.equal(ids.filter((id) => id === 'CORE-MOCK-DATA').length, 3);
  assert.equal(ids.includes('CORE-DANGEROUS-EVAL'), true);
  assert.equal(ids.includes('CORE-UNSANITIZED-HTML'), true);
  assert.equal(ids.filter((id) => id === 'CORE-SILENT-CATCH').length, 2);
  assert.equal(ids.filter((id) => id === 'CORE-NESTED-SCAN').length, 1);
  assert.equal(ids.includes('CORE-UNBOUNDED-SUBSCRIBE'), true);

  // Mock data is allowed in test/fixture paths
  const inTest = scanContent('tests/users.test.ts', 'const MOCK_USERS = [];\n', {
    packs: getPacks(['core']),
  });
  assert.equal(inTest.some((f) => f.ruleId === 'CORE-MOCK-DATA'), false);

  // Equality comparisons against fake* variables are not mock data declarations
  const comparisons = scanContent(
    'src/flags.ts',
    'if (fakeMode === true || fakeData == null) { run(); }\n',
    { packs: getPacks(['core']) }
  );
  assert.equal(comparisons.some((f) => f.ruleId === 'CORE-MOCK-DATA'), false);

  // Bounded subscribe with AbortController or unsubscribe is allowed
  const bounded = scanContent(
    'src/sub.ts',
    'const sub = stream$.subscribe(fn); sub.unsubscribe();\n',
    { packs: getPacks(['core']) }
  );
  assert.equal(bounded.some((f) => f.ruleId === 'CORE-UNBOUNDED-SUBSCRIBE'), false);
});

test('ui-presenter pack detects IPC, storage, slop gradient, and hex sprawl', () => {
  const code = [
    'export function Panel() {',
    '  invoke("read_state");',
    '  localStorage.setItem("k", "v");',
    '  const cls = "bg-gradient-to-r from-purple-500 to-cyan-400";',
    '  const palette = ["#112233", "#223344", "#334455", "#445566"];',
    '  return <div className={cls}>{palette.length}</div>;',
    '}',
  ].join('\n');

  const findings = scanContent('src/components/Panel.tsx', code, {
    packs: getPacks(['ui-presenter']),
  });
  const ids = new Set(findings.map((f) => f.ruleId));

  assert.equal(ids.has('UI-PRESENTER-IPC'), true);
  assert.equal(ids.has('UI-PRESENTER-STORAGE'), true);
  assert.equal(ids.has('UI-SLOP-GRADIENT'), true);
  assert.equal(ids.has('UI-HARDCODED-HEX-SPRAWL'), true);
});

test('local-first-desktop pack detects ungated setInterval and raw bridge leaks', () => {
  const ungated = 'setInterval(() => poll(), 1000);\nwindow.__TAURI__.invoke("ping");\n';
  const f1 = scanContent('src/components/Status.tsx', ungated, {
    packs: getPacks(['local-first-desktop']),
  });
  assert.equal(f1.some((f) => f.ruleId === 'DESKTOP-UNGATED-INTERVAL'), true);
  assert.equal(f1.some((f) => f.ruleId === 'DESKTOP-RAW-BRIDGE-LEAK'), true);

  const gated = 'if (settings.experimentalPolling) { setInterval(() => poll(), 1000); }\n';
  const f2 = scanContent('src/components/Status.tsx', gated, {
    packs: getPacks(['local-first-desktop']),
  });
  assert.equal(f2.some((f) => f.ruleId === 'DESKTOP-UNGATED-INTERVAL'), false);

  const inBridge = 'export const raw = window.__TAURI__;\n';
  const f3 = scanContent('src/bridge/tauri.ts', inBridge, {
    packs: getPacks(['local-first-desktop']),
  });
  assert.equal(f3.some((f) => f.ruleId === 'DESKTOP-RAW-BRIDGE-LEAK'), false);
});

test('web-prototype pack detects mock imports, inline TODOs, and presenter anti-slop rules', () => {
  const code = [
    'import { users } from "../mocks/users";',
    '// TODO: wire real backend',
    'export function ProtoCard() {',
    '  fetch("/api");',
    '  return <div style={{ color: "#000" }}>{users.length}</div>;',
    '}',
  ].join('\n');

  const findings = scanContent('src/components/ProtoCard.tsx', code, {
    packs: getPacks(['web-prototype']),
  });
  const ids = new Set(findings.map((f) => f.ruleId));
  assert.equal(ids.has('PROTO-MOCK-IMPORT'), true);
  assert.equal(ids.has('PROTO-INLINE-TODO'), true);
  assert.equal(ids.has('UI-PRESENTER-FETCH'), true);
  assert.equal(ids.has('UI-UNTINTED-PURE-COLOR'), true);
});

test('path helpers classify presenters and test/fixture paths accurately', () => {
  assert.equal(isVisualPresenter('src/components/Card.tsx'), true);
  assert.equal(isVisualPresenter('src/UserPresenter.tsx'), true);
  assert.equal(isVisualPresenter('src/Card.tsx'), false);
  assert.equal(isVisualPresenter('src/components/Card.test.tsx'), false);

  assert.equal(isTestOrFixturePath('tests/scanner.test.mjs'), true);
  assert.equal(isTestOrFixturePath('src/__mocks__/api.ts'), true);
  assert.equal(isTestOrFixturePath('src/fixtures/data.json'), true);
  assert.equal(isTestOrFixturePath('src/service.ts'), false);
});

test('scanRepo scans files, produces summary counts, and recovers cleanly after resetPacks()', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-scan-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'src', 'components'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'src', 'service.ts'),
      'const x = eval("1");\r\ntry { a(); } catch (e) {\r\n}\r\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(tmpDir, 'src', 'components', 'Card.tsx'),
      'export function Card() { fetch("/x"); return <div style={{ color: "#000000" }} />; }\n',
      'utf8'
    );

    resetPacks();
    const res = scanRepo(tmpDir, { packIds: ['core', 'ui-presenter'] });
    assert.equal(res.scannedFiles, 2);
    assert.equal(res.summary.total, res.findings.length);
    assert.equal(res.summary.bySeverity.CRITICAL, 3);
    assert.equal(res.summary.bySeverity.MEDIUM, 1);
    assert.equal(res.summary.byPack.core, 2);
    assert.equal(res.summary.byPack['ui-presenter'], 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
