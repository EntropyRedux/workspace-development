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

const SET_INTERVAL_RE = /(?<![.\w$])setInterval\s*\(/g;
const EXPERIMENTAL_GATE_RE = /experimental/i;
const RAW_BRIDGE_RE = /\b(?:__TAURI__|ipcRenderer)\b/g;
const ALLOWED_BRIDGE_PATH_RE = /(?:^|\/)(?:bridge|ipc|services)\//i;

export const localFirstDesktopPack = {
  id: 'local-first-desktop',
  description: 'Local-first desktop checks for ungated intervals and raw IPC bridge leaks',
  languages: ['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs'],
  rules: [
    {
      id: 'DESKTOP-UNGATED-INTERVAL',
      severity: 'HIGH',
      description: 'Ungated setInterval() in non-test file lacking experimental gating reference',
      match(content, ctx) {
        if (ctx.isTestOrFixture) {
          return [];
        }
        if (EXPERIMENTAL_GATE_RE.test(content)) {
          return [];
        }
        return findRegexMatches(content, SET_INTERVAL_RE);
      },
    },
    {
      id: 'DESKTOP-RAW-BRIDGE-LEAK',
      severity: 'CRITICAL',
      description: 'Raw __TAURI__ or ipcRenderer reference outside bridge/ipc/services paths',
      match(content, ctx) {
        if (ctx.isTestOrFixture) {
          return [];
        }
        if (ALLOWED_BRIDGE_PATH_RE.test(ctx.relPath)) {
          return [];
        }
        return findRegexMatches(content, RAW_BRIDGE_RE);
      },
    },
  ],
};
