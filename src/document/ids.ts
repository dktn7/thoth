/**
 * Opaque document and block ID helpers.
 *
 * The domain does not use a platform random API. Callers pass a token
 * generator from the adapter layer. IDs never derive from text, heading
 * level or array position.
 */

export type IdTokenGenerator = () => string;

export const DOCUMENT_ID_PREFIX = "doc_";
export const BLOCK_ID_PREFIX = "blk_";

function createId(prefix: string, newToken: IdTokenGenerator): string {
  const token = newToken();
  if (token.trim().length === 0) {
    throw new Error("ID token must not be empty.");
  }
  return `${prefix}${token}`;
}

export function createDocumentId(newToken: IdTokenGenerator): string {
  return createId(DOCUMENT_ID_PREFIX, newToken);
}

export function createBlockId(newToken: IdTokenGenerator): string {
  return createId(BLOCK_ID_PREFIX, newToken);
}
