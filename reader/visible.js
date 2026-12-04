// Lightweight reading/navigation fallback. Save-only static-capture.js renders in
// an isolated extension sandbox; no DIL program/raw code is sent to Reader.
globalThis.ReaderVisible = (row, parser) => {
  if (!row.dil) return {body:row.mdEscaped ?? row.md, missing:false};
  const fallback=row.dil.fallbackMarkdown;
  if (typeof fallback !== "string" || !fallback.trim()) return {body:"[Interactive content unavailable]",missing:true};
  return {body:parser.normalizeText(fallback,{escapeHtml:true}).md,missing:false};
};
