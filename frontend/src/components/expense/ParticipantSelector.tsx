import type { ExpenseMemberOption } from "@/components/expense/PayerSelector";

type ParticipantSelectorProps = {
  members: ExpenseMemberOption[];
  selectedMemberIds: number[];
  onToggle: (memberId: number) => void;
};

export function ParticipantSelector({
  members,
  selectedMemberIds,
  onToggle,
}: ParticipantSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {members.map((member) => (
        <button
          key={member.memberId}
          type="button"
          className={`rounded-full px-4 py-1.5 text-sm font-medium ${
            selectedMemberIds.includes(member.memberId)
              ? "bg-[#55d2c3] text-white"
              : "bg-[#f3f4f6] text-[#6a7282]"
          }`}
          onClick={() => onToggle(member.memberId)}
        >
          {member.username}
        </button>
      ))}
    </div>
  );
}
