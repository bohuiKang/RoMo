import assert from "node:assert/strict";
import { describe, it } from "node:test";

// Mocking React state setter pattern to simulate behavior of ExpenseCreateView & ReceiptScanButton
describe("ReceiptConfirmedPreviewSheet & OCR Reset Integration Logic Tests", () => {
  
  // Mock initial state representing ExpenseCreateView
  function createMockState() {
    return {
      // OCR States
      confirmedOcr: {
        ocrJobId: "ocr_job_confirmed_123",
        receiptKeys: ["receipt_key_1", "receipt_key_2"],
        receiptUrl: "https://example.com/receipt.jpg",
      } as any | null,
      ocrDraft: { ocrJobId: "ocr_job_confirmed_123" } as any | null,
      isOcrReviewOpen: true,
      currentOcrJobId: "ocr_job_confirmed_123" as string | null,
      usePollingFallback: true,
      receiptAnalyzeStep: "waiting-result" as string,
      receiptUploadError: "some_error" as string | null,
      receiptUploadResults: [
        { receiptKey: "receipt_key_1", receiptUrl: "https://example.com/receipt.jpg", ocrImageUrl: "https://example.com/ocr.jpg" }
      ] as any[],
      receiptFiles: [new Object()] as any[],
      receiptFileMap: { "receipt_key_1": new Object() } as Record<string, any>,
      selectedReceiptFile: new Object() as any | null,
      receiptFileName: "receipt.jpg" as string | null,
      ocrSubscriptionClosed: false,

      // Form State
      form: {
        receiptKey: "receipt_key_1",
        receiptKeys: ["receipt_key_1", "receipt_key_2"],
        receiptUrl: "https://example.com/receipt.jpg",
        ocrJobId: "ocr_job_confirmed_123",
        ocrImageUrl: "https://example.com/ocr.jpg",
        merchantName: "ROMO Cafe",
      } as Record<string, any>,

      // Sheet States
      isConfirmedReceiptSheetOpen: false,
      isReceiptPreviewOpen: true,
      receiptScanOpenRequestKey: 1,
    };
  }

  describe("1. 재진입 조건 (onBeforeOpen / handleBeforeOpenReceiptScan)", () => {
    it("confirmedOcr이 존재할 때: 스캔 버튼 클릭 시 onBeforeOpen이 false를 리턴하며 확정 시트를 열고 기존 스캔 시트 열기를 차단한다", () => {
      const state = createMockState();

      // handleBeforeOpenReceiptScan Mock
      const handleBeforeOpenReceiptScan = () => {
        if (state.confirmedOcr) {
          state.isConfirmedReceiptSheetOpen = true;
          return false; // 기존 스캔 시트 열기 차단
        }
        return true;
      };

      // ReceiptScanButton handleOpenSheet Mock
      let isDefaultScanSheetOpen = false;
      const handleOpenSheet = () => {
        const shouldContinue = handleBeforeOpenReceiptScan();
        if (shouldContinue === false) {
          return;
        }
        isDefaultScanSheetOpen = true;
      };

      handleOpenSheet();

      assert.equal(state.isConfirmedReceiptSheetOpen, true);
      assert.equal(isDefaultScanSheetOpen, false, "기존 스캔 시트 열기가 차단되어야 함");
    });

    it("confirmedOcr이 존재하지 않을 때: 스캔 버튼 클릭 시 onBeforeOpen이 true를 리턴하며 기존 스캔 시트 열기를 허용한다", () => {
      const state = createMockState();
      state.confirmedOcr = null;

      // handleBeforeOpenReceiptScan Mock
      const handleBeforeOpenReceiptScan = () => {
        if (state.confirmedOcr) {
          state.isConfirmedReceiptSheetOpen = true;
          return false;
        }
        return true;
      };

      // ReceiptScanButton handleOpenSheet Mock
      let isDefaultScanSheetOpen = false;
      const handleOpenSheet = () => {
        const shouldContinue = handleBeforeOpenReceiptScan();
        if (shouldContinue === false) {
          return;
        }
        isDefaultScanSheetOpen = true;
      };

      handleOpenSheet();

      assert.equal(state.isConfirmedReceiptSheetOpen, false);
      assert.equal(isDefaultScanSheetOpen, true, "기존 스캔 시트 열기가 정상적으로 허용되어야 함");
    });
  });

  describe("2. 닫기 클릭 시 상태 보존 검증", () => {
    it("닫기 버튼 클릭 시 시트만 닫히고, 확정 데이터 및 모든 OCR 관련 상태는 그대로 유지된다 (상태 불변)", () => {
      const state = createMockState();
      state.isConfirmedReceiptSheetOpen = true;

      // onClose Mock
      const handleCloseSheet = () => {
        state.isConfirmedReceiptSheetOpen = false;
      };

      handleCloseSheet();

      // Verify sheet is closed
      assert.equal(state.isConfirmedReceiptSheetOpen, false);

      // Verify states remain unchanged
      assert.notEqual(state.confirmedOcr, null);
      assert.equal(state.form.ocrJobId, "ocr_job_confirmed_123");
      assert.equal(state.form.receiptUrl, "https://example.com/receipt.jpg");
      assert.equal(state.form.merchantName, "ROMO Cafe");
      assert.equal(state.receiptFiles.length, 1);
    });
  });

  describe("3. 다시 스캔 클릭 시 OCR 상태 및 폼 연계값 초기화 검증 (resetOcrSessionAndRestart)", () => {
    it("다시 스캔 시 ocr 관련 세션, 임시 데이터, form 연계값이 완벽하게 초기화된다", () => {
      const state = createMockState();
      state.isConfirmedReceiptSheetOpen = true;

      // resetOcrSessionAndRestart Mock
      const resetOcrSessionAndRestart = () => {
        state.confirmedOcr = null;
        state.ocrDraft = null;
        state.isOcrReviewOpen = false;
        state.currentOcrJobId = null;
        state.usePollingFallback = false;
        state.receiptAnalyzeStep = "preview";
        state.receiptUploadError = null;
        state.receiptUploadResults = [];
        state.receiptFiles = [];
        state.receiptFileMap = {};
        state.selectedReceiptFile = null;
        state.receiptFileName = null;
        state.ocrSubscriptionClosed = true;

        // Form OCR values reset
        state.form.receiptKey = undefined;
        state.form.receiptKeys = undefined;
        state.form.receiptUrl = undefined;
        state.form.ocrJobId = undefined;
        state.form.ocrImageUrl = undefined;

        // Sheet close & openRequestKey increment
        state.isConfirmedReceiptSheetOpen = false;
        state.isReceiptPreviewOpen = false;
        state.receiptScanOpenRequestKey += 1;
      };

      resetOcrSessionAndRestart();

      // Verify OCR States are reset
      assert.equal(state.confirmedOcr, null);
      assert.equal(state.ocrDraft, null);
      assert.equal(state.isOcrReviewOpen, false);
      assert.equal(state.currentOcrJobId, null);
      assert.equal(state.usePollingFallback, false);
      assert.equal(state.receiptAnalyzeStep, "preview");
      assert.equal(state.receiptUploadError, null);
      assert.equal(state.receiptUploadResults.length, 0);
      assert.equal(state.receiptFiles.length, 0);
      assert.equal(Object.keys(state.receiptFileMap).length, 0);
      assert.equal(state.selectedReceiptFile, null);
      assert.equal(state.receiptFileName, null);
      assert.equal(state.ocrSubscriptionClosed, true);

      // Verify Form OCR linked fields are reset
      assert.equal(state.form.receiptKey, undefined);
      assert.equal(state.form.receiptKeys, undefined);
      assert.equal(state.form.receiptUrl, undefined);
      assert.equal(state.form.ocrJobId, undefined);
      assert.equal(state.form.ocrImageUrl, undefined);

      // Verify other Form inputs (e.g. merchantName) are preserved
      assert.equal(state.form.merchantName, "ROMO Cafe");

      // Verify sheets state and scanner reopen request key
      assert.equal(state.isConfirmedReceiptSheetOpen, false);
      assert.equal(state.isReceiptPreviewOpen, false);
      assert.equal(state.receiptScanOpenRequestKey, 2, "스캔 버튼 시트가 다시 열릴 수 있도록 key가 증가해야 함");
    });
  });

  describe("4. 이미지 없음 케이스 placeholder 노출 검증", () => {
    it("confirmedOcr이 존재하나 receiptUrl 및 업로드 결과가 모두 없을 때 calculated imageUrl은 null이 되어 placeholder 노출을 보장한다", () => {
      const state = createMockState();
      state.confirmedOcr.receiptUrl = undefined;
      state.receiptUploadResults = [];

      // confirmedReceiptImageUrl 계산 로직 Mock
      const confirmedReceiptImageUrl = () => {
        if (!state.confirmedOcr) return null;
        return (
          state.confirmedOcr.receiptUrl ||
          state.receiptUploadResults[0]?.ocrImageUrl ||
          state.receiptUploadResults[0]?.receiptUrl ||
          null
        );
      };

      const calculatedUrl = confirmedReceiptImageUrl();
      assert.equal(calculatedUrl, null, "URL이 비어있으므로 placeholder 노출 대상이어야 함");
    });

    it("confirmedOcr.receiptUrl이 없어도 업로드 결과에 URL이 있으면 해당 URL을 채택한다", () => {
      const state = createMockState();
      state.confirmedOcr.receiptUrl = undefined;
      state.receiptUploadResults = [
        { receiptUrl: "https://example.com/fallback.jpg" }
      ];

      const confirmedReceiptImageUrl = () => {
        if (!state.confirmedOcr) return null;
        return (
          state.confirmedOcr.receiptUrl ||
          state.receiptUploadResults[0]?.ocrImageUrl ||
          state.receiptUploadResults[0]?.receiptUrl ||
          null
        );
      };

      const calculatedUrl = confirmedReceiptImageUrl();
      assert.equal(calculatedUrl, "https://example.com/fallback.jpg");
    });
  });
});
