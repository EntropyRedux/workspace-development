import { validateCompanion } from './interface.mjs';

const companions = new Map();

export function registerCompanion(companion) {
  const validated = validateCompanion(companion);
  companions.set(validated.id, validated);
}

export function getCompanion(id) {
  return companions.get(id);
}

export function listCompanions() {
  return Array.from(companions.values());
}

export function detectCompanions(dir) {
  return listCompanions().filter((companion) => Boolean(companion.detect(dir)));
}

export function resetCompanions() {
  companions.clear();
}
