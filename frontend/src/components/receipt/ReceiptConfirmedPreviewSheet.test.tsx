import "./ReceiptConfirmedPreviewSheet.test.setup";

import assert from "node:assert/strict";
import { describe, it, afterEach } from "node:test";
import React, { useState, useRef, useCallback } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ReceiptConfirmedPreviewSheet } from "./ReceiptConfirmedPreviewSheet";
import { shouldBlockReceiptScanOpen } from "@/lib/utils/ocrUtils";
import { ReceiptScanButton } from "../expense/ReceiptScanButton";

interface MockConfirmedOcr {
  ocrJobId: string;
  receiptKeys: string[];
  receiptUrl?: string;
}

// Define custom spy for trackEvent analytics
const trackedEvents: Array<{ eventName: string; params?: unknown }> = [];
if (typeof window !== "undefined") {
  (window as unknown as { gtag: (type: string, eventName: string, params: unknown) => void }).gtag = (
    type: string,
    eventName: string,
    params: unknown
  ) => {
    if (type === "event") {
      trackedEvents.push({ eventName, params });
    }
  };
}

describe("ReceiptConfirmedPreviewSheet Component & Logic Tests", { concurrency: 1 }, () => {
  afterEach(() => {
    cleanup();
    trackedEvents.length = 0;
  });

  describe("A. ReceiptConfirmedPreviewSheet Component Tests", { concurrency: 1 }, () => {
    it("1. open=true and imageUrl is present - renders image preview", () => {
      const imageUrl = "https://example.com/receipt.jpg";
      render(
        <ReceiptConfirmedPreviewSheet
          open={true}
          imageUrl={imageUrl}
          onClose={() => {}}
          onReScan={() => {}}
        />
      );
      const img = screen.getByRole("img") as HTMLImageElement;
      assert.ok(img);
      assert.equal(img.src, imageUrl);
      cleanup();
    });

    it("2. open=true and imageUrl=null - renders placeholder", () => {
      render(
        <ReceiptConfirmedPreviewSheet
          open={true}
          imageUrl={null}
          onClose={() => {}}
          onReScan={() => {}}
        />
      );
      const placeholderText = screen.getByText(/등록된 영수증 이미지/);
      assert.ok(placeholderText);
      cleanup();
    });

    it("3. Click Close - onClose is called once", () => {
      let closeCalled = 0;
      render(
        <ReceiptConfirmedPreviewSheet
          open={true}
          imageUrl={null}
          onClose={() => {
            closeCalled += 1;
          }}
          onReScan={() => {}}
        />
      );
      const closeButton = screen.getByText("닫기");
      fireEvent.click(closeButton);
      assert.equal(closeCalled, 1);
      cleanup();
    });

    it("4. Click ReScan - onReScan is called once", () => {
      let reScanCalled = 0;
      render(
        <ReceiptConfirmedPreviewSheet
          open={true}
          imageUrl={null}
          onClose={() => {}}
          onReScan={() => {
            reScanCalled += 1;
          }}
        />
      );
      const reScanButton = screen.getByRole("button", { name: /다시 스캔/ });
      fireEvent.click(reScanButton);
      assert.equal(reScanCalled, 1);
      cleanup();
    });

    it("5. isResetting=true - buttons are disabled and ignore clicks", () => {
      let closeCalled = 0;
      let reScanCalled = 0;
      render(
        <ReceiptConfirmedPreviewSheet
          open={true}
          imageUrl={null}
          onClose={() => {
            closeCalled += 1;
          }}
          onReScan={() => {
            reScanCalled += 1;
          }}
          isResetting={true}
        />
      );
      const closeButton = screen.getByText("닫기") as HTMLButtonElement;
      const reScanButton = screen.getByRole("button", { name: /초기화 중.../ }) as HTMLButtonElement;
      
      assert.ok(closeButton.disabled);
      assert.ok(reScanButton.disabled);
      
      fireEvent.click(closeButton);
      fireEvent.click(reScanButton);
      
      assert.equal(closeCalled, 0);
      assert.equal(reScanCalled, 0);
      cleanup();
    });

    it("6. Click backdrop (dim) - onClose is called, unless isResetting=true", () => {
      let closeCalled = 0;
      const { rerender } = render(
        <ReceiptConfirmedPreviewSheet
          open={true}
          imageUrl={null}
          onClose={() => {
            closeCalled += 1;
          }}
          onReScan={() => {}}
          isResetting={false}
        />
      );
      const backdrop = screen.getByTestId("backdrop");
      fireEvent.click(backdrop);
      assert.equal(closeCalled, 1);
      
      rerender(
        <ReceiptConfirmedPreviewSheet
          open={true}
          imageUrl={null}
          onClose={() => {
            closeCalled += 1;
          }}
          onReScan={() => {}}
          isResetting={true}
        />
      );
      fireEvent.click(backdrop);
      assert.equal(closeCalled, 1); // should still be 1 (ignored backdrop click)
      cleanup();
    });
  });

  describe("B. Intercept Logic and Pure Helper Tests", { concurrency: 1 }, () => {
    it("1. shouldBlockReceiptScanOpen returns true when confirmedOcr exists, false otherwise", () => {
      const mockOcr: MockConfirmedOcr = {
        ocrJobId: "job-1",
        receiptKeys: ["key-1"],
      };
      assert.equal(shouldBlockReceiptScanOpen(mockOcr), true);
      assert.equal(shouldBlockReceiptScanOpen(null), false);
      assert.equal(shouldBlockReceiptScanOpen(undefined), false);
    });

    it("2. ReceiptScanButton: when onBeforeOpen returns false, it blocks sheet opening", () => {
      let isBeforeOpenCalled = false;
      render(
        <ReceiptScanButton
          fileName={null}
          onFileSelected={() => {}}
          onBeforeOpen={() => {
            isBeforeOpenCalled = true;
            return false; // block sheet open
          }}
        />
      );
      
      const scanButton = screen.getByRole("button", { name: /영수증 스캔/ });
      fireEvent.click(scanButton);
      
      assert.equal(isBeforeOpenCalled, true);
      
      // 의미 기반(behavior-based) 검증: onBeforeOpen이 false일 때 open_receipt_scan_sheet 이벤트가 전송되지 않았는지 확인
      const hasOpenEvent = trackedEvents.some((e) => e.eventName === "open_receipt_scan_sheet");
      assert.equal(hasOpenEvent, false, "Should not track open event when blocked");
      cleanup();
    });

    it("3. Container-level: resetOcrSessionAndRestart prevents multiple executions during fast repeated clicks", async () => {
      let resetCallCount = 0;
      let finishedCalled = 0;

      // Mock Container to simulate ExpenseCreateView's state-gate, ref-based inflight locks, and async restarts
      function MockExpenseCreateContainer({
        onResetSpied,
        onFinished,
      }: {
        onResetSpied: () => void;
        onFinished?: () => void;
      }) {
        const [confirmedOcr, setConfirmedOcr] = useState<MockConfirmedOcr | null>({
          ocrJobId: "job-1",
          receiptKeys: ["key-1"],
        });
        const [isResettingOcr, setIsResettingOcr] = useState(false);
        const resetOcrInFlightRef = useRef(false);
        const [receiptScanOpenRequestKey, setReceiptScanOpenRequestKey] = useState(0);

        const resetOcrSessionAndRestart = useCallback(async () => {
          if (resetOcrInFlightRef.current || isResettingOcr) return;
          resetOcrInFlightRef.current = true;
          setIsResettingOcr(true);

          try {
            onResetSpied();
            
            // Simulate async microtask or API request
            await new Promise((resolve) => setTimeout(resolve, 10));
            
            setConfirmedOcr(null);
            setReceiptScanOpenRequestKey((prev) => prev + 1);
          } finally {
            setIsResettingOcr(false);
            resetOcrInFlightRef.current = false;
            onFinished?.();
          }
        }, [isResettingOcr, onResetSpied, onFinished]);

        return (
          <div>
            <div data-testid="request-key">{receiptScanOpenRequestKey}</div>
            {confirmedOcr && (
              <ReceiptConfirmedPreviewSheet
                open={true}
                imageUrl={null}
                onClose={() => {}}
                onReScan={resetOcrSessionAndRestart}
                isResetting={isResettingOcr}
              />
            )}
          </div>
        );
      }

      render(
        <MockExpenseCreateContainer
          onResetSpied={() => {
            resetCallCount += 1;
          }}
          onFinished={() => {
            finishedCalled += 1;
          }}
        />
      );

      // Find the "다시 스캔" button
      const reScanButton = screen.getByRole("button", { name: /다시 스캔/ });

      // Click the button 3 times consecutively in the same tick (synchronously)
      fireEvent.click(reScanButton);
      fireEvent.click(reScanButton);
      fireEvent.click(reScanButton);

      // Wait for the async tick to resolve
      await new Promise((resolve) => setTimeout(resolve, 30));

      // Assertions
      assert.equal(resetCallCount, 1, "Reset path should be called exactly once");
      assert.equal(finishedCalled, 1, "Finished callback should run exactly once");

      // Verify state transition: Scan request key should be incremented exactly once (0 -> 1)
      const requestKeyEl = screen.getByTestId("request-key");
      assert.equal(requestKeyEl.textContent, "1", "Scan request key should increment exactly once");

      cleanup();
    });
  });
});
