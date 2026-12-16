// All Zod schemas (SPEC 10.3). Used by the forms (instant feedback) AND the API (real enforcement).
import { z } from "zod";
import { CATEGORIES, COMMENT_MAX_IMAGES, COMMENT_MAX_IMAGE_BYTES, COMMENT_MAX_LENGTH, SEVERITIES, STATUSES } from "./constants";

// Keep in sync with the http_url domain in supabase/schema.sql
export const URL_REGEX = /^https?:\/\/[^\s/?#]+\.[^\s/?#]+([/?#]\S*)?$/i;

// Optional text: "" or whitespace becomes null.
const optionalText = (max: number, msg: string) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().max(max, { error: msg }).nullable().optional(),
  );

export const WebsiteInput = z.object({
  name: z.string({ error: "Website name is required" }).trim().min(1, { error: "Website name is required" }).max(100, { error: "Max 100 characters" }),
  base_url: z
    .string({ error: "Enter a valid URL starting with http:// or https://" })
    .trim()
    .max(2048, { error: "URL is too long" })
    .regex(URL_REGEX, { error: "Enter a valid URL starting with http:// or https://" }),
});
export type WebsiteInputT = z.infer<typeof WebsiteInput>;

const issueFields = {
  website_id: z.uuid({ error: "Choose a website" }),
  title: z
    .string({ error: "Title is required (at least 3 characters)" })
    .trim()
    .min(3, { error: "Title is required (at least 3 characters)" })
    .max(200, { error: "Max 200 characters" }),
  page_url: z
    .string({ error: "Enter a valid page URL starting with http:// or https://" })
    .trim()
    .max(2048, { error: "URL is too long" })
    .regex(URL_REGEX, { error: "Enter a valid page URL starting with http:// or https://" }),
  category: z.enum(CATEGORIES, { error: "Choose a category" }),
  severity: z.enum(SEVERITIES, { error: "Choose a severity" }),
  description: z
    .string({ error: "Description is required" })
    .trim()
    .min(1, { error: "Description is required" })
    .max(5000, { error: "Too long (max 5000 characters)" }),
  steps_to_reproduce: optionalText(5000, "Too long (max 5000 characters)"),
  expected_result: optionalText(5000, "Too long (max 5000 characters)"),
  actual_result: optionalText(5000, "Too long (max 5000 characters)"),
  evidence_url: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().regex(URL_REGEX, { error: "Evidence link must be a valid http(s) URL" }).max(2048).nullable().optional(),
  ),
};

// Unknown keys (like "status") are stripped, so new issues are always Open.
export const IssueCreateInput = z.object({
  ...issueFields,
  assignee_id: z.preprocess((v) => (v === "" ? null : v), z.uuid({ error: "Choose a developer" }).nullable().optional()),
});
export type IssueCreateInputT = z.infer<typeof IssueCreateInput>;

export const IssueUpdateInput = z
  .object(issueFields)
  .partial()
  .refine((o) => Object.values(o).some((v) => v !== undefined), { error: "Nothing to update" });

export const Actor = z.discriminatedUnion("role", [
  z.object({ role: z.literal("tester") }),
  z.object({ role: z.literal("developer"), developer_id: z.uuid() }),
]);
export type ActorT = z.infer<typeof Actor>;

const note = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().max(2000, { error: "Max 2000 characters" }).nullable().optional(),
);

export const StatusChangeInput = z.object({
  from: z.enum(STATUSES),
  to: z.enum(STATUSES),
  note,
  actor: Actor,
});

export const AssignInput = z.object({
  assignee_id: z.uuid().nullable(),
  note,
  actor: Actor,
});

export const AiSuggestInput = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(1).max(5000),
  page_url: z.string().trim().max(2048).optional().nullable(),
});

export const AiSuggestOutput = z.object({
  category: z.enum(CATEGORIES),
  severity: z.enum(SEVERITIES),
  reason: z.string().min(1).max(500),
});

// Discussion message (SPEC: issue comments). `files` holds real `File` objects read from the
// multipart form; whether their bytes are actually images is checked separately (magic numbers),
// since the declared size/type here can't be trusted either.
const CommentFile = z
  .instanceof(File, { error: "Invalid file" })
  .refine((f) => f.size > 0 && f.size <= COMMENT_MAX_IMAGE_BYTES, {
    error: `Each image must be ${COMMENT_MAX_IMAGE_BYTES / (1024 * 1024)} MB or smaller`,
  });

export const CommentInput = z
  .object({
    body: optionalText(COMMENT_MAX_LENGTH, `Message is too long (max ${COMMENT_MAX_LENGTH} characters)`),
    actor: Actor,
    files: z.array(CommentFile).max(COMMENT_MAX_IMAGES, { error: `You can attach up to ${COMMENT_MAX_IMAGES} images` }),
  })
  .refine((d) => !!(d.body && d.body.trim()) || d.files.length > 0, {
    error: "Write a message or attach at least one image",
    path: ["body"],
  });
export type CommentInputT = z.infer<typeof CommentInput>;

// "Someone is typing…" ping (SPEC: Discussion). No body — just who, so the other side can show it.
export const TypingInput = z.object({ actor: Actor });

// Turns a ZodError into { field: ["message"] } for forms and API responses.
export function fieldErrorsOf(err: z.ZodError): Record<string, string[]> {
  return z.flattenError(err).fieldErrors as Record<string, string[]>;
}
