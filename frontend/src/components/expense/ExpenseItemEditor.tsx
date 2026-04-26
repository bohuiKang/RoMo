import { Button } from "@/components/ui/Button";
import { Pencil, X } from "lucide-react";
import { formatAmountInput, onlyDigits } from "@/lib/numberFormat";
import type { ExpenseItemFormDto } from "@/types/expense";

type ExpenseItemEditorProps = {
  items: ExpenseItemFormDto[];
  onAddItem: () => void;
  onRemoveItem: (index: number) => void;
  onDecreaseQuantity: (index: number) => void;
  onIncreaseQuantity: (index: number) => void;
  onChangeItem: (
    index: number,
    field: "itemName" | "totalPrice" | "quantity",
    value: string | number | "",
  ) => void;
};

export function ExpenseItemEditor({
  items,
  onAddItem,
  onRemoveItem,
  onDecreaseQuantity,
  onIncreaseQuantity,
  onChangeItem,
}: ExpenseItemEditorProps) {
  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 ? null : (
        <div className="flex flex-col gap-3">
          {items.map((item, index) => (
            <div key={`expense-item-${index}`} className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[15px] font-medium text-[#364153]">
                    <input
                      value={item.itemName}
                      onChange={(event) => onChangeItem(index, "itemName", event.target.value)}
                      placeholder="항목명"
                      className="w-full bg-transparent outline-none placeholder:text-[#9ca3af]"
                    />
                    <Pencil className="size-3.5 text-[#9ca3af]" />
                    <span className="text-[#364153]">
                      x {item.quantity === "" ? 1 : item.quantity ?? 1}
                    </span>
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
                  onChange={(event) =>
                    onChangeItem(
                      index,
                      "totalPrice",
                      onlyDigits(event.target.value),
                    )
                  }
                  placeholder="금액"
                  className="h-10 w-full rounded-[14px] bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#717182]"
                />

                <div className="flex items-center justify-between text-xs text-[#6a7282]">
                  <span>수량</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDecreaseQuantity(index)}
                      className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#f3f3f5] text-base text-[#364153]"
                      aria-label="수량 감소"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={item.quantity ?? ""}
                      onChange={(event) =>
                        onChangeItem(
                          index,
                          "quantity",
                          event.target.value === "" ? "" : Number(event.target.value),
                        )
                      }
                      className="h-8 w-[88px] rounded-[10px] bg-[#f3f3f5] px-3 text-right text-sm text-[#364153] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onIncreaseQuantity(index)}
                      className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#f3f3f5] text-base text-[#364153]"
                      aria-label="수량 증가"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        onClick={onAddItem}
        className="h-12 rounded-2xl border-2 border-dashed border-[#d1d5db] bg-transparent text-[#6a7282]"
      >
        + 항목 추가
      </Button>
    </div>
  );
}
