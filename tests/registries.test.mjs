import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePack,
  registerPack,
  getPack,
  getPacks,
  listPacks,
  resetPacks,
} from '../src/checks/pack-registry.mjs';
import { validateAdapter } from '../src/adapters/interface.mjs';
import {
  registerAdapter,
  getAdapter,
  listAdapters,
  detectAdapters,
} from '../src/adapters/registry.mjs';
import { genericAdapter } from '../src/adapters/generic.mjs';
import { validateCompanion } from '../src/companions/interface.mjs';
import {
  registerCompanion,
  getCompanion,
  listCompanions,
  detectCompanions,
  resetCompanions,
} from '../src/companions/registry.mjs';

test('pack registry validates and retrieves registered packs', () => {
  resetPacks();
  assert.throws(() => registerPack({ id: '' }), /id/i);
  registerPack({
    id: 'custom-rust',
    description: 'Rust checks',
    languages: ['rs'],
    rules: [{ id: 'RS-UNWRAP', severity: 'HIGH', description: 'Avoid unwrap', regex: /\.unwrap\(\)/g }],
  });
  assert.equal(getPacks(['custom-rust']).length, 1);
  assert.equal(listPacks().some((p) => p.id === 'custom-rust'), true);
  assert.equal(getPack('custom-rust')?.id, 'custom-rust');
  assert.equal(getPack('missing-pack'), undefined);
  assert.equal(getPacks(['custom-rust', 'missing-pack']).length, 1);
});

test('validatePack rejects malformed packs and rules with TypeError', () => {
  assert.throws(() => validatePack(null), TypeError);
  assert.throws(() => validatePack({ id: 'ok', description: '', languages: ['js'], rules: [] }), TypeError);
  assert.throws(() => validatePack({ id: 'ok', description: 'desc', languages: 'js', rules: [] }), TypeError);
  assert.throws(() => validatePack({ id: 'ok', description: 'desc', languages: [''], rules: [] }), TypeError);
  assert.throws(() => validatePack({ id: 'ok', description: 'desc', languages: ['js'], rules: 'nope' }), TypeError);
  assert.throws(
    () =>
      validatePack({
        id: 'ok',
        description: 'desc',
        languages: ['js'],
        rules: [{ id: 'R1', severity: 'HIGH', description: 'missing matcher' }],
      }),
    TypeError
  );
  assert.throws(
    () =>
      validatePack({
        id: 'ok',
        description: 'desc',
        languages: ['js'],
        rules: [{ id: 'R1', severity: 'HIGH', description: 'bad regex', regex: 'not-a-regex' }],
      }),
    TypeError
  );
  assert.throws(
    () =>
      validatePack({
        id: 'ok',
        description: 'desc',
        languages: ['js'],
        rules: [{ id: 'R1', severity: 'HIGH', description: 'bad match', match: 123 }],
      }),
    TypeError
  );

  const fnRulePack = validatePack({
    id: 'fn-pack',
    description: 'Function matcher pack',
    languages: ['ts'],
    rules: [{ id: 'FN-1', severity: 'MEDIUM', description: 'Custom fn', match: () => [] }],
  });
  assert.equal(fnRulePack.id, 'fn-pack');
});

test('adapter registry ships generic adapter and validates custom adapters', () => {
  const gen = getAdapter('generic');
  assert.equal(gen.id, 'generic');
  assert.equal(gen, genericAdapter);
  assert.equal(gen.detect(process.cwd()), true);
  assert.deepEqual(gen.install('/tmp/demo', {}), {
    installed: true,
    adapter: 'generic',
    dir: '/tmp/demo',
  });
  assert.equal(gen.formatBrief('implementer', 'hello brief'), 'hello brief');

  assert.throws(() => registerAdapter({ id: 'broken' }), /detect|install/i);
  assert.throws(() => validateAdapter(null), TypeError);
  assert.throws(
    () =>
      validateAdapter({
        id: 'bad-opt',
        description: 'Bad optional hook',
        detect: () => false,
        install: () => ({}),
        formatBrief: 'not-a-fn',
      }),
    TypeError
  );
  assert.throws(
    () =>
      validateAdapter({
        id: 'bad-launch',
        description: 'Bad launchCommand',
        detect: () => false,
        install: () => ({}),
        launchCommand: 42,
      }),
    TypeError
  );

  assert.equal(listAdapters().some((a) => a.id === 'generic'), true);

  registerAdapter({
    id: 'custom-ide',
    description: 'Custom IDE adapter',
    detect: (dir) => dir.endsWith('ide-project'),
    install: (dir) => ({ installed: true, adapter: 'custom-ide', dir }),
    launchCommand: (role) => `ide --role ${role}`,
  });

  const detectedOther = detectAdapters('/tmp/plain');
  assert.equal(detectedOther.some((a) => a.id === 'generic'), true);
  assert.equal(detectedOther.some((a) => a.id === 'custom-ide'), false);

  const detectedIde = detectAdapters('/tmp/ide-project');
  assert.equal(detectedIde.some((a) => a.id === 'generic'), true);
  assert.equal(detectedIde.some((a) => a.id === 'custom-ide'), true);
});

test('companion registry validates hooks and filters detected companions', () => {
  resetCompanions();
  assert.throws(() => registerCompanion({ id: 'bad' }), /detect/i);
  assert.throws(() => validateCompanion(null), TypeError);
  assert.throws(
    () =>
      validateCompanion({
        id: 'bad-hook',
        description: 'Bad hook',
        detect: () => true,
        onHandoff: 'nope',
      }),
    TypeError
  );
  assert.throws(
    () =>
      validateCompanion({
        id: 'bad-brief',
        description: 'Bad onBrief',
        detect: () => true,
        onBrief: {},
      }),
    TypeError
  );
  assert.throws(
    () =>
      validateCompanion({
        id: 'bad-inbox',
        description: 'Bad readUserInbox',
        detect: () => true,
        readUserInbox: 123,
      }),
    TypeError
  );

  registerCompanion({
    id: 'mock-cntxt',
    description: 'Mock CNTXT companion',
    detect: (dir) => dir.endsWith('has-cntxt'),
    readUserInbox: () => 'Check dark mode spacing',
  });
  assert.equal(getCompanion('mock-cntxt')?.id, 'mock-cntxt');
  assert.equal(getCompanion('unknown'), undefined);
  assert.equal(listCompanions().length, 1);
  assert.equal(detectCompanions('/tmp/other').length, 0);
  const found = detectCompanions('/tmp/has-cntxt');
  assert.equal(found.length, 1);
  assert.equal(found[0].readUserInbox('/tmp/has-cntxt'), 'Check dark mode spacing');
});
