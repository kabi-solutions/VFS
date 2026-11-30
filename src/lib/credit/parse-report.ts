import type { CreditScoreSummary } from "@/lib/credit-check/types";

export type ExtractedCreditScore = {
  score: number;
  score_model: string | null;
  bureau: string | null;
};

export type CreditReportParseResult = {
  scores: ExtractedCreditScore[];
  /** Primary score for credit_checks.score_summary.score */
  primary: ExtractedCreditScore | null;
  raw_snippets: string[];
};

const SCORE_PATTERNS: Array<{
  re: RegExp;
  model: string | null;
  bureau?: string | null;
}> = [
  { re: /\bFICO(?:\s*(?:Score|®|SE)?(?:\s*['"]?\d{1,2})?)?\s*[:#]?\s*(\d{3})\b/gi, model: "FICO" },
  { re: /\bFICO\s+Score\s+(\d{3})\b/gi, model: "FICO" },
  {
    re: /\bVantageScore(?:\s*\d(?:\.\d)?)?\s*[:#]?\s*(\d{3})\b/gi,
    model: "VantageScore",
  },
  { re: /\bCredit\s+Score\s*[:#]?\s*(\d{3})\b/gi, model: "Credit Score" },
  { re: /\bScore\s*[:#]\s*(\d{3})\b/gi, model: null },
  { re: /\b(?:Equifax|Experian|TransUnion)\s+(?:Score|FICO)?\s*[:#]?\s*(\d{3})\b/gi, model: null },
];

function isPlausibleScore(n: number): boolean {
  return Number.isInteger(n) && n >= 300 && n <= 900;
}

function detectBureau(nearby: string): string | null {
  const lower = nearby.toLowerCase();
  if (lower.includes("equifax")) return "Equifax";
  if (lower.includes("experian")) return "Experian";
  if (lower.includes("transunion") || lower.includes("trans union")) return "TransUnion";
  return null;
}

/** Heuristic text extraction for PDFs / plain report dumps. */
export function parseCreditReportText(text: string): CreditReportParseResult {
  const scores: ExtractedCreditScore[] = [];
  const snippets: string[] = [];
  const seen = new Set<string>();

  for (const { re, model } of SCORE_PATTERNS) {
    re.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      const score = Number(match[1]);
      if (!isPlausibleScore(score)) continue;
      const start = Math.max(0, match.index - 40);
      const end = Math.min(text.length, match.index + match[0].length + 40);
      const nearby = text.slice(start, end);
      const bureau = detectBureau(nearby);
      const key = `${model ?? "score"}:${score}:${bureau ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      scores.push({
        score,
        score_model: model,
        bureau,
      });
      snippets.push(nearby.replace(/\s+/g, " ").trim());
    }
  }

  // Prefer labeled FICO, then Vantage, then first hit.
  const primary =
    scores.find((s) => s.score_model === "FICO") ??
    scores.find((s) => s.score_model === "VantageScore") ??
    scores[0] ??
    null;

  return { scores, primary, raw_snippets: snippets.slice(0, 8) };
}

/**
 * Decode PDF / text bytes loosely and extract printable runs.
 * Not a full PDF parser — good enough for mock reports and text-heavy vendor PDFs.
 */
export function extractTextFromBytes(bytes: Uint8Array, mimeType?: string | null): string {
  const asUtf8 = Buffer.from(bytes).toString("utf8");
  if (mimeType?.includes("json") || asUtf8.trimStart().startsWith("{")) {
    return asUtf8;
  }
  // Pull parenthesized PDF string literals and readable ASCII runs.
  const literals: string[] = [];
  const litRe = /\((?:\\.|[^\\)]){3,200}\)/g;
  let m: RegExpExecArray | null;
  while ((m = litRe.exec(asUtf8)) !== null) {
    literals.push(
      m[0]
        .slice(1, -1)
        .replace(/\\n/g, " ")
        .replace(/\\([()\\])/g, "$1"),
    );
  }
  const asciiRuns = asUtf8.match(/[\x20-\x7E]{6,}/g) ?? [];
  return [...literals, ...asciiRuns].join("\n");
}

export function parseCreditReportBytes(
  bytes: Uint8Array,
  mimeType?: string | null,
): CreditReportParseResult {
  const text = extractTextFromBytes(bytes, mimeType);
  // Structured JSON vendor payloads may embed score_summary.
  try {
    const trimmed = text.trim();
    if (trimmed.startsWith("{")) {
      const json = JSON.parse(trimmed) as {
        score_summary?: Partial<CreditScoreSummary> & { scores?: ExtractedCreditScore[] };
        scores?: ExtractedCreditScore[];
        score?: number;
        score_model?: string;
        bureau?: string;
      };
      if (json.score_summary || json.scores || typeof json.score === "number") {
        return parseStructuredProviderPayload(json);
      }
    }
  } catch {
    /* fall through to heuristic */
  }
  return parseCreditReportText(text);
}

export function parseStructuredProviderPayload(json: {
  score_summary?: Partial<CreditScoreSummary> & { scores?: ExtractedCreditScore[] };
  scores?: ExtractedCreditScore[];
  score?: number;
  score_model?: string;
  bureau?: string;
}): CreditReportParseResult {
  const fromArray = [
    ...(json.score_summary?.scores ?? []),
    ...(json.scores ?? []),
  ].filter((s) => s && isPlausibleScore(Number(s.score)));

  const summaryScore =
    typeof json.score_summary?.score === "number"
      ? json.score_summary.score
      : typeof json.score === "number"
        ? json.score
        : null;

  if (summaryScore != null && isPlausibleScore(summaryScore)) {
    const entry: ExtractedCreditScore = {
      score: summaryScore,
      score_model:
        json.score_summary?.score_model != null
          ? String(json.score_summary.score_model)
          : json.score_model != null
            ? String(json.score_model)
            : null,
      bureau:
        json.score_summary?.bureau != null
          ? String(json.score_summary.bureau)
          : json.bureau != null
            ? String(json.bureau)
            : null,
    };
    if (!fromArray.some((s) => s.score === entry.score && s.score_model === entry.score_model)) {
      fromArray.unshift(entry);
    }
  }

  const scores = fromArray.map((s) => ({
    score: Number(s.score),
    score_model: s.score_model != null ? String(s.score_model) : null,
    bureau: s.bureau != null ? String(s.bureau) : null,
  }));

  return {
    scores,
    primary: scores[0] ?? null,
    raw_snippets: [],
  };
}

/** Merge provider score_summary with parser output (parser fills gaps / adds multi-score). */
export function mergeScoreSummary(
  provider: CreditScoreSummary | null | undefined,
  parsed: CreditReportParseResult,
  pulledAt?: string | null,
): CreditScoreSummary {
  const primary = parsed.primary;
  const score =
    primary?.score ??
    (typeof provider?.score === "number" ? provider.score : null);
  const score_model =
    primary?.score_model ??
    provider?.score_model ??
    null;
  const bureau = primary?.bureau ?? provider?.bureau ?? null;
  const notesParts: string[] = [];
  if (provider?.notes) notesParts.push(provider.notes);
  if (parsed.scores.length > 1) {
    notesParts.push(
      `Parsed scores: ${parsed.scores
        .map((s) => `${s.score_model ?? "Score"} ${s.score}${s.bureau ? ` (${s.bureau})` : ""}`)
        .join("; ")}`,
    );
  } else if (parsed.scores.length === 1 && !provider?.score) {
    notesParts.push("Score extracted from attached credit report.");
  }

  return {
    score,
    score_model,
    pulled_at: provider?.pulled_at ?? pulledAt ?? new Date().toISOString(),
    bureau,
    notes: notesParts.length ? notesParts.join(" ") : provider?.notes ?? null,
    scores: parsed.scores.length
      ? parsed.scores
      : score != null
        ? [{ score, score_model, bureau }]
        : [],
  };
}
