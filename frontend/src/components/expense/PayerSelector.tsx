export type ExpenseMemberOption = {
  memberId: number;
  username: string;
  owner: boolean;
  profileImageUrl: string | null;
};

type PayerSelectorProps = {
  members: ExpenseMemberOption[];
  selectedMemberId: number | null;
  onSelect: (memberId: number) => void;
};

export function PayerSelector({
  members,
  selectedMemberId,
  onSelect,
}: PayerSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {members.map((member) => (
        <button
          key={member.memberId}
          type="button"
          className={`rounded-full px-4 py-1.5 text-sm font-medium ${
            selectedMemberId === member.memberId
              ? "bg-[#55d2c3] text-white"
              : "bg-[#f3f4f6] text-[#6a7282]"
          }`}
          onClick={() => onSelect(member.memberId)}
        >
          {member.username}
        </button>
      ))}
    </div>
  );
}
