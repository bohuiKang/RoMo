import Link from "next/link";
import { CalendarDays, UserRound } from "lucide-react";

import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { cn } from "@/lib/utils/cn";
import type { PlanSummaryResponse } from "@/types/plan";

// 플랜에 썸네일 이미지가 없을 때 사용할 기본 이미지 경로입니다.
// 현재 public/images/plans/sample-trip.jpg 파일이 없다면 이미지가 깨질 수 있습니다.
// 나중에 실제 백엔드에서 thumbnail URL을 받으면 이 값은 fallback 용도로만 사용됩니다.
const DEFAULT_PLAN_THUMBNAIL = "/images/plans/sample-trip.jpg";

// 플랜 카드의 멤버 아바타에 순서대로 적용할 색상 목록입니다.
// 백엔드에서 색상값을 내려주지 않아도 프론트에서 보기 좋게 색을 나눠 보여주기 위한 값입니다.
const AVATAR_VARIANTS: AvatarVariant[] = [
  "purple",
  "red",
  "yellow",
  "blue",
  "default",
  "black",
];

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
   * plan.members는 백엔드/API 응답 기준의 멤버 요약 정보입니다.
   *
   * PlanSummaryResponse의 멤버 정보:
   * - memberId
   * - displayName
   * - profileImageUrl
   *
   * PlanCard에서 화면 표시용으로 쓰기 쉽게 아래 형태로 변환합니다.
   * - id
   * - name
   * - imageUrl
   *
   * profileImageUrl이 null, 빈 문자열, 공백 문자열이면 이미지로 처리하지 않습니다.
   * 그래야 잘못된 이미지 URL 때문에 빈 원처럼 보이는 문제를 줄일 수 있습니다.
   */
  const visibleMembers = plan.members.map((member) => ({
    id: String(member.memberId),
    name: member.displayName,
    imageUrl: member.profileImageUrl?.trim()
      ? member.profileImageUrl
      : undefined,
  }));

  /**
   * memberCount는 전체 플랜 멤버 수입니다.
   * members는 카드에 표시할 일부 멤버 목록입니다.
   *
   * 예:
   * - memberCount = 6
   * - visibleMembers.length = 3
   * - hiddenMemberCount = 3
   *
   * 화면:
   * - 아바타 3개 + "+3"
   */
  const hiddenMemberCount = Math.max(
    plan.memberCount - visibleMembers.length,
    0,
  );

  // 카드에는 최대 3명의 아바타만 보여줍니다.
  // 전체 인원 중 나머지는 hiddenMemberCount로 +N 표시합니다.
  const displayMembers = visibleMembers.slice(0, 3);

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

                {displayMembers.length > 0 ? (
                  <>
                    {/* 
                      PlanDetail에서처럼 Avatar를 직접 사용합니다.
                      AvatarStack을 사용하지 않는 이유:
                      - 현재 Plan 목록에서는 AvatarStack에 넘기는 className이 내부 색상을 덮어써서 색상 표시가 깨졌습니다.
                      - PlanDetail에서는 Avatar 직접 사용 방식으로 색상이 정상 표시되고 있습니다.
                      - 따라서 PlanCard도 동일하게 Avatar를 직접 map 렌더링합니다.
                    */}
                    <div className="flex items-center">
                      {displayMembers.map((member, index) => (
                        <Avatar
                          key={member.id}
                          name={member.name}
                          imageUrl={member.imageUrl}
                          variant={
                            AVATAR_VARIANTS[index % AVATAR_VARIANTS.length]
                          }
                          className={cn(
                            // 카드 안에서는 작은 아바타로 보여야 하므로 크기를 직접 줄입니다.
                            "size-[22px] text-[11px] font-medium ring-2 ring-white",

                            // 두 번째 아바타부터 왼쪽으로 살짝 겹쳐서 표시합니다.
                            index > 0 && "-ml-1.5",
                          )}
                        />
                      ))}
                    </div>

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