// Keyword-based suggestion used when no AI key is configured (or the AI call fails).
// Simple, predictable and free — good enough to pre-fill the form for review.
import type { Category, Severity } from "./constants";
import type { AiSuggestion } from "./types";

const CATEGORY_WORDS: [Category, RegExp][] = [
  ["accessibility", /\b(alt|aria|screen ?reader|keyboard|focus|contrast|a11y|tab order|label)\b/i],
  ["responsiveness", /\b(mobile|tablet|375|768|responsive|breakpoint|overlap|viewport|small screen|wrap)/i],
  ["performance", /\b(slow|load|timeout|times out|lag|speed|latency|heavy|mb\b|seconds?|lcp|cls)/i],
  ["seo", /\b(seo|meta|title tag|canonical|sitemap|robots|description tag|h1|indexing)/i],
  ["functionality", /\b(does nothing|not work|broken|error|fails?|crash|accepts|validation|search|submit|button|login|checkout|renew)/i],
  ["ui_ux", /\b(misaligned|align|color|colour|font|spacing|layout|ugly|confusing|message|icon|style)/i],
];

const SEVERITY_WORDS: [Severity, RegExp][] = [
  ["critical", /\b(checkout|payment|pay|login|data loss|security|crash|blocked|everyone|cannot (buy|log)|times out|no results)/i],
  ["high", /\b(does nothing|broken|not work|fails?|accepts past|keyboard|cannot|can't)/i],
  ["medium", /\b(slow|unclear|confusing|raw|duplicate|wrong)/i],
];

export function ruleSuggest(title: string, description: string): AiSuggestion {
  const text = `${title} ${description}`;
  const category = CATEGORY_WORDS.find(([, re]) => re.test(text))?.[0] ?? "other";
  let severity: Severity = SEVERITY_WORDS.find(([, re]) => re.test(text))?.[0] ?? "low";
  // Cosmetic categories rarely block users.
  if ((category === "seo" || category === "ui_ux") && severity === "critical") severity = "high";
  const reason =
    category === "other"
      ? "No strong keywords found — please choose the category yourself."
      : `Matched keywords typical for ${category.replace("_", "/")} issues; severity based on how much the problem blocks users.`;
  return { category, severity, reason, source: "rules" };
}
