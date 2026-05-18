import { useState } from "react";
import { Info } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ENABLE_SHARED_BUDGET_SETTING } from "@/lib/features";
import { formatAmountInput } from "@/lib/numberFormat";
import { sanitizeBudgetAmountInput } from "@/lib/validators/budget";
import { PlanSettingRow } from "./PlanSettingRow";
import { PlanBudgetAllocation } from "./PlanBudgetAllocation";
import type { PlanMember } from "./PlanMemberForm";

type PlanSettingsFormProps = {
  useSharedFund: boolean;
  onUseSharedFundChange: (checked: boolean) => void;
  budget: string;
  onBudgetChange: (value: string) => void;
  showDetailBudget: boolean;
  onShowDetailBudgetToggle: () => void;
  members: PlanMember[];
  memberBudgets: Record<string, string>;
  onMemberBudgetChange: (memberId: string, amount: string) => void;
  onEqualSplit: () => void;
  isBudgetValid: boolean;
  allowPersonalExpense: boolean;
  onAllowPersonalExpenseChange: (checked: boolean) => void;
  allowLinkAccess: boolean;
  onAllowLinkAccessChange: (checked: boolean) => void;
};

export function PlanSettingsForm({
  useSharedFund,
  onUseSharedFundChange,
  budget,
  onBudgetChange,
  showDetailBudget,
  onShowDetailBudgetToggle,
  members,
  memberBudgets,
  onMemberBudgetChange,
  onEqualSplit,
  isBudgetValid,
  allowPersonalExpense,
  onAllowPersonalExpenseChange,
  allowLinkAccess,
  onAllowLinkAccessChange,
}: PlanSettingsFormProps) {
  const [showBudgetInfoTooltip, setShowBudgetInfoTooltip] = useState(false);
  const [budgetInputError, setBudgetInputError] = useState("");
  const tooltipId = "budget-info-tooltip";

  return (
    <Card className="overflow-hidden shadow-none">
      {ENABLE_SHARED_BUDGET_SETTING && (
      <PlanSettingRow
        title="공금 사용"
        description="공동 자금을 별도 관리"
        checked={useSharedFund}
        onCheckedChange={onUseSharedFundChange}
      />
      )}

      {ENABLE_SHARED_BUDGET_SETTING && useSharedFund && (
        <div className="flex flex-col gap-4 border-t border-border px-5 py-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-medium text-foreground">예산 설정</span>
                <div className="relative flex items-center">
                  <button
                    type="button"
                    onMouseEnter={() => setShowBudgetInfoTooltip(true)}
                    onMouseLeave={() => setShowBudgetInfoTooltip(false)}
                    onFocus={() => setShowBudgetInfoTooltip(true)}
                    onBlur={() => setShowBudgetInfoTooltip(false)}
                    onClick={() => setShowBudgetInfoTooltip((prev) => !prev)}
                    className="flex items-center text-muted"
                    aria-label="예산 설정 안내"
                    aria-expanded={showBudgetInfoTooltip}
                    aria-describedby={showBudgetInfoTooltip ? tooltipId : undefined}
                  >
                    <Info className="size-3.5" />
                  </button>
                  {showBudgetInfoTooltip && (
                    <div
                      id={tooltipId}
                      role="tooltip"
                      className="absolute left-0 top-6 z-10 w-56 rounded-xl bg-[#364153] p-3 text-xs text-white shadow-lg"
                    >
                      <p className="leading-relaxed opacity-90">
                        공금 예산은 개인 소비 예산과 별도로 관리됩니다.
                      </p>
                      <div className="absolute -top-1 left-1.5 size-2 rotate-45 bg-[#364153]" />
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onShowDetailBudgetToggle}
                className="text-xs font-medium text-primary hover:underline"
              >
                {showDetailBudget ? "세부금액 설정 취소" : "세부 금액 설정"}
              </button>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={13}
              placeholder="예산을 입력해주세요."
              value={formatAmountInput(budget)}
              onChange={(e) => {
                if (showDetailBudget) return;
                // 플랜 생성의 공금 예산도 BudgetView와 같은 입력 규칙을 적용합니다.
                const { value, errorMessage } = sanitizeBudgetAmountInput(e.target.value);
                setBudgetInputError(errorMessage);
                onBudgetChange(value);
              }}
              readOnly={showDetailBudget}
              className={`h-14 w-full rounded-[var(--radius-md)] bg-[#f3f3f5] px-4 text-base text-[#364153] outline-none placeholder:text-[#9ca3af] ${
                !Number(budget) ? "ring-1 ring-inset ring-[#ef4444]" : ""
              } ${showDetailBudget ? "cursor-not-allowed opacity-70" : ""}`}
            />
            {budgetInputError ? (
              <p className="text-sm text-danger">{budgetInputError}</p>
            ) : !Number(budget) && (
              <p className="text-sm text-danger">공금 사용 시 예산 설정은 필수입니다.</p>
            )}
          </div>

          {showDetailBudget && (
            <>
              <PlanBudgetAllocation
                totalBudget={budget}
                members={members}
                memberBudgets={memberBudgets}
                onAmountChange={onMemberBudgetChange}
                onEqualSplit={onEqualSplit}
                isValid={isBudgetValid}
              />
              {!isBudgetValid && (
                <p className="text-sm text-danger">금액 합계가 총 예산과 일치하지 않습니다.</p>
              )}
            </>
          )}
        </div>
      )}

      <div className="border-t border-border">
        <PlanSettingRow
          title="개인 비용 허용"
          description="개인 소비 정산 제외"
          checked={allowPersonalExpense}
          onCheckedChange={onAllowPersonalExpenseChange}
        />
      </div>

      <div className="border-t border-border">
        <PlanSettingRow
          title="링크 조회/참여 허용"
          description="링크가 있는 멤버는 플랜을 보고 가입할 수 있게 합니다"
          checked={allowLinkAccess}
          onCheckedChange={onAllowLinkAccessChange}
        />
      </div>
    </Card>
  );
}
