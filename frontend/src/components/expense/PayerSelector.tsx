export type ExpenseMemberOption = {
  memberId: number;
  username: string;
  owner: boolean;
  profileImageUrl: string | null;
};

type PayerSelectorProps = {
  members: ExpenseMemberOption[];
  selectedMemberIds: number[];
  onToggle: (memberId: number) => void;
};

export function PayerSelector({
  members,
  selectedMemberIds,
  onToggle,
}: PayerSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <span className="rounded-full bg-[#f3f4f6] px-4 py-2 text-sm font-medium leading-5 text-[#364153]">
        공금
      </span>
      {members.map((member) => (
        <button
          key={member.memberId}
          type="button"
          className={`h-9 rounded-full px-4 text-sm font-medium ${
            selectedMemberIds.includes(member.memberId)
              ? "bg-[#55d2c3] text-white"
              : "bg-[#f3f4f6] text-[#364153]"
          }`}
          onClick={() => onToggle(member.memberId)}
        >
          {member.username}
        </button>
      ))}
    </div>
  );
}
