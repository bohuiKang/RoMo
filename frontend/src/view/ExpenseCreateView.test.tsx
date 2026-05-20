import React from "react";
import { render, screen, fireEvent, waitFor, act, configure, cleanup } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";

// 빠른 실패를 위한 전역 타임아웃
configure({ asyncUtilTimeout: 1500 });

// --- 모킹 호이스팅 (단일 갱신 및 참조 안정성 보장) ---
const mocks = vi.hoisted(() => {
  let ocrCompletedCallback: ((event: unknown) => void) | undefined;
  let sttCompletedCallback: ((event: unknown) => void) | undefined;

  let sttState = { status: "idle", isRecording: false, isReady: false };
  let sttListener: (() => void) | null = null;
  const notifyStt = () => { if (sttListener) sttListener(); };

  // 참조가 변하지 않는 정적 액션
  const startRecording = () => {
    sttState = { status: "recording", isRecording: true, isReady: false };
    notifyStt();
  };
  const stopRecording = () => {
    sttState = { status: "ready", isRecording: false, isReady: true };
    notifyStt();
  };
  const resetRecording = () => {
    sttState = { status: "idle", isRecording: false, isReady: false };
    notifyStt();
  };

  return {
    setOcrCompleted: (cb: (event: unknown) => void) => { ocrCompletedCallback = cb; },
    setSttCompleted: (cb: (event: unknown) => void) => { sttCompletedCallback = cb; },
    triggerOcrCompleted: (event: unknown) => { ocrCompletedCallback?.(event); },
    triggerSttCompleted: (event: unknown) => { sttCompletedCallback?.(event); },
    clearOcrCompleted: () => { ocrCompletedCallback = undefined; },
    clearSttCompleted: () => { sttCompletedCallback = undefined; },
    resetCallbacks: () => {
      ocrCompletedCallback = undefined;
      sttCompletedCallback = undefined;
      sttState = { status: "idle", isRecording: false, isReady: false };
      sttListener = null;
    },
    useSttRecorderMock: () => {
      const [, forceRender] = React.useState(0);
      React.useEffect(() => {
        sttListener = () => forceRender(x => x + 1);
        return () => { sttListener = null; };
      }, []);
      return {
        status: sttState.status,
        isRecording: sttState.isRecording,
        isReady: sttState.isReady,
        audioBlob: new Blob(["dummy"], { type: "audio/webm" }),
        startRecording,
        stopRecording,
        resetRecording,
      };
    }
  };
});

// Mock scrollIntoView globally since jsdom does not support it
window.HTMLElement.prototype.scrollIntoView = vi.fn();

// --- API 및 Hooks 모킹 ---
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  useParams: () => ({ planId: "1" }),
}));

vi.mock("@/stores/auth.store", () => ({
  useAuthStore: () => ({
    user: { userId: 1, name: "테스터", username: "tester" },
  }),
}));

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal() as typeof import("@/api/client");
  return {
    ...actual,
    ensureAuthenticated: vi.fn().mockResolvedValue(true),
    getSafeDisplayErrorMessage: vi.fn((err, fallback) => fallback),
  };
});

vi.mock("@/components/notice/NoticeBanner", () => ({
  NoticeBanner: () => null,
  default: () => null
}));

vi.mock("@/api/notice", () => ({
  getFloatingNotices: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/lib/utils/imageUtils", () => ({
  validateImageFile: vi.fn().mockResolvedValue({ valid: true }),
}));

vi.mock("@/hooks/useSttRecorder", () => ({
  useSttRecorder: mocks.useSttRecorderMock
}));

vi.mock("@/api/planapi", () => ({
  getPlanDetail: vi.fn().mockResolvedValue({ planId: "1", ownerId: 1, name: "Test Plan", startAt: "2026-05-18", endAt: "2026-05-20" }),
  getPlanMembers: vi.fn().mockResolvedValue([
    { memberId: 1, userId: 1, name: "테스터", username: "tester", profileImageUrl: "", owner: true }
  ]),
  getPlanBudget: vi.fn().mockResolvedValue({ totalBudget: 100000, currentTotalExpense: 0, sharedBudget: 0 }),
}));

vi.mock("@/api/budgetapi", () => ({
  budgetApi: {
    getPlanBudget: vi.fn().mockResolvedValue({ totalBudget: 100000, currentTotalExpense: 0, sharedBudget: 0 }),
  },
}));

vi.mock("@/api/ocrapi", () => ({
  subscribeOcrResult: vi.fn((params: any) => {
    if (params.onCompleted) mocks.setOcrCompleted(params.onCompleted);
    // 멱등성 보장 및 참조 제거
    return { close: vi.fn(() => mocks.clearOcrCompleted()) };
  }),
  getOcrResult: vi.fn(),
}));

vi.mock("@/api/sttapi", () => ({
  uploadSttAudio: vi.fn().mockResolvedValue({ audioS3Key: "mock-s3-key" }),
  requestSttAnalyze: vi.fn().mockResolvedValue({ jobId: "mock-stt-job-id" }),
  subscribeSttResultEvents: vi.fn((params: any) => {
    if (params.onCompleted) mocks.setSttCompleted(params.onCompleted);
    // 멱등성 보장 및 참조 제거
    return { close: vi.fn(() => mocks.clearSttCompleted()) };
  }),
  getSttResult: vi.fn(),
}));

vi.mock("@/api/expenseapi", () => ({
  createExpense: vi.fn().mockResolvedValue({ success: true }),
  uploadTempReceipt: vi.fn().mockResolvedValue({ receiptKey: "mock-receipt-key", receiptUrl: "mock-url" }),
  requestReceiptOcrScan: vi.fn().mockResolvedValue({ jobId: "mock-ocr-job-id" }),
}));

global.ResizeObserver = class {
  observe() { }
  unobserve() { }
  disconnect() { }
};

import { ExpenseCreateView } from "./ExpenseCreateView";
import * as expenseApi from "@/api/expenseapi";

describe("ExpenseCreateView - 분석 취소 회귀 테스트", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resetCallbacks();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.resetCallbacks();
  });

  const safeWaitFor = async (callback: () => void | Promise<void>) => {
    await waitFor(callback, { timeout: 1500, interval: 50 });
  };

  const setup = async () => {
    const utils = render(<ExpenseCreateView />);
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /음성 기록/i })).toBeInTheDocument();
    });
    return utils;
  };

  it("OCR 취소 후 늦은 결과가 오염을 일으키지 않고 페이로드에도 반영되지 않아야 한다", async () => {
    await setup();

    // 1) 영수증 스캔 및 바텀시트
    const openScanSheetBtn = screen.getByRole("button", { name: /영수증 스캔/i });
    fireEvent.click(openScanSheetBtn);
    const galleryBtn = screen.getByRole("button", { name: /갤러리에서 선택/i });
    fireEvent.click(galleryBtn);

    // 2) 숨은 파일 인풋 
    const fileInputs = document.querySelectorAll('input[type="file"]');
    const ocrInput = Array.from(fileInputs).find(input => !input.hasAttribute("capture"));
    expect(ocrInput).toBeDefined();

    fireEvent.change(ocrInput!, { target: { files: [new File(["dummy"], "receipt.png", { type: "image/png" })] } });

    // 3) 프리뷰 다이얼로그 대기 및 클릭
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /분석 시작하기/i })).toBeInTheDocument();
    });
    const scanStartButton = screen.getByRole("button", { name: /분석 시작하기/i });
    fireEvent.click(scanStartButton);

    // 4) 실제 렌더링되는 처리 중 텍스트 대기 (영수증 업로드 중, AI 분석 요청 중, 거의 다 됐어요!)
    await safeWaitFor(() => {
      expect(screen.queryByText(/영수증 업로드 중|AI 분석 요청 중|거의 다 됐어요/i)).toBeInTheDocument();
    });

    // 5) 취소 
    const cancelButton = screen.getByRole("button", { name: "OCR 분석 취소" });
    fireEvent.click(cancelButton);

    // 6) 지연 이벤트 주입
    act(() => {
      mocks.triggerOcrCompleted({
        jobId: "mock-ocr-job-id",
        status: "DONE",
        success: true,
        rawText: JSON.stringify({ merchant_name: "지연된 장소", total_amount: 10000 }),
      });
    });

    // 리뷰 모달 텍스트 비노출 보장
    expect(screen.queryByText(/지연된 장소/)).not.toBeInTheDocument();

    // 7) 폼 입력 후 제출 (멤버 로딩 대기)
    await safeWaitFor(() => {
      expect(screen.queryByText(/멤버 정보를 불러오는 중/i)).not.toBeInTheDocument();
    });

    const mainElement = document.querySelector('main');
    expect(mainElement).not.toBeNull();
    const textboxes = mainElement!.querySelectorAll('input');

    const titleInput = Array.from(textboxes).find(
      i => i.getAttribute("maxlength") === "20"
    ) as HTMLInputElement;

    const amountInput = Array.from(textboxes).find(
      i => i.getAttribute("inputmode") === "numeric" &&
        i.getAttribute("placeholder")?.includes("40,000") &&
        i.parentElement?.previousElementSibling?.tagName === "SELECT"
    ) as HTMLInputElement;

    expect(titleInput).toBeDefined();
    expect(amountInput).toBeDefined();

    act(() => {
      fireEvent.change(titleInput, { target: { value: "테스트 지출" } });
      fireEvent.change(amountInput, { target: { value: "10000" } });
    });

    // 비동기 멤버 정보 로딩 등으로 저장 버튼이 활성화될 때까지 대기
    const submitButton = screen.getByRole("button", { name: "저장" });
    await safeWaitFor(() => {
      expect(submitButton).not.toBeDisabled();
    });

    act(() => {
      fireEvent.click(submitButton);
    });

    await safeWaitFor(() => {
      expect(expenseApi.createExpense).toHaveBeenCalled();
    });

    const payload = vi.mocked(expenseApi.createExpense).mock.calls[0][0];
    expect(payload.title).toBe("테스트 지출");
    expect(payload.ocrJobId).toBeUndefined();
    expect(payload.receiptKeys).toBeUndefined();
  }, 5000);

  it("STT 취소 후 늦은 결과가 오염을 일으키지 않고 페이로드에도 반영되지 않아야 한다", async () => {
    await setup();

    // 1) STT 모달 오픈 및 녹음 시작
    fireEvent.click(screen.getByRole("button", { name: /음성 기록/i }));
    fireEvent.click(screen.getByRole("button", { name: /^시작$|^녹음 시작$/i }));

    // 2) 멈춤 대기 및 클릭
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /^멈춤$|^녹음 종료$/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /^멈춤$|^녹음 종료$/i }));

    // 3) 분석 시작하기 대기 및 클릭
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /분석 시작하기/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /분석 시작하기/i }));

    // 4) 실제 렌더링되는 처리 중 텍스트 대기 (녹음 업로드 중, 음성 분석 요청 중, 음성 분석 중)
    await safeWaitFor(() => {
      expect(screen.queryByText(/녹음 업로드 중|음성 분석 요청 중|음성 분석 중/i)).toBeInTheDocument();
    });

    // 5) 취소
    fireEvent.click(screen.getByRole("button", { name: "STT 분석 취소" }));

    // 6) 지연 이벤트 주입
    act(() => {
      mocks.triggerSttCompleted({
        jobId: "mock-stt-job-id",
        status: "DONE",
        success: true,
        rawText: JSON.stringify({ merchant_name: "지연된 STT", total_amount: 5000 }),
      });
    });

    expect(screen.queryByText(/지연된 STT/)).not.toBeInTheDocument();

    // 7) 폼 입력 후 제출 (멤버 로딩 대기)
    await safeWaitFor(() => {
      expect(screen.queryByText(/멤버 정보를 불러오는 중/i)).not.toBeInTheDocument();
    });

    const mainElement = document.querySelector('main');
    expect(mainElement).not.toBeNull();
    const textboxes = mainElement!.querySelectorAll('input');

    const titleInput = Array.from(textboxes).find(
      i => i.getAttribute("maxlength") === "20"
    ) as HTMLInputElement;

    const amountInput = Array.from(textboxes).find(
      i => i.getAttribute("inputmode") === "numeric" &&
        i.getAttribute("placeholder")?.includes("40,000") &&
        i.parentElement?.previousElementSibling?.tagName === "SELECT"
    ) as HTMLInputElement;

    expect(titleInput).toBeDefined();
    expect(amountInput).toBeDefined();

    act(() => {
      fireEvent.change(titleInput, { target: { value: "STT 테스트" } });
      fireEvent.change(amountInput, { target: { value: "5000" } });
    });

    const submitButton = screen.getByRole("button", { name: "저장" });
    await safeWaitFor(() => {
      expect(submitButton).not.toBeDisabled();
    });

    act(() => {
      fireEvent.click(submitButton);
    });

    await safeWaitFor(() => {
      expect(expenseApi.createExpense).toHaveBeenCalled();
    });

    const payload = vi.mocked(expenseApi.createExpense).mock.calls[0][0];
    expect(payload.sttJobId).toBeUndefined();
  }, 5000);

  it("취소 후 음성 기록 버튼을 눌러 모달을 다시 열고 분석을 재시작할 수 있다", async () => {
    await setup();

    // 1차 시도
    fireEvent.click(screen.getByRole("button", { name: /음성 기록/i }));
    fireEvent.click(screen.getByRole("button", { name: /^시작$|^녹음 시작$/i }));

    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /^멈춤$|^녹음 종료$/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /^멈춤$|^녹음 종료$/i }));

    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /분석 시작하기/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /분석 시작하기/i }));

    await safeWaitFor(() => {
      expect(screen.queryByText(/녹음 업로드 중|음성 분석 요청 중|음성 분석 중/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /STT 분석 취소/i }));

    // 2차 시도 (재시작)
    fireEvent.click(screen.getByRole("button", { name: /음성 기록/i }));

    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /^시작$|^녹음 시작$/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /^시작$|^녹음 시작$/i }));

    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /^멈춤$|^녹음 종료$/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /^멈춤$|^녹음 종료$/i }));

    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /분석 시작하기/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /분석 시작하기/i }));

    const sttApiModule = await import("@/api/sttapi");
    expect(vi.mocked(sttApiModule.requestSttAnalyze).mock.calls.length).toBeGreaterThanOrEqual(2);
  }, 5000);

  it("STT: recoverSttResult 진행 중 취소 시 늦은 결과가 오염을 일으키지 않고 리뷰 모달이 열리지 않는다", async () => {
    const sttApiModule = await import("@/api/sttapi");
    
    // getSttResult가 지연 반환되도록 설정
    let resolveStt: (value: unknown) => void = () => {};
    const sttPromise = new Promise<unknown>((resolve) => {
      resolveStt = resolve;
    });
    vi.mocked(sttApiModule.getSttResult).mockImplementation(() => sttPromise as unknown as ReturnType<typeof sttApiModule.getSttResult>);

    await setup();

    // 1) 녹음 시작 -> 종료 -> 분석 시작하기
    fireEvent.click(screen.getByRole("button", { name: /음성 기록/i }));
    fireEvent.click(screen.getByRole("button", { name: /^시작$|^녹음 시작$/i }));
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /^멈춤$|^녹음 종료$/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /^멈춤$|^녹음 종료$/i }));
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /분석 시작하기/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /분석 시작하기/i }));

    await safeWaitFor(() => {
      expect(screen.queryByText(/녹음 업로드 중|음성 분석 요청 중|음성 분석 중/i)).toBeInTheDocument();
    });

    // 2) SSE 완료 이벤트 트리거 -> recoverSttResult 시작 (getSttResult 대기 상태)
    act(() => {
      mocks.triggerSttCompleted({
        jobId: "mock-stt-job-id",
        status: "DONE",
        success: true,
        rawText: undefined, // rawText가 없으면 fallback getSttResult를 강제 호출함
      });
    });

    // 3) 대기 중에 취소 버튼 클릭
    const cancelSttButton = screen.getByRole("button", { name: /STT 분석 취소/i });
    fireEvent.click(cancelSttButton);

    // 4) getSttResult 지연 응답 반환 (DONE 결과)
    act(() => {
      resolveStt({
        jobId: "mock-stt-job-id",
        status: "DONE",
        success: true,
        merchantName: "지연된 STT 매장",
        totalAmount: 99000,
        items: [],
      });
    });

    // 5) 검증: 리뷰 모달이 열리지 않아야 함
    expect(screen.queryByText(/지연된 STT 매장/)).not.toBeInTheDocument();
    expect(screen.queryByText(/음성 분석 결과 확인/i)).not.toBeInTheDocument();
    
    // 6) 폼 제출 후 payload 검증
    const mainElement = document.querySelector('main');
    const textboxes = mainElement!.querySelectorAll('input');
    const titleInput = Array.from(textboxes).find(i => i.getAttribute("maxlength") === "20") as HTMLInputElement;
    const amountInput = Array.from(textboxes).find(
      i => i.getAttribute("inputmode") === "numeric" &&
        i.getAttribute("placeholder")?.includes("40,000") &&
        i.parentElement?.previousElementSibling?.tagName === "SELECT"
    ) as HTMLInputElement;

    act(() => {
      fireEvent.change(titleInput, { target: { value: "일반 제목" } });
      fireEvent.change(amountInput, { target: { value: "3000" } });
    });

    const submitButton = screen.getByRole("button", { name: "저장" });
    await safeWaitFor(() => { expect(submitButton).not.toBeDisabled(); });
    fireEvent.click(submitButton);

    await safeWaitFor(() => { expect(expenseApi.createExpense).toHaveBeenCalled(); });
    const payload = vi.mocked(expenseApi.createExpense).mock.calls[0][0];
    expect(payload.sttJobId).toBeUndefined();
  }, 5000);

  it("STT: polling fallback 진행 중 취소 시 늦은 결과가 오염을 일으키지 않고 payload에 반영되지 않는다", async () => {
    const originalTimeout = window.setTimeout;
    window.setTimeout = vi.fn().mockImplementation((cb: TimerHandler, delay?: number) => {
      if (delay === 10000) {
        return originalTimeout(cb, 0);
      }
      return originalTimeout(cb, delay);
    }) as unknown as typeof window.setTimeout;

    try {
      const sttApiModule = await import("@/api/sttapi");
      
      // getSttResult가 지연 반환되도록 설정
      let resolveStt: (value: unknown) => void = () => {};
      const sttPromise = new Promise<unknown>((resolve) => {
        resolveStt = resolve;
      });
      vi.mocked(sttApiModule.getSttResult).mockImplementation(() => sttPromise as unknown as ReturnType<typeof sttApiModule.getSttResult>);

      await setup();

      // 녹음 시작 -> 종료 -> 분석 시작하기
      fireEvent.click(screen.getByRole("button", { name: /음성 기록/i }));
      fireEvent.click(screen.getByRole("button", { name: /^시작$|^녹음 시작$/i }));
      await safeWaitFor(() => {
        expect(screen.queryByRole("button", { name: /^멈춤$|^녹음 종료$/i })).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole("button", { name: /^멈춤$|^녹음 종료$/i }));
      await safeWaitFor(() => {
        expect(screen.queryByRole("button", { name: /분석 시작하기/i })).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole("button", { name: /분석 시작하기/i }));

      // 10초 타이머가 0ms로 단축되어 polling fallback이 즉시 시작됨 (getSttResult 호출 및 대기 상태 진입)
      await safeWaitFor(() => {
        expect(vi.mocked(sttApiModule.getSttResult)).toHaveBeenCalled();
      });

      // 대기 중에 취소 버튼 클릭
      const cancelSttButton = screen.getByRole("button", { name: /STT 분석 취소/i });
      fireEvent.click(cancelSttButton);

      // getSttResult 지연 응답 반환 (DONE 결과)
      act(() => {
        resolveStt({
          jobId: "mock-stt-job-id",
          status: "DONE",
          success: true,
          merchantName: "지연된 폴링 매장",
          totalAmount: 12000,
          items: [],
        });
      });

      // 검증: 리뷰 모달이 열리지 않아야 함
      expect(screen.queryByText(/지연된 폴링 매장/)).not.toBeInTheDocument();
      expect(screen.queryByText(/음성 분석 결과 확인/i)).not.toBeInTheDocument();

      // 폼 제출 및 payload 검증
      const mainElement = document.querySelector('main');
      const textboxes = mainElement!.querySelectorAll('input');
      const titleInput = Array.from(textboxes).find(i => i.getAttribute("maxlength") === "20") as HTMLInputElement;
      const amountInput = Array.from(textboxes).find(
        i => i.getAttribute("inputmode") === "numeric" &&
          i.getAttribute("placeholder")?.includes("40,000") &&
          i.parentElement?.previousElementSibling?.tagName === "SELECT"
      ) as HTMLInputElement;

      act(() => {
        fireEvent.change(titleInput, { target: { value: "폴링 일반 제목" } });
        fireEvent.change(amountInput, { target: { value: "3000" } });
      });

      const submitButton = screen.getByRole("button", { name: "저장" });
      await safeWaitFor(() => { expect(submitButton).not.toBeDisabled(); });
      fireEvent.click(submitButton);

      await safeWaitFor(() => { expect(expenseApi.createExpense).toHaveBeenCalled(); });
      const payload = vi.mocked(expenseApi.createExpense).mock.calls[0][0];
      expect(payload.sttJobId).toBeUndefined();
    } finally {
      window.setTimeout = originalTimeout;
    }
  }, 5000);

  it("STT: SttRecorderDialog 처리중 상태에서 X 클릭 시 취소 핸들러 작동 및 상태 복구 검증", async () => {
    await setup();

    // 1) STT 모달 열고 녹음 -> 분석 시작하기
    fireEvent.click(screen.getByRole("button", { name: /음성 기록/i }));
    fireEvent.click(screen.getByRole("button", { name: /^시작$|^녹음 시작$/i }));
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /^멈춤$|^녹음 종료$/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /^멈춤$|^녹음 종료$/i }));
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /분석 시작하기/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /분석 시작하기/i }));

    // 2) 로딩 상태 대기
    await safeWaitFor(() => {
      expect(screen.queryByText(/녹음 업로드 중|음성 분석 요청 중|음성 분석 중/i)).toBeInTheDocument();
    });

    // 3) X 버튼(aria-label="STT 분석 취소") 존재 및 클릭
    const cancelButton = screen.getByRole("button", { name: "STT 분석 취소" });
    expect(cancelButton).toBeInTheDocument();
    fireEvent.click(cancelButton);

    // 4) 검증: 로딩 상태 즉시 해제 및 다이얼로그 닫힘
    await safeWaitFor(() => {
      expect(screen.queryByText(/녹음 업로드 중|음성 분석 요청 중|음성 분석 중/i)).not.toBeInTheDocument();
    });
    
    // 5) 재오픈 검증 (완전 복구 여부)
    fireEvent.click(screen.getByRole("button", { name: /음성 기록/i }));
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /^시작$|^녹음 시작$/i })).toBeInTheDocument();
    });
  }, 5000);

  it("OCR: ReceiptPhotoPreviewDialog 처리중 상태에서 X 클릭 시 취소 핸들러 작동 및 상태 복구 검증", async () => {
    await setup();

    // 1) 영수증 스캔 바텀시트 -> 파일 선택
    fireEvent.click(screen.getByRole("button", { name: /영수증 스캔/i }));
    fireEvent.click(screen.getByRole("button", { name: /갤러리에서 선택/i }));
    const fileInputs = document.querySelectorAll('input[type="file"]');
    const ocrInput = Array.from(fileInputs).find(input => !input.hasAttribute("capture"));
    fireEvent.change(ocrInput!, { target: { files: [new File(["dummy"], "receipt.png", { type: "image/png" })] } });

    // 2) 분석 시작하기 대기 및 클릭
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /분석 시작하기/i })).toBeInTheDocument();
    });
    const scanStartButton = screen.getByRole("button", { name: /분석 시작하기/i });
    fireEvent.click(scanStartButton);

    // 3) 처리 중 텍스트 대기
    await safeWaitFor(() => {
      expect(screen.queryByText(/영수증 업로드 중|AI 분석 요청 중|거의 다 됐어요/i)).toBeInTheDocument();
    });

    // 4) X 버튼(aria-label="OCR 분석 취소") 존재 및 클릭
    const cancelButton = screen.getByRole("button", { name: "OCR 분석 취소" });
    expect(cancelButton).toBeInTheDocument();
    fireEvent.click(cancelButton);

    // 5) 검증: 로딩 상태 즉시 해제 및 다이얼로그 닫힘
    await safeWaitFor(() => {
      expect(screen.queryByText(/영수증 업로드 중|AI 분석 요청 중|거의 다 됐어요/i)).not.toBeInTheDocument();
    });

    // 6) 재오픈 검증 (완전 복구 여부)
    fireEvent.click(screen.getByRole("button", { name: /영수증 스캔/i }));
    await safeWaitFor(() => {
      expect(screen.queryByRole("button", { name: /갤러리에서 선택/i })).toBeInTheDocument();
    });
  }, 5000);
});
