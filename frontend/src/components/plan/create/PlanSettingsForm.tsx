import { Info } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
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
  isBudgetValid: boolean;
  allowPersonalExpense: boolean;
  onAllowPersonalExpenseChange: (checked: boolean) => void;
  allowMemberEdit: boolean;
  onAllowMemberEditChange: (checked: boolean) => void;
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
  isBudgetValid,
  allowPersonalExpense,
  onAllowPersonalExpenseChange,
  allowMemberEdit,
  onAllowMemberEditChange,
}: PlanSettingsFormProps) {
  return (
    <Card className="overflow-hidden shadow-none">
      <PlanSettingRow
        title="공공 사용"
        description="공동 자금을 별도 관리"
        checked={useSharedFund}
        onCheckedChange={onUseSharedFundChange}
      />

      {useSharedFund && (
        <div className="flex flex-col gap-4 border-t border-border px-5 py-4">
          {/* 통화 설정 — 현재 원화(KRW)만 지원하므로 주석 처리 */}
          {/*
          <div className="flex flex-col gap-2">
            <label htmlFor="currency" className="text-sm font-medium text-foreground">
              통화 설정
            </label>
            <select
              id="currency"
              className="h-14 w-full rounded-[var(--radius-md)] border border-border bg-surface px-4 text-base text-foreground outline-none focus:border-primary"
            >
              <option value="KRW">KRW(₩)</option>
            </select>
          </div>
          */}

          {/* 예산 설정 */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-medium text-foreground">예산 설정</span>
                {/* 공금 예산은 개인 소비 예산과 별도임을 안내 — 불필요 시 주석 처리 */}
                <span title="공금 예산은 개인 소비 예산과 별도로 관리됩니다.">
                  <Info className="size-3.5 text-muted" />
                </span>
              </div>
              <button
                type="button"
                onClick={onShowDetailBudgetToggle}
                className="text-xs font-medium text-primary hover:underline"
              >
                세부 금액 설정
              </button>
            </div>
            <Input
              type="text"
              inputMode="numeric"
              placeholder="예산을 입력해주세요."
              value={budget ? Number(budget).toLocaleString("ko-KR") : ""}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9]/g, "");
                onBudgetChange(raw);
              }}
            />
          </div>

          {/* 세부 금액 설정 — 멤버별 예산 배분 */}
          {showDetailBudget && (
            <PlanBudgetAllocation
              totalBudget={budget}
              members={members}
              memberBudgets={memberBudgets}
              onAmountChange={onMemberBudgetChange}
              isValid={isBudgetValid}
            />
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
          title="편집 권한"
          description="초대받은 사람 수정 가능"
          checked={allowMemberEdit}
          onCheckedChange={onAllowMemberEditChange}
        />
      </div>
    </Card>
  );
}
