"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/Button";
import { Check, CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { 
  expenseApi, 
  ExpenseSettlementDateSummary, 
  ExpenseSettlementPreviewResponse,
  ExpenseSettlementTransfer
} from "@/api/expenseapi";
import { useAuthStore } from "@/stores/auth.store";
import { cn } from "@/lib/utils/cn";
import { Wallet, ArrowDownLeft, ArrowUpRight, MinusCircle, User } from "lucide-react";

export function SettlementView() {
  const router = useRouter();
  const params = useParams();
  const planId = Number(params.planId);

  const [summaries, setSummaries] = useState<ExpenseSettlementDateSummary[]>([]);
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  
  // 정산 모달 상태
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState<ExpenseSettlementPreviewResponse | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const data = await expenseApi.getSettlementDateSummaries(planId);
      setSummaries(data);
      
      // 초기에는 미정산된 날짜들을 모두 자동 선택해 줍니다.
      const initialSelected = new Set(
        data.filter(d => !d.completed && d.unsettledAmount > 0).map(d => d.expenseDate)
      );
      setSelectedDates(initialSelected);
    } catch (error) {
      console.error("정산 내역을 불러오는데 실패했습니다.", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (planId) {
      fetchData();
    }
  }, [planId]);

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

  // 목록 분리 (상단: 정산 필요(Case A, C) / 하단: 완전 정산 완료(Case B))
  const priorityList = summaries.filter(s => !s.completed);
  const completedList = summaries.filter(s => s.completed);

  const toggleSelectDate = (date: string) => {
    const newSet = new Set(selectedDates);
    if (newSet.has(date)) {
      newSet.delete(date);
    } else {
      newSet.add(date);
    }
    setSelectedDates(newSet);
  };

  const handleCalculate = async () => {
    if (selectedDates.size === 0) return;
    try {
      setIsCalculating(true);
      const datesArray = Array.from(selectedDates);
      const data = await expenseApi.calculateSettlement(planId, datesArray);
      setPreviewData(data);
      setIsPreviewModalOpen(true);
    } catch (error) {
      console.error("정산 계산 실패", error);
      alert("정산 계산에 실패했습니다.");
    } finally {
      setIsCalculating(false);
    }
  };

  const handleComplete = async () => {
    if (selectedDates.size === 0) return;
    try {
      setIsCompleting(true);
      const datesArray = Array.from(selectedDates);
      await expenseApi.completeSettlement(planId, datesArray);
      
      // 완료 후 리스트 새로고침
      await fetchData();
      setIsPreviewModalOpen(false);
      setPreviewData(null);
      alert("정산이 완료되었습니다!");
    } catch (error) {
      console.error("정산 완료 실패", error);
      alert("정산 완료 처리에 실패했습니다.");
    } finally {
      setIsCompleting(false);
    }
  };

  if (isLoading) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <DetailHeader title="정산하기" onBack={() => router.back()} />
        <div className="flex h-full items-center justify-center">
          <p className="text-gray-500">정산 내역을 불러오는 중...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader title="정산하기" onBack={() => router.back()} />
      
      <main className="flex-1 overflow-y-auto pb-24">
        {/* 총 미정산 금액 헤더 - 프리미엄 스타일 */}
        <div className="relative overflow-hidden bg-white px-6 py-8 shadow-sm mb-6 border-b border-[#f3f4f6]">
          <div className="relative z-10">
            <p className="text-[13px] text-[#6a7282] font-semibold uppercase tracking-wider mb-2">총 미정산 누적 금액</p>
            <div className="flex items-baseline gap-2">
              <span className="text-[42px] font-black text-[#101828] leading-none tracking-tight">
                {totalUnsettledAmount.toLocaleString()}
              </span>
              <span className="text-[20px] font-bold text-[#101828]">원</span>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <div className="flex -space-x-2 overflow-hidden">
                {/* 시각적 요소를 위해 아바타 플레이스홀더 느낌 */}
                <div className="inline-block size-6 rounded-full border-2 border-white bg-slate-100 ring-2 ring-slate-50" />
                <div className="inline-block size-6 rounded-full border-2 border-white bg-slate-200 ring-2 ring-slate-50" />
                <div className="inline-block size-6 rounded-full border-2 border-white bg-slate-300 ring-2 ring-slate-50" />
              </div>
              <span className="text-[12px] font-medium text-[#99a1af]">멤버들과 정산할 금액이 쌓였어요</span>
            </div>
          </div>
          {/* 배경 장식 */}
          <div className="absolute -right-10 -top-10 size-40 rounded-full bg-primary/5 blur-3xl" />
        </div>

        <div className="px-4 pb-4 space-y-6">
          
          {/* 미정산 (Case A) 및 추가 지출 발생 (Case C) 리스트 */}
          {priorityList.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-gray-700 mb-3 ml-1">정산이 필요해요</h2>
              <div className="flex flex-col gap-3">
                {priorityList.map(summary => {
                  const isSelected = selectedDates.has(summary.expenseDate);
                  // Case C: 이전에 정산했는데 새로 추가된 항목이 있는 경우
                  const isModified = summary.settledAmount > 0 && summary.unsettledAmount > 0;

                  return (
                    <div 
                      key={summary.expenseDate}
                      onClick={() => toggleSelectDate(summary.expenseDate)}
                      className={`relative overflow-hidden rounded-2xl border p-4 transition-all cursor-pointer ${
                        isSelected ? "border-primary bg-primary/5" : "border-gray-200 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex flex-col gap-1">
                          <span className="font-semibold text-gray-900">
                            {summary.expenseDate}
                          </span>
                          
                          {/* 금액 표시부 */}
                          {isModified ? (
                            // Case C: 기존 정산 완료 금액 + 추가 금액 표시
                            <div className="flex flex-col mt-1">
                              <span className="text-sm text-gray-400 line-through">
                                정산 완료: {summary.settledAmount.toLocaleString()}원
                              </span>
                              <span className="text-lg font-bold text-primary mt-0.5">
                                + 추가분: {summary.unsettledAmount.toLocaleString()}원
                              </span>
                            </div>
                          ) : (
                            // Case A: 완전 미정산
                            <span className="text-lg font-bold text-gray-900 mt-1">
                              {summary.unsettledAmount.toLocaleString()}원
                            </span>
                          )}
                        </div>

                        {/* 체크박스 */}
                        <div className="shrink-0 pt-1">
                          {isSelected ? (
                            <CheckCircle2 className="size-6 text-primary" fill="currentColor" />
                          ) : (
                            <Circle className="size-6 text-gray-300" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 완료된 정산 리스트 (Case B) */}
          {completedList.length > 0 && (
            <section className="opacity-60">
              <h2 className="text-sm font-semibold text-gray-500 mb-3 ml-1">정산 완료</h2>
              <div className="flex flex-col gap-3">
                {completedList.map(summary => (
                  <div 
                    key={summary.expenseDate}
                    className="flex items-center justify-between rounded-2xl border border-gray-100 bg-gray-50 p-4"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="font-medium text-gray-500">
                        {summary.expenseDate}
                      </span>
                      <span className="text-lg font-bold text-gray-400">
                        {summary.settledAmount.toLocaleString()}원
                      </span>
                    </div>
                    <Check className="size-5 text-gray-400" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {summaries.length === 0 && (
            <div className="py-12 text-center text-gray-500">
              아직 지출 내역이 없습니다.
            </div>
          )}

        </div>
      </main>

      {/* 하단 정산 플로팅 버튼 영역 */}
      {selectedDates.size > 0 && (
        <div className="fixed bottom-0 left-1/2 w-full max-w-[var(--app-max-width)] -translate-x-1/2 bg-white border-t border-gray-100 p-4 shadow-[0_-4px_12px_rgba(0,0,0,0.05)] z-10 pb-8">
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-sm font-medium text-gray-600">선택된 금액</span>
            <span className="text-lg font-bold text-primary">
              {selectedUnsettledAmount.toLocaleString()}원
            </span>
          </div>
          <Button 
            className="w-full text-base h-14 rounded-xl font-bold"
            onClick={handleCalculate}
            disabled={isCalculating}
          >
            {isCalculating ? "계산 중..." : "정산하기"}
          </Button>
        </div>
      )}

      {/* 정산 모달 (Preview) - 프리미엄 리뉴얼 */}
      {isPreviewModalOpen && previewData && (() => {
        const { user } = useAuthStore();
        const mySummary = previewData.memberSummaries.find(m => m.memberName === user?.username);
        
        // 내 관련 송금 내역 필터링
        const myTransfers = previewData.transfers.filter(
          t => (mySummary && (t.senderId === mySummary.memberId || t.receiverId === mySummary.memberId))
        );
        
        // 타인 간 송금 내역
        const otherTransfers = previewData.transfers.filter(
          t => !(mySummary && (t.senderId === mySummary.memberId || t.receiverId === mySummary.memberId))
        );

        return (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-black/60 backdrop-blur-md p-0 sm:p-4 transition-all duration-300">
            <div className="w-full max-w-md overflow-hidden rounded-t-[32px] sm:rounded-[32px] bg-white shadow-2xl animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-4 duration-500">
              {/* 모달 핸들 (모바일용) */}
              <div className="flex justify-center pt-3 pb-1 sm:hidden">
                <div className="h-1.5 w-12 rounded-full bg-slate-200" />
              </div>

              <div className="px-6 py-6 sm:px-8">
                <header className="mb-8 text-center">
                  <h3 className="text-[22px] font-black text-[#101828] mb-1">정산 미리보기</h3>
                  <p className="text-[14px] font-medium text-[#6a7282]">송금 내역을 확인하고 정산을 완료하세요</p>
                </header>

                {/* 1. 나의 정산 요약 섹션 */}
                {mySummary ? (
                  <div className="mb-8 space-y-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="size-2 rounded-full bg-primary" />
                      <h4 className="text-[15px] font-bold text-[#101828]">나의 정산 현황</h4>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-2xl bg-slate-50 p-3 text-center border border-slate-100">
                        <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">내가 쓴 돈</p>
                        <p className="text-[14px] font-black text-[#101828]">{mySummary.paidAmount.toLocaleString()}</p>
                      </div>
                      <div className="rounded-2xl bg-slate-50 p-3 text-center border border-slate-100">
                        <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">내 몫</p>
                        <p className="text-[14px] font-black text-[#101828]">{mySummary.shareAmount.toLocaleString()}</p>
                      </div>
                      <div className={cn(
                        "rounded-2xl p-3 text-center border ring-2 ring-inset transition-all",
                        mySummary.balanceAmount > 0 
                          ? "bg-green-50 border-green-100 ring-green-500/10 text-green-700" 
                          : mySummary.balanceAmount < 0 
                            ? "bg-orange-50 border-orange-100 ring-orange-500/10 text-orange-700"
                            : "bg-slate-50 border-slate-100 ring-slate-100 text-slate-500"
                      )}>
                        <p className="text-[11px] font-bold uppercase mb-1">
                          {mySummary.balanceAmount > 0 ? "받을 돈" : "보낼 돈"}
                        </p>
                        <p className="text-[14px] font-black">{Math.abs(mySummary.balanceAmount).toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mb-8 rounded-2xl bg-slate-50 p-4 border border-dashed border-slate-200 text-center">
                    <p className="text-[13px] font-medium text-slate-500">내 지출 내역이 포함되지 않았습니다.</p>
                  </div>
                )}

                {/* 2. 상세 송금 내역 */}
                <div className="max-h-[320px] overflow-y-auto pr-1 space-y-4 custom-scrollbar">
                  {/* 내 관련 내역 강조 */}
                  {myTransfers.length > 0 && (
                    <div className="space-y-3">
                      {myTransfers.map((transfer, idx) => {
                        const isISend = transfer.senderId === mySummary?.memberId;
                        const partner = previewData.memberSummaries.find(
                          m => m.memberId === (isISend ? transfer.receiverId : transfer.senderId)
                        );
                        return (
                          <div key={`my-${idx}`} className={cn(
                            "group relative flex items-center justify-between rounded-2xl p-4 border transition-all hover:shadow-md",
                            isISend ? "bg-orange-50/50 border-orange-100" : "bg-green-50/50 border-green-100"
                          )}>
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                "flex size-10 items-center justify-center rounded-full shadow-sm",
                                isISend ? "bg-orange-500 text-white" : "bg-green-500 text-white"
                              )}>
                                {isISend ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
                              </div>
                              <div>
                                <p className="text-[12px] font-bold text-slate-400 uppercase tracking-tight">
                                  {isISend ? "내가 보내기" : "나에게 보내기"}
                                </p>
                                <p className="text-[15px] font-black text-[#101828]">
                                  {isISend ? partner?.memberName : partner?.memberName}
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className={cn(
                                "text-[18px] font-black",
                                isISend ? "text-orange-600" : "text-green-600"
                              )}>
                                {isISend ? "-" : "+"}{transfer.amount.toLocaleString()}원
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* 타인 간 내역 요약 */}
                  {otherTransfers.length > 0 && (
                    <div className="pt-2 border-t border-slate-100">
                      <button className="flex w-full items-center justify-between py-2 px-1">
                        <span className="text-[13px] font-bold text-slate-400 uppercase tracking-wider">멤버 간 송금 ({otherTransfers.length})</span>
                      </button>
                      <div className="space-y-2 mt-2">
                        {otherTransfers.map((transfer, idx) => {
                          const sender = previewData.memberSummaries.find(m => m.memberId === transfer.senderId);
                          const receiver = previewData.memberSummaries.find(m => m.memberId === transfer.receiverId);
                          return (
                            <div key={`other-${idx}`} className="flex items-center justify-between rounded-xl bg-slate-50/50 px-4 py-3 border border-slate-100/50">
                              <div className="flex items-center gap-3">
                                <span className="text-[14px] font-bold text-[#344054]">{sender?.memberName}</span>
                                <ArrowRight size={12} className="text-slate-300" />
                                <span className="text-[14px] font-bold text-[#344054]">{receiver?.memberName}</span>
                              </div>
                              <span className="text-[14px] font-black text-slate-600">{transfer.amount.toLocaleString()}원</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {previewData.transfers.length === 0 && (
                    <div className="py-12 text-center">
                      <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-slate-50">
                        <MinusCircle className="text-slate-200" size={32} />
                      </div>
                      <p className="text-[15px] font-bold text-[#101828]">송금할 내역이 없어요</p>
                      <p className="text-[13px] text-slate-400 mt-1">모든 지출 비율이 완벽하게 일치합니다!</p>
                    </div>
                  )}
                </div>
              </div>

              {/* 하단 액션 버튼 */}
              <div className="flex flex-col gap-3 bg-[#fafbfc] border-t border-[#f3f4f6] px-6 py-6 sm:px-8 pb-10 sm:pb-8">
                <div className="flex gap-3">
                  <Button 
                    variant="outline" 
                    className="flex-1 h-13 rounded-2xl text-[15px] font-bold border-[#e5e7eb] bg-white hover:bg-slate-50 transition-all"
                    onClick={() => setIsPreviewModalOpen(false)}
                    disabled={isCompleting}
                  >
                    나중에 하기
                  </Button>
                  <Button 
                    className="flex-[2] h-13 rounded-2xl text-[15px] font-bold bg-primary shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                    onClick={handleComplete}
                    disabled={isCompleting}
                  >
                    {isCompleting ? "정산 완료 중..." : "확인 및 정산 완료"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

    </AppShell>
  );
}
