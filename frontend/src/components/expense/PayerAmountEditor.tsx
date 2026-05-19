import type { ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { formatCurrencyAmountInput, getCurrencyDecimalScale, parseCurrencyAmountInput, sanitizeCurrencyAmountInput } from "@/lib/numberFormat";
import { SHARED_BUDGET_MEMBER_ID } from "@/types/expense";

type PayerAmountEditorProps = {
  totalAmount: string;
  selectedMemberIds: number[];
  members: ExpenseMemberOption[];
  amounts: Record<number, string>;
  onChangeAmount: (memberId: number, value: string) => void;
  onSplitEvenly: () => void;
  readOnly?: boolean;
  currencySymbol?: string;
  currency?: string;
};

export function PayerAmountEditor({
  totalAmount,
  selectedMemberIds,
  members,
  amounts,
  onChangeAmount,
  onSplitEvenly,
  readOnly = false,
  currencySymbol = "원",
  currency = "KRW",
}: PayerAmountEditorProps) {
  const targetTotal = parseCurrencyAmountInput(totalAmount, currency);
  const assignedTotal = selectedMemberIds.reduce(
    (sum, memberId) => sum + parseCurrencyAmountInput(amounts[memberId] ?? "", currency),
    0,
  );

  const unit = 10 ** getCurrencyDecimalScale(currency);
  const isComplete = Math.round(assignedTotal * unit) === Math.round(targetTotal * unit);

  return (
    <div className="rounded-[20px] bg-[#f9fafb] p-4 border border-[#e5e7eb]">
      {/* 조회 화면에서 제목은 고정하고, 오른쪽 금액만 필요할 때 두 줄로 내려가게 한다. */}
      <div className="mb-4 flex items-start justify-between gap-3 text-sm">
        <p className="shrink-0 whitespace-nowrap font-semibold text-[#101828]">결제자별 금액</p>
        <p className={`min-w-0 text-right font-medium leading-5 ${isComplete ? "text-[#55d2c3]" : "text-[#fb2c36]"}`}>
          {assignedTotal.toLocaleString()}{currencySymbol} / {targetTotal.toLocaleString()}{currencySymbol}
        </p>
      </div>
      
      <div className="flex flex-col gap-3">
        {selectedMemberIds.map((memberId) => {
          let member = members.find((option) => option.memberId === memberId);
          if (!member && memberId === SHARED_BUDGET_MEMBER_ID) {
            member = { memberId: SHARED_BUDGET_MEMBER_ID, username: "공금", owner: false, profileImageUrl: null };
          }
          if (!member) return null;
          
          return (
            <div key={memberId} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-[#eefaf8] text-[#55d2c3] font-bold text-xs">
                  {member.profileImageUrl ? (
                    // 기존 원형 박스 크기(32px)에 맞춰 프로필 이미지를 채운다.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={member.profileImageUrl} alt="" className="size-full object-cover" />
                  ) : (
                    member.username.slice(0, 1)
                  )}
                </div>
                <span className="text-sm font-medium text-[#364153]">{member.username}</span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  inputMode={getCurrencyDecimalScale(currency) === 0 ? "numeric" : "decimal"}
                  readOnly={readOnly}
                  maxLength={16}
                  value={formatCurrencyAmountInput(amounts[memberId] ?? "", currency)}
                  onChange={(event) => onChangeAmount(memberId, sanitizeCurrencyAmountInput(event.target.value, currency))}
                  placeholder="0"
                  className="h-10 w-32 rounded-xl border border-[#e5e7eb] bg-white px-3 text-right text-sm text-[#101828] outline-none focus:border-[#55d2c3] transition-colors"
                />
              </div>
            </div>
          );
        })}
      </div>
      
      {!readOnly && (
        <button
          type="button"
          onClick={onSplitEvenly}
          className="mt-4 h-9 w-full rounded-xl border border-[#e5e7eb] bg-white text-xs font-medium text-[#6a7282] hover:bg-[#f9fafb] active:bg-[#f3f4f6] transition-colors"
        >
          1/N 재계산
        </button>
      )}
    </div>
  );
}
