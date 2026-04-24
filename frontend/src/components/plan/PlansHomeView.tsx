import Link from "next/link";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { BottomNav } from "@/components/layout/BottomNav";
import { PlanCard, type PlanCardData } from "@/components/plan/PlanCard";

const plans: PlanCardData[] = [
  {
    id: "trip-2026",
    title: "우당탕탕 바보들의 바보여행",
    totalAmount: "1,840,200원",
    dateLabel: "12/10 - 12/13",
    imageUrl: "https://www.figma.com/api/mcp/asset/2b719854-6904-449b-a4f8-471f835146bc",
    members: [
      { id: "kim", name: "김" },
      { id: "lee", name: "이" },
      { id: "park", name: "박" },
    ],
    hiddenMemberCount: 3,
  },
  {
    id: "wedding-betrayal",
    title: "결혼하면 배신, 벌금 1조",
    totalAmount: "240,200원",
    dateLabel: "D+234",
    imageUrl: "https://www.figma.com/api/mcp/asset/1b1b8344-8a55-4f97-8cc0-91e5f51f7aac",
    members: [
      { id: "kim", name: "김" },
      { id: "lee", name: "이" },
      { id: "park", name: "박" },
    ],
    hiddenMemberCount: 3,
  },
  {
    id: "princess-party",
    title: "우아하고 품격있는 공주들의 파티",
    totalAmount: "200원",
    dateLabel: "26.04.15",
    imageUrl: "https://www.figma.com/api/mcp/asset/6221f7c2-173d-45bf-84d0-c68dcc0dad9f",
    members: [
      { id: "kim", name: "김" },
      { id: "lee", name: "이" },
      { id: "park", name: "박" },
    ],
    hiddenMemberCount: 3,
  },
];

function RomoLogo() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-1.5">
        <div className="flex h-10 w-9 items-center justify-center rounded-[14px] bg-primary text-2xl font-black leading-none text-white">
          R
        </div>
        <p className="text-[31px] font-black leading-8 tracking-normal text-primary">
          RoMo
        </p>
      </div>
      <p className="text-base leading-6 text-[#6a7282]">정산은 쉽게 기록은 오래</p>
    </div>
  );
}

export function PlansHomeView() {
  return (
    <AppShell className="bg-[#f9fafb]">
      <main className="flex min-h-0 flex-1 flex-col gap-8 px-[21px] pt-8 pb-7">
        <header className="flex items-center justify-between gap-4">
          <RomoLogo />

          <Link
            href="/plans/new"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[var(--radius-pill)] bg-primary px-4 text-sm font-medium leading-5 text-white shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)] transition hover:brightness-95"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            <span>추가하기</span>
          </Link>
        </header>

        <section aria-label="플랜 목록" className="flex flex-col gap-5">
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </section>
      </main>

      <BottomNav active="home" />
    </AppShell>
  );
}
