import { validateAdapter } from './interface.mjs';
import { genericAdapter } from './generic.mjs';

const adapters = new Map();

export function registerAdapter(adapter) {
  const validated = validateAdapter(adapter);
  adapters.set(validated.id, validated);
}

export function getAdapter(id) {
  return adapters.get(id);
}

export function listAdapters() {
  return Array.from(adapters.values());
}

export function detectAdapters(dir) {
  return listAdapters().filter((adapter) => Boolean(adapter.detect(dir)));
}

registerAdapter(genericAdapter);
