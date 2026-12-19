function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateAdapter(adapter) {
  if (!isPlainObject(adapter)) {
    throw new TypeError('HarnessAdapter must be a plain object');
  }
  if (!isNonEmptyString(adapter.id)) {
    throw new TypeError('HarnessAdapter.id must be a non-empty string');
  }
  if (typeof adapter.detect !== 'function') {
    throw new TypeError(`HarnessAdapter "${adapter.id}" requires detect(dir) to be a function`);
  }
  if (typeof adapter.install !== 'function') {
    throw new TypeError(`HarnessAdapter "${adapter.id}" requires install(dir, ctx) to be a function`);
  }
  if (!isNonEmptyString(adapter.description)) {
    throw new TypeError(`HarnessAdapter "${adapter.id}" requires a non-empty string description`);
  }
  if (adapter.formatBrief !== undefined && typeof adapter.formatBrief !== 'function') {
    throw new TypeError(`HarnessAdapter "${adapter.id}" optional formatBrief must be a function`);
  }
  if (adapter.launchCommand !== undefined && typeof adapter.launchCommand !== 'function') {
    throw new TypeError(`HarnessAdapter "${adapter.id}" optional launchCommand must be a function`);
  }
  return adapter;
}
