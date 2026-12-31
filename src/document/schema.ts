import { z } from "zod";

/**
 * Canonical document domain — schema version 1.
 *
 * This module is pure data and validation. It must not import React, DOM,
 * editor, storage or export code. Unknown fields are rejected, not stripped,
 * so unsupported vendor or rich-text data can never be lost silently.
 */

export const CANONICAL_SCHEMA_VERSION_V1 = 1 as const;

export const UNTITLED_DISPLAY_TITLE = "Untitled document";

export const A4_PORTRAIT_PAGE_SETTINGS: Readonly<{
  size: "A4";
  orientation: "portrait";
  marginMm: Readonly<{ top: 20; right: 20; bottom: 20; left: 20 }>;
}> = Object.freeze({
  size: "A4",
  orientation: "portrait",
  marginMm: Object.freeze({ top: 20, right: 20, bottom: 20, left: 20 }),
});

const timestampSchema = z.string().datetime({
  offset: true,
  message: "Timestamp must be an ISO 8601 date-time with a UTC offset.",
});

const idSchema = z.string().min(1, "ID must not be empty.");

export const headingLevelV1Schema = z.union([z.literal(1), z.literal(2), z.literal(3)], {
  errorMap: (issue, ctx) =>
    issue.code === z.ZodIssueCode.invalid_union
      ? { message: "Heading level must be 1, 2 or 3." }
      : { message: ctx.defaultError },
});

export const pageSettingsV1Schema = z
  .object({
    size: z.literal("A4", { message: "Page size must be A4." }),
    orientation: z.literal("portrait", { message: "Page orientation must be portrait." }),
    marginMm: z
      .object({
        top: z.literal(20, { message: "Top margin must be 20 mm." }),
        right: z.literal(20, { message: "Right margin must be 20 mm." }),
        bottom: z.literal(20, { message: "Bottom margin must be 20 mm." }),
        left: z.literal(20, { message: "Left margin must be 20 mm." }),
      })
      .strict(),
  })
  .strict();

export const headingBlockV1Schema = z
  .object({
    id: idSchema,
    type: z.literal("heading"),
    level: headingLevelV1Schema,
    text: z.string(),
  })
  .strict();

export const paragraphBlockV1Schema = z
  .object({
    id: idSchema,
    type: z.literal("paragraph"),
    text: z.string(),
  })
  .strict();

export const canonicalBlockV1Schema = z.discriminatedUnion("type", [
  headingBlockV1Schema,
  paragraphBlockV1Schema,
]);

export const canonicalDocumentV1Schema = z
  .object({
    schemaVersion: z.literal(CANONICAL_SCHEMA_VERSION_V1, {
      errorMap: (issue, ctx) =>
        issue.code === z.ZodIssueCode.invalid_literal
          ? { message: "Unsupported schema version. Only schemaVersion 1 is supported." }
          : { message: ctx.defaultError },
    }),
    id: idSchema,
    revision: z
      .number()
      .int("Revision must be a whole number.")
      .nonnegative("Revision must not be negative."),
    title: z.string(),
    pageSettings: pageSettingsV1Schema,
    blocks: z.array(canonicalBlockV1Schema),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .strict()
  .superRefine((document, ctx) => {
    const seenIds = new Set<string>([document.id]);

    document.blocks.forEach((block, index) => {
      if (seenIds.has(block.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["blocks", index, "id"],
          message:
            block.id === document.id
              ? `Block ID "${block.id}" must not equal the document ID.`
              : `Duplicate block ID "${block.id}".`,
        });
        return;
      }

      seenIds.add(block.id);
    });
  });

export type HeadingLevelV1 = z.infer<typeof headingLevelV1Schema>;
export type PageSettingsV1 = z.infer<typeof pageSettingsV1Schema>;
export type HeadingBlockV1 = z.infer<typeof headingBlockV1Schema>;
export type ParagraphBlockV1 = z.infer<typeof paragraphBlockV1Schema>;
export type CanonicalBlockV1 = z.infer<typeof canonicalBlockV1Schema>;
export type CanonicalDocumentV1 = z.infer<typeof canonicalDocumentV1Schema>;

/**
 * Validate an unknown value and return a typed canonical document.
 * Throws a ZodError with issue paths and messages when validation fails.
 */
export function parseCanonicalDocumentV1(input: unknown): CanonicalDocumentV1 {
  return canonicalDocumentV1Schema.parse(input);
}

/**
 * Validate and serialize a canonical document to JSON.
 * The saved form contains only canonical fields.
 */
export function serializeCanonicalDocumentV1(document: CanonicalDocumentV1): string {
  const validated = canonicalDocumentV1Schema.parse(document);
  return JSON.stringify(validated);
}

/**
 * Parse saved JSON text and validate it as a canonical document.
 * Invalid JSON and invalid documents are rejected, never repaired silently.
 */
export function deserializeCanonicalDocumentV1(serialized: string): CanonicalDocumentV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error("Document text is not valid JSON.");
  }
  return canonicalDocumentV1Schema.parse(parsed);
}

/** Return the title shown to the user. A blank title displays a fixed label. */
export function displayTitle(title: string): string {
  return title.trim().length === 0 ? UNTITLED_DISPLAY_TITLE : title;
}
