import Link from "next/link";
import { Plus } from "lucide-react";
import { AppLogo } from "@/components/layout/AppLogo";
import { AppShell } from "@/components/layout/AppShell";
import { BottomNav } from "@/components/layout/BottomNav";
import { PlanCard } from "@/components/plan/PlanCard";
import { Button } from "@/components/ui/Button";
import { mockPlans } from "@/mocks/plan.mock";

export function PlansHomeView() {
  return (
    <AppShell className="bg-[#f9fafb]">
      <main className="flex min-h-0 flex-1 flex-col gap-8 px-[21px] pb-7 pt-8">
        <header className="flex items-center justify-between gap-4">
          <AppLogo />

          <Link
            href="/plans/new"
          >
            <Button
              size="sm"
              leftIcon={<Plus aria-hidden="true" className="size-4" strokeWidth={2} />}
            >
              추가하기
            </Button>
          </Link>
        </header>

        <section aria-label="플랜 목록" className="flex flex-col gap-5">
          {mockPlans.map((plan) => (
            <PlanCard key={plan.planId} plan={plan} />
          ))}
        </section>
      </main>

      <BottomNav active="home" />
    </AppShell>
  );
}
