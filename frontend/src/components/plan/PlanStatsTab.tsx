"use client";

import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { SHARED_BUDGET_MEMBER_ID } from "@/types/expense";

/**
 * MemberStatItem.id는 string 타입입니다.
 * buildMemberStats에서 String(memberId) 변환으로 저장되므로
 * 공금(-1)은 "-1" 문자열로 저장됩니다. 비교 시 혼동을 막기 위해
 * 숫자 상수에서 파생한 문자열 상수를 사용합니다.
 */
const SHARED_BUDGET_STAT_ID = String(SHARED_BUDGET_MEMBER_ID);

// ─── 타입 ─────────────────────────────────────────────────────────────────────
// API 연동 시 서버 응답 스키마에 맞춰 교체

export type CategoryStat = {
  label: string;
  percent: number;
  color: string;
};

export type MemberStatItem = {
  id: string;
  name: string;        // 이니셜
  fullName?: string;
  variant?: AvatarVariant; // Avatar.tsx의 타입과 동일하게 유지
  amount: number;      // 원 단위
  percent: number;
};

// ─── 도넛 차트 ────────────────────────────────────────────────────────────────

/**
 * 카테고리별 지출을 SVG 도넛 차트로 표시합니다.
 * 각 세그먼트 사이에 2px 간격을 둬 구분감을 줍니다.
 */
function DonutChart({ stats }: { stats: CategoryStat[] }) {
  const r = 70;
  const cx = 92;
  const cy = 92;
  const strokeW = 30;
  const circumference = 2 * Math.PI * r;
  const gapDeg = 2; // 세그먼트 간 간격(도)
  const gapLen = (gapDeg / 360) * circumference;

  const segments = stats.reduce<
    Array<CategoryStat & { dash: number; offset: number }>
  >((acc, s, index) => {
    const raw = (s.percent / 100) * circumference;
    const dash = Math.max(raw - gapLen, 0);
    const offset = stats
      .slice(0, index)
      .reduce((sum, item) => sum + (item.percent / 100) * circumference, 0);

    return [...acc, { ...s, dash, offset }];
  }, []);

  return (
    // 각 circle에 rotate transform을 직접 적용해 음수 strokeDashoffset를 피합니다.
    // strokeDashoffset = circumference - offset 방식은 React SVG prop에서 안전한 양수 범위를 보장합니다.
    <svg viewBox="0 0 184 184" className="size-[184px]">
      {/* 배경 트랙 */}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f3f4f6" strokeWidth={strokeW} />
      {segments.map((seg) => (
        <circle
          key={seg.label}
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={seg.color}
          strokeWidth={strokeW}
          strokeLinecap="butt"
          strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
          strokeDashoffset={circumference - seg.offset}
          transform={`rotate(-90, ${cx}, ${cy})`}
        />
      ))}
    </svg>
  );
}

// ─── 바 차트 ──────────────────────────────────────────────────────────────────

/** Figma 시안과 동일한 색상 순서 */
const BAR_COLORS = ["#a0bce8", "#6be6d3", "#000000", "#7dbbff"];
const CHART_H = 150; // 막대 최대 높이(px)
const Y_STEP_COUNT = 4; // Y축 눈금 개수 (0 포함)

/**
 * 최댓값을 기준으로 Y축 레이블을 자동 계산합니다.
 * 예) maxAmt=152000 → ["200K", "150K", "100K", "0"] 형태로 반환
 */
function buildYLabels(maxAmt: number): string[] {
  // 눈금 간격을 '보기 좋은 숫자'로 올림
  const rawStep = maxAmt / (Y_STEP_COUNT - 1);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = Math.ceil(rawStep / magnitude) * magnitude;

  const labels: string[] = [];
  for (let i = Y_STEP_COUNT - 1; i >= 0; i--) {
    const val = step * i;
    if (val === 0) {
      labels.push("0");
    } else if (val >= 10000) {
      labels.push(`${(val / 10000).toFixed(0)}만`); // 만 단위
    } else if (val >= 1000) {
      labels.push(`${(val / 1000).toFixed(0)}K`);       // K 단위
    } else {
      labels.push(String(val));
    }
  }
  return labels;
}

/**
 * 멤버별 지출을 세로 막대 차트로 표시합니다.
 * Figma 시안처럼 좌측에 Y축 레이블, 하단에 멤버명을 표시합니다.
 */
function MemberBarChart({ stats }: { stats: MemberStatItem[] }) {
  // 빈 배열이면 차트를 렌더링하지 않음
  if (stats.length === 0) {
    return <p className="text-center text-sm text-[rgba(0,0,0,0.4)]">지출 내역이 없습니다.</p>;
  }

  const maxAmt = Math.max(...stats.map((s) => s.amount));
  const yLabels = buildYLabels(maxAmt); // 실제 데이터 기반 Y축 레이블 자동 계산

  return (
    <div className="flex items-end gap-1">
      {/* Y축 레이블 (데이터 기반 동적 계산) */}
      <div className="flex h-[150px] flex-col justify-between pb-0 pr-1 text-right">
        {yLabels.map((label) => (
          <span key={label} className="text-[11px] leading-4 text-[rgba(0,0,0,0.4)]">
            {label}
          </span>
        ))}
      </div>

      {/* 막대 + 이름 */}
      <div className="flex flex-1 flex-col gap-2">
        {/* 막대 영역 */}
        <div className="flex h-[150px] items-end justify-around">
          {stats.map((s, i) => {
            const h = Math.max(Math.round((s.amount / maxAmt) * CHART_H), 4);
            return (
              <div
                key={s.id}
                style={{ height: h, backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }}
                className="w-7 rounded-t-[8px]"
              />
            );
          })}
        </div>
        {/* 멤버명 */}
        <div className="flex justify-around">
          {stats.map((s) => (
            <span key={s.id} className="w-10 text-center text-[11px] leading-4 text-[rgba(0,0,0,0.4)]">
              {s.fullName ?? s.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────

type PlanStatsTabProps = {
  categoryStats: CategoryStat[];
  memberStats: MemberStatItem[];
  sharedBudgetAmount?: number;
};

/**
 * 플랜 상세 페이지의 통계/요약 탭 컨텐츠입니다.
 * 카테고리별 지출(도넛 차트)과 멤버별 지출(바 차트 + 리스트)을 표시합니다.
 */
export function PlanStatsTab({ categoryStats, memberStats, sharedBudgetAmount = 0 }: PlanStatsTabProps) {
  // MemberStatItem.id는 string이므로 숫자 상수에서 파생한 문자열 상수로 비교합니다.
  const filteredMemberStats = memberStats.filter(s => s.id !== SHARED_BUDGET_STAT_ID);

  return (
    <div className="flex flex-col gap-4">

      {/* 카테고리별 지출 카드 */}
      <Card className="flex flex-col gap-6 rounded-[20px] border-none p-6">
        <p className="text-[20px] font-semibold text-black">카테고리별 지출</p>
        <div className="flex flex-col items-center gap-8">
          {/* 도넛 차트 */}
          <DonutChart stats={categoryStats} />
          {/* 범례 */}
          <div className="flex w-full flex-col gap-4">
            {categoryStats.map((s) => (
              <div key={s.label} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="text-[12px] text-black">{s.label}</span>
                </div>
                <span className="text-[12px] text-black">{s.percent}%</span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 멤버별 지출 카드 */}
      <Card className="flex flex-col gap-6 rounded-[20px] border-none p-6">
        <p className="text-[20px] font-semibold text-black">멤버별 지출</p>

        {/* 바 차트 */}
        <MemberBarChart stats={filteredMemberStats} />

        {/* 멤버 지출 리스트 */}
        <div className="flex flex-col gap-4 pt-2">
          {filteredMemberStats.map((s) => (
            <div key={s.id} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Avatar
                  name={s.name}
                  variant={s.variant}
                  size="md"
                  className="border-2 border-[#f9fafb]"
                />
                <span className="text-[16px] font-medium text-black">
                  {s.fullName ?? s.name}
                </span>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                <span className="text-[16px] font-medium text-black">
                  {s.amount.toLocaleString()}원
                </span>
                <span className="text-[14px] text-[#6a7282]">{s.percent}%</span>
              </div>
            </div>
          ))}
        </div>

        {/* 공금 지출 안내 메모 */}
        {sharedBudgetAmount > 0 && (
          <p className="text-[12px] text-[rgba(0,0,0,0.4)] text-center">
            * 공금 지출 {sharedBudgetAmount.toLocaleString()}원은 별도입니다.
          </p>
        )}
      </Card>
    </div>
  );
}
