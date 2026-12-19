import { uiPresenterRules } from './ui-presenter.mjs';

function findRegexMatches(content, regex) {
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  const re = new RegExp(regex.source, flags);
  const matches = [];
  let m;
  while ((m = re.exec(content)) !== null) {
    matches.push({ index: m.index, text: m[0] });
    if (m[0].length === 0) {
      re.lastIndex += 1;
    }
  }
  return matches;
}

const MOCK_IMPORT_RE =
  /(?:\bimport\s+(?:type\s+)?(?:[^;'"]+\s+from\s+)?['"][^'"]*(?:mock|fixture|dummy)[^'"]*['"]|\brequire\s*\(\s*['"][^'"]*(?:mock|fixture|dummy)[^'"]*['"]\s*\))/gi;

const INLINE_TODO_RE = /\b(?:TODO|FIXME|HACK):/g;

export const webPrototypePack = {
  id: 'web-prototype',
  description: 'Web prototype checks for mock imports, inline TODOs, and presenter anti-slop rules',
  languages: ['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'vue', 'svelte', 'css', 'scss'],
  rules: [
    {
      id: 'PROTO-MOCK-IMPORT',
      severity: 'HIGH',
      description: 'Importing mock/fixture/dummy data inside a non-mock UI file',
      match(content, ctx) {
        if (!ctx.isUiFile || ctx.isTestOrFixture) {
          return [];
        }
        return findRegexMatches(content, MOCK_IMPORT_RE);
      },
    },
    {
      id: 'PROTO-INLINE-TODO',
      severity: 'LOW',
      description: 'Inline TODO/FIXME/HACK marker found in prototype export',
      match(content, ctx) {
        if (ctx.isTestOrFixture) {
          return [];
        }
        return findRegexMatches(content, INLINE_TODO_RE);
      },
    },
    ...uiPresenterRules,
  ],
};
