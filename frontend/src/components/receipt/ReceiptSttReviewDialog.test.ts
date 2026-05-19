import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toEditableDraft, toReceiptSttDraft } from "./ReceiptSttReviewDialog";
import type { ReceiptSttDraft } from "@/types/expense";

describe("ReceiptSttReviewDialog helpers tests", () => {
  const baseDraft: ReceiptSttDraft = {
    sttJobId: "stt_test_job_1",
    sourceType: "STT",
    merchantName: "ROMO Cafe",
    totalAmount: 15000,
    items: [
      { itemName: "Coffee", quantity: 3, totalPrice: 12000 },
      { itemName: "Cookie", quantity: 1, totalPrice: 3000 },
    ],
    raw: {
      rawText: "ROMO Cafe Coffee 3 Cookie 1",
      modelUsed: "whisper-1",
      elapsedSec: 1.5,
    },
  };

  describe("toEditableDraft", () => {
    it("correctly converts ReceiptSttDraft to EditableSttDraft preserving quantities", () => {
      const editable = toEditableDraft(baseDraft);
      assert.equal(editable.merchantName, "ROMO Cafe");
      assert.equal(editable.totalAmount, "15000");
      assert.equal(editable.items.length, 2);

      // Verify item quantity strings
      assert.equal(editable.items[0].itemName, "Coffee");
      assert.equal(editable.items[0].quantity, "3");
      assert.equal(editable.items[1].itemName, "Cookie");
      assert.equal(editable.items[1].quantity, "1");
    });

    it("maps missing or undefined quantity to empty string", () => {
      const draftWithMissingQty: ReceiptSttDraft = {
        ...baseDraft,
        items: [
          { itemName: "NoQty", totalPrice: 5000 },
        ],
      };
      const editable = toEditableDraft(draftWithMissingQty);
      assert.equal(editable.items[0].quantity, "");
    });

    it("preserves foreign currency decimal amounts when currency is USD", () => {
      const usdDraft: ReceiptSttDraft = {
        ...baseDraft,
        currency: "USD",
        totalAmount: 12.34,
        items: [
          { itemName: "Coffee", quantity: 1, totalPrice: 3.25, unitPrice: 3.25, discountAmount: 0.5 },
        ],
      };

      const editable = toEditableDraft(usdDraft, "USD");

      assert.equal(editable.totalAmount, "12.34");
      assert.equal(editable.items[0].totalPrice, "3.25");
    });

    it("uses KRW integer policy by default", () => {
      const krwDraft: ReceiptSttDraft = {
        ...baseDraft,
        totalAmount: 1234.56,
        items: [
          { itemName: "Coffee", quantity: 1, totalPrice: 1234.56 },
        ],
      };

      const editable = toEditableDraft(krwDraft);

      assert.equal(editable.totalAmount, "1234");
      assert.equal(editable.items[0].totalPrice, "1234");
    });
  });

  describe("toReceiptSttDraft", () => {
    it("correctly maps editable fields back to ReceiptSttDraft with quantities", () => {
      const editable = toEditableDraft(baseDraft);
      // Simulate user changing quantity to 5 and 2
      editable.items[0].quantity = "5";
      editable.items[1].quantity = "2";

      const finalDraft = toReceiptSttDraft(baseDraft, editable);
      assert.equal(finalDraft.items[0].quantity, 5);
      assert.equal(finalDraft.items[1].quantity, 2);
    });

    it("handles empty quantity as undefined", () => {
      const editable = toEditableDraft(baseDraft);
      editable.items[0].quantity = ""; // Empty string

      const finalDraft = toReceiptSttDraft(baseDraft, editable);
      assert.equal(finalDraft.items[0].quantity, undefined);
    });

    it("clamps zero quantity to 1", () => {
      const editable = toEditableDraft(baseDraft);
      editable.items[0].quantity = "0"; // 0

      const finalDraft = toReceiptSttDraft(baseDraft, editable);
      assert.equal(finalDraft.items[0].quantity, 1);
    });

    it("correctly parses preceding zeros in quantity", () => {
      const editable = toEditableDraft(baseDraft);
      editable.items[0].quantity = "007"; // 7 with leading zeros

      const finalDraft = toReceiptSttDraft(baseDraft, editable);
      assert.equal(finalDraft.items[0].quantity, 7);
    });

    it("trims white spaces on merchant name", () => {
      const editable = toEditableDraft(baseDraft);
      editable.merchantName = "  ROMO Cafe New   ";

      const finalDraft = toReceiptSttDraft(baseDraft, editable);
      assert.equal(finalDraft.merchantName, "ROMO Cafe New");
    });

    it("parses USD decimal amounts without converting 12.34 to 1234", () => {
      const usdDraft: ReceiptSttDraft = {
        ...baseDraft,
        currency: "USD",
        totalAmount: 12.34,
        items: [
          { itemName: "Coffee", quantity: 1, totalPrice: 3.25, unitPrice: 3.25, discountAmount: 0.5 },
        ],
      };
      const editable = toEditableDraft(usdDraft, "USD");

      const finalDraft = toReceiptSttDraft(usdDraft, editable, "USD");

      assert.equal(finalDraft.totalAmount, 12.34);
      assert.equal(finalDraft.items[0].totalPrice, 3.25);
      assert.notEqual(finalDraft.totalAmount, 1234);
      assert.notEqual(finalDraft.items[0].totalPrice, 325);
    });

    it("keeps default KRW parsing as integer amount", () => {
      const krwDraft: ReceiptSttDraft = {
        ...baseDraft,
        totalAmount: 1234.56,
        items: [
          { itemName: "Coffee", quantity: 1, totalPrice: 1234.56 },
        ],
      };
      const editable = toEditableDraft(krwDraft);

      const finalDraft = toReceiptSttDraft(krwDraft, editable);

      assert.equal(finalDraft.totalAmount, 1234);
      assert.equal(finalDraft.items[0].totalPrice, 1234);
    });
  });
});
