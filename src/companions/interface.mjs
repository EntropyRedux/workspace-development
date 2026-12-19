function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateCompanion(companion) {
  if (!isPlainObject(companion)) {
    throw new TypeError('Companion must be a plain object');
  }
  if (!isNonEmptyString(companion.id)) {
    throw new TypeError('Companion.id must be a non-empty string');
  }
  if (typeof companion.detect !== 'function') {
    throw new TypeError(`Companion "${companion.id}" requires detect(dir) to be a function`);
  }
  if (!isNonEmptyString(companion.description)) {
    throw new TypeError(`Companion "${companion.id}" requires a non-empty string description`);
  }
  if (companion.onHandoff !== undefined && typeof companion.onHandoff !== 'function') {
    throw new TypeError(`Companion "${companion.id}" optional onHandoff must be a function`);
  }
  if (companion.onBrief !== undefined && typeof companion.onBrief !== 'function') {
    throw new TypeError(`Companion "${companion.id}" optional onBrief must be a function`);
  }
  if (companion.readUserInbox !== undefined && typeof companion.readUserInbox !== 'function') {
    throw new TypeError(`Companion "${companion.id}" optional readUserInbox must be a function`);
  }
  return companion;
}
