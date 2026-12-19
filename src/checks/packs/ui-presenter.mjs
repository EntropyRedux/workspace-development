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

const IPC_RE = /(?:(?<![.\w$])invoke\s*\(|\binvokeTauri\b|\btauri\.)/g;
const FETCH_RE = /(?:(?<![.\w$])fetch\s*\(|\baxios\.)/g;
const STORAGE_RE = /\b(?:localStorage|sessionStorage)\./g;
const PURE_COLOR_RE = /(?:#000000|#000|#808080)(?![0-9a-fA-F])/gi;
const HEX_COLOR_RE = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-fA-F])/g;

const TW_PURPLE_RE = /\bfrom-purple-[\w-]+\b/g;
const TW_CYAN_RE = /\bto-cyan-[\w-]+\b/;
const HEX_PURPLE_RE = /(?:#8b5cf6|#a855f7)(?![0-9a-fA-F])/gi;
const HEX_CYAN_RE = /(?:#06b6d4|#22d3ee)(?![0-9a-fA-F])/i;

export const uiPresenterRules = [
  {
    id: 'UI-PRESENTER-IPC',
    severity: 'CRITICAL',
    description: 'Direct IPC invocation (invoke/invokeTauri/tauri.) inside visual presenter',
    match(content, ctx) {
      if (!ctx.isPresenter || ctx.isTestOrFixture) {
        return [];
      }
      return findRegexMatches(content, IPC_RE);
    },
  },
  {
    id: 'UI-PRESENTER-FETCH',
    severity: 'CRITICAL',
    description: 'Direct network request (fetch/axios) inside visual presenter',
    match(content, ctx) {
      if (!ctx.isPresenter || ctx.isTestOrFixture) {
        return [];
      }
      return findRegexMatches(content, FETCH_RE);
    },
  },
  {
    id: 'UI-PRESENTER-STORAGE',
    severity: 'HIGH',
    description: 'Direct localStorage/sessionStorage access inside visual presenter',
    match(content, ctx) {
      if (!ctx.isPresenter || ctx.isTestOrFixture) {
        return [];
      }
      return findRegexMatches(content, STORAGE_RE);
    },
  },
  {
    id: 'UI-UNTINTED-PURE-COLOR',
    severity: 'MEDIUM',
    description: 'Untinted pure black or neutral gray (#000000/#000/#808080) in UI file',
    match(content, ctx) {
      if (!ctx.isUiFile || ctx.isTestOrFixture) {
        return [];
      }
      return findRegexMatches(content, PURE_COLOR_RE);
    },
  },
  {
    id: 'UI-SLOP-GRADIENT',
    severity: 'MEDIUM',
    description: 'Default purple/cyan AI-slop gradient detected in UI file',
    match(content, ctx) {
      if (!ctx.isUiFile || ctx.isTestOrFixture) {
        return [];
      }
      const matches = [];
      if (TW_CYAN_RE.test(content)) {
        matches.push(...findRegexMatches(content, TW_PURPLE_RE));
      }
      if (HEX_CYAN_RE.test(content)) {
        matches.push(...findRegexMatches(content, HEX_PURPLE_RE));
      }
      return matches;
    },
  },
  {
    id: 'UI-HARDCODED-HEX-SPRAWL',
    severity: 'LOW',
    description: '4 or more distinct raw hex colors in a single UI component file',
    match(content, ctx) {
      if (!ctx.isUiFile || ctx.isTestOrFixture) {
        return [];
      }
      const seen = new Set();
      let fourthMatch = null;
      for (const hit of findRegexMatches(content, HEX_COLOR_RE)) {
        const key = hit.text.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          if (seen.size === 4) {
            fourthMatch = hit;
            break;
          }
        }
      }
      return fourthMatch ? [fourthMatch] : [];
    },
  },
];

export const uiPresenterPack = {
  id: 'ui-presenter',
  description: 'UI presenter purity and anti-slop visual token discipline checks',
  languages: ['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'vue', 'svelte', 'css', 'scss'],
  rules: uiPresenterRules,
};
