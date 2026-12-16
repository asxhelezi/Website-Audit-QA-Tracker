// "Suggest category & severity" (SPEC 14.3). One server-side call; the key never reaches the browser.
// The suggestion only pre-fills the form — the tester still reviews and saves.
import { NextResponse } from "next/server";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AiSuggestInput, AiSuggestOutput } from "@/lib/validation";
import { CATEGORIES, SEVERITIES, SEVERITY_HELP } from "@/lib/constants";
import { apiError, readJson, validationError } from "@/lib/api-errors";
import { ruleSuggest } from "@/lib/ai-rules";

// Schema sent to the model (no length limits: we check those ourselves below).
const ModelOutput = z.object({ category: z.enum(CATEGORIES), severity: z.enum(SEVERITIES), reason: z.string() });

const SYSTEM = `You triage website QA issues. Pick exactly one category and one severity.
Categories: ${CATEGORIES.join(", ")}.
Severity guide:
${SEVERITIES.map((s) => `- ${s}: ${SEVERITY_HELP[s]}`).join("\n")}
Give a one-sentence reason (max 30 words).`;

export async function POST(req: Request) {
  const parsed = AiSuggestInput.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);
  const { title, description, page_url } = parsed.data;

  // No key configured: use the local keyword rules so the button still helps.
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ data: ruleSuggest(title, description) });
  }

  try {
    const client = new Anthropic();
    const res = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      output_config: { effort: "low", format: betaZodOutputFormat(ModelOutput) },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content: `Title: ${title}\nPage: ${page_url ?? "-"}\nDescription: ${description}` }],
    });
    const out = AiSuggestOutput.safeParse(res.parsed_output && { ...res.parsed_output, reason: res.parsed_output.reason.slice(0, 500) });
    if (res.stop_reason === "refusal" || !out.success) return apiError("SERVER_ERROR", "Couldn't get a suggestion");
    return NextResponse.json({ data: { ...out.data, source: "ai" } });
  } catch (e) {
    console.error("AI suggest failed", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return apiError("SERVER_ERROR", "Couldn't get a suggestion");
  }
}
