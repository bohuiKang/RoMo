import { Avatar } from "@/components/ui/Avatar";
import { useState } from "react";
import { formatAmountInput } from "@/lib/numberFormat";
import { sanitizeBudgetAmountInput } from "@/lib/validators/budget";
import type { PlanMember } from "./PlanMemberForm";

type PlanBudgetAllocationProps = {
  totalBudget: string;
  members: PlanMember[];
  memberBudgets: Record<string, string>;
  onAmountChange: (memberId: string, amount: string) => void;
  onEqualSplit: () => void;
  isValid: boolean;
};

export function PlanBudgetAllocation({
  totalBudget,
  members,
  memberBudgets,
  onAmountChange,
  onEqualSplit,
  isValid,
}: PlanBudgetAllocationProps) {
  const [amountInputError, setAmountInputError] = useState("");
  const totalNum = parseFloat(totalBudget) || 0;
  const allocatedSum = members.reduce(
    (sum, m) => sum + (parseFloat(memberBudgets[m.id] || "0") || 0),
    0,
  );

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-4">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-[#364153]">멤버목록</span>
        <span
          className={`text-xs font-medium tabular-nums ${
            isValid ? "text-[#9ca3af]" : "text-[#ef4444]"
          }`}
        >
          {allocatedSum.toLocaleString("ko-KR")}원 / {totalNum.toLocaleString("ko-KR")}원
        </span>
      </div>

      {/* 멤버별 금액 입력 */}
      <div className="flex flex-col gap-2">
        {members.map((member) => (
          <div key={member.id} className="flex items-center gap-3">
            <Avatar name={member.name} size="sm" />
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate text-sm font-medium text-[#364153]">
                {member.name}
              </span>
              {member.isOwner && (
                <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  나
                </span>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={13}
              value={formatAmountInput(memberBudgets[member.id] ?? "")}
              onChange={(e) => {
                // 세부 분담 금액의 잘못된 입력은 서버 field path가 아닌 공통 사용자 문구로 안내합니다.
                const { value, errorMessage } = sanitizeBudgetAmountInput(e.target.value);
                setAmountInputError(errorMessage);
                onAmountChange(member.id, value);
              }}
              placeholder="0"
              className={`h-10 w-28 min-w-0 rounded-[14px] bg-[#f3f3f5] px-3 text-right text-sm text-[#364153] outline-none placeholder:text-[#9ca3af] ${
                !isValid ? "ring-1 ring-inset ring-[#ef4444]" : ""
              }`}
            />
          </div>
        ))}
      </div>

      {amountInputError && (
        <p className="text-sm text-danger">{amountInputError}</p>
      )}

      {/* 균등 분할 */}
      <button
        type="button"
        onClick={onEqualSplit}
        className="h-11 w-full rounded-2xl border border-[#d1d5db] bg-transparent text-sm font-medium text-[#6a7282] hover:bg-[#f3f3f5]"
      >
        균등 분할
      </button>
    </div>
  );
}
