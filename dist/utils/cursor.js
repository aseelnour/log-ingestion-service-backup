export function encodeCursor(data) {
    const jsonStr = JSON.stringify(data);
    return Buffer.from(jsonStr, "utf8").toString("base64url");
}
export function decodeCursor(cursorStr) {
    try {
        const jsonStr = Buffer.from(cursorStr, "base64url").toString("utf8");
        const parsed = JSON.parse(jsonStr);
        if (parsed &&
            typeof parsed.timestamp === "string" &&
            parsed.id !== undefined) {
            return { timestamp: parsed.timestamp, id: String(parsed.id) };
        }
        return null;
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=cursor.js.map