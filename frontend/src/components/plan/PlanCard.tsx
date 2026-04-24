import Link from "next/link";
import { CalendarDays, UserRound } from "lucide-react";
import { AvatarStack } from "@/components/ui/AvatarStack";

type PlanCardMember = {
  id: string;
  name: string;
};

export type PlanCardData = {
  id: string;
  title: string;
  totalAmount: string;
  dateLabel: string;
  imageUrl: string;
  members: PlanCardMember[];
  hiddenMemberCount: number;
};

export function PlanCard({ plan }: { plan: PlanCardData }) {
  return (
    <Link href={`/plans/${plan.id}`} className="block">
      <article className="overflow-hidden rounded-[16px] border border-[#f3f4f6] bg-white shadow-[5px_4px_23px_rgba(0,0,0,0.10)] transition hover:-translate-y-0.5 hover:shadow-[5px_8px_28px_rgba(0,0,0,0.12)]">
        <div
          className="h-[99px] bg-cover bg-center"
          style={{ backgroundImage: `url(${plan.imageUrl})` }}
          aria-hidden="true"
        />

        <div className="grid min-h-[87px] grid-cols-[minmax(0,1fr)_112px] items-stretch px-5 py-2">
          <div className="flex min-w-0 flex-col justify-between py-1.5 pr-4">
            <h2 className="truncate text-[18px] font-semibold leading-6 text-[#101828]">
              {plan.title}
            </h2>

            <div>
              <p className="text-[9px] leading-3 text-[#99a1af]">총 지출</p>
              <p className="mt-0.5 text-base font-semibold leading-5 text-[#101828]">
                {plan.totalAmount}
              </p>
            </div>
          </div>

          <div className="flex min-w-0 items-center border-l border-[#e5e7eb] pl-3">
            <div className="flex min-w-0 flex-col justify-between gap-3 py-1">
              <div className="flex min-w-0 items-center gap-2 text-[#99a1af]">
                <CalendarDays aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                <span className="truncate text-xs leading-4">{plan.dateLabel}</span>
              </div>

              <div className="flex min-w-0 items-center gap-2 text-[#99a1af]">
                <UserRound aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                <AvatarStack
                  members={plan.members}
                  max={3}
                  className="[&>span]:-ml-1.5 [&>span]:size-[22px] [&>span]:text-[11px] [&>span]:font-medium [&>span]:text-primary [&>span]:ring-white [&>span]:first:ml-0 [&>span:not(:last-child)]:bg-[rgba(85,210,195,0.2)]"
                />
                <span className="text-[11px] leading-4 text-[#6a7282]">
                  +{plan.hiddenMemberCount}
                </span>
              </div>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
