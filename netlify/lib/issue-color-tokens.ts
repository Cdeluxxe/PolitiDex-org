// Family colour tokens for a topic key, read from the baked table that a test
// pins against issue-colors.js and CORE_NATIONAL_ISSUES. Used by the share-og
// topic card and the /i/<key> preview so the accent matches the rest of the site.
import table from "./issue-core-of.json" with { type: "json" };

type Token = { color: string; ink: string; label: string };
const CORE_OF = (table as { coreOf: Record<string, string> }).coreOf || {};
const PALETTE = (table as { palette: Record<string, Token> }).palette || {};

export function coreOf(key: string): string {
  const k = String(key || "").trim().toLowerCase();
  return CORE_OF[k] || "";
}

export function familyToken(key: string): { key: string; color: string; ink: string; label: string } | null {
  const ck = coreOf(key);
  const p = ck ? PALETTE[ck] : null;
  if (!p || !p.color) return null;
  return { key: ck, color: p.color, ink: p.ink || p.color, label: p.label || "" };
}
