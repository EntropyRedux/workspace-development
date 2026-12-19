import fs from 'node:fs';
import path from 'node:path';
import { toPosix, walkFiles } from '../core/fs.mjs';
import { loadConfig } from '../core/config.mjs';
import { scanRepo } from '../checks/scanner.mjs';
import { findAdHocRedeclares, inspectContractSymbols } from '../checks/contract-sync.mjs';

const EXPORT_EXTENSIONS = ['.tsx', '.jsx', '.vue', '.svelte', '.ts', '.js'];
const SANDBOX_PACK_IDS = ['core', 'ui-presenter', 'web-prototype'];

export function diffSandbox(rootDir, exportDir, opts = {}) {
  const absRoot = path.resolve(rootDir);
  if (typeof exportDir !== 'string' || exportDir.trim().length === 0) {
    throw new TypeError('diffSandbox requires a non-empty exportDir path');
  }

  const absExport = path.resolve(absRoot, exportDir.trim());
  if (!fs.existsSync(absExport) || !fs.statSync(absExport).isDirectory()) {
    throw new Error(`Export directory not found: ${exportDir}`);
  }

  const strict = Boolean(opts.strict);
  const relFiles = walkFiles(absExport, { extensions: EXPORT_EXTENSIONS });

  const scanRes = scanRepo(absExport, {
    files: relFiles,
    packIds: SANDBOX_PACK_IDS,
    forcePresenter: true,
  });

  const { config } = loadConfig(absRoot);
  const canonicalRel = toPosix(config.contractPath);
  const canonicalAbs = path.resolve(absRoot, canonicalRel);
  const contractInfo = inspectContractSymbols(canonicalAbs);

  let contractMismatches = [];
  if (contractInfo.exists) {
    const allSymbols = Array.from(new Set([...contractInfo.types, ...contractInfo.schemas]));
    if (allSymbols.length > 0) {
      contractMismatches = findAdHocRedeclares(absExport, allSymbols, {
        rootDir: absExport,
        excludePaths: [canonicalAbs],
      });
    }
  }

  const scannerFindings = scanRes.findings;
  const hasCritical = scannerFindings.some((f) => f.severity === 'CRITICAL');
  const hasContractMismatches = contractMismatches.length > 0;
  const ok = strict
    ? scannerFindings.length === 0 && !hasContractMismatches
    : !hasCritical && !hasContractMismatches;

  return {
    ok,
    exportDir: toPosix(absExport),
    scannedFiles: scanRes.scannedFiles,
    scannerFindings,
    contractMismatches,
  };
}
