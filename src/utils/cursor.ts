export interface CursorData {
  timestamp: string;
  id: string;
}

export function encodeCursor(data: CursorData): string {
  const jsonStr = JSON.stringify(data);
  return Buffer.from(jsonStr, "utf8").toString("base64url");
}

export function decodeCursor(cursorStr: string): CursorData | null {
  try {
    const jsonStr = Buffer.from(cursorStr, "base64url").toString("utf8");
    const parsed = JSON.parse(jsonStr);
    if (
      parsed &&
      typeof parsed.timestamp === "string" &&
      parsed.id !== undefined
    ) {
      return { timestamp: parsed.timestamp, id: String(parsed.id) };
    }
    return null;
  } catch {
    return null;
  }
}
