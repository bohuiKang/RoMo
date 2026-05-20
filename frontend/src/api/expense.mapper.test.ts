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

    it("does not throw an error and maps successfully when success is null but status is not FAILED (e.g. DONE or processing)", () => {
      const event: SttResultResponse = {
        jobId: "stt_job_success_null",
        status: "DONE",
        success: null,
        rawText: JSON.stringify({
          merchant_name: "메가커피",
          total_amount: 3000,
        }),
        category: "FOOD",
        sttConfidence: 0.95,
        modelUsed: "whisper-large-v3",
        elapsedSec: 2,
      };

      const draft = mapSttEventToReceiptDraft(event);
      assert.equal(draft.merchantName, "메가커피");
      assert.equal(draft.totalAmount, 3000);
      assert.equal(draft.sttJobId, "stt_job_success_null");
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

    it("correctly maps STT items interpreting price as unit price and resolving total priorities", () => {
      const event: SttResultResponse = {
        jobId: "stt_job_items",
        status: "DONE",
        success: true,
        rawText: JSON.stringify({
          items: [
            // 1. price and quantity only (price = 3000, quantity = 2) -> totalPrice = 6000
            { name: "아메리카노", price: 3000, quantity: 2 },
            // 2. totalPrice prioritized (totalPrice = 5500 over price * quantity)
            { name: "카페라떼", price: 3000, quantity: 2, totalPrice: 5500 },
            // 3. total alias only (total = 5800 over price * quantity)
            { name: "카푸치노", price: 3000, quantity: 2, total: 5800 },
            // 4. totalPrice prioritized over total alias
            { name: "돌체라떼", price: 3000, quantity: 2, totalPrice: 5500, total: 5800 },
            // 5. quantity missing -> quantity = 1, totalPrice = price
            { name: "쿠키", price: 3000 },
            // 6. parsing failure fallback -> safely parsed without crash
            { name: "치즈케이크", price: "three thousand", quantity: "invalid", totalPrice: "unknown" },
            // 7. quantity <= 0 defense 1 (negative quantity)
            { name: "커피_neg_qty", total: 6000, quantity: -2 },
            // 8. quantity <= 0 defense 2 (zero quantity)
            { name: "커피_zero_qty", totalPrice: 6000, quantity: 0 },
          ],
        }),
        category: "FOOD",
        sttConfidence: 0.9,
        modelUsed: "whisper-1",
        elapsedSec: 2,
      };

      const draft = mapSttEventToReceiptDraft(event);

      assert.equal(draft.items.length, 8);

      // Case 1: price and quantity only
      assert.equal(draft.items[0].itemName, "아메리카노");
      assert.equal(draft.items[0].quantity, 2);
      assert.equal(draft.items[0].unitPrice, 3000);
      assert.equal(draft.items[0].totalPrice, 6000);

      // Case 2: totalPrice prioritized
      assert.equal(draft.items[1].itemName, "카페라떼");
      assert.equal(draft.items[1].quantity, 2);
      assert.equal(draft.items[1].unitPrice, 3000);
      assert.equal(draft.items[1].totalPrice, 5500);

      // Case 3: total alias only
      assert.equal(draft.items[2].itemName, "카푸치노");
      assert.equal(draft.items[2].quantity, 2);
      assert.equal(draft.items[2].unitPrice, 3000);
      assert.equal(draft.items[2].totalPrice, 5800);

      // Case 4: totalPrice prioritized over total alias
      assert.equal(draft.items[3].itemName, "돌체라떼");
      assert.equal(draft.items[3].quantity, 2);
      assert.equal(draft.items[3].unitPrice, 3000);
      assert.equal(draft.items[3].totalPrice, 5500);

      // Case 5: quantity missing
      assert.equal(draft.items[4].itemName, "쿠키");
      assert.equal(draft.items[4].quantity, 1);
      assert.equal(draft.items[4].unitPrice, 3000);
      assert.equal(draft.items[4].totalPrice, 3000);

      // Case 6: parsing failure fallback
      assert.equal(draft.items[5].itemName, "치즈케이크");
      assert.equal(draft.items[5].quantity, 1);
      assert.equal(draft.items[5].unitPrice, undefined);
      assert.equal(draft.items[5].totalPrice, 0);

      // Case 7: quantity <= 0 defense 1 (negative quantity)
      assert.equal(draft.items[6].itemName, "커피_neg_qty");
      assert.equal(draft.items[6].quantity, 1);
      assert.equal(draft.items[6].totalPrice, 6000);
      assert.ok(draft.items[6].unitPrice !== undefined && draft.items[6].unitPrice >= 0);

      // Case 8: quantity <= 0 defense 2 (zero quantity)
      assert.equal(draft.items[7].itemName, "커피_zero_qty");
      assert.equal(draft.items[7].quantity, 1);
      assert.equal(draft.items[7].totalPrice, 6000);
      assert.ok(draft.items[7].unitPrice !== undefined && draft.items[7].unitPrice >= 0);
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

    it("maps foreign receipt translation fields from AI payload", () => {
      const ocrEvent: OcrSseEvent = {
        jobId: "ocr_job_foreign",
        status: "DONE",
        success: true,
        rawText: JSON.stringify({
          country: "US",
          merchant_name: "Blue Bottle Coffee",
          merchant_name_translated: "Blue Bottle Coffee translated",
          total_amount: 18.75,
          currency: "USD",
          items: [
            { name: "Latte", name_translated: "Latte translated", price: 6.25, quantity: 2 },
            { name: "Tax", name_translated: "Tax translated", price: 6.25, quantity: 1 },
          ],
        }),
        category: "FOOD",
        ocrConfidence: 0.93,
      };

      const draft = mapOcrEventToReceiptDraft(ocrEvent);

      assert.equal(draft.country, "US");
      assert.equal(draft.merchantName, "Blue Bottle Coffee");
      assert.equal(draft.merchantNameTranslated, "Blue Bottle Coffee translated");
      assert.equal(draft.currency, "USD");
      assert.equal(draft.items.length, 2);
      assert.equal(draft.items[0].itemName, "Latte");
      assert.equal(draft.items[0].itemNameTranslated, "Latte translated");
      assert.equal(draft.items[1].itemName, "Tax");
      assert.equal(draft.items[1].itemNameTranslated, "Tax translated");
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
