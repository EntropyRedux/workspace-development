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

function findNestedScans(content) {
  const matches = [];
  const outerRe = /\.(?:map|forEach|filter)\s*\(/g;
  const innerRe = /\.(?:find|filter|includes|indexOf)\s*\(/;
  let m;

  while ((m = outerRe.exec(content)) !== null) {
    const openParen = m.index + m[0].length - 1;
    let depth = 1;
    let i = openParen + 1;
    let inSingle = false;
    let inDouble = false;
    let inTemplate = false;
    let inLineComment = false;
    let inBlockComment = false;

    while (i < content.length && depth > 0) {
      const ch = content[i];
      const next = content[i + 1];

      if (inLineComment) {
        if (ch === '\n') inLineComment = false;
        i += 1;
        continue;
      }
      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i += 2;
          continue;
        }
        i += 1;
        continue;
      }
      if (inSingle) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === "'") inSingle = false;
        i += 1;
        continue;
      }
      if (inDouble) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === '"') inDouble = false;
        i += 1;
        continue;
      }
      if (inTemplate) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === '`') inTemplate = false;
        i += 1;
        continue;
      }

      if (ch === '/' && next === '/') {
        inLineComment = true;
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingle = true;
        i += 1;
        continue;
      }
      if (ch === '"') {
        inDouble = true;
        i += 1;
        continue;
      }
      if (ch === '`') {
        inTemplate = true;
        i += 1;
        continue;
      }

      if (ch === '(') {
        depth += 1;
      } else if (ch === ')') {
        depth -= 1;
      }
      i += 1;
    }

    if (depth === 0) {
      const body = content.slice(openParen + 1, i - 1);
      if (innerRe.test(body)) {
        matches.push({ index: m.index, text: m[0] });
      }
    }
  }

  return matches;
}

const MOCK_DATA_RE =
  /(?:\bMOCK_[A-Z0-9_]+\b|\b(?:const|let|var)\s+[A-Za-z_$][\w$]*(?:Mock|Dummy|Fake)\s*(?::[^=\n]+)?=(?!=)|\bfake[A-Z]\w*\s*(?::[^=\n]+)?=(?!=))/g;

const SUBSCRIBE_RE = /\.subscribe\s*\(/g;
const SUBSCRIBE_GUARD_RE = /\b(?:unsubscribe|takeUntil|AbortController)\b/;

export const corePack = {
  id: 'core',
  description: 'Core JS/TS static quality, security, and error-handling checks',
  languages: ['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs'],
  rules: [
    {
      id: 'CORE-MOCK-DATA',
      severity: 'CRITICAL',
      description: 'Mock/dummy/fake data literal found outside test or fixture files',
      match(content, ctx) {
        if (ctx.isTestOrFixture) {
          return [];
        }
        return findRegexMatches(content, MOCK_DATA_RE);
      },
    },
    {
      id: 'CORE-DANGEROUS-EVAL',
      severity: 'CRITICAL',
      description: 'Dynamic code execution via eval() or new Function() is prohibited',
      regex: /(?:(?<![.\w$])eval\s*\(|\bnew\s+Function\s*\()/g,
    },
    {
      id: 'CORE-UNSANITIZED-HTML',
      severity: 'HIGH',
      description: 'Direct dangerouslySetInnerHTML usage risks XSS without sanitization',
      regex: /\bdangerouslySetInnerHTML\b/g,
    },
    {
      id: 'CORE-EMPTY-CATCH',
      severity: 'CRITICAL',
      description: 'Empty catch block silently swallows errors',
      regex: /\bcatch\s*(?:\([^)]*\))?\s*\{(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*\}/g,
    },
    {
      id: 'CORE-SILENT-CATCH',
      severity: 'HIGH',
      description: 'Catch block only returns null or logs without propagating or recovering',
      regex:
        /\bcatch\s*(?:\([^)]*\))?\s*\{(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*(?:return\s+null\s*;?|console\.(?:log|warn|error)\s*\([^)]*\)\s*;?)(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*\}/g,
    },
    {
      id: 'CORE-NESTED-SCAN',
      severity: 'MEDIUM',
      description: 'Nested O(n^2) collection scan inside .map/.forEach/.filter callback',
      match(content) {
        return findNestedScans(content);
      },
    },
    {
      id: 'CORE-UNBOUNDED-SUBSCRIBE',
      severity: 'HIGH',
      description: 'Unbounded .subscribe() without unsubscribe, takeUntil, or AbortController',
      match(content) {
        if (SUBSCRIBE_GUARD_RE.test(content)) {
          return [];
        }
        return findRegexMatches(content, SUBSCRIBE_RE);
      },
    },
  ],
};
