import type { ExpenseMemberOption } from "@/components/expense/PayerSelector";

type ParticipantSelectorProps = {
  members: ExpenseMemberOption[];
  selectedMemberIds: number[];
  disabled?: boolean;
  onToggle: (memberId: number) => void;
};

export function ParticipantSelector({
  members,
  selectedMemberIds,
  disabled = false,
  onToggle,
}: ParticipantSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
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
