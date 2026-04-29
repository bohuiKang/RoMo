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
  onToggle: (memberId: number) => void;
};

export function PayerSelector({
  members,
  selectedMemberIds,
  disabled = false,
  onToggle,
}: PayerSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {/* TODO: 현재 payload는 payer.memberId가 필수라 공금 단독 결제 저장이 불가능해 표시 전용으로 유지합니다. */}
      <span className="rounded-full bg-[#eef0f3] px-4 py-2 text-sm font-medium leading-5 text-[#9aa1ae]">
        공금
      </span>
      {members.map((member) => (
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
