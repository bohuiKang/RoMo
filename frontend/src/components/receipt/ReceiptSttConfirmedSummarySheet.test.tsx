import "./ReceiptConfirmedPreviewSheet.test.setup";

import assert from "node:assert/strict";
import { describe, it, afterEach } from "node:test";
import React, { useState, useRef, useCallback } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ReceiptSttConfirmedSummarySheet } from "./ReceiptSttConfirmedSummarySheet";

describe("ReceiptSttConfirmedSummarySheet Component Tests", { concurrency: 1 }, () => {
  afterEach(() => {
    cleanup();
  });

  it("1. open=true and durationText is present - renders durationText", () => {
    render(
      <ReceiptSttConfirmedSummarySheet
        open={true}
        durationText="00:45"
        onClose={() => {}}
        onReRecord={() => {}}
      />
    );
    const durationEl = screen.getByText("00:45");
    assert.ok(durationEl);
    cleanup();
  });

  it("2. open=true and durationText is empty - renders placeholder", () => {
    render(
      <ReceiptSttConfirmedSummarySheet
        open={true}
        durationText=""
        onClose={() => {}}
        onReRecord={() => {}}
      />
    );
    const placeholderEl = screen.getByText("정보 없음");
    assert.ok(placeholderEl);
    cleanup();
  });

  it("3. Click Close - onClose is called once", () => {
    let closeCalled = 0;
    render(
      <ReceiptSttConfirmedSummarySheet
        open={true}
        durationText="00:15"
        onClose={() => {
          closeCalled += 1;
        }}
        onReRecord={() => {}}
      />
    );
    const closeButton = screen.getByText("닫기");
    fireEvent.click(closeButton);
    assert.equal(closeCalled, 1);
    cleanup();
  });

  it("4. Click ReRecord - onReRecord is called once", () => {
    let reRecordCalled = 0;
    render(
      <ReceiptSttConfirmedSummarySheet
        open={true}
        durationText="00:15"
        onClose={() => {}}
        onReRecord={() => {
          reRecordCalled += 1;
        }}
      />
    );
    const reRecordButton = screen.getByRole("button", { name: /다시 기록/ });
    fireEvent.click(reRecordButton);
    assert.equal(reRecordCalled, 1);
    cleanup();
  });

  it("5. isResetting=true - buttons are disabled and ignore clicks", () => {
    let closeCalled = 0;
    let reRecordCalled = 0;
    render(
      <ReceiptSttConfirmedSummarySheet
        open={true}
        durationText="00:15"
        onClose={() => {
          closeCalled += 1;
        }}
        onReRecord={() => {
          reRecordCalled += 1;
        }}
        isResetting={true}
      />
    );
    const closeButton = screen.getByText("닫기") as HTMLButtonElement;
    const reRecordButton = screen.getByRole("button", { name: /초기화 중.../ }) as HTMLButtonElement;
    
    assert.ok(closeButton.disabled);
    assert.ok(reRecordButton.disabled);
    
    fireEvent.click(closeButton);
    fireEvent.click(reRecordButton);
    
    assert.equal(closeCalled, 0);
    assert.equal(reRecordCalled, 0);
    cleanup();
  });

  it("6. Click backdrop (dim) - onClose is called, unless isResetting=true", () => {
    let closeCalled = 0;
    const { rerender } = render(
      <ReceiptSttConfirmedSummarySheet
        open={true}
        durationText="00:15"
        onClose={() => {
          closeCalled += 1;
        }}
        onReRecord={() => {}}
        isResetting={false}
      />
    );
    const backdrop = screen.getByTestId("backdrop");
    fireEvent.click(backdrop);
    assert.equal(closeCalled, 1);
    
    rerender(
      <ReceiptSttConfirmedSummarySheet
        open={true}
        durationText="00:15"
        onClose={() => {
          closeCalled += 1;
        }}
        onReRecord={() => {}}
        isResetting={true}
      />
    );
    fireEvent.click(backdrop);
    assert.equal(closeCalled, 1); // should still be 1 (ignored backdrop click)
    cleanup();
  });
});

describe("ReceiptSttConfirmedSummarySheet Logic & Integration Tests", { concurrency: 1 }, () => {
  afterEach(() => {
    cleanup();
  });

  interface MockConfirmedStt {
    sttJobId: string;
    durationSec?: number;
  }

  function MockExpenseCreateContainer({
    onResetSpied,
    onFinished,
  }: {
    onResetSpied: () => void;
    onFinished?: () => void;
  }) {
    const [confirmedStt, setConfirmedStt] = useState<MockConfirmedStt | null>({
      sttJobId: "stt-1",
      durationSec: 45,
    });
    const [isConfirmedSttSheetOpen, setIsConfirmedSttSheetOpen] = useState(false);
    const [isResettingStt, setIsResettingStt] = useState(false);
    const resetSttInFlightRef = useRef(false);
    const [isSttDialogOpen, setIsSttDialogOpen] = useState(false);

    // Mock STT reset session
    const resetSttSessionAndRestart = useCallback(async () => {
      if (resetSttInFlightRef.current || isResettingStt) return;
      resetSttInFlightRef.current = true;
      setIsResettingStt(true);

      try {
        onResetSpied();
        // Simulate async API call or state updates
        await new Promise((resolve) => setTimeout(resolve, 10));

        setConfirmedStt(null);
        setIsConfirmedSttSheetOpen(false);
        setIsSttDialogOpen(true);
      } finally {
        setIsResettingStt(false);
        resetSttInFlightRef.current = false;
        onFinished?.();
      }
    }, [isResettingStt, onResetSpied, onFinished]);

    const handleBeforeOpenSttRecord = useCallback(() => {
      if (confirmedStt) {
        setIsConfirmedSttSheetOpen(true);
        return;
      }
      setIsSttDialogOpen(true);
    }, [confirmedStt]);

    return (
      <div>
        <button data-testid="mic-button" onClick={handleBeforeOpenSttRecord}>
          음성 기록
        </button>
        <div data-testid="dialog-open">{String(isSttDialogOpen)}</div>
        <div data-testid="confirmed-state">{confirmedStt ? "confirmed" : "empty"}</div>

        {isConfirmedSttSheetOpen && (
          <ReceiptSttConfirmedSummarySheet
            open={isConfirmedSttSheetOpen}
            durationText="00:45"
            onClose={() => setIsConfirmedSttSheetOpen(false)}
            onReRecord={resetSttSessionAndRestart}
            isResetting={isResettingStt}
          />
        )}
      </div>
    );
  }

  it("7. Container-level: confirmedStt intercept, close behaviors, and reset session restarts STT dialog", async () => {
    let resetCount = 0;
    let finishedCount = 0;

    render(
      <MockExpenseCreateContainer
        onResetSpied={() => {
          resetCount += 1;
        }}
        onFinished={() => {
          finishedCount += 1;
        }}
      />
    );

    // 1) Click Mic Button: dialog should not open, but summary sheet should open
    const micButton = screen.getByTestId("mic-button");
    fireEvent.click(micButton);

    const dialogStateEl = screen.getByTestId("dialog-open");
    assert.equal(dialogStateEl.textContent, "false", "Dialog should not open immediately");

    // 2) Close summary sheet: confirmedStt stays unchanged
    const closeBtn = screen.getByText("닫기");
    fireEvent.click(closeBtn);

    const confirmedStateEl = screen.getByTestId("confirmed-state");
    assert.equal(confirmedStateEl.textContent, "confirmed", "State remains confirmed");

    // 3) Open again and click '다시 기록' 3 times to check concurrency lock
    fireEvent.click(micButton);
    const reRecordBtn = screen.getByRole("button", { name: /다시 기록/ });

    fireEvent.click(reRecordBtn);
    fireEvent.click(reRecordBtn);
    fireEvent.click(reRecordBtn);

    // Wait for the async tick to resolve
    await new Promise((resolve) => setTimeout(resolve, 30));

    // Assertions
    assert.equal(resetCount, 1, "Reset session should execute exactly once");
    assert.equal(finishedCount, 1, "Finished callback should execute exactly once");

    // 4) Verify state transition: confirmedStt is null, and STT dialog is now open!
    assert.equal(confirmedStateEl.textContent, "empty", "STT confirmed state is cleared");
    assert.equal(dialogStateEl.textContent, "true", "STT recorder dialog is opened");
    
    cleanup();
  });
});
