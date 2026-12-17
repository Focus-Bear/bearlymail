import { formatLogFileEntry, MAX_LOG_FILE_MESSAGE_CHARS } from "./auth-logger";

const TIMESTAMP = "2026-12-14T10:00:00.000Z";

describe("formatLogFileEntry", () => {
  it("writes one timestamped entry", () => {
    expect(formatLogFileEntry("User u-1 updated", TIMESTAMP)).toBe(
      `[${TIMESTAMP}] User u-1 updated\n`,
    );
  });

  it("indents continuation lines so a message can't forge a separate entry", () => {
    const forged = `real\n[${TIMESTAMP}] AUTH EVENT - LOGIN: admin\r\nmore`;

    const entry = formatLogFileEntry(forged, TIMESTAMP);

    const lines = entry.trimEnd().split("\n");
    expect(lines).toHaveLength(3);
    expect(lines.slice(1).every((line) => line.startsWith("    "))).toBe(true);
    expect(entry).not.toContain("\r");
  });

  it("drops terminal control characters", () => {
    const entry = formatLogFileEntry("a\u001b[2Jb\u0007c\td", TIMESTAMP);

    expect(entry).toBe(`[${TIMESTAMP}] a[2Jbc\td\n`);
  });

  it("caps an oversized message and says how much was cut", () => {
    const overflow = 10;
    const message = "x".repeat(MAX_LOG_FILE_MESSAGE_CHARS + overflow);

    const entry = formatLogFileEntry(message, TIMESTAMP);

    expect(entry.length).toBeLessThan(MAX_LOG_FILE_MESSAGE_CHARS + 100);
    expect(entry).toContain(`[truncated ${overflow} chars]`);
  });
});
