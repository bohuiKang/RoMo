import Link from "next/link";
import { CalendarDays, UserRound } from "lucide-react";

import { AvatarStack } from "@/components/ui/AvatarStack";
import { trackEvent } from "@/lib/analytics";
import type { PlanCardModel } from "@/types/plan";

// 플랜에 썸네일 이미지가 없을 때 사용할 기본 이미지 경로입니다.
// 현재 public/images/plans/sample-trip.jpg 파일이 없다면 이미지가 깨질 수 있습니다.
// 나중에 실제 백엔드에서 thumbnail URL을 받으면 이 값은 fallback 용도로만 사용됩니다.
const DEFAULT_PLAN_THUMBNAIL = "/images/default-plan.svg";

/**
 * "2026-12-10" 형식의 날짜 문자열을
 * 카드에 표시하기 좋은 "26.12.10" 형식으로 변환합니다.
 */
function formatDateForLabel(value: string) {
  const [year, month, day] = value.split("-");

  return `${year.slice(2)}.${month}.${day}`;
}

/**
 * 시작일로부터 오늘까지 경과 일수를 계산합니다.
 * - D-0: 시작일 당일
 * - D+N: 시작일로부터 N일 경과
 */
function getDdayLabel(startDateStr: string): string {
  const [year, month, day] = startDateStr.split("-").map(Number);
  const start = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return "D-0";
  if (diff > 0) return `D+${diff}`;
  return `D${diff}`;
}

/**
 * 플랜의 시작일/종료일 값을 보고 카드에 표시할 날짜 문구를 만듭니다.
 *
 * - MEETING 타입 + 시작일 있음: "26.04.28 · D+5"
 * - 시작일과 종료일이 모두 있으면: "26.12.10 - 26.12.13"
 * - 시작일과 종료일이 같으면: "26.12.10"
 * - 시작일만 있으면: "26.12.10"
 * - 종료일만 있으면: "26.12.13"
 * - 둘 다 없으면: "-"
 */
function getDateLabel(plan: PlanCardModel) {
  if (plan.type === "MEETING" && plan.planStart) {
    return getDdayLabel(plan.planStart);
  }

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

export function PlanCard({ plan }: { plan: PlanCardModel }) {
  // 백엔드 또는 mock 데이터에서 thumbnail이 오면 해당 이미지를 사용합니다.
  // thumbnail이 null이면 기본 이미지를 사용합니다.
  const imageUrl = plan.thumbnail ?? DEFAULT_PLAN_THUMBNAIL;

  // 숫자 금액을 "1,840,200원" 형태로 변환합니다.
  const totalSpentLabel = `${(plan.totalSpent ?? 0).toLocaleString()}원`;

  // 카드에 표시할 날짜 문구를 계산합니다.
  const dateLabel = getDateLabel(plan);
  const memberLabel = plan.memberCount > 0 ? `${plan.memberCount}명 참여` : "멤버 정보 없음";
  const avatarMembers = plan.members.map((member) => ({
    id: String(member.memberId),
    name: member.username || "멤버",
    imageUrl: member.profileImageUrl ?? undefined,
    variant: member.variant,
  }));

  return (
    <Link
      href={`/plans/${plan.planId}`}
      className="block"
      onClick={() => {
        // 플랜 상세 진입 전, 식별자나 제목 없이 카드의 요약 속성만 기록합니다.
        trackEvent("click_plan_card", {
          plan_type: plan.type,
          plan_status: plan.status,
          member_count: plan.memberCount,
          has_thumbnail: Boolean(plan.thumbnail),
        });
      }}
    >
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
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[18px] font-semibold leading-6 text-[#101828]">
                {plan.title}
              </h2>
              {plan.status === "CLOSED" && (
                <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                  정산 완료
                </span>
              )}
            </div>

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
                {avatarMembers.length > 0 ? (
                  <AvatarStack
                    members={avatarMembers}
                    max={3}
                    className="shrink-0"
                  />
                ) : (
                  <UserRound
                    aria-hidden="true"
                    className="size-3.5 shrink-0"
                    strokeWidth={1.8}
                  />
                )}
                {/* <span className="truncate text-[11px] leading-4 text-[#6a7282]">
                  {memberLabel}
                </span> */}
              </div>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
