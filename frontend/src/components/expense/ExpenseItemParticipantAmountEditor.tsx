import type { ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { formatAmountInput, onlyDigits, parseAmountInput, stripLeadingZeros } from "@/lib/numberFormat";

type ExpenseItemParticipantAmountEditorProps = {
  itemPrice: string;
  selectedMemberIds: number[];
  members: ExpenseMemberOption[];
  amounts: Record<number, string>;
  onChangeAmount: (memberId: number, value: string) => void;
  onSplitEvenly: () => void;
  readOnly?: boolean;
  currencySymbol?: string;
};

export function ExpenseItemParticipantAmountEditor({
  itemPrice,
  selectedMemberIds,
  members,
  amounts,
  onChangeAmount,
  onSplitEvenly,
  readOnly = false,
  currencySymbol = "원",
}: ExpenseItemParticipantAmountEditorProps) {
  const itemTotal = parseAmountInput(itemPrice);
  const assignedTotal = selectedMemberIds.reduce(
    (sum, memberId) => sum + parseAmountInput(amounts[memberId] ?? ""),
    0,
  );

  return (
    <div className="rounded-[14px] bg-[#f9fafb] p-3">
      <div className="mb-3 flex items-center justify-between text-sm">
        <p className="font-medium text-[#364153]">참가자별 금액</p>
        <p className="text-[#6a7282]">
          {assignedTotal.toLocaleString()}{currencySymbol} / {itemTotal.toLocaleString()}{currencySymbol}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        {selectedMemberIds.map((memberId) => {
          const member = members.find((option) => option.memberId === memberId);
          if (!member) {
            return null;
          }
          return (
            <div key={memberId} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center overflow-hidden rounded-full bg-[rgba(85,210,195,0.2)] text-xs font-semibold text-[#55d2c3]">
                  {member.profileImageUrl ? (
                    // 기존 원형 박스 크기(24px)에 맞춰 프로필 이미지를 채운다.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={member.profileImageUrl} alt="" className="size-full object-cover" />
                  ) : (
                    member.username.slice(0, 1)
                  )}
                </span>
                <span className="text-sm text-[#364153]">{member.username}</span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                readOnly={readOnly}
                maxLength={12}
                value={formatAmountInput(amounts[memberId] ?? "")}
                onChange={(event) => onChangeAmount(memberId, stripLeadingZeros(onlyDigits(event.target.value)))}
                className="h-8 w-24 rounded-[10px] bg-white px-2 text-right text-sm text-[#364153] outline-none"
              />
            </div>
          );
        })}
      </div>
      <button
        type="button"
        disabled={readOnly}
        onClick={onSplitEvenly}
        className={`mt-3 h-[28px] w-full rounded border border-[#e5e7eb] bg-white text-[10px] font-medium text-[#6a7282] hover:bg-[#f9fafb] ${readOnly ? "hidden" : ""}`}
      >
        1/N 재계산
      </button>
    </div>
  );
}
