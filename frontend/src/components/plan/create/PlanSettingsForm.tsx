import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PlanSettingRow } from "./PlanSettingRow";

type PlanSettingsFormProps = {
  useSharedFund: boolean;
  budget: string;
  allowPersonalExpense: boolean;
  allowMemberEdit: boolean;
  onUseSharedFundChange: (checked: boolean) => void;
  onBudgetChange: (value: string) => void;
  onAllowPersonalExpenseChange: (checked: boolean) => void;
  onAllowMemberEditChange: (checked: boolean) => void;
};

export function PlanSettingsForm({
  useSharedFund,
  budget,
  allowPersonalExpense,
  allowMemberEdit,
  onUseSharedFundChange,
  onBudgetChange,
  onAllowPersonalExpenseChange,
  onAllowMemberEditChange,
}: PlanSettingsFormProps) {
  return (
    <Card className="overflow-hidden shadow-none">
      <PlanSettingRow
        title="공공 사용"
        description="공동 자금을 별도 관리"
        checked={useSharedFund}
        onCheckedChange={onUseSharedFundChange}
      >
        {useSharedFund ? (
          <Input
            type="number"
            placeholder="예산을 입력해주세요."
            value={budget}
            onChange={(e) => onBudgetChange(e.target.value)}
            min={0}
          />
        ) : null}
      </PlanSettingRow>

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
