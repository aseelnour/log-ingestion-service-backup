import { decodeCursor, CursorData } from "./cursor.js";

export interface ParsedQueryParams {
  service?: string;
  level?: "debug" | "info" | "warn" | "error";
  since?: string;
  until?: string;
  q?: string;
  attributes: Record<string, string>;
  limit: number;
  cursorData?: CursorData;
}

export function parseAndValidateQueryParams(query: Record<string, any>): {
  params?: ParsedQueryParams;
  error?: string;
} {
  const validLevels = new Set(["debug", "info", "warn", "error"]);

  if (query.level && !validLevels.has(query.level)) {
    return { error: `Invalid level filter: '${query.level}'` };
  }

  let sinceDate: Date | null = null;
  let untilDate: Date | null = null;

  if (query.since) {
    sinceDate = new Date(query.since);
    if (isNaN(sinceDate.getTime())) {
      return { error: "Invalid 'since' timestamp format." };
    }
  }

  if (query.until) {
    untilDate = new Date(query.until);
    if (isNaN(untilDate.getTime())) {
      return { error: "Invalid 'until' timestamp format." };
    }
  }

  if (sinceDate && untilDate && untilDate <= sinceDate) {
    return {
      error: "'until' parameter must be strictly later than 'since' parameter.",
    };
  }

  let limit = 100;
  if (query.limit !== undefined) {
    const parsedLimit = Number(query.limit);
    if (
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > 1000
    ) {
      return { error: "'limit' must be an integer between 1 and 1000." };
    }
    limit = parsedLimit;
  }

  let cursorData: CursorData | undefined;
  if (query.cursor) {
    const decoded = decodeCursor(String(query.cursor));
    if (!decoded) {
      return { error: "Invalid or malformed cursor provided." };
    }
    cursorData = decoded;
  }

  const attributes: Record<string, string> = {};
  for (const key of Object.keys(query)) {
    if (key.startsWith("attr.") && key.length > 5) {
      const attrKey = key.slice(5);
      attributes[attrKey] = String(query[key]);
    }
  }

  return {
    params: {
      service: query.service ? String(query.service) : undefined,
      level: query.level as ParsedQueryParams["level"],
      since: query.since ? new Date(query.since).toISOString() : undefined,
      until: query.until ? new Date(query.until).toISOString() : undefined,
      q: query.q ? String(query.q) : undefined,
      attributes,
      limit,
      cursorData,
    },
  };
}
