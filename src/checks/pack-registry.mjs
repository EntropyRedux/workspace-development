function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

const packs = new Map();

export function validatePack(pack) {
  if (!isPlainObject(pack)) {
    throw new TypeError('RulePack must be a plain object');
  }
  if (!isNonEmptyString(pack.id)) {
    throw new TypeError('RulePack.id must be a non-empty string');
  }
  if (!isNonEmptyString(pack.description)) {
    throw new TypeError(`RulePack "${pack.id}" requires a non-empty string description`);
  }
  if (!Array.isArray(pack.languages) || !pack.languages.every(isNonEmptyString)) {
    throw new TypeError(`RulePack "${pack.id}" requires languages to be an array of non-empty strings`);
  }
  if (!Array.isArray(pack.rules)) {
    throw new TypeError(`RulePack "${pack.id}" requires rules to be an array`);
  }

  for (let i = 0; i < pack.rules.length; i += 1) {
    const rule = pack.rules[i];
    if (!isPlainObject(rule)) {
      throw new TypeError(`RulePack "${pack.id}" rule at index ${i} must be an object`);
    }
    if (!isNonEmptyString(rule.id)) {
      throw new TypeError(`RulePack "${pack.id}" rule at index ${i} requires a non-empty string id`);
    }
    if (!isNonEmptyString(rule.severity)) {
      throw new TypeError(`Rule "${rule.id}" in pack "${pack.id}" requires a non-empty string severity`);
    }
    if (!isNonEmptyString(rule.description)) {
      throw new TypeError(`Rule "${rule.id}" in pack "${pack.id}" requires a non-empty string description`);
    }
    const hasMatch = rule.match !== undefined;
    const hasRegex = rule.regex !== undefined;
    if (!hasMatch && !hasRegex) {
      throw new TypeError(`Rule "${rule.id}" in pack "${pack.id}" must define either match (function) or regex (RegExp)`);
    }
    if (hasMatch && typeof rule.match !== 'function') {
      throw new TypeError(`Rule "${rule.id}" in pack "${pack.id}" has invalid match: expected a function`);
    }
    if (hasRegex && !(rule.regex instanceof RegExp)) {
      throw new TypeError(`Rule "${rule.id}" in pack "${pack.id}" has invalid regex: expected a RegExp`);
    }
  }

  return pack;
}

export function registerPack(pack) {
  const validated = validatePack(pack);
  packs.set(validated.id, validated);
}

export function getPack(id) {
  return packs.get(id);
}

export function getPacks(ids) {
  if (!Array.isArray(ids)) {
    throw new TypeError('getPacks(ids) expects an array of pack IDs');
  }
  const result = [];
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    const pack = packs.get(id);
    if (pack) {
      result.push(pack);
    }
  }
  return result;
}

export function listPacks() {
  return Array.from(packs.values());
}

export function resetPacks() {
  packs.clear();
}
