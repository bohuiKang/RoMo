import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiRequest, DisplayError, getSafeDisplayErrorMessage } from "./client";

function mockJsonResponse(status: number, body: unknown) {
  globalThis.fetch = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

function mockTextResponse(status: number, body: string, contentType: string) {
  globalThis.fetch = vi.fn().mockResolvedValue(
    new Response(body, {
      status,
      headers: { "Content-Type": contentType },
    }),
  );
}

async function expectApiError(path: string, status: number) {
  try {
    await apiRequest(path);
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(status);
    return error as ApiError;
  }

  throw new Error("apiRequest should have rejected");
}

describe("apiRequest error messages", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks backend message from 401 responses", async () => {
    mockJsonResponse(401, {
      message: "JWT expired at 2026-05-18T10:00:00Z",
    });

    const error = await expectApiError("/api/protected", 401);

    expect(error.message).toBe("로그인이 필요합니다.");
    expect(error.message).not.toContain("JWT expired");
  });

  it("blocks backend message from 403 responses", async () => {
    mockJsonResponse(403, {
      message: "AccessDeniedException: user is not a member of this plan",
    });

    const error = await expectApiError("/api/plans/1", 403);

    expect(error.message).toBe("접근 권한이 없습니다.");
    expect(error.message).not.toContain("AccessDeniedException");
  });

  it("blocks backend message from 404 responses", async () => {
    mockJsonResponse(404, {
      message: "Plan not found: 999999",
    });

    const error = await expectApiError("/api/plans/999999", 404);

    expect(error.message).toBe("요청한 정보를 찾을 수 없습니다.");
    expect(error.message).not.toContain("Plan not found");
  });

  it("blocks backend message from 500 responses", async () => {
    mockJsonResponse(500, {
      message:
        "org.postgresql.util.PSQLException: duplicate key violates constraint users_email_key",
    });

    const error = await expectApiError("/api/users", 500);

    expect(error.message).toBe("서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    expect(error.message).not.toContain("PSQLException");
    expect(error.message).not.toContain("constraint");
    expect(error.message).not.toContain("users_email_key");
  });

  it("uses status-based safe messages for non-JSON responses", async () => {
    mockTextResponse(500, "<html>Internal Server Error</html>", "text/html");

    const error = await expectApiError("/api/html-error", 500);

    expect(error.message).toBe("서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    expect(error.message).not.toContain("<html>");
    expect(error.message).not.toContain("Internal Server Error");
  });

  it("returns DisplayError messages explicitly marked for display", () => {
    expect(
      getSafeDisplayErrorMessage(
        new DisplayError("Display-safe client message"),
        "fallback message",
      ),
    ).toBe("Display-safe client message");
  });

  it("keeps hiding regular Error messages", () => {
    expect(
      getSafeDisplayErrorMessage(
        new Error("SQL constraint users_email_key"),
        "fallback message",
      ),
    ).toBe("fallback message");
  });
});

describe("getSafeDisplayErrorMessage", () => {
  it("returns ApiError messages and hides non-ApiError messages", () => {
    expect(
      getSafeDisplayErrorMessage(
        new ApiError("요청 값을 확인해주세요.", 400),
        "작업에 실패했습니다.",
      ),
    ).toBe("요청 값을 확인해주세요.");

    expect(
      getSafeDisplayErrorMessage(
        new DisplayError("비밀번호는 8자 이상이어야 합니다."),
        "처리에 실패했습니다.",
      ),
    ).toBe("비밀번호는 8자 이상이어야 합니다.");

    expect(
      getSafeDisplayErrorMessage(
        new Error("SQL constraint users_email_key"),
        "작업에 실패했습니다.",
      ),
    ).toBe("작업에 실패했습니다.");

    expect(getSafeDisplayErrorMessage("SQL constraint users_email_key", "작업에 실패했습니다.")).toBe(
      "작업에 실패했습니다.",
    );
    expect(getSafeDisplayErrorMessage(null, "작업에 실패했습니다.")).toBe("작업에 실패했습니다.");
    expect(getSafeDisplayErrorMessage(undefined, "작업에 실패했습니다.")).toBe(
      "작업에 실패했습니다.",
    );
  });
});
