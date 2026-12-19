import { getPack, registerPack } from '../pack-registry.mjs';
import { corePack } from './core.mjs';
import { uiPresenterPack } from './ui-presenter.mjs';
import { localFirstDesktopPack } from './local-first-desktop.mjs';
import { webPrototypePack } from './web-prototype.mjs';

export const BUILTIN_PACKS = [
  corePack,
  uiPresenterPack,
  localFirstDesktopPack,
  webPrototypePack,
];

export function registerBuiltinPacks() {
  for (const pack of BUILTIN_PACKS) {
    if (!getPack(pack.id)) {
      registerPack(pack);
    }
  }
}

export { corePack, uiPresenterPack, localFirstDesktopPack, webPrototypePack };
