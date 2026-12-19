import { describe, expect, it, vi } from "vitest";

import {
  isAuthorizedRevalidationRequest,
  isValidRevalidationPath,
  parseRevalidationPayload,
  processRevalidationRequest,
} from "./revalidation.service";

const SECRET = "shared-secret-value";

describe("isValidRevalidationPath", () => {
  it("should accept root and clean lowercase routes", () => {
    expect(isValidRevalidationPath("/")).toBe(true);
    expect(isValidRevalidationPath("/history")).toBe(true);
    expect(isValidRevalidationPath("/this-week")).toBe(true);
    expect(isValidRevalidationPath("/pages/our-story")).toBe(true);
  });

  it("should reject empty, traversal, double slash, query, uppercase or overlong paths", () => {
    expect(isValidRevalidationPath("")).toBe(false);
    expect(isValidRevalidationPath("history")).toBe(false);
    expect(isValidRevalidationPath("/../secret")).toBe(false);
    expect(isValidRevalidationPath("//evil.example")).toBe(false);
    expect(isValidRevalidationPath("/history?draft=1")).toBe(false);
    expect(isValidRevalidationPath("/History")).toBe(false);
    expect(isValidRevalidationPath(`/${"a".repeat(120)}`)).toBe(false);
  });
});

describe("parseRevalidationPayload", () => {
  it("should return unique valid paths", () => {
    expect(parseRevalidationPayload({ paths: ["/", "/history", "/"] })).toEqual(["/", "/history"]);
  });

  it("should reject missing, empty, oversized or malformed payloads", () => {
    expect(parseRevalidationPayload(null)).toBeNull();
    expect(parseRevalidationPayload({})).toBeNull();
    expect(parseRevalidationPayload({ paths: [] })).toBeNull();
    expect(parseRevalidationPayload({ paths: ["/a", 1] })).toBeNull();
    expect(parseRevalidationPayload({ paths: ["/bad path"] })).toBeNull();
    expect(
      parseRevalidationPayload({
        paths: Array.from({ length: 11 }, (_unused, index) => `/p-${String(index)}`),
      }),
    ).toBeNull();
  });
});

describe("isAuthorizedRevalidationRequest", () => {
  it("should accept the exact bearer secret and reject mismatches or missing headers", () => {
    expect(isAuthorizedRevalidationRequest(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(isAuthorizedRevalidationRequest("Bearer wrong", SECRET)).toBe(false);
    expect(isAuthorizedRevalidationRequest(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(isAuthorizedRevalidationRequest(`Basic ${SECRET}`, SECRET)).toBe(false);
    expect(isAuthorizedRevalidationRequest(null, SECRET)).toBe(false);
  });
});

describe("processRevalidationRequest", () => {
  it("should return 503 when the revalidation secret is not configured", () => {
    const revalidatePath = vi.fn();
    expect(
      processRevalidationRequest({
        authorizationHeader: `Bearer ${SECRET}`,
        body: { paths: ["/"] },
        expectedSecret: "",
        revalidatePath,
      }),
    ).toEqual({ status: 503, error: "Revalidation is not configured." });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("should return 401 when authorization fails", () => {
    const revalidatePath = vi.fn();
    expect(
      processRevalidationRequest({
        authorizationHeader: "Bearer nope",
        body: { paths: ["/"] },
        expectedSecret: SECRET,
        revalidatePath,
      }),
    ).toEqual({ status: 401, error: "Unauthorized." });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("should return 400 when the payload is invalid", () => {
    const revalidatePath = vi.fn();
    expect(
      processRevalidationRequest({
        authorizationHeader: `Bearer ${SECRET}`,
        body: { paths: ["//evil.example"] },
        expectedSecret: SECRET,
        revalidatePath,
      }),
    ).toEqual({ status: 400, error: "Invalid revalidation paths." });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("should revalidate every requested path and return 200", () => {
    const revalidatePath = vi.fn();
    expect(
      processRevalidationRequest({
        authorizationHeader: `Bearer ${SECRET}`,
        body: { paths: ["/history", "/"] },
        expectedSecret: SECRET,
        revalidatePath,
      }),
    ).toEqual({ status: 200, revalidated: ["/history", "/"] });
    expect(revalidatePath).toHaveBeenNthCalledWith(1, "/history");
    expect(revalidatePath).toHaveBeenNthCalledWith(2, "/");
  });
});
