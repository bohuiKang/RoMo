"use client";

import { useState } from "react";
import { Menu, Plus, UserRoundPlus, DollarSign, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/Button";
import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { PlanStatsTab, type CategoryStat, type MemberStatItem } from "@/components/plan/PlanStatsTab";
import { MemberAddSheet } from "@/components/plan/MemberAddSheet";
import { cn } from "@/lib/utils/cn";

// ─── 타입 ────────────────────────────────────────────────────────────────────
// API 연동 시 서버 응답 스키마에 맞춰 타입을 교체하거나 확장

type Member = {
  id: string;
  name: string;       // 이니셜 (아바타 표시용)
  fullName?: string;  // 전체 이름 (멤버 리스트 표시용)
  /** 아바타 배경/글씨 색상 테마. Avatar 컴포넌트의 variantClassName 팔레트와 연동됩니다. */
  variant?: AvatarVariant;
};

type ExpenseItem = {
  id: string;
  title: string;
  amount: string;
  payer: Member;        // 실제 결제를 한 멤버
  participants: Member[]; // 비용을 나눌 참여 멤버 목록
};

type ExpenseGroup = {
  date: string;         // 날짜별로 묶인 그룹 레이블
  items: ExpenseItem[];
};

// ─── 목 데이터 ────────────────────────────────────────────────────────────────
// API 연동 시에는 아래 목데이터 지우고 서버 데이터 채워넣어야 함

const MEMBERS: Member[] = [
  { id: "kim", name: "김", fullName: "김민수", variant: "purple" },
  { id: "park", name: "박", fullName: "박서준", variant: "red" },
  { id: "lee", name: "이", fullName: "이지은", variant: "yellow" },
  { id: "choi", name: "최", fullName: "최유진", variant: "blue" },
];

/** 공금(그룹 공용 예산)으로 결제한 경우의 가상 결제자 멤버 */
const PUBLIC_MEMBER: Member = { id: "public", name: "공", variant: "black" };

// 플랜 기본 정보 — API 연동 시 plan API 응답으로 교체
const PLAN = {
  title: "제주도 여행",
  // API 연동 시 plan.thumbnail (S3 URL)로 교체
  imageUrl: "",
  publicBudgetUsed: 2_370_000,  // 공금 사용액 (원)
  publicBudget: 3_000_000,  // 공금 총 예산 (원)
  personalBudgetUsed: 237_000, // 개인 지출액 (원)
  personalBudget: 2_000_000, // 개인 예산 (원)
};

const CATEGORY_STATS: CategoryStat[] = [
  { label: "식비", percent: 52.1, color: "#000000" },
  { label: "숙박", percent: 22.8, color: "#92bfff" },
  { label: "교통", percent: 13.9, color: "#94e9b8" },
  { label: "관광", percent: 11.2, color: "#aec7ed" },
];

// API 연동 시 서버에서 받아온 멤버별 지출 데이터로 교체
const MEMBER_STATS: MemberStatItem[] = [
  { id: "kim", name: "김", fullName: "김민수", variant: "purple", amount: 152000, percent: 34.6 },
  { id: "park", name: "박", fullName: "박서준", variant: "red", amount: 145000, percent: 33.0 },
  { id: "lee", name: "이", fullName: "이지은", variant: "yellow", amount: 98000, percent: 22.3 },
  { id: "choi", name: "최", fullName: "최유진", variant: "blue", amount: 44000, percent: 10.0 },
];

const EXPENSE_GROUPS: ExpenseGroup[] = [
  {
    date: "4월 11일 (토)",
    items: [
      {
        id: "gs25",
        title: "GS25",
        amount: "32,000원",
        payer: MEMBERS[1], // 박
        participants: [MEMBERS[1], MEMBERS[3]], // 박, 최
      },
    ],
  },
  {
    date: "4월 10일 (금)",
    items: [
      {
        id: "rentcar",
        title: "제주공항 렌트카",
        amount: "120,000원",
        payer: MEMBERS[1], // 박
        participants: [MEMBERS[1], MEMBERS[3]], // 박, 최
      },
      {
        id: "pork",
        title: "흑돼지 맛집",
        amount: "85,000원",
        payer: PUBLIC_MEMBER,
        participants: [MEMBERS[1], MEMBERS[3]], // 박, 최
      },
    ],
  },
];

// ─── 서브 컴포넌트 ────────────────────────────────────────────────────────────

function ExpenseCard({ item }: { item: ExpenseItem }) {
  return (
    <Card className="flex flex-col gap-3 rounded-[16px] border-none shadow-none px-5 py-5 max-w-full">
      {/* 지출명 + 금액 */}
      <div className="flex items-start justify-between">
        <span className="text-[18px] font-semibold leading-7 text-[#101828]">
          {item.title}
        </span>
        <span className="text-[20px] font-bold leading-7 text-[#101828]">
          {item.amount}
        </span>
      </div>

      {/* 결제자 + 참여자 */}
      <div className="flex items-center justify-between border-t border-[#f3f4f6] pt-3">
        <div className="flex items-center gap-2">
          <span className="text-[14px] leading-5 text-[#6a7282]">결제자</span>
          <Avatar
            name={item.payer.name}
            variant={item.payer.variant}
            className="size-[30px] border border-white text-xs"
          />
        </div>

        {/* 참가자 아바타 스택: 각 멤버의 고유 색상을 살리기 위해 렌더를 별도 구성하거나 overriding 사용 */}
        <div className="flex items-center">
          {item.participants.map((m, i) => (
            <Avatar
              key={m.id}
              name={m.name}
              variant={m.variant}
              className={cn("size-[30px] border border-white text-[11px]", i > 0 && "-ml-[6px]")}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}

/** 하단 탭 종류: 지출 이력 | 통계/요약 */
type TabType = "expense" | "stats";

// ─── 메인 뷰 ─────────────────────────────────────────────────────────────────

export function PlanDetailView() {
  const [activeTab, setActiveTab] = useState<TabType>("expense");
  const [memberSheetOpen, setMemberSheetOpen] = useState(false);

  return (
    <>
      <AppShell className="bg-[#f9fafb]">
        {/* 상단 서브 헤더 */}
        <DetailHeader
          title={PLAN.title}
          right={
            <button type="button" aria-label="메뉴" className="flex items-center">
              <Menu className="size-[25px]" strokeWidth={2} />
            </button>
          }
        />

        {/* 스크롤 가능한 본문 */}
        <main className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 pb-6 pt-2">

          {/* 여행 대표 이미지 — API 연동 시 src를 plan.thumbnail로 교체 */}
          {PLAN.imageUrl && (
            <div className="overflow-hidden rounded-[24px] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-4px_rgba(0,0,0,0.1)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={PLAN.imageUrl}
                alt={PLAN.title}
                className="h-[160px] w-full object-cover"
              />
            </div>
          )}

          {/* 공금 */}
          <div className="flex flex-col gap-1.5">
            <p className="text-[14px] leading-5 text-[#6a7282]">공금</p>
            <p className="text-[0px] font-bold leading-none text-[#101828]">
              <span className="text-[36px] leading-10">{PLAN.publicBudgetUsed.toLocaleString()}</span>
              <span className="text-[16px] font-semibold leading-10 text-[#6a7282]">
                /{PLAN.publicBudget.toLocaleString()}
              </span>
            </p>
          </div>

          {/* 개인 지출 */}
          <div className="flex flex-col gap-1.5">
            <p className="text-[14px] leading-5 text-[#6a7282]">개인 지출</p>
            <p className="text-[0px] font-bold leading-none text-[#101828]">
              <span className="text-[36px] leading-10">{PLAN.personalBudgetUsed.toLocaleString()}</span>
              <span className="text-[16px] font-semibold leading-10 text-[#6a7282]">
                /{PLAN.personalBudget.toLocaleString()}
              </span>
            </p>
          </div>

          {/* 멤버 */}
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold leading-5 text-[#364153]">멤버</span>
            <div className="flex items-center gap-1">
              {/* 멤버 아바타 스택 */}
              <div className="flex items-center pr-2">
                {MEMBERS.map((m, i) => (
                  <Avatar
                    key={m.id}
                    name={m.name}
                    variant={m.variant}
                    className={cn("size-10 border-2 border-background text-[16px]", i > 0 && "-ml-2")}
                  />
                ))}
              </div>
              {/* 멤버 추가 버튼 */}
              <button
                type="button"
                aria-label="멤버 관리"
                onClick={() => setMemberSheetOpen(true)}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-background bg-[#e5e7eb] transition hover:bg-[#d1d5db] cursor-pointer"
              >
                <UserRoundPlus className="size-5 text-[#6a7282]" strokeWidth={1.8} />
              </button>
            </div>
          </div>

          {/* 기록 추가 버튼 */}
          <Button
            fullWidth
            className="h-14 rounded-[16px] bg-[#55d2c3] text-[16px] font-medium text-white shadow-[0px_1px_3px_0px_rgba(0,0,0,0.1),0px_1px_2px_0px_rgba(0,0,0,0.1)] hover:brightness-95"
            leftIcon={<Plus className="size-4" strokeWidth={2.5} />}
          >
            기록 추가
          </Button>

          {/* 탭 */}
          <div className="flex flex-col gap-6">
            <div className="flex items-center rounded-[16px] bg-[#f3f4f6] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("expense")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-transparent py-1.5 text-[14px] font-medium leading-5 transition",
                  activeTab === "expense"
                    ? "border-black/5 bg-white text-[#0a0a0a] shadow-sm"
                    : "text-[#6a7282]",
                )}
              >
                <DollarSign className="size-3.5" strokeWidth={2} />
                지출 이력
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("stats")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-transparent py-1.5 text-[14px] font-medium leading-5 transition",
                  activeTab === "stats"
                    ? "border-black/5 bg-white text-[#0a0a0a] shadow-sm"
                    : "text-[#6a7282]",
                )}
              >
                <TrendingUp className="size-3.5" strokeWidth={2} />
                통계/요약
              </button>
            </div>

            {/* 탭 콘텐츠 */}
            {activeTab === "expense" ? (
              <div className="flex flex-col gap-3">
                {EXPENSE_GROUPS.map((group) => (
                  <div key={group.date} className="flex flex-col gap-3">
                    <p className="text-[14px] leading-5 text-[#6a7282]">{group.date}</p>
                    <div className="flex flex-col gap-3">
                      {group.items.map((item) => (
                        <ExpenseCard key={item.id} item={item} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <PlanStatsTab categoryStats={CATEGORY_STATS} memberStats={MEMBER_STATS} />
            )}
          </div>
        </main>

      </AppShell>

      {/* 멤버 추가 바텀 시트 */}
      <MemberAddSheet
        open={memberSheetOpen}
        onClose={() => setMemberSheetOpen(false)}
        initialMembers={MEMBERS.map((m) => ({
          id: m.id,
          name: m.name,
          fullName: m.fullName ?? m.name,
          variant: m.variant ?? "default",
        }))}
        // ── API 연동 시 아래 콜백 교체 ─────────────────────────────────────────
        // onAdd: 멤버를 서버에 등록하고 응답의 실제 id로 로컬 state를 갱신합니다.
        //   예) async (name) => { await api.post(`/plans/${planId}/members`, { name }); }
        onAdd={async (memberName) => {
          // TODO: await api.post(`/plans/${planId}/members`, { name: memberName });
          console.log("[멤버 추가]", memberName);
        }}
        // onRemove: 서버에서 해당 멤버를 삭제합니다.
        //   예) async (id) => { await api.delete(`/plans/${planId}/members/${id}`); }
        onRemove={async (memberId) => {
          // TODO: await api.delete(`/plans/${planId}/members/${memberId}`);
          console.log("[멤버 삭제]", memberId);
        }}
        // onEdit: 서버의 멤버 이름을 수정합니다.
        //   예) async (id, name) => { await api.patch(`/plans/${planId}/members/${id}`, { name }); }
        onEdit={async (memberId, newName) => {
          // TODO: await api.patch(`/plans/${planId}/members/${memberId}`, { name: newName });
          console.log("[멤버 수정]", memberId, "→", newName);
        }}
      />
    </>
  );
}
