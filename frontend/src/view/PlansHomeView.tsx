import Link from "next/link";
import { Plus } from "lucide-react";

import { AppLogo } from "@/components/layout/AppLogo";
import { AppShell } from "@/components/layout/AppShell";
import { BottomNav } from "@/components/layout/BottomNav";
import { PlanCard } from "@/components/plan/PlanCard";
import { Button } from "@/components/ui/Button";
import { mockPlans } from "@/mocks/plan.mock";

export function PlansHomeView() {
  // 현재는 mock 데이터를 사용합니다.
  // API 연결 이후에는 이 값을 서버에서 받은 플랜 목록으로 교체하면 됩니다.
  const plans = mockPlans;

  // 플랜이 하나도 없는 사용자인지 확인합니다.
  // 신규 가입자이거나 아직 플랜을 만들지 않은 경우 true가 됩니다.
  const isEmpty = plans.length === 0;

  return (
    <AppShell className="bg-[#f9fafb]">
      <main className="flex min-h-0 flex-1 flex-col gap-8 px-[21px] pb-7 pt-8">
        <header className="flex items-center justify-between gap-4">
          <AppLogo />

          {/* 플랜 생성 페이지로 이동하는 버튼입니다. */}
          <Link href="/plans/new">
            <Button
              size="sm"
              leftIcon={
                <Plus
                  aria-hidden="true"
                  className="size-4"
                  strokeWidth={2}
                />
              }
            >
              추가하기
            </Button>
          </Link>
        </header>

        {isEmpty ? (
          /**
           * 플랜 목록이 비어 있을 때 보여줄 빈 상태 UI입니다.
           *
           * 실제 서비스에서는 신규 사용자가 처음 들어왔을 때
           * 플랜 카드가 하나도 없을 수 있으므로,
           * 아무것도 안 보이게 두는 것보다 안내 문구와 생성 버튼을 보여주는 것이 좋습니다.
           */
          <section
            aria-label="빈 플랜 목록"
            className="flex flex-1 flex-col items-center justify-center rounded-[24px] bg-white px-6 py-12 text-center shadow-sm"
          >
            <p className="text-[18px] font-semibold leading-7 text-[#101828]">
              아직 등록된 플랜이 없습니다.
            </p>

            <p className="mt-2 text-[14px] leading-5 text-[#6a7282]">
              첫 여행이나 모임을 만들고
              <br />
              지출 기록을 시작해보세요.
            </p>

            <Link href="/plans/new" className="mt-6">
              <Button
                size="sm"
                leftIcon={
                  <Plus
                    aria-hidden="true"
                    className="size-4"
                    strokeWidth={2}
                  />
                }
              >
                플랜 만들기
              </Button>
            </Link>
          </section>
        ) : (
          /**
           * 플랜 목록이 있을 때 카드 목록을 렌더링합니다.
           *
           * 현재는 mockPlans를 사용하지만,
           * API 연결 이후에는 서버에서 받은 plans 배열을 map으로 렌더링하면 됩니다.
           */
          <section aria-label="플랜 목록" className="flex flex-col gap-5">
            {plans.map((plan) => (
              <PlanCard key={plan.planId} plan={plan} />
            ))}
          </section>
        )}
      </main>

      <BottomNav active="home" />
    </AppShell>
  );
}