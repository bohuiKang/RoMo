import { Avatar } from "@/components/ui/Avatar";
import { Input } from "@/components/ui/Input";
import type { PlanMember } from "./PlanMemberForm";

type PlanBudgetAllocationProps = {
  totalBudget: string;
  members: PlanMember[];
  memberBudgets: Record<string, string>;
  onAmountChange: (memberId: string, amount: string) => void;
  isValid: boolean;
};

export function PlanBudgetAllocation({
  totalBudget,
  members,
  memberBudgets,
  onAmountChange,
  isValid,
}: PlanBudgetAllocationProps) {
  const totalNum = parseFloat(totalBudget) || 0;
  const allocatedSum = members.reduce(
    (sum, m) => sum + (parseFloat(memberBudgets[m.id] || "0") || 0),
    0,
  );

  return (
    <div className="rounded-[var(--radius-md)] border border-border bg-surface">
      {/* 헤더: 현재 배분 합계 : 총예산 */}
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm font-medium text-foreground">멤버목록</span>
        <span
          className={`text-xs font-medium tabular-nums ${
            isValid ? "text-muted-foreground" : "text-danger"
          }`}
        >
          {allocatedSum.toLocaleString("ko-KR")}원 : {totalNum.toLocaleString("ko-KR")}원
        </span>
      </div>

      {/* 멤버별 금액 입력 */}
      {members.map((member, index) => (
        <div
          key={member.id}
          className={`flex items-center gap-3 px-4 py-3 ${
            index >= 0 ? "border-t border-border" : ""
          }`}
        >
          <Avatar name={member.name} size="sm" />
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="truncate text-sm font-medium text-foreground">
              {member.name}
            </span>
            {member.isOwner && (
              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                나
              </span>
            )}
          </div>
          <Input
            type="text"
            inputMode="numeric"
            value={
              memberBudgets[member.id]
                ? Number(memberBudgets[member.id]).toLocaleString("ko-KR")
                : ""
            }
            onChange={(e) => {
              const raw = e.target.value.replace(/[^0-9]/g, "");
              onAmountChange(member.id, raw);
            }}
            invalid={!isValid && !!(memberBudgets[member.id])}
            className="h-10 w-32 px-3 text-right text-sm"
            placeholder="0"
          />
        </div>
      ))}
    </div>
  );
}
