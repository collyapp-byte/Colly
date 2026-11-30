// Text embeddings via the Jina AI Embeddings API.
//
// We use `jina-embeddings-v3` at its native 1024 dimensions: a
// multilingual model that handles English and Nigerian Pidgin-style phrasing
// well, and has a permanent free tier (1M tokens/month, no card required).
// Embeddings let search match on meaning ("the big screen wey dey your shop")
// instead of exact keywords.

/** The model we embed with. */
const MODEL = "jina-embeddings-v3";

/** Jina AI's OpenAI-style embeddings endpoint. */
const API_URL = "https://api.jina.ai/v1/embeddings";

/**
 * The vector width we request. Jina's model outputs 1024 natively; we ask for
 * 1024 to match `vector(1024)` in the Prisma schema — a mismatch would make
 * pgvector reject every insert.
 */
export const EMBEDDING_DIMENSIONS = 1024;

type EmbeddingTask = "retrieval.query" | "retrieval.passage";

/**
 * Pull the embeddings out of Jina's response shape:
 * `{ data: [{ embedding: [1024 floats], index: 0 }], usage: { ... } }`.
 *
 * The `index` field keeps the vectors in the same order as the inputs even if
 * Jina returns them out of order. Returns null when any vector is unusable.
 */
function extractVectors(payload: unknown, count: number): number[][] | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data) || data.length !== count) {
    return null;
  }

  const vectors: Array<number[] | undefined> = new Array(count);
  for (const entry of data) {
    if (!entry || typeof entry !== "object") {
      return null;
    }

    const embedding = (entry as { embedding?: unknown }).embedding;
    if (!Array.isArray(embedding) || typeof embedding[0] !== "number") {
      return null;
    }

    const index = (entry as { index?: unknown }).index;
    const position =
      typeof index === "number" &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < count
        ? index
        : vectors.findIndex((vector) => vector === undefined);
    if (position < 0 || vectors[position] !== undefined) {
      return null;
    }

    vectors[position] = embedding as number[];
  }

  return vectors.every((vector): vector is number[] => vector !== undefined)
    ? vectors
    : null;
}

/**
 * Embed several strings in one Jina request, preserving input order.
 *
 * `task` selects Jina's task-specific adapter: index passages with
 * "retrieval.passage" (the default) and search with "retrieval.query", so a
 * query is embedded to the same space as the passages it should match.
 *
 * Throws a clear error when the API key is missing, the request fails, or the
 * response is not usable, so callers can fall back to keyword search.
 */
export async function embedTexts(
  texts: string[],
  task: EmbeddingTask = "retrieval.passage",
): Promise<number[][]> {
  const inputs = texts.map((text) => text.trim());
  if (inputs.length === 0) {
    throw new Error("Cannot embed an empty list of texts");
  }
  if (inputs.some((input) => !input)) {
    throw new Error("Cannot embed empty text");
  }

  const apiKey = process.env.JINA_API_KEY;
  if (!apiKey) {
    throw new Error(
      "JINA_API_KEY is not set. Add it to your .env file to enable semantic search.",
    );
  }

  let response: Response;

  try {
    response = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        input: inputs,
        dimensions: EMBEDDING_DIMENSIONS,
        task,
      }),
    });
  } catch (error) {
    throw new Error(
      `Failed to reach the Jina embeddings API: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");

    if (response.status === 401) {
      throw new Error(
        "Jina embeddings API rejected the API key (401 Unauthorized). Check JINA_API_KEY.",
      );
    }

    // A 404 from the endpoint usually means the model name or URL is wrong,
    // not a transient failure — surface a clearer message than the raw status.
    if (response.status === 404) {
      throw new Error(
        "Embedding model unavailable — check the Jina endpoint URL and model name.",
      );
    }

    throw new Error(
      `Jina embeddings API returned ${response.status} ${
        response.statusText
      }${detail ? `: ${detail.slice(0, 300)}` : ""}`,
    );
  }

  const payload: unknown = await response.json();
  const vectors = extractVectors(payload, inputs.length);

  if (!vectors) {
    throw new Error(
      "Jina embeddings API returned an unexpected response (no vector).",
    );
  }

  for (const vector of vectors) {
    if (vector.length !== EMBEDDING_DIMENSIONS) {
      throw new Error(
        `Embedding has ${vector.length} dimensions, expected ${EMBEDDING_DIMENSIONS}.`,
      );
    }
  }

  return vectors;
}

/**
 * Embed a single string into an `EMBEDDING_DIMENSIONS`-long vector.
 */
export async function embedText(
  text: string,
  task: EmbeddingTask = "retrieval.passage",
): Promise<number[]> {
  const [vector] = await embedTexts([text], task);
  return vector;
}

/**
 * Format a vector for pgvector: `[0.1,0.2,...]`.
 *
 * Passed as a bound parameter and cast with `::vector` in raw SQL, so we never
 * build SQL by string-concatenating user/embedding data.
 */
export function toVectorLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`;
}
