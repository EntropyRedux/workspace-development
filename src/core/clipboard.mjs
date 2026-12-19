import { execFileSync } from 'node:child_process';

const CLIPBOARD_TOOLS = [
  { name: 'wl-copy', cmd: 'wl-copy', args: [] },
  { name: 'xclip', cmd: 'xclip', args: ['-selection', 'clipboard'] },
  { name: 'xsel', cmd: 'xsel', args: ['--clipboard', '--input'] },
  { name: 'pbcopy', cmd: 'pbcopy', args: [] },
  { name: 'clip.exe', cmd: 'clip.exe', args: [] },
];

export function copyToClipboard(text) {
  const payload = String(text ?? '');
  const errors = [];

  for (const candidate of CLIPBOARD_TOOLS) {
    try {
      execFileSync(candidate.cmd, candidate.args, {
        input: payload,
        stdio: ['pipe', 'ignore', 'ignore'],
        timeout: 2000,
      });
      return { ok: true, tool: candidate.name };
    } catch (err) {
      const reason = err && err.code ? err.code : err instanceof Error ? err.message : String(err);
      errors.push(`${candidate.name}: ${reason}`);
    }
  }

  return {
    ok: false,
    error: `No clipboard utility available (${errors.join('; ')})`,
  };
}
