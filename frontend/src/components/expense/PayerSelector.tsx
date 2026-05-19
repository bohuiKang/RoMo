import { SHARED_BUDGET_MEMBER_ID } from "@/types/expense";

export type ExpenseMemberOption = {
  memberId: number;
  username: string;
  owner: boolean;
  profileImageUrl: string | null;
  userId?: number | null;
  memberType?: string;
};

type PayerSelectorProps = {
  members: ExpenseMemberOption[];
  selectedMemberIds: number[];
  disabled?: boolean;
  showSharedBudget?: boolean;
  sharedBudgetDisabled?: boolean;
  sharedBudgetDisabledReason?: string;
  onToggle: (memberId: number) => void;
};

export function PayerSelector({
  members,
  selectedMemberIds,
  disabled = false,
  showSharedBudget = false,
  sharedBudgetDisabled = false,
  sharedBudgetDisabledReason,
  onToggle,
}: PayerSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {((showSharedBudget && !disabled) || (disabled && selectedMemberIds.includes(SHARED_BUDGET_MEMBER_ID))) && (
        <button
          type="button"
          disabled={disabled || sharedBudgetDisabled}
          title={sharedBudgetDisabled ? sharedBudgetDisabledReason : undefined}
          onClick={() => {
            if (disabled || sharedBudgetDisabled) return;
            onToggle(SHARED_BUDGET_MEMBER_ID);
          }}
          className={`h-9 rounded-full px-4 text-sm font-medium ${
            selectedMemberIds.includes(SHARED_BUDGET_MEMBER_ID)
              ? "bg-[#55d2c3] text-white"
              : "bg-[#eef0f3] text-[#9aa1ae]"
          } ${sharedBudgetDisabled ? "cursor-not-allowed opacity-40" : ""} ${
            disabled ? "cursor-default opacity-80" : ""
          }`}
        >
          공금
        </button>
      )}
      {members
        .filter((member) => member.memberId !== SHARED_BUDGET_MEMBER_ID)
        .map((member) => (
        <button
          key={member.memberId}
          type="button"
          disabled={disabled}
          className={`h-9 rounded-full px-4 text-sm font-medium ${
            selectedMemberIds.includes(member.memberId)
              ? "bg-[#55d2c3] text-white"
              : "bg-[#f3f4f6] text-[#364153]"
          } ${disabled ? "cursor-default opacity-80" : ""}`}
          onClick={() => {
            if (disabled) return;
            onToggle(member.memberId);
          }}
        >
          {member.username}
        </button>
      ))}
    </div>
  );
}
