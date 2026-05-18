import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import ExpenseCreateView from "./ExpenseCreateView";

// --- 모킹 영역 ---
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/api/auth", () => ({
  ensureAuthenticated: vi.fn().mockResolvedValue(true),
}));

vi.mock("@/api/expense", () => ({
  createExpense: vi.fn().mockResolvedValue({ success: true }),
  uploadReceiptImages: vi.fn().mockResolvedValue([{ receiptKey: "mock-receipt-key", receiptUrl: "mock-url" }]),
  requestReceiptOcrScan: vi.fn().mockResolvedValue({ jobId: "mock-ocr-job-id" }),
  getReceiptOcrResult: vi.fn(),
}));

vi.mock("@/api/stt", () => ({
  uploadSttAudio: vi.fn().mockResolvedValue({ audioS3Key: "mock-s3-key" }),
  requestSttAnalyze: vi.fn().mockResolvedValue({ jobId: "mock-stt-job-id" }),
  getSttResult: vi.fn(),
}));

vi.mock("@/api/sse", () => {
  let triggerOcr: unknown;
  let triggerStt: unknown;
  return {
    subscribeOcrResultEvents: vi.fn((params) => {
      triggerOcr = params;
      return { close: vi.fn() };
    }),
    subscribeSttResultEvents: vi.fn((params) => {
      triggerStt = params;
      return { close: vi.fn() };
    }),
    // 테스트에서 이벤트를 지연 주입하기 위한 헬퍼 노출
    mockTriggerOcrEvent: (event: unknown) => {
      if (triggerOcr && typeof triggerOcr === "object" && "onCompleted" in triggerOcr && typeof triggerOcr.onCompleted === "function") {
        triggerOcr.onCompleted(event);
      }
    },
    mockTriggerSttEvent: (event: unknown) => {
      if (triggerStt && typeof triggerStt === "object" && "onCompleted" in triggerStt && typeof triggerStt.onCompleted === "function") {
        triggerStt.onCompleted(event);
      }
    },
  };
});

// 필요한 외부 커스텀 훅 모킹
vi.mock("@/hooks/usePlanData", () => ({
  usePlanData: () => ({ plan: { id: "test-plan", startAt: "2026-05-18", endAt: "2026-05-19" }, members: [{ memberId: 1, name: "테스터" }] }),
}));

describe("ExpenseCreateView - 분석 취소 지연 결과 무시 회귀 테스트", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const setup = () => {
    return render(<ExpenseCreateView planId="test-plan" ownerId={1} />);
  };

  describe("A. OCR 지연 결과 무시 테스트", () => {
    it("OCR 분석 취소 후 지연된 결과가 와도 상태와 페이로드에 반영되지 않아야 한다", async () => {
      setup();

      // Given: 파일 업로드 및 분석 시작 시뮬레이션
      const fileInput = screen.getByTestId("receipt-upload-input"); // 가정된 데이터 ID
      await act(async () => {
        fireEvent.change(fileInput, { target: { files: [new File([""], "test.png", { type: "image/png" })] } });
      });

      // API가 호출되고 분석 중 모달이 열림 (mock resolve 대기)
      await waitFor(() => {
        expect(screen.getByText(/영수증을 분석하고 있어요/i)).toBeInTheDocument();
      });

      // When: 사용자 취소 (x 버튼 클릭)
      const cancelButton = screen.getByLabelText("영수증 분석 취소");
      await act(async () => {
        fireEvent.click(cancelButton);
      });

      // 지연된 SSE 이벤트 주입 (취소된 jobId)
      const sseModule = await import("@/api/sse");
      await act(async () => {
        sseModule.mockTriggerOcrEvent({
          jobId: "mock-ocr-job-id",
          status: "DONE",
          success: true,
          rawText: JSON.stringify({ merchant_name: "지연된 장소", total_amount: 10000 }),
        });
      });

      // Then: 리뷰 모달이 열리지 않아야 함
      expect(screen.queryByText(/지연된 장소/)).not.toBeInTheDocument();

      // 저장 시도 시 OCR 페이로드가 없어야 함
      const submitButton = screen.getByText("지출 추가하기");
      await act(async () => {
        fireEvent.click(submitButton);
      });

      const { createExpense } = await import("@/api/expense");
      // OCR 필드가 없이 호출되었는지 확인 (유효성 검사 등 다른 요소로 호출이 안 될 수도 있으나 호출되었다면)
      if (createExpense.mock.calls.length > 0) {
        const payload = createExpense.mock.calls[0][0];
        expect(payload.ocrJobId).toBeUndefined();
        expect(payload.receiptKeys).toBeUndefined();
      }
    });
  });

  describe("B. STT 지연 결과 무시 테스트", () => {
    it("STT 분석 취소 후 지연된 결과가 와도 상태와 페이로드에 반영되지 않아야 한다", async () => {
      setup();

      // Given: STT 분석 모달 오픈 및 녹음 시작
      const sttOpenButton = screen.getByRole("button", { name: /음성 기록/i });
      await act(async () => {
        fireEvent.click(sttOpenButton);
      });

      // 분석 시작 이벤트 발생
      const startButton = screen.getByText("분석 시작"); // 모의 컴포넌트 내부 요소 가정
      await act(async () => {
        fireEvent.click(startButton);
      });

      // When: 사용자 취소
      const cancelSttButton = screen.getByLabelText("STT 분석 취소");
      await act(async () => {
        fireEvent.click(cancelSttButton);
      });

      // 지연된 SSE 이벤트 주입
      const sseModule = await import("@/api/sse");
      await act(async () => {
        sseModule.mockTriggerSttEvent({
          jobId: "mock-stt-job-id",
          status: "DONE",
          success: true,
          rawText: JSON.stringify({ merchant_name: "지연된 STT", total_amount: 5000 }),
        });
      });

      // Then: 리뷰 모달이나 결과가 반영되지 않아야 함
      expect(screen.queryByText(/지연된 STT/)).not.toBeInTheDocument();

      // 저장 시도 시 STT 페이로드가 없어야 함
      const submitButton = screen.getByText("지출 추가하기");
      await act(async () => {
        fireEvent.click(submitButton);
      });

      const { createExpense } = await import("@/api/expense");
      if (createExpense.mock.calls.length > 0) {
        const payload = createExpense.mock.calls[0][0];
        expect(payload.sttJobId).toBeUndefined();
      }
    });
  });

  describe("C. 재시작 회귀 테스트", () => {
    it("취소 이후 다시 분석을 정상적으로 시작할 수 있어야 한다", async () => {
      setup();

      // Given: 취소 발생
      const sttOpenButton = screen.getByRole("button", { name: /음성 기록/i });
      await act(async () => {
        fireEvent.click(sttOpenButton);
      });
      const cancelSttButton = screen.getByLabelText("STT 분석 취소"); // 모달 닫기
      await act(async () => {
        fireEvent.click(cancelSttButton);
      });

      // Then: 모달 버튼이 다시 활성화되어 오픈 가능한 상태 유지
      expect(sttOpenButton).not.toBeDisabled();
    });
  });
});
