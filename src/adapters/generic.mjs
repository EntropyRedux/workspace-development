export const genericAdapter = Object.freeze({
  id: 'generic',
  description: 'Cross-tool AGENTS.md + plain-file .relay/ bus',
  detect: () => true,
  install(dir, _ctx) {
    return {
      installed: true,
      adapter: 'generic',
      dir,
    };
  },
  formatBrief(_role, text) {
    return text;
  },
});
