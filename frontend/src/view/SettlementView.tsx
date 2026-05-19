"use client";

import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/Button";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  MinusCircle,
  Check,
  ArrowRight,
  Copy,
  Share2
} from "lucide-react";

import {
  expenseApi,
  ExpenseSettlementDateSummary,
  ExpenseSettlementPreviewResponse,
} from "@/api/expenseapi";

import { ensureAuthenticated } from "@/api/client";
import type { ExpenseSettlementTransfer } from "@/api/expenseapi";
import { SettlementHistoryResponse } from "@/types/expense";
import { useAuthStore } from "@/stores/auth.store";
import { getPlanMembers, getPlanDetail } from "@/api/planapi";
import type { PlanDetailResponse } from "@/types/plan";
import { trackEvent } from "@/lib/analytics";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils/cn";
import { copyText } from "@/lib/utils/clipboard";
import { shareText } from "@/lib/utils/share";
import {
  hasReceiverAccount,
  formatSettlementMemberName,
  formatIndividualTransferWithoutAccount,
  formatIndividualTransferWithAccount,
  formatMyTransfersWithoutAccount,
  formatMyTransfersWithAccount,
  formatAllTransfersWithoutAccount,
  formatAllTransfersWithAccount
} from "@/lib/utils/settlementShare";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { History, FileText, X } from "lucide-react";

export function SettlementView() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const planId = Number(params.planId);
  const inviteToken = searchParams.get("inviteToken");
  const { user } = useAuthStore();

  const [summaries, setSummaries] = useState<ExpenseSettlementDateSummary[]>([]);
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);

  // 정산 모달 상태
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState<ExpenseSettlementPreviewResponse | null>(null);
  const [settlementType, setSettlementType] = useState<"중간 정산" | "최종 정산" | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isCancellingFinal, setIsCancellingFinal] = useState(false);
  const [cancelTargetDate, setCancelTargetDate] = useState<string | null>(null);
  const [showFinalCancelConfirm, setShowFinalCancelConfirm] = useState(false);
  const [showSettlementWarning, setShowSettlementWarning] = useState(false);

  // 이력 탭 관련 상태
  const [activeTab, setActiveTab] = useState<"settle" | "history">("settle");
  const [histories, setHistories] = useState<SettlementHistoryResponse[]>([]);
  const [isHistoriesLoading, setIsHistoriesLoading] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState<SettlementHistoryResponse | null>(null);

  const [plan, setPlan] = useState<PlanDetailResponse | null>(null);

  useEffect(() => {
    // 정산 관리는 송금/정산 정보가 노출되는 화면이라 refresh 세션이 만료됐으면 진입 전에 로그아웃 처리한다.
    void ensureAuthenticated().catch(() => undefined);
  }, []);

  // 계좌 정보 포함 액션 상태
  type AccountAction =
    | { type: "copy-my-transfers" }
    | { type: "copy-all-transfers" }
    | { type: "share-all-transfers" }
    | { type: "copy-individual"; transfer: ExpenseSettlementTransfer }
    | null;
  const [accountAction, setAccountAction] = useState<AccountAction>(null);

  // 복사/공유 방식 선택 액션 상태
  type SelectionAction =
    | { type: "my-copy" }
    | { type: "all-copy" }
    | { type: "all-share" }
    | null;
  const [selectionAction, setSelectionAction] = useState<SelectionAction>(null);

  // 현재 플랜에서의 내 멤버 ID (userId와 매칭하여 식별)
  const [myMemberId, setMyMemberId] = useState<number | null>(null);

  // 토스트 상태 및 타이머 관리
  const [toastMessage, setToastMessage] = useState("");
  const [showToast, setShowToast] = useState(false);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);
  const trackedSettlementViewPlanIdRef = useRef<number | null>(null);

  const normalizeSettlementType = useCallback(
    (type: "중간 정산" | "최종 정산") => (type === "중간 정산" ? "MID" : "FINAL"),
    [],
  );

  // 토스트 표시 함수
  const triggerToast = useCallback((message: string) => {
    // 기존 타이머가 있다면 제거
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    setToastMessage(message);
    setShowToast(true);

    toastTimerRef.current = setTimeout(() => {
      setShowToast(false);
      toastTimerRef.current = null;
    }, 2000);
  }, []);

  // 언마운트 시 타이머 정리
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);
  const handleBackToPlanDetail = () => {
    // 비회원 링크 진입 시 inviteToken을 유지한 상세 경로로 복귀합니다.
    const targetPath = inviteToken
      ? `/plans/${planId}?inviteToken=${encodeURIComponent(inviteToken)}`
      : `/plans/${planId}`;
    router.push(targetPath);
  };

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await expenseApi.getSettlementDateSummaries(planId, inviteToken);
      setSummaries(data);

      if (trackedSettlementViewPlanIdRef.current !== planId) {
        // 날짜 원문이나 금액은 보내지 않고 정산 대상/완료 날짜 개수만 기록합니다.
        trackEvent("view_settlement", {
          unsettled_date_count: data.filter(d => !d.completed && d.unsettledAmount > 0).length,
          completed_date_count: data.filter(d => d.completed).length,
        });
        trackedSettlementViewPlanIdRef.current = planId;
      }

      // 초기에는 미정산된 날짜들을 모두 자동 선택해 줍니다.
      const initialSelected = new Set(
        data.filter(d => !d.completed && d.unsettledAmount > 0).map(d => d.expenseDate)
      );
      setSelectedDates(initialSelected);
    } catch (error) {
      logger.error("정산 내역 조회 실패", error, { planId });
    } finally {
      setIsLoading(false);
    }
  }, [planId, inviteToken]);

  const fetchHistories = useCallback(async () => {
    if (!planId) return;
    try {
      setIsHistoriesLoading(true);
      const data = await expenseApi.getSettlementHistories(planId);
      setHistories(data);
    } catch (error) {
      logger.error("정산 이력 조회 실패", error, { planId });
    } finally {
      setIsHistoriesLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    if (activeTab === "history") {
      queueMicrotask(() => {
        void fetchHistories();
      });
    }
  }, [activeTab, fetchHistories]);

  useEffect(() => {
    if (planId) {
      queueMicrotask(() => {
        void fetchData();
      });
    }
  }, [planId, fetchData]);

  const [isOwner, setIsOwner] = useState(false);

  // 현재 로그인 사용자의 userId를 플랜 멤버 목록과 매칭하여 memberId와 오너 여부를 찾습니다.
  useEffect(() => {
    const loadInfo = async () => {
      if (!planId) return;

      try {
        const [members, planData] = await Promise.all([
          getPlanMembers(planId, inviteToken),
          getPlanDetail(planId, inviteToken)
        ]);

        setPlan(planData);

        if (user?.userId) {
          const me = members.find(m => m.userId === user.userId);
          setMyMemberId(me?.memberId ?? null);
          setIsOwner(me?.owner ?? false);
        } else {
          setMyMemberId(null);
          setIsOwner(false);
        }
      } catch (error) {
        logger.warn("정산 권한 정보 조회 실패", error, { planId });
        setMyMemberId(null);
        setIsOwner(false);
      }
    };

    void loadInfo();
  }, [planId, user?.userId, inviteToken]);

  // 로직: 총 미정산 금액
  const totalUnsettledAmount = useMemo(() => {
    return summaries.reduce((acc, curr) => acc + curr.unsettledAmount, 0);
  }, [summaries]);

  // 로직: 현재 선택된 금액의 합
  const selectedUnsettledAmount = useMemo(() => {
    return summaries
      .filter(s => selectedDates.has(s.expenseDate))
      .reduce((acc, curr) => acc + curr.unsettledAmount, 0);
  }, [summaries, selectedDates]);

  // 목록 분리
  const priorityList = summaries.filter(s => !s.completed);
  const completedList = summaries.filter(s => s.completed);
  const unsettledDates = useMemo(
    () => summaries.filter(s => !s.completed && s.unsettledAmount > 0).map(s => s.expenseDate),
    [summaries],
  );
  const isFinalSettlement = unsettledDates.length > 0
    && selectedDates.size === unsettledDates.length
    && unsettledDates.every(date => selectedDates.has(date));

  const toggleSelectDate = (date: string) => {
    const newSet = new Set(selectedDates);
    if (newSet.has(date)) {
      newSet.delete(date);
    } else {
      newSet.add(date);
    }
    setSelectedDates(newSet);
  };

  const handleCalculate = async (type: "중간 정산" | "최종 정산") => {
    if (selectedDates.size === 0) return;
    try {
      setIsCalculating(true);
      // 중간/최종 정산 미리보기는 민감한 정산 결과를 만들기 때문에 클릭 시점에도 refresh 세션을 재확인한다.
      await ensureAuthenticated();
      setSettlementType(type);
      const datesArray = Array.from(selectedDates);
      const normalizedType = normalizeSettlementType(type);
      // 선택 날짜 원문이나 금액 없이 정산 미리보기 시작 조건만 기록합니다.
      trackEvent("start_settlement_preview", {
        settlement_type: normalizedType,
        selected_date_count: selectedDates.size,
      });
      const data = await expenseApi.calculateSettlement(planId, datesArray, type, inviteToken);
      // 멤버 이름, 계좌, 송금액 없이 결과 규모만 기록합니다.
      trackEvent("complete_settlement_preview", {
        settlement_type: normalizedType,
        transfer_count: data.transfers?.length ?? 0,
        member_count: data.memberSummaries?.length ?? 0,
      });
      setPreviewData(data);
      setIsPreviewModalOpen(true);
    } catch (error) {
      logger.error("정산 계산 실패", error, {
        planId,
        settlementType: type,
        selectedDates: Array.from(selectedDates),
      });
      alert("정산 계산에 실패했습니다.");
      setSettlementType(null);
    } finally {
      setIsCalculating(false);
    }
  };

  const handleConfirmSettlement = async () => {
    if (selectedDates.size === 0 || !settlementType) return;
    try {
      setIsCompleting(true);
      const datesArray = Array.from(selectedDates);
      const type = normalizeSettlementType(settlementType);
      const result = await expenseApi.completeSettlement(planId, datesArray, type, inviteToken);
      // 선택 날짜 원문이나 금액 없이 정산 확정 결과만 기록합니다.
      trackEvent("complete_settlement", {
        settlement_type: type,
        selected_date_count: datesArray.length,
        plan_closed: result.planClosed,
      });

      await fetchData();
      setIsPreviewModalOpen(false);
      setPreviewData(null);
      setSettlementType(null);

      if (result.planClosed) {
        alert("최종 정산이 완료되어 플랜이 종료되었습니다.");
        handleBackToPlanDetail();
      } else {
        alert(`${settlementType}이 완료되었습니다.`);
      }
    } catch (error) {
      logger.error("정산 완료 실패", error, {
        planId,
        settlementType,
      });
      alert("정산 완료 처리에 실패했습니다.");
    } finally {
      setIsCompleting(false);
    }
  };

  const handleCancelMidSettlement = async () => {
    if (isCancelling || !cancelTargetDate || !planId) return;

    try {
      setIsCancelling(true);
      await expenseApi.cancelSettlement(planId, [cancelTargetDate], "MID");
      // 날짜 원문이나 금액 없이 중간 정산 취소 성공만 기록합니다.
      trackEvent("cancel_mid_settlement");

      await Promise.all([
        fetchData(),
        getPlanDetail(planId, inviteToken).then(setPlan)
      ]);

      triggerToast(`${cancelTargetDate} 정산 취소가 완료되었습니다.`);
    } catch (error) {
      logger.error("정산 취소 실패", error, {
        planId,
        settlementDate: cancelTargetDate,
      });
      alert("정산 취소 처리에 실패했습니다.");
    } finally {
      setIsCancelling(false);
      setCancelTargetDate(null);
    }
  };

  const handleCancelFinalSettlement = async () => {
    if (isCancellingFinal || !planId) return;

    try {
      setIsCancellingFinal(true);
      await expenseApi.cancelSettlement(planId, [], "FINAL");
      // planId나 금액 없이 최종 정산 취소 성공만 기록합니다.
      trackEvent("cancel_final_settlement");

      await Promise.all([
        fetchData(),
        getPlanDetail(planId, inviteToken).then(setPlan)
      ]);

      triggerToast("최종 정산이 취소되고 플랜이 활성화되었습니다.");
      setShowFinalCancelConfirm(false);
    } catch (error) {
      logger.error("최종 정산 취소 실패", error, { planId });
      alert("최종 정산 취소 처리에 실패했습니다.");
    } finally {
      setIsCancellingFinal(false);
    }
  };

  const handleCopyIndividual = useCallback(async (transfer: ExpenseSettlementTransfer) => {
    try {
      const text = formatIndividualTransferWithoutAccount(transfer);
      await copyText(text);
      // 복사 텍스트 원문 없이 개별 송금 정보 복사 성공만 기록합니다.
      trackEvent("copy_transfer", {
        scope: "individual",
        include_account: false,
        transfer_count: 1,
      });
      triggerToast("송금 정보를 복사했어요.");
    } catch {
      triggerToast("복사에 실패했어요. 다시 시도해주세요.");
    }
  }, [triggerToast]);

  const handleCopyMyTransfers = useCallback(async (myTransfers: ExpenseSettlementTransfer[]) => {
    try {
      const text = formatMyTransfersWithoutAccount(myTransfers);
      await copyText(text);
      // 내가 보낼 송금 건수만 기록하고 금액/계좌 정보는 보내지 않습니다.
      trackEvent("copy_transfer", {
        scope: "my",
        include_account: false,
        transfer_count: myTransfers.length,
      });
      triggerToast("보낼 송금 정보를 복사했어요.");
    } catch {
      triggerToast("복사에 실패했어요. 다시 시도해주세요.");
    }
  }, [triggerToast]);

  const handleCopyAllTransfers = useCallback(async (transfers: ExpenseSettlementTransfer[]) => {
    try {
      const text = formatAllTransfersWithoutAccount(transfers);
      await copyText(text);
      // 전체 정산 결과 복사 성공 시 송금 건수만 기록합니다.
      trackEvent("copy_transfer", {
        scope: "all",
        include_account: false,
        transfer_count: transfers.length,
      });
      triggerToast("정산 결과를 복사했어요.");
    } catch {
      triggerToast("복사에 실패했어요. 다시 시도해주세요.");
    }
  }, [triggerToast]);

  const handleShareAllTransfers = useCallback(async (transfers: ExpenseSettlementTransfer[]) => {
    try {
      const text = formatAllTransfersWithoutAccount(transfers);
      const result = await shareText({
        title: "ROMO 정산 결과",
        text,
      });
      if (result === "shared") {
        // 공유 텍스트 원문 없이 Web Share 성공만 기록합니다.
        trackEvent("share_settlement", {
          scope: "all",
          include_account: false,
        });
        triggerToast("정산 결과 공유를 열었어요.");
      } else if (result === "copied") {
        // Web Share 미지원 등의 fallback 복사 성공을 별도로 기록합니다.
        trackEvent("share_settlement_fallback_copy", {
          scope: "all",
          include_account: false,
        });
        triggerToast("공유를 지원하지 않는 환경이라 정산 결과를 복사했어요.");
      }
    } catch (error) {
      logger.warn("정산 결과 공유 실패", error);
    }
  }, [triggerToast]);

  // 정산 미리보기 관련 데이터 가공
  const { mySummary, myTransfers, otherTransfers, hasOutgoingTransfers } = useMemo(() => {
    if (!previewData) return { mySummary: null, myTransfers: [], otherTransfers: [], hasOutgoingTransfers: false };

    const mySum = myMemberId !== null
      ? previewData.memberSummaries.find(m => String(m.memberId) === String(myMemberId))
      : null;

    const myTrs = myMemberId !== null
      ? previewData.transfers.filter(
        t => String(t.fromMemberId) === String(myMemberId)
      )
      : [];

    const otherTrs = previewData.transfers.filter(
      t => !myTrs.includes(t)
    );

    const hasOutgoing = myTrs.length > 0;

    return { mySummary: mySum, myTransfers: myTrs, otherTransfers: otherTrs, hasOutgoingTransfers: hasOutgoing };
  }, [previewData, myMemberId]);

  // 이력 상세 데이터 가공
  const historyPreviewData = useMemo(() => {
    if (!selectedHistory) return null;
    try {
      return JSON.parse(selectedHistory.transferData) as ExpenseSettlementPreviewResponse;
    } catch (e) {
      logger.error("이력 데이터 파싱 실패", e);
      return null;
    }
  }, [selectedHistory]);

  const historyMyTransfers = useMemo(() => {
    if (!historyPreviewData || myMemberId === null) return [];
    return historyPreviewData.transfers.filter(
      t => String(t.fromMemberId) === String(myMemberId)
    );
  }, [historyPreviewData, myMemberId]);

  // 계좌 포함 복사/공유 핸들러
  const handleRequestAccountAction = useCallback((action: AccountAction) => {
    // 내 송금 정보 복사인 경우 방어 로직 추가
    if (action?.type === "copy-my-transfers") {
      if (myMemberId === null) {
        triggerToast("보낼 송금 정보를 확인 중입니다. 잠시 후 다시 시도해주세요.");
        return;
      }
      if (!hasOutgoingTransfers) {
        triggerToast("보낼 송금 정보가 없습니다.");
        return;
      }
    }
    setAccountAction(action);
  }, [myMemberId, hasOutgoingTransfers, triggerToast]);

  const handleConfirmAccountAction = useCallback(async () => {
    if (!previewData || !accountAction) return;

    try {
      const { transfers } = previewData;

      if (accountAction.type === "copy-my-transfers") {
        // 이미 계산된 myTransfers 재사용
        if (myTransfers.length === 0) {
          triggerToast("보낼 송금 정보가 없습니다.");
          return;
        }
        const text = formatMyTransfersWithAccount(myTransfers);
        await copyText(text);
        // 계좌 포함 여부만 기록하고 계좌번호/은행명/예금주는 보내지 않습니다.
        trackEvent("copy_transfer", {
          scope: "my",
          include_account: true,
          transfer_count: myTransfers.length,
        });
        triggerToast("보낼 송금 정보(계좌 포함)를 복사했어요.");
      } else if (accountAction.type === "copy-all-transfers") {
        const text = formatAllTransfersWithAccount(transfers);
        await copyText(text);
        // 전체 정산 결과의 계좌 포함 복사 성공만 요약해서 기록합니다.
        trackEvent("copy_transfer", {
          scope: "all",
          include_account: true,
          transfer_count: transfers.length,
        });
        triggerToast("정산 결과(계좌 포함)를 복사했어요.");
      } else if (accountAction.type === "share-all-transfers") {
        const text = formatAllTransfersWithAccount(transfers);
        const result = await shareText({
          title: "ROMO 정산 결과 (계좌 포함)",
          text,
        });
        if (result === "shared") {
          // 계좌 포함 공유 성공 여부만 기록하고 공유 텍스트 원문은 보내지 않습니다.
          trackEvent("share_settlement", {
            scope: "all",
            include_account: true,
          });
          triggerToast("계좌 정보를 포함해 공유를 열었어요.");
        } else if (result === "copied") {
          // 공유 fallback 복사도 계좌 포함 여부만 요약해서 기록합니다.
          trackEvent("share_settlement_fallback_copy", {
            scope: "all",
            include_account: true,
          });
          triggerToast("공유를 지원하지 않는 환경이라 계좌 정보를 포함해 복사했어요.");
        }
      } else if (accountAction.type === "copy-individual") {
        const text = formatIndividualTransferWithAccount(accountAction.transfer);
        await copyText(text);
        // 개별 송금 정보의 계좌 포함 복사 성공만 기록합니다.
        trackEvent("copy_transfer", {
          scope: "individual",
          include_account: true,
          transfer_count: 1,
        });
        triggerToast(`${accountAction.transfer.toNickname}님의 송금 정보(계좌 포함)를 복사했어요.`);
      }
    } catch (error) {
      logger.error("계좌 포함 작업 실패", error, {
        actionType: accountAction.type,
      });
      triggerToast("작업에 실패했어요. 다시 시도해주세요.");
    } finally {
      setAccountAction(null);
    }
  }, [previewData, accountAction, myTransfers, triggerToast]);

  if (isLoading) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <DetailHeader title="정산하기" onBack={handleBackToPlanDetail} />
        <div className="flex h-full items-center justify-center">
          <p className="text-gray-500">정산 내역을 불러오는 중...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader title="정산하기" onBack={handleBackToPlanDetail} />

      {/* 탭 네비게이션 */}
      <div className="flex bg-white border-b border-[#f3f4f6] px-4 sticky top-0 z-20">
        <button
          onClick={() => setActiveTab("settle")}
          className={cn(
            "flex-1 py-4 text-[14px] font-semibold transition-all border-b-2",
            activeTab === "settle" ? "text-[#55d2c3] border-[#55d2c3]" : "text-[#99a1af] border-transparent"
          )}
        >
          정산하기
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={cn(
            "flex-1 py-4 text-[14px] font-semibold transition-all border-b-2",
            activeTab === "history" ? "text-[#55d2c3] border-[#55d2c3]" : "text-[#99a1af] border-transparent"
          )}
        >
          정산 이력
        </button>
      </div>

      <main className="flex-1 overflow-y-auto pb-52">
        {activeTab === "settle" ? (
          <>
            {/* 기존 정산하기 컨텐츠 */}
        {/* 1. 총 미정산 금액 헤더 - 프리미엄 스타일 */}
        <div className="relative overflow-hidden bg-white px-6 py-10 shadow-sm mb-6 border-b border-[#f3f4f6]">
          <div className="relative z-10 flex flex-col items-center text-center">
            <p className="text-[14px] text-[#6a7282] font-semibold uppercase tracking-widest mb-3">
              {plan?.status === "CLOSED" ? "최종 정산 완료 금액" : "총 미정산 누적 금액"}
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-[44px] font-semibold text-[#101828] leading-none tracking-tight">
                {(plan?.status === "CLOSED"
                  ? summaries.reduce((acc, curr) => acc + curr.settledAmount, 0)
                  : totalUnsettledAmount
                ).toLocaleString()}
              </span>
              <span className="text-[18px] font-medium text-[#101828]">원</span>
            </div>

            {plan?.status === "CLOSED" ? (
              <div className="mt-6 flex flex-col items-center gap-4">
                <div className="flex items-center gap-3 rounded-full bg-gray-100 px-4 py-2 border border-gray-200">
                  <Check size={14} className="text-gray-500" />
                  <span className="text-[13px] font-semibold text-gray-600">이 플랜은 정산이 완료되어 마감되었습니다.</span>
                </div>
                {isOwner && (
                  <button
                    onClick={() => setShowFinalCancelConfirm(true)}
                    disabled={isCancellingFinal}
                    className="text-[13px] font-semibold text-[#6a7282] hover:text-[#da4346] transition-colors flex items-center gap-1.5 px-4 py-2 rounded-xl hover:bg-red-50"
                  >
                    최종 정산 취소하고 플랜 복구하기
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-6 flex items-center justify-center gap-3 rounded-full bg-[#55d2c3]/5 px-4 py-2 border border-[#55d2c3]/10">
                <div className="size-2 rounded-full bg-[#55d2c3] animate-pulse" />
                <span className="text-[13px] font-semibold text-[#55d2c3]">정산 대기 중인 일정이 {priorityList.length}건 있어요</span>
              </div>
            )}
          </div>
          {/* 배경 장식 */}
          <div className="absolute -left-20 -top-20 size-60 rounded-full bg-[#55d2c3]/5 blur-[80px]" />
          <div className="absolute -right-20 -bottom-20 size-60 rounded-full bg-[#55d2c3]/5 blur-[80px]" />
        </div>

        <div className="px-4 pb-4 space-y-8">
          {/* 2. 미정산 리스트 */}
          {priorityList.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4 px-1">
                <h2 className="text-[16px] font-semibold text-[#101828]">정산이 필요해요</h2>
                <span className="text-[12px] font-medium text-[#6a7282]">{priorityList.length}개의 일정</span>
              </div>
              <div className="flex flex-col gap-4">
                {priorityList.map(summary => {
                  const isSelected = selectedDates.has(summary.expenseDate);
                  const isModified = summary.settledAmount > 0 && summary.unsettledAmount > 0;

                  return (
                    <div
                      key={summary.expenseDate}
                      onClick={() => toggleSelectDate(summary.expenseDate)}
                      className={cn(
                        "group relative overflow-hidden rounded-[24px] border-2 p-5 transition-all cursor-pointer",
                        isSelected
                          ? "border-[#55d2c3] bg-white shadow-[0_8px_30px_rgb(85,210,195,0.12)]"
                          : "border-[#f3f4f6] bg-white hover:border-[#55d2c3]/30"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[15px] font-semibold text-[#101828]">
                              {summary.expenseDate}
                            </span>
                            {isModified && (
                              <span className="rounded-full bg-[#55d2c3]/10 px-2 py-0.5 text-[10px] font-semibold text-[#55d2c3]">
                                추가 지출 발생
                              </span>
                            )}
                          </div>

                          <div className="flex flex-col">
                            {isModified ? (
                              <>
                                <span className="text-[11px] font-medium text-[#99a1af] uppercase mb-0.5">정산할 금액</span>
                                <div className="flex flex-col">
                                  <span className="text-[12px] font-medium text-[#99a1af]">
                                    기존 정산: {Math.floor(summary.settledAmount).toLocaleString()}원
                                  </span>
                                  <span className="text-[18px] font-semibold text-[#101828] mt-0.5">
                                    + {Math.floor(summary.unsettledAmount).toLocaleString()}원
                                  </span>
                                </div>
                              </>
                            ) : (
                              <>
                                <span className="text-[11px] font-medium text-[#99a1af] uppercase mb-0.5">정산할 금액</span>
                                <span className="text-[20px] font-semibold text-[#101828]">
                                  {Math.floor(summary.unsettledAmount).toLocaleString()}원
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSelected ? (
                            <div className="flex size-7 items-center justify-center rounded-full bg-[#55d2c3] text-white shadow-lg shadow-[#55d2c3]/30">
                              <Check size={16} strokeWidth={3} />
                            </div>
                          ) : (
                            <div className="size-7 rounded-full border-2 border-[#f3f4f6] bg-white group-hover:border-[#55d2c3]/30" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. 완료된 정산 리스트 */}
          {completedList.length > 0 && (
            <section>
              <h2 className="text-[14px] font-semibold text-[#99a1af] mb-4 ml-1 uppercase tracking-wider">이미 정산된 일정</h2>
              <div className="flex flex-col gap-3">
                {completedList.map(summary => {
                  const showCancelBtn = isOwner && plan?.status !== "CLOSED";

                  return (
                    <div
                      key={summary.expenseDate}
                      className="flex items-center justify-between rounded-[20px] border border-[#f3f4f6] bg-[#f9fafb]/50 p-4"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-medium text-[#99a1af]">
                          {summary.expenseDate}
                        </span>
                        <span className="text-[15px] font-semibold text-[#101828]">
                          {Math.floor(summary.settledAmount).toLocaleString()}원
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {showCancelBtn && (
                          <button
                            onClick={() => setCancelTargetDate(summary.expenseDate)}
                            disabled={isCancelling}
                            className="text-[12px] font-semibold text-[#6a7282] hover:text-[#101828] underline underline-offset-2"
                          >
                            취소
                          </button>
                        )}
                        <div className="flex size-7 items-center justify-center rounded-full bg-[#f3f4f6] text-[#99a1af]">
                          <Check size={14} strokeWidth={3} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {summaries.length === 0 && (
            <div className="py-20 text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-gray-50 text-gray-300">
                <Wallet size={24} />
              </div>
              <p className="text-[14px] text-[#99a1af]">아직 기록된 지출 내역이 없습니다.</p>
            </div>
          )}
        </div>
          </>
        ) : (
          /* 정산 이력 컨텐츠 */
          <div className="px-4 py-6 space-y-4">
            {isHistoriesLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <div className="size-8 rounded-full border-2 border-[#55d2c3] border-t-transparent animate-spin mb-3" />
                <p className="text-[14px] text-[#6a7282]">이력을 불러오는 중...</p>
              </div>
            ) : histories.length > 0 ? (
              histories.map((history) => (
                <div
                  key={history.id}
                  onClick={() => setSelectedHistory(history)}
                  className={cn(
                    "relative overflow-hidden rounded-[24px] border border-[#f3f4f6] bg-white p-5 transition-all cursor-pointer hover:shadow-md",
                    history.isCancelled && "opacity-60 bg-[#f9fafb]"
                  )}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[15px] font-bold text-[#101828]">
                          {history.settlementTitle}
                        </span>
                        {history.isCancelled && (
                          <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-[#da4346]">
                            취소됨
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] text-[#99a1af]">
                        {new Date(history.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className={cn(
                      "px-3 py-1 rounded-full text-[11px] font-bold",
                      history.settlementType === "FINAL" ? "bg-[#55d2c3]/10 text-[#55d2c3]" : "bg-gray-100 text-gray-500"
                    )}>
                      {history.settlementType === "FINAL" ? "최종" : "중간"}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#f3f4f6]">
                    <div>
                      <p className="text-[11px] text-[#99a1af] uppercase mb-0.5">정산 금액</p>
                      <p className="text-[16px] font-bold text-[#101828]">
                        {history.totalSettledAmount.toLocaleString()}원
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#99a1af] uppercase mb-0.5">당시 예산</p>
                      <p className="text-[16px] font-bold text-[#101828]">
                        {history.budgetAmountAtTime.toLocaleString()}원
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-1.5 text-[12px] text-[#6a7282]">
                    <FileText size={14} />
                    <span>정산 대상: {history.settledDates?.split(',').filter(Boolean).length ?? 0}일분 지출</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-20 text-center">
                <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-gray-50 text-gray-300">
                  <History size={24} />
                </div>
                <p className="text-[14px] text-[#99a1af]">아직 완료된 정산 이력이 없습니다.</p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* 하단 정산 플로팅 버튼 영역 */}
      {activeTab === "settle" && selectedDates.size > 0 && plan?.status !== "CLOSED" && (
        <div className="fixed bottom-0 left-1/2 w-full max-w-[var(--app-max-width)] -translate-x-1/2 bg-white/80 backdrop-blur-md border-t border-[#f3f4f6] p-4 shadow-[0_-4px_12px_rgba(0,0,0,0.03)] z-10 pb-10">
          <div className="flex items-center justify-between mb-4 px-2">
            <span className="text-[14px] font-medium text-[#6a7282]">선택된 정산 예정 금액</span>
            <span className="text-[18px] font-semibold text-[#55d2c3]">
              {selectedUnsettledAmount.toLocaleString()}원
            </span>
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-14 rounded-[16px] text-[15px] font-semibold"
              onClick={() => void handleCalculate("중간 정산")}
              disabled={isCalculating || isCompleting}
            >
              {isCalculating && settlementType === "중간 정산" ? "계산 중..." : "중간 정산 미리보기"}
            </Button>
            <Button
              className="flex-1 h-14 rounded-[16px] text-[15px] font-semibold bg-[#55d2c3] text-white shadow-lg shadow-[#55d2c3]/20"
              onClick={() => void handleCalculate("최종 정산")}
              disabled={isCalculating || isCompleting || !isFinalSettlement}
            >
              {isCalculating && settlementType === "최종 정산" ? "계산 중..." : "최종 정산 미리보기"}
            </Button>
          </div>
          {!isFinalSettlement && (
            <p className="mt-3 text-[12px] text-center text-[#99a1af] font-medium">
              전체 미정산 일정이 선택되어야 최종 정산 버튼을 사용할 수 있습니다.
            </p>
          )}
        </div>
      )}

      {/* 정산 미리보기 모달 섹션 */}
      {isPreviewModalOpen && previewData && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-black/60 backdrop-blur-md p-0 sm:p-4 transition-all duration-300">
          <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[32px] bg-white shadow-2xl animate-in slide-in-from-bottom-full duration-500 sm:rounded-[32px]">
            <div className="flex justify-center pt-3 pb-1 sm:hidden">
              <div className="h-1.5 w-12 rounded-full bg-slate-200" />
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-8">
              <header className="mb-5 text-center">
                <h3 className="text-[20px] font-semibold text-[#101828] mb-1.5">
                  정산 미리보기{settlementType ? ` (${settlementType})` : ""}
                </h3>
                <p className="text-[13px] font-medium text-[#6a7282]">송금 내역을 확인하고 정산을 확정하세요</p>
              </header>
              {settlementType === "최종 정산" && (
                <div className="mb-5 rounded-[16px] border border-[#55d2c3]/20 bg-[#55d2c3]/5 px-4 py-3">
                  <p className="text-[13px] font-semibold leading-5 text-[#22998d]">
                    최종 정산 완료 시 플랜이 종료되고 지출 수정이 막힙니다.
                  </p>
                </div>
              )}

              {mySummary ? (
                <div className="mb-5 overflow-hidden rounded-[24px] border border-[#f3f4f6] bg-white">
                  <div className="flex items-center justify-between border-b border-[#f3f4f6] px-5 py-5 bg-[#55d2c3]/5">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[13px] font-medium text-[#6a7282]">내 정산 요약</span>
                      <span className="text-[15px] font-bold text-[#101828]">
                        {formatSettlementMemberName(mySummary.nickname, mySummary.memberType)}
                      </span>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-[14px] font-semibold text-[#101828]">
                        {mySummary.balanceAmount > 0 ? "받을 금액" : "보낼 금액"}
                      </span>
                      <span className="text-[20px] font-bold text-[#55d2c3]">
                        {Math.floor(Math.abs(mySummary.balanceAmount)).toLocaleString()}원
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-b border-[#f3f4f6] px-5 py-4">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[13px] font-medium text-[#6a7282]">내가 낸 돈</span>
                      <span className="text-[11px] font-medium text-[#99a1af]">직접 결제 + 예산 반영</span>
                    </div>
                    <span className="text-[15px] font-semibold text-[#101828]">{Math.floor(mySummary.paidAmount).toLocaleString()}원</span>
                  </div>
                  <div className="flex items-center justify-between px-5 py-4">
                    <span className="text-[13px] font-medium text-[#6a7282]">내가 사용한 돈</span>
                    <span className="text-[15px] font-semibold text-[#101828]">{Math.floor(mySummary.usedAmount).toLocaleString()}원</span>
                  </div>
                </div>
              ) : (
                <div className="mb-8 rounded-2xl bg-slate-50 p-4 border border-dashed border-slate-200 text-center">
                  <p className="text-[13px] font-medium text-slate-500">내 지출 내역이 포함되지 않았습니다.</p>
                </div>
              )}

              <div className="space-y-4 pb-4">
                {myTransfers.length > 0 && (
                  <div className="space-y-3">
                    {myTransfers.map((transfer, idx) => {
                      const isISend = String(transfer.fromMemberId) === String(myMemberId);
                      return (
                        <div key={`my-${idx}`} className="group rounded-[18px] bg-white border border-[#f3f4f6] p-4">
                          <div className="flex items-start gap-3">
                            <div className="flex size-10 items-center justify-center rounded-full bg-[#55d2c3]/10 text-[#55d2c3]">
                              {isISend ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[12px] font-medium text-[#6a7282]">
                                {isISend ? "내가 보내기" : "나에게 보내기"}
                              </p>
                              <p className="break-keep text-[15px] font-semibold leading-5 text-[#101828]">
                                {isISend
                                  ? formatSettlementMemberName(transfer.toNickname, transfer.toMemberType)
                                  : formatSettlementMemberName(transfer.fromNickname, transfer.fromMemberType)
                                }
                              </p>
                              <p className="text-[12px] text-[#99a1af]">
                                {transfer.toBankName ? `${transfer.toBankName} ${transfer.toAccountNumber || ""}` : "계좌 미등록"}
                              </p>
                            </div>
                            <p className="shrink-0 text-[15px] font-semibold text-[#55d2c3]">
                              {Math.floor(transfer.amount).toLocaleString()}원
                            </p>
                          </div>
                          <div className="mt-3 flex flex-wrap justify-end gap-2">
                            <button
                              onClick={() => hasReceiverAccount(transfer)
                                ? handleRequestAccountAction({ type: "copy-individual", transfer })
                                : void handleCopyIndividual(transfer)
                              }
                              className="flex items-center gap-1 rounded-md bg-gray-50 px-2.5 py-1.5 text-[11px] font-medium text-[#6a7282] hover:bg-gray-100"
                            >
                              <Copy size={10} />
                              송금 정보 복사
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {otherTransfers.length > 0 && (
                  <div className="pt-2 border-t border-[#f3f4f6]">
                    <p className="text-[12px] font-semibold text-[#99a1af] uppercase tracking-wider mb-3 px-1">멤버 간 송금 ({otherTransfers.length})</p>
                    <div className="space-y-2">
                      {otherTransfers.map((transfer, idx) => (
                        <div key={`other-${idx}`} className="rounded-xl bg-[#f9fafb] px-4 py-3 border border-[#f3f4f6]">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex flex-1 items-center gap-2">
                              <span className="min-w-0 break-keep text-[13px] font-semibold leading-5 text-[#344054]">
                                {formatSettlementMemberName(transfer.fromNickname, transfer.fromMemberType)}
                              </span>
                              <ArrowRight size={12} className="shrink-0 text-[#99a1af]" />
                              <span className="min-w-0 break-keep text-[13px] font-semibold leading-5 text-[#344054]">
                                {formatSettlementMemberName(transfer.toNickname, transfer.toMemberType)}
                              </span>
                            </div>
                            <span className="shrink-0 text-[13px] font-semibold text-[#55d2c3]">{Math.floor(transfer.amount).toLocaleString()}원</span>
                          </div>
                          <div className="mt-3 flex flex-wrap justify-end gap-2">
                            <button
                              onClick={() => hasReceiverAccount(transfer)
                                ? handleRequestAccountAction({ type: "copy-individual", transfer })
                                : void handleCopyIndividual(transfer)
                              }
                              className="flex items-center gap-1 rounded-md bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#6a7282] hover:bg-gray-100"
                            >
                              <Copy size={10} />
                              송금 정보 복사
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {previewData.transfers.length === 0 && (
                  <div className="py-12 text-center">
                    <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-slate-50">
                      <MinusCircle className="text-slate-200" size={32} />
                    </div>
                    <p className="text-[15px] font-semibold text-[#101828]">송금할 내역이 없어요</p>
                    <p className="text-[13px] text-slate-400 mt-1">모든 지출 비율이 완벽하게 일치합니다!</p>
                  </div>
                )}
              </div>

              {/* 복사/공유 버튼 영역 */}
              <div className="mt-4 space-y-4 px-1">
                {hasOutgoingTransfers && (
                  <Button
                    variant="outline"
                    className="w-full h-11 rounded-[12px] text-[13px] font-medium border-[#e5e7eb] text-[#364153]"
                    onClick={() => setSelectionAction({ type: "my-copy" })}
                    leftIcon={<Copy size={14} />}
                  >
                    보낼 정보 복사
                  </Button>
                )}

                <div className="space-y-2 pt-2 border-t border-[#f3f4f6]">
                  <div className="flex flex-col min-[420px]:flex-row gap-3">
                    <Button
                      variant="outline"
                      className="w-full min-[420px]:flex-1 h-[50px] min-[420px]:h-[48px] rounded-[16px] min-[420px]:rounded-[12px] text-[15px] min-[420px]:text-[13px] font-bold min-[420px]:font-medium border-[#e5e7eb] text-[#364153]"
                      onClick={() => setSelectionAction({ type: "all-copy" })}
                      disabled={previewData.transfers.length === 0}
                      leftIcon={<Copy size={15} className="min-[420px]:w-[14px] min-[420px]:h-[14px]" />}
                    >
                      전체 정산 결과 복사
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full min-[420px]:flex-1 h-[50px] min-[420px]:h-[48px] rounded-[16px] min-[420px]:rounded-[12px] text-[15px] min-[420px]:text-[13px] font-bold min-[420px]:font-medium border-[#e5e7eb] text-[#364153]"
                      onClick={() => setSelectionAction({ type: "all-share" })}
                      disabled={previewData.transfers.length === 0}
                      leftIcon={<Share2 size={15} className="min-[420px]:w-[14px] min-[420px]:h-[14px]" />}
                    >
                      전체 정산 결과 공유
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="shrink-0 flex gap-3 bg-[#fafbfc] border-t border-[#f3f4f6] px-6 py-6 sm:px-8 pb-12 sm:pb-8">
              <Button
                variant="outline"
                className="flex-1 h-14 rounded-[16px] text-[15px] font-semibold border-[#e5e7eb] bg-white text-[#4a5565]"
                onClick={() => {
                  setIsPreviewModalOpen(false);
                  setSettlementType(null);
                  setPreviewData(null);
                }}
                disabled={isCompleting}
              >
                닫기
              </Button>
              {isOwner ? (
                <Button
                  className="flex-1 h-14 rounded-[16px] text-[15px] font-semibold bg-[#55d2c3] text-white shadow-lg shadow-[#55d2c3]/20"
                  onClick={() => setShowSettlementWarning(true)}
                  disabled={isCompleting}
                >
                  {isCompleting ? "확정 중..." : "정산 확정하기"}
                </Button>
              ) : (
                <div className="flex-1 flex items-center justify-center bg-gray-50 rounded-[16px] border border-dashed border-gray-200">
                  <p className="text-[13px] font-medium text-gray-400">
                    {user ? "정산 확정은 플랜 오너만 가능합니다." : "로그인 후 정산 확정이 가능합니다."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 토스트 피드백 */}
      {showToast && (
        <div className="fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 animate-in fade-in slide-in-from-bottom-4">
          <div className="rounded-full bg-[#101828]/90 px-6 py-3 text-[14px] font-medium text-white shadow-xl backdrop-blur-sm">
            {toastMessage}
          </div>
        </div>
      )}
      {/* 계좌 정보 포함 확인 다이얼로그 */}
      <ConfirmDialog
        open={accountAction !== null}
        title="계좌정보를 포함할까요?"
        description={"계좌정보가 외부 메신저나 클립보드에 공유될 수 있습니다.\n플랜 멤버가 있는 대화방에만 공유해주세요."}
        confirmLabel={
          accountAction?.type === "share-all-transfers"
            ? "계좌 포함해서 공유"
            : "계좌 포함해서 복사"
        }
        confirmVariant="primary"
        onConfirm={() => void handleConfirmAccountAction()}
        onCancel={() => setAccountAction(null)}
      />

      {/* 복사/공유 방식 선택 다이얼로그 */}
      {selectionAction && (
        <>
          <div
            className="fixed inset-0 z-[70] bg-black/50 transition-opacity duration-200"
            onClick={() => setSelectionAction(null)}
            aria-hidden="true"
          />
          <div className="fixed left-1/2 top-1/2 z-[71] w-[calc(100%-48px)] max-w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white p-6 shadow-xl animate-in zoom-in-95 duration-200">
            <h3 className="mb-2 text-center text-[17px] font-bold text-[#101828]">
              {selectionAction.type === "my-copy" ? "보낼 정보 복사" :
                selectionAction.type === "all-copy" ? "전체 정산 결과 복사" : "전체 정산 결과 공유"}
            </h3>
            <p className="mb-6 text-center text-[13px] text-[#6a7282]">
              {selectionAction.type === "all-share" ? "공유할" : "복사할"} 형식을 선택해주세요.
            </p>
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="w-full h-12 rounded-[14px] bg-[#f3f4f6] border-none text-[#364153] hover:bg-[#e5e7eb] font-semibold"
                onClick={() => {
                  // my-copy는 previewData 의존을 줄이고 myMemberId/hasOutgoingTransfers 우선 검증
                  if (selectionAction.type === "my-copy") {
                    if (myMemberId === null) {
                      setSelectionAction(null);
                      triggerToast("내 송금 정보를 확인 중입니다. 잠시 후 다시 시도해주세요.");
                      return;
                    }
                    if (!hasOutgoingTransfers) {
                      setSelectionAction(null);
                      triggerToast("보낼 송금 정보가 없습니다.");
                      return;
                    }
                    void handleCopyMyTransfers(myTransfers);
                    setSelectionAction(null);
                    return;
                  }

                  // all-copy / all-share 경로는 previewData 필수
                  if (!previewData) {
                    setSelectionAction(null);
                    triggerToast("정산 정보를 찾을 수 없습니다. 다시 시도해주세요.");
                    return;
                  }

                  if (selectionAction.type === "all-copy") {
                    void handleCopyAllTransfers(previewData.transfers);
                  } else if (selectionAction.type === "all-share") {
                    void handleShareAllTransfers(previewData.transfers);
                  }
                  setSelectionAction(null);
                }}
              >
                금액만 {selectionAction.type === "all-share" ? "공유" : "복사"}
              </Button>
              <Button
                className="w-full h-12 rounded-[14px] bg-[#55d2c3] text-white font-semibold"
                onClick={() => {
                  // my-copy는 previewData 의존을 줄이고 myMemberId/hasOutgoingTransfers 우선 검증
                  if (selectionAction.type === "my-copy") {
                    if (myMemberId === null) {
                      setSelectionAction(null);
                      triggerToast("내 송금 정보를 확인 중입니다. 잠시 후 다시 시도해주세요.");
                      return;
                    }
                    if (!hasOutgoingTransfers) {
                      setSelectionAction(null);
                      triggerToast("보낼 송금 정보가 없습니다.");
                      return;
                    }
                    handleRequestAccountAction({ type: "copy-my-transfers" });
                    setSelectionAction(null);
                    return;
                  }

                  // all-copy / all-share 경로는 previewData 필수
                  if (!previewData) {
                    setSelectionAction(null);
                    triggerToast("정산 정보를 찾을 수 없습니다. 다시 시도해주세요.");
                    return;
                  }

                  if (selectionAction.type === "all-copy") {
                    handleRequestAccountAction({ type: "copy-all-transfers" });
                  } else if (selectionAction.type === "all-share") {
                    handleRequestAccountAction({ type: "share-all-transfers" });
                  }
                  setSelectionAction(null);
                }}
              >
                계좌 포함 {selectionAction.type === "all-share" ? "공유" : "복사"}
              </Button>
            </div>
          </div>
        </>
      )}
      {/* 정산 확정 전 경고 다이얼로그 */}
      <ConfirmDialog
        open={showSettlementWarning}
        title="정말 확정하시겠습니까?"
        description="정산을 확정하면 선택한 지출이 정산 완료 상태로 변경됩니다. 송금 내역은 정산 이력에서 다시 확인할 수 있습니다. 계속 진행하시겠습니까?"
        confirmLabel="확정하기"
        cancelLabel="취소"
        confirmVariant="primary"
        onConfirm={() => {
          setShowSettlementWarning(false);
          void handleConfirmSettlement();
        }}
        onCancel={() => setShowSettlementWarning(false)}
      />

      {/* 중간 정산 취소 확인 다이얼로그 */}
      <ConfirmDialog
        open={!!cancelTargetDate}
        title="정산 취소 확인"
        description={`${cancelTargetDate}의 정산 완료를 취소하시겠습니까?\n취소하면 해당 날짜의 지출이 다시 정산 대상에 포함됩니다.`}
        confirmLabel={isCancelling ? "취소 중..." : "정산 취소하기"}
        cancelLabel="닫기"
        onConfirm={() => {
          if (!isCancelling) void handleCancelMidSettlement();
        }}
        onCancel={() => {
          if (!isCancelling) setCancelTargetDate(null);
        }}
        confirmVariant="danger"
      />

      {/* 최종 정산 취소 확인 다이얼로그 */}
      <ConfirmDialog
        open={showFinalCancelConfirm}
        title="최종 정산 취소"
        description={"최종 정산을 취소하시겠습니까?\n\n취소하면 플랜이 다시 진행 중 상태로 복구되고, 모든 지출이 정산 대상에 포함됩니다. 이미 공유된 송금 정보와 이후 정산 결과가 달라질 수 있습니다."}
        confirmLabel={isCancellingFinal ? "취소 중..." : "최종 정산 취소하기"}
        cancelLabel="닫기"
        onConfirm={() => {
          if (!isCancellingFinal) void handleCancelFinalSettlement();
        }}
        onCancel={() => {
          if (!isCancellingFinal) setShowFinalCancelConfirm(false);
        }}
        confirmVariant="danger"
      />

      {/* 정산 이력 상세 모달 */}
      {selectedHistory && historyPreviewData && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-black/60 backdrop-blur-md p-0 sm:p-4">
          <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[32px] bg-white shadow-2xl sm:rounded-[32px]">
            <div className="flex justify-between items-center px-6 py-5 border-b border-[#f3f4f6]">
              <div className="flex flex-col">
                <h3 className="text-[17px] font-bold text-[#101828]">
                  {selectedHistory.settlementTitle} 상세
                </h3>
                <p className="text-[12px] text-[#99a1af]">
                  {new Date(selectedHistory.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setSelectedHistory(null)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X size={20} className="text-[#6a7282]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-8">
              {selectedHistory.isCancelled && (
                <div className="mb-5 rounded-[16px] bg-red-50 border border-red-100 px-4 py-3 flex items-center gap-2">
                  <X size={16} className="text-[#da4346]" />
                  <span className="text-[13px] font-bold text-[#da4346]">이 정산은 취소된 내역입니다.</span>
                </div>
              )}

              <div className="mb-6 grid grid-cols-2 gap-4">
                <div className="rounded-[20px] bg-[#f9fafb] p-4">
                  <p className="text-[11px] text-[#99a1af] uppercase mb-1">총 정산액</p>
                  <p className="text-[18px] font-bold text-[#101828]">{selectedHistory.totalSettledAmount.toLocaleString()}원</p>
                </div>
                <div className="rounded-[20px] bg-[#f9fafb] p-4">
                  <p className="text-[11px] text-[#99a1af] uppercase mb-1">당시 예산</p>
                  <p className="text-[18px] font-bold text-[#101828]">{selectedHistory.budgetAmountAtTime.toLocaleString()}원</p>
                </div>
              </div>

              <div className="space-y-6">
                {/* 내가 보낼 돈 (이력) */}
                {historyMyTransfers.length > 0 && (
                  <section>
                    <div className="flex items-center justify-between mb-3 px-1">
                      <h4 className="text-[14px] font-bold text-[#101828]">내가 보낼 돈</h4>
                      <button
                        onClick={() => void handleCopyMyTransfers(historyMyTransfers)}
                        className="flex items-center gap-1 text-[12px] font-bold text-[#55d2c3]"
                      >
                        <Copy size={12} />
                        복사하기
                      </button>
                    </div>
                    <div className="space-y-3">
                      {historyMyTransfers.map((transfer, idx) => (
                        <div key={idx} className="flex items-center justify-between rounded-[20px] border border-[#f3f4f6] p-4">
                          <div className="flex items-center gap-3">
                            <div className="size-10 rounded-full bg-gray-100 flex items-center justify-center text-[14px] font-bold">
                              {transfer.toNickname.charAt(0)}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[14px] font-bold text-[#101828]">{transfer.toNickname}</span>
                              <span className="text-[12px] text-[#99a1af]">
                                {transfer.toBankName 
                                  ? `${transfer.toBankName} ${transfer.toAccountNumber || ""}` 
                                  : "계좌 미등록"
                                }
                              </span>
                            </div>
                          </div>
                          <span className="text-[15px] font-bold text-[#da4346]">
                            {transfer.amount.toLocaleString()}원
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 전체 송금 내역 (이력) */}
                <section>
                  <div className="flex items-center justify-between mb-3 px-1">
                    <h4 className="text-[14px] font-bold text-[#101828]">전체 송금 내역</h4>
                    <button
                      onClick={() => void handleShareAllTransfers(historyPreviewData.transfers)}
                      className="flex items-center gap-1 text-[12px] font-bold text-[#55d2c3]"
                    >
                      <Share2 size={12} />
                      공유하기
                    </button>
                  </div>
                  <div className="space-y-3">
                    {historyPreviewData.transfers.map((transfer, idx) => (
                      <div key={idx} className="flex items-center gap-3 rounded-[20px] bg-[#f9fafb] p-4">
                        <span className="text-[13px] font-bold text-[#101828] w-16 truncate text-right">{transfer.fromNickname}</span>
                        <ArrowRight size={14} className="text-[#99a1af] shrink-0" />
                        <span className="text-[13px] font-bold text-[#101828] w-16 truncate">{transfer.toNickname}</span>
                        <span className="flex-1 text-right text-[14px] font-bold text-[#101828]">
                          {transfer.amount.toLocaleString()}원
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>

            <div className="p-6 sm:p-8 border-t border-[#f3f4f6]">
              <Button
                onClick={() => setSelectedHistory(null)}
                className="w-full h-14 rounded-[20px] bg-[#f3f4f6] text-[#101828] font-bold hover:bg-gray-200"
              >
                닫기
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
