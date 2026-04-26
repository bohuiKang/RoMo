import Link from "next/link";
import { CalendarDays, UserRound } from "lucide-react";

import { AvatarStack } from "@/components/ui/AvatarStack";
import type { PlanSummaryResponse } from "@/types/plan";

// 플랜에 썸네일 이미지가 없을 때 사용할 기본 이미지 경로입니다.
// 나중에 실제 기본 이미지 파일이 없으면 public/images/plans/sample-trip.jpg를 추가하거나,
// 존재하는 이미지 경로로 바꿔야 합니다.
const DEFAULT_PLAN_THUMBNAIL = "/images/plans/sample-trip.jpg";

/**
 * "2026-12-10" 형식의 날짜 문자열을
 * 카드에 표시하기 좋은 "26.12.10" 형식으로 변환합니다.
 */
function formatDateForLabel(value: string) {
  const [year, month, day] = value.split("-");

  return `${year.slice(2)}.${month}.${day}`;
}

/**
 * 플랜의 시작일/종료일 값을 보고 카드에 표시할 날짜 문구를 만듭니다.
 *
 * - 시작일과 종료일이 모두 있으면: "26.12.10 - 26.12.13"
 * - 시작일과 종료일이 같으면: "26.12.10"
 * - 시작일만 있으면: "26.12.10"
 * - 종료일만 있으면: "26.12.13"
 * - 둘 다 없으면: "-"
 */
function getDateLabel(plan: PlanSummaryResponse) {
  if (plan.planStart && plan.planEnd) {
    const start = formatDateForLabel(plan.planStart);
    const end = formatDateForLabel(plan.planEnd);

    return start === end ? start : `${start} - ${end}`;
  }

  if (plan.planStart) {
    return formatDateForLabel(plan.planStart);
  }

  if (plan.planEnd) {
    return formatDateForLabel(plan.planEnd);
  }

  return "-";
}

export function PlanCard({ plan }: { plan: PlanSummaryResponse }) {
  // 백엔드 또는 mock 데이터에서 thumbnail이 오면 해당 이미지를 사용합니다.
  // thumbnail이 null이면 기본 이미지를 사용합니다.
  const imageUrl = plan.thumbnail ?? DEFAULT_PLAN_THUMBNAIL;

  // 숫자 금액을 "1,840,200원" 형태로 변환합니다.
  const totalSpentLabel = `${plan.totalSpent.toLocaleString()}원`;

  // 카드에 표시할 날짜 문구를 계산합니다.
  const dateLabel = getDateLabel(plan);

  /**
   * plan.members는 플랜 API 응답 기준의 멤버 요약 정보입니다.
   *
   * 현재 AvatarStack 컴포넌트는 아래 형태의 데이터를 기대합니다.
   * - id
   * - name
   * - imageUrl
   *
   * 그런데 PlanSummaryResponse의 멤버 정보는 아래 형태입니다.
   * - memberId
   * - displayName
   * - profileImageUrl
   *
   * 그래서 여기에서 AvatarStack이 사용할 수 있는 형태로 변환합니다.
   */
  const visibleMembers = plan.members.map((member) => ({
    id: String(member.memberId),
    name: member.displayName,
    imageUrl: member.profileImageUrl ?? undefined,
  }));

  /**
   * memberCount는 전체 플랜 멤버 수입니다.
   * members는 카드에 실제로 표시할 일부 멤버 목록입니다.
   *
   * 예를 들어 전체 멤버가 6명이고, members 배열에 3명만 들어있다면
   * 카드에는 아바타 3개와 "+3"을 표시합니다.
   */
  const hiddenMemberCount = Math.max(
    plan.memberCount - visibleMembers.length,
    0,
  );

  return (
    <Link href={`/plans/${plan.planId}`} className="block">
      <article className="overflow-hidden rounded-[16px] border border-[#f3f4f6] bg-white shadow-[5px_4px_23px_rgba(0,0,0,0.10)] transition hover:-translate-y-0.5 hover:shadow-[5px_8px_28px_rgba(0,0,0,0.12)]">
        {/* 카드 상단 썸네일 영역입니다. */}
        <div
          className="h-[99px] bg-cover bg-center"
          style={{ backgroundImage: `url(${imageUrl})` }}
          aria-hidden="true"
        />

        {/* 카드 하단 정보 영역입니다. 왼쪽은 제목/총 지출, 오른쪽은 날짜/멤버입니다. */}
        <div className="grid min-h-[87px] grid-cols-[minmax(0,1fr)_112px] items-stretch px-5 py-2">
          {/* 왼쪽 영역: 플랜 제목과 총 지출 금액 */}
          <div className="flex min-w-0 flex-col justify-between py-1.5 pr-4">
            <h2 className="truncate text-[18px] font-semibold leading-6 text-[#101828]">
              {plan.title}
            </h2>

            <div>
              <p className="text-[9px] leading-3 text-[#99a1af]">총 지출</p>
              <p className="mt-0.5 text-base font-semibold leading-5 text-[#101828]">
                {totalSpentLabel}
              </p>
            </div>
          </div>

          {/* 오른쪽 영역: 날짜와 멤버 요약 */}
          <div className="flex min-w-0 items-center border-l border-[#e5e7eb] pl-3">
            <div className="flex min-w-0 flex-col justify-between gap-3 py-1">
              {/* 날짜 표시 영역 */}
              <div className="flex min-w-0 items-center gap-2 text-[#99a1af]">
                <CalendarDays
                  aria-hidden="true"
                  className="size-3.5"
                  strokeWidth={1.8}
                />
                <span className="truncate text-xs leading-4">
                  {dateLabel}
                </span>
              </div>

              {/* 멤버 표시 영역 */}
              <div className="flex min-w-0 items-center gap-2 text-[#99a1af]">
                <UserRound
                  aria-hidden="true"
                  className="size-3.5"
                  strokeWidth={1.8}
                />

                {visibleMembers.length > 0 ? (
                  <>
                    {/* 실제 표시할 멤버 아바타 목록입니다. */}
                    <AvatarStack
                      members={visibleMembers}
                      max={3}
                      className="[&>span]:-ml-1.5 [&>span]:size-[22px] [&>span]:text-[11px] [&>span]:font-medium [&>span]:text-primary [&>span]:ring-white [&>span]:first:ml-0 [&>span:not(:last-child)]:bg-[rgba(85,210,195,0.2)]"
                    />

                    {/* 전체 멤버 수가 표시된 아바타 수보다 많으면 +N으로 표시합니다. */}
                    {hiddenMemberCount > 0 ? (
                      <span className="text-[11px] leading-4 text-[#6a7282]">
                        +{hiddenMemberCount}
                      </span>
                    ) : null}
                  </>
                ) : (
                  // members 배열이 비어 있을 때는 아바타 대신 전체 인원 수만 표시합니다.
                  <span className="text-[11px] leading-4 text-[#6a7282]">
                    {plan.memberCount}명
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}