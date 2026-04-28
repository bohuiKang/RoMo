import { Pencil, X } from "lucide-react";
import { ExpenseItemParticipantAmountEditor } from "@/components/expense/ExpenseItemParticipantAmountEditor";
import type { ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { formatAmountInput, onlyDigits } from "@/lib/numberFormat";
import type { ExpenseItemFormDto } from "@/types/expense";

type ExpenseItemEditorProps = {
  items: ExpenseItemFormDto[];
  members: ExpenseMemberOption[];
  defaultParticipantIds: number[];
  onAddItem: () => void;
  onRemoveItem: (index: number) => void;
  onChangeItem: (
    index: number,
    field:
      | "itemName"
      | "totalPrice"
      | "quantity"
      | "discountAmount"
      | "participantMemberIds"
      | "participantAmounts"
      | "isParticipantAmountOpen",
    value: string | number | "" | number[] | Record<number, string> | boolean,
  ) => void;
};

export function ExpenseItemEditor({
  items,
  members,
  defaultParticipantIds,
  onAddItem,
  onRemoveItem,
  onChangeItem,
}: ExpenseItemEditorProps) {
  const toggleItemParticipant = (item: ExpenseItemFormDto, index: number, memberId: number) => {
    // 항목별 참여자는 전체 참여자와 별개 상태로 유지하되, 초기값은 전체 참여자 선택을 따릅니다.
    const current = item.participantMemberIds ?? defaultParticipantIds;
    const nextIds = current.includes(memberId)
      ? current.filter((id) => id !== memberId)
      : [...current, memberId];
    onChangeItem(index, "participantMemberIds", nextIds);
  };

  const splitItemAmountEvenly = (item: ExpenseItemFormDto, index: number) => {
    const memberIds = item.participantMemberIds ?? defaultParticipantIds;
    if (memberIds.length === 0) {
      return;
    }
    // 세부 금액 균등 분할은 항목 금액(totalPrice)을 기준으로 계산합니다.
    const total = Number(item.totalPrice || "0");
    const base = Math.floor(total / memberIds.length);
    const remainder = total - base * memberIds.length;

    // 항목별 균등 분할 시 나머지는 마지막 참여자에 보정해 합계 오차를 방지합니다.
    const nextAmounts: Record<number, string> = {};
    memberIds.forEach((memberId, memberIndex) => {
      nextAmounts[memberId] = String(
        base + (memberIndex === memberIds.length - 1 ? remainder : 0),
      );
    });
    onChangeItem(index, "participantAmounts", nextAmounts);
  };

  return (
    <div className="flex flex-col gap-3">
      {items.map((item, index) => {
        const selectedMemberIds = item.participantMemberIds ?? defaultParticipantIds;
        return (
          <div key={`expense-item-${index}`} className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex min-w-0 items-center gap-2">
                  <input
                    value={item.itemName}
                    onChange={(event) => onChangeItem(index, "itemName", event.target.value)}
                    placeholder="항목명"
                    className="min-w-0 bg-transparent text-[15px] font-medium text-[#364153] outline-none placeholder:text-[#9ca3af]"
                  />
                  <Pencil className="size-3.5 text-[#9ca3af]" />
                  <span className="text-sm text-[#6a7282]">x {item.quantity === "" ? 1 : item.quantity ?? 1}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveItem(index)}
                  className="text-[#9ca3af]"
                  aria-label="항목 삭제"
                >
                  <X className="size-4" />
                </button>
              </div>

              <input
                type="text"
                inputMode="numeric"
                value={formatAmountInput(item.totalPrice)}
                onChange={(event) => onChangeItem(index, "totalPrice", onlyDigits(event.target.value))}
                placeholder="28,000"
                className="h-10 w-full rounded-[14px] bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#717182]"
              />

              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#364153]">이 항목을 함께한 사람</p>
                <button
                  type="button"
                  onClick={() =>
                    onChangeItem(index, "isParticipantAmountOpen", !item.isParticipantAmountOpen)
                  }
                  className="text-xs font-medium text-[#364153]"
                >
                  세부 금액 설정
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {members.map((member) => {
                  const isSelected = selectedMemberIds.includes(member.memberId);
                  return (
                    <button
                      key={`${index}-${member.memberId}`}
                      type="button"
                      className={`h-8 rounded-full px-3 text-xs font-medium ${
                        isSelected ? "bg-[#55d2c3] text-white" : "bg-[#f3f4f6] text-[#364153]"
                      }`}
                      onClick={() => toggleItemParticipant(item, index, member.memberId)}
                    >
                      {member.username}
                    </button>
                  );
                })}
              </div>

              {item.isParticipantAmountOpen ? (
                <ExpenseItemParticipantAmountEditor
                  itemPrice={item.totalPrice}
                  selectedMemberIds={selectedMemberIds}
                  members={members}
                  amounts={item.participantAmounts ?? {}}
                  onChangeAmount={(memberId, value) => {
                    const nextAmounts = { ...(item.participantAmounts ?? {}), [memberId]: value };
                    onChangeItem(index, "participantAmounts", nextAmounts);
                  }}
                  onSplitEvenly={() => splitItemAmountEvenly(item, index)}
                />
              ) : null}

              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium text-[#364153]">할인 금액</p>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatAmountInput(String(item.discountAmount ?? ""))}
                  onChange={(event) =>
                    onChangeItem(
                      index,
                      "discountAmount",
                      Number(onlyDigits(event.target.value) || "0"),
                    )
                  }
                  className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#717182]"
                />
              </div>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={onAddItem}
        className="h-12 w-full rounded-2xl border-2 border-dashed border-[#d1d5dc] bg-transparent text-sm font-medium text-[#6a7282]"
      >
        + 항목 추가
      </button>
    </div>
  );
}
