import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveOcrJobId } from "./expense";

describe("resolveOcrJobId", () => {
  it("returns jobId when present", () => {
    assert.equal(resolveOcrJobId({ jobId: "ocr_1234abcd" }), "ocr_1234abcd");
  });

  it("falls back to ocrJobId", () => {
    assert.equal(resolveOcrJobId({ ocrJobId: "ocr_5678efgh" }), "ocr_5678efgh");
  });

  it("falls back to job_id", () => {
    assert.equal(resolveOcrJobId({ job_id: "ocr_9999zzzz" }), "ocr_9999zzzz");
  });

  it("throws when all candidates are missing", () => {
    assert.throws(() => resolveOcrJobId({}), /OCR 작업 ID/);
  });

  it("throws when candidates are blank strings", () => {
    assert.throws(() => resolveOcrJobId({ jobId: "   " }), /OCR 작업 ID/);
  });
});
