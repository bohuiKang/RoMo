import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mapOcrEventToReceiptDraft, mapSttEventToReceiptDraft } from "./expense.mapper";
import type { OcrSseEvent, SttSseEvent, SttResultResponse } from "@/types/expense";

describe("Expense Mapper tests", () => {
  describe("mapSttEventToReceiptDraft", () => {
    it("successfully maps a valid STT result with rawText JSON payload", () => {
      const event: SttResultResponse = {
        jobId: "stt_job_123",
        status: "DONE",
        success: true,
        rawText: JSON.stringify({
          merchant_name: "스타벅스 역삼역점",
          total_amount: 12500,
          items: [
            { name: "아이스 아메리카노", quantity: 2, totalPrice: 9000 },
            { name: "초콜릿 칩 쿠키", quantity: 1, totalPrice: 3500 },
          ],
        }),
        category: "FOOD",
        sttConfidence: 0.98,
        modelUsed: "whisper-large-v3",
        elapsedSec: 3,
      };

      const draft = mapSttEventToReceiptDraft(event);

      // Verify basic fields
      assert.equal(draft.merchantName, "스타벅스 역삼역점");
      assert.equal(draft.totalAmount, 12500);
      assert.equal(draft.category, "FOOD");
      
      // Verify STT specific properties
      assert.equal(draft.sttJobId, "stt_job_123");
      assert.equal(draft.ocrJobId, undefined);
      assert.equal(draft.sourceType, "STT");
      assert.equal(draft.sttConfidence, 0.98);

      // Verify items
      assert.equal(draft.items.length, 2);
      assert.equal(draft.items[0].itemName, "아이스 아메리카노");
      assert.equal(draft.items[0].quantity, 2);
      assert.equal(draft.items[0].totalPrice, 9000);
      assert.equal(draft.items[1].itemName, "초콜릿 칩 쿠키");
      assert.equal(draft.items[1].quantity, 1);
      assert.equal(draft.items[1].totalPrice, 3500);
    });

    it("throws an error when success is false or status is FAILED", () => {
      const failedEvent: SttSseEvent = {
        jobId: "stt_job_failed",
        status: "FAILED",
        success: false,
        message: "음질이 너무 불량하여 변환에 실패했습니다.",
      };

      assert.throws(() => {
        mapSttEventToReceiptDraft(failedEvent);
      }, /음질이 너무 불량하여 변환에 실패했습니다\.|STT 분석에 실패했습니다\./);
    });

    it("safely handles rawText JSON parsing failure by returning a recheck draft with undefined values instead of crashing", () => {
      const invalidJsonEvent: SttResultResponse = {
        jobId: "stt_job_invalid",
        status: "DONE",
        success: true,
        rawText: "This is not valid JSON string!!!",
        category: "OTHER",
        sttConfidence: 0.85,
        modelUsed: "whisper-1",
        elapsedSec: 2,
      };

      const draft = mapSttEventToReceiptDraft(invalidJsonEvent);

      // Should return a fallback draft with requireRecheck true, warning, and no arbitrary values
      assert.equal(draft.merchantName, undefined);
      assert.equal(draft.totalAmount, undefined);
      assert.equal(draft.expenseDate, undefined);
      assert.equal(draft.totalDiscountAmount, undefined);
      assert.equal(draft.requireRecheck, true);
      assert.equal(draft.items.length, 0);
      assert.ok(draft.warning?.includes("파싱하는 도중 오류"));
    });

    it("does not generate arbitrary dummy values for missing merchant, date, or amount in a successful STT mapping", () => {
      const incompleteEvent: SttResultResponse = {
        jobId: "stt_job_incomplete",
        status: "DONE",
        success: true,
        rawText: JSON.stringify({
          // merchant_name, total_amount, items, date are all missing
        }),
        category: "OTHER",
        sttConfidence: 0.90,
        modelUsed: "whisper-1",
        elapsedSec: 1.5,
      };

      const draft = mapSttEventToReceiptDraft(incompleteEvent);

      // Verify that values are undefined rather than filled with arbitrary mocks
      assert.equal(draft.merchantName, undefined);
      assert.equal(draft.totalAmount, undefined);
      assert.equal(draft.expenseDate, undefined);
      assert.equal(draft.totalDiscountAmount, undefined);
      assert.equal(draft.requireRecheck, false); // event parsing succeeded, just no fields
    });
  });

  describe("mapOcrEventToReceiptDraft compatibility", () => {
    it("maintains absolute compatibility for OCR drafts with sourceType and ocrJobId", () => {
      const ocrEvent: OcrSseEvent = {
        jobId: "ocr_job_789",
        status: "DONE",
        success: true,
        rawText: JSON.stringify({
          merchant_name: "이마트 역삼점",
          total_amount: 50000,
          items: [
            { name: "우유 1L", quantity: 1, totalPrice: 3000 },
          ],
        }),
        category: "SHOPPING",
        ocrConfidence: 0.95,
      };

      const draft = mapOcrEventToReceiptDraft(ocrEvent);

      assert.equal(draft.merchantName, "이마트 역삼점");
      assert.equal(draft.totalAmount, 50000);
      assert.equal(draft.category, "SHOPPING");

      // Verify OCR specific properties
      assert.equal(draft.ocrJobId, "ocr_job_789");
      assert.equal(draft.sttJobId, undefined);
      assert.equal(draft.sourceType, "OCR");
      assert.equal(draft.ocrConfidence, 0.95);
    });

    it("uses default OCR fallback values (e.g. '미확인 장소') for missing fields in OCR mapping", () => {
      const incompleteOcrEvent: OcrSseEvent = {
        jobId: "ocr_job_incomplete",
        status: "DONE",
        success: true,
        rawText: JSON.stringify({}),
      };

      const draft = mapOcrEventToReceiptDraft(incompleteOcrEvent);

      // OCR preserves traditional fallback values
      assert.equal(draft.merchantName, "미확인 장소");
      assert.equal(draft.totalAmount, 0);
      assert.ok(draft.expenseDate.length > 0);
    });
  });
});
