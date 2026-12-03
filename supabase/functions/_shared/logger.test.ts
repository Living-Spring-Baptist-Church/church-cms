import { afterEach, describe, expect, it, vi } from "vitest";

import { createLogger, type LogLevel } from "./logger.ts";

describe("createLogger", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should write one JSON line with the level, request id, operation and context", () => {
    const lines: [LogLevel, string][] = [];
    const logger = createLogger({
      requestId: "request-1",
      operation: "invite-staff",
      write: (level, line) => lines.push([level, line]),
    });

    logger.warn("auth_invite_failed", { code: "rate_limited" });

    expect(lines).toHaveLength(1);
    expect(lines[0]?.[0]).toBe("warn");
    expect(JSON.parse(lines[0]?.[1] ?? "")).toEqual({
      level: "warn",
      requestId: "request-1",
      operation: "invite-staff",
      event: "auth_invite_failed",
      code: "rate_limited",
    });
  });

  it("should route each level to the matching console method by default", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const logger = createLogger({ requestId: "request-2", operation: "invite-staff" });

    logger.info("started");
    logger.warn("slow");
    logger.error("failed");

    expect(info).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledOnce();
  });
});
