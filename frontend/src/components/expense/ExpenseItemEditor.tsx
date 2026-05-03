import { useState, useEffect } from "react";
import { Info, Pencil, X } from "lucide-react";
import { ExpenseItemParticipantAmountEditor } from "@/components/expense/ExpenseItemParticipantAmountEditor";
import type { ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { formatAmountInput, onlyDigits, parseAmountInput, stripLeadingZeros } from "@/lib/numberFormat";
import { splitAmount } from "@/lib/expenseUtils";
import type { ExpenseItemFormDto } from "@/types/expense";

type ItemError = { nameError?: boolean; priceError?: boolean; participantError?: boolean };


type ExpenseItemEditorProps = {
  items: ExpenseItemFormDto[];
  members: ExpenseMemberOption[];
  defaultParticipantIds: number[];
  readOnly?: boolean;
  itemErrors?: ItemError[];
  onItemRef?: (index: number, el: HTMLDivElement | null) => void;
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
      | "isParticipantAmountOpen"
      | "isManualSplit"
      | "isEditingMeta",
    value: string | number | "" | number[] | Record<number, string> | boolean,
  ) => void;
  onPatchItem: (index: number, patch: Partial<ExpenseItemFormDto>) => void;
};

export function ExpenseItemEditor({
  items,
  members,
  defaultParticipantIds,
  readOnly = false,
  itemErrors,
  onItemRef,
  onAddItem,
  onRemoveItem,
  onChangeItem,
  onPatchItem,
}: ExpenseItemEditorProps) {
  const [pinnedDiscountInfoIndex, setPinnedDiscountInfoIndex] = useState<number | null>(null);
  const [pinnedAmountInfoIndex, setPinnedAmountInfoIndex] = useState<number | null>(null);

  useEffect(() => {
    if (pinnedDiscountInfoIndex === null) return;

    const timer = window.setTimeout(() => {
      setPinnedDiscountInfoIndex(null);
    }, 5000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [pinnedDiscountInfoIndex]);

  useEffect(() => {
    if (pinnedAmountInfoIndex === null) return;

    const timer = window.setTimeout(() => {
      setPinnedAmountInfoIndex(null);
    }, 5000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [pinnedAmountInfoIndex]);

  const toggleItemParticipant = (item: ExpenseItemFormDto, index: number, memberId: number) => {
    if (readOnly) {
      return;
    }
    const current = item.participantMemberIds ?? defaultParticipantIds;
    const nextIds = current.includes(memberId)
      ? current.filter((id) => id !== memberId)
      : [...current, memberId];
    
    // 참여자 목록 변경 시 수동/자동 모드 정책에 따라 금액을 미리 계산해 patch로 넘깁니다.
    const nextAmounts: Record<number, string> = {};
    if (item.isManualSplit) {
      // 수동 분할 모드: 기존 금액 유지, 삭제된 멤버 제거, 새 멤버 0원
      nextIds.forEach(id => {
        nextAmounts[id] = item.participantAmounts?.[id] ?? "0";
      });
    } else {
      // 자동 분할 모드: 현재 참여자 기준 즉시 1/N 재계산
      const split = splitAmount(parseAmountInput(item.totalPrice), nextIds);
      split.forEach(s => {
        nextAmounts[s.memberId] = String(s.amount);
      });
    }

    onPatchItem(index, {
      participantMemberIds: nextIds,
      participantAmounts: nextAmounts
    });
  };

  const splitItemAmountEvenly = (item: ExpenseItemFormDto, index: number) => {
    const memberIds = item.participantMemberIds ?? defaultParticipantIds;
    if (memberIds.length === 0 || readOnly) {
      return;
    }
    // 세부 금액 균등 분할은 항목 금액(totalPrice)을 기준으로 계산합니다.
    // totalPrice는 "28,000"처럼 쉼표가 포함된 문자열일 수 있으므로 Number() 대신 공통 파서를 사용합니다.
    const total = parseAmountInput(item.totalPrice);

    if (!Number.isFinite(total) || total <= 0) {
      return;
    }
    const split = splitAmount(total, memberIds);
    const nextAmounts: Record<number, string> = {};
    split.forEach((s) => {
      nextAmounts[s.memberId] = String(s.amount);
    });
    
    onPatchItem(index, {
      participantAmounts: nextAmounts,
      isManualSplit: false,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {items.map((item, index) => {
        const selectedMemberIds = item.participantMemberIds ?? defaultParticipantIds;
        const discountAmount = Number(item.discountAmount ?? 0);
        const itemAmount = parseAmountInput(item.totalPrice);
        // 할인 금액은 실제 할인받은 금액이며, 원래 금액 표시에만 더해서 보여줍니다.
        const originalItemAmount = discountAmount > 0 ? itemAmount + discountAmount : null;
        return (
          <div key={`expense-item-${index}`} ref={(el) => { onItemRef?.(index, el); }} className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex min-w-0 items-center gap-2">
                  {item.isEditingMeta && !readOnly ? (
                    <>
                      <div className="flex flex-col gap-0.5">
                        <p className="text-[10px] font-medium text-[#364153]">항목명 <span className="text-[#fb2c36]">*</span></p>
                        <input
                          value={item.itemName}
                          maxLength={20}
                          onChange={(event) => onChangeItem(index, "itemName", event.target.value)}
                          placeholder="예: 삼겹살"
                          className={`h-8 w-[120px] rounded-[10px] bg-[#f3f3f5] px-2 text-sm text-[#364153] outline-none ${itemErrors?.[index]?.nameError ? "ring-2 ring-[#fb2c36]" : ""}`}
                        />
                      </div>
                      <span className="text-sm text-[#6a7282]">x</span>
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={item.quantity === "" ? "" : (item.quantity ?? 1)}
                        onChange={(event) => {
                          const val = event.target.value;
                          if (val === "") {
                            onChangeItem(index, "quantity", "");
                            return;
                          }
                          let parsed = Number.parseInt(val, 10);
                          if (parsed > 9999) parsed = 9999;
                          const nextQuantity = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
                          onChangeItem(index, "quantity", nextQuantity);
                        }}
                        className="h-8 w-16 rounded-[10px] bg-[#f3f3f5] px-2 text-right text-sm text-[#364153] outline-none"
                      />
                    </>
                  ) : (
                    <>
                      <span className={`text-[15px] font-medium ${itemErrors?.[index]?.nameError ? "text-[#fb2c36]" : "text-[#364153]"}`}>{item.itemName || "항목명"}</span>
                      <span className="text-sm text-[#6a7282]">x {item.quantity === "" ? 1 : item.quantity ?? 1}</span>
                    </>
                  )}
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={() => onChangeItem(index, "isEditingMeta", !item.isEditingMeta)}
                      className="text-[#9ca3af]"
                      aria-label="항목명/수량 수정"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  ) : null}
                </div>
                {!readOnly && (
                  <button
                  type="button"
                  onClick={() => {
                    setPinnedDiscountInfoIndex(null);
                    onRemoveItem(index);
                  }}
                  className="text-[#9ca3af]"
                  aria-label="항목 삭제"
                  
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-1">
                {!readOnly && (
                  <div className="flex items-center gap-1">
                    <p className="text-[10px] font-medium text-[#364153]">금액 <span className="text-[#fb2c36]">*</span></p>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setPinnedAmountInfoIndex((current) => (current === index ? null : index))}
                        className="flex items-center text-[#9aa1ae]"
                        aria-label="항목 금액 안내"
                      >
                        <Info className="size-3" />
                      </button>
                      {pinnedAmountInfoIndex === index && (
                        <div className="absolute left-0 top-5 z-10 w-60 rounded-xl bg-[#364153] p-3 text-xs text-white shadow-lg">
                          <p className="leading-relaxed opacity-90">항목의 총 결제 금액을 입력해주세요. (낱개 금액 × 수량)</p>
                          <div className="absolute -top-1 left-1.5 size-2 rotate-45 bg-[#364153]" />
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatAmountInput(item.totalPrice)}
                    maxLength={12}
                    onChange={(event) => onChangeItem(index, "totalPrice", stripLeadingZeros(onlyDigits(event.target.value)))}
                    placeholder="예: 28,000"
                    className={`h-10 w-full rounded-[14px] bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8] ${itemErrors?.[index]?.priceError ? "ring-2 ring-[#fb2c36]" : ""}`}
                    readOnly={readOnly}
                  />
                  {originalItemAmount ? (
                    <span className="whitespace-nowrap text-xs text-[#364153]">
                      (원래 가격: {originalItemAmount.toLocaleString()})
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#364153]">이 항목을 함께한 사람</p>
                <button
                  type="button"
                  onClick={() =>
                    onChangeItem(index, "isParticipantAmountOpen", !item.isParticipantAmountOpen)
                  }
                  className="text-xs font-medium text-[#364153]"
                >
                  {readOnly
                    ? item.isParticipantAmountOpen
                      ? "세부 금액 닫기"
                      : "세부 금액 보기"
                    : item.isParticipantAmountOpen
                      ? "세부 금액 취소"
                      : "세부 금액 설정"}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {members
                  .filter((member) => defaultParticipantIds.includes(member.memberId))
                  .map((member) => {
                  const isSelected = selectedMemberIds.includes(member.memberId);
                  return (
                    <button
                      key={`${index}-${member.memberId}`}
                      type="button"
                      className={`h-8 rounded-full px-3 text-xs font-medium ${
                        isSelected ? "bg-[#55d2c3] text-white" : "bg-[#f3f4f6] text-[#364153]"
                      }`}
                      onClick={() => toggleItemParticipant(item, index, member.memberId)}
                      disabled={readOnly}
                    >
                      {member.username}
                    </button>
                  );
                })}
              </div>

              {item.isParticipantAmountOpen ? (
                <>
                  <div className={itemErrors?.[index]?.participantError ? "rounded-2xl outline outline-2 outline-[#fb2c36] p-1" : ""}>
                    <ExpenseItemParticipantAmountEditor
                      itemPrice={item.totalPrice}
                      selectedMemberIds={selectedMemberIds}
                      members={members}
                      amounts={item.participantAmounts ?? {}}
                      onChangeAmount={(memberId, value) => {
                        if (readOnly) {
                          return;
                        }
                        const nextAmounts = { ...(item.participantAmounts ?? {}), [memberId]: value };
                        onChangeItem(index, "participantAmounts", nextAmounts);
                      }}
                      onSplitEvenly={() => splitItemAmountEvenly(item, index)}
                      readOnly={readOnly}
                    />
                  </div>
                  {itemErrors?.[index]?.participantError ? (
                    <p className="text-xs text-[#fb2c36]">참가자별 금액 합계가 항목 금액과 맞지 않습니다.</p>
                  ) : null}
                </>
              ) : null}

              {/* 조회 모드에서는 저장된 항목 할인금액이 없으면 할인 박스를 숨긴다. */}
              {(!readOnly || Number(item.discountAmount ?? 0) > 0) ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-1">
                    <p className="text-sm font-medium text-[#364153]">항목 할인 금액</p>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setPinnedDiscountInfoIndex((current) => (current === index ? null : index))
                        }
                        className="flex items-center text-[#9aa1ae]"
                        aria-label="항목 할인 금액 안내"
                      >
                        <Info className="size-3.5" />
                      </button>
                      {pinnedDiscountInfoIndex === index && (
                        <div className="absolute left-0 top-6 z-10 w-64 rounded-xl bg-[#364153] p-3 text-xs text-white shadow-lg">
                          <p className="mb-1 font-bold">항목 할인은 이렇게 계산돼요</p>
                          <p className="leading-relaxed opacity-90">
                            위 항목 금액에는 할인 후 실제 사용한 금액을, 여기에는 할인받은 금액만 입력해 주세요.
                          </p>
                          <div className="absolute -top-1 left-1.5 size-2 rotate-45 bg-[#364153]" />
                        </div>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatAmountInput(String(item.discountAmount ?? ""))}
                    maxLength={12}
                    onChange={(event) =>
                      onChangeItem(
                        index,
                        "discountAmount",
                        Number(onlyDigits(event.target.value) || "0"),
                      )
                    }
                    className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8]"
                    readOnly={readOnly}
                  />
                </div>
              ) : null}
            </div>
          </div>
        );
      })}

      {readOnly ? null : (
        <button
          type="button"
          onClick={onAddItem}
          className="h-12 w-full rounded-2xl border-2 border-dashed border-[#d1d5dc] bg-transparent text-sm font-medium text-[#6a7282]"
        >
          + 항목 추가
        </button>
      )}
    </div>
  );
}
