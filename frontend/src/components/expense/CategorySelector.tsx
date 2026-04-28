import {
  BedDouble,
  Car,
  MapPinned,
  MoreHorizontal,
  Plane,
  ShoppingBag,
  Utensils,
} from "lucide-react";
import type { ExpenseCategory } from "@/types/expense";

const EXPENSE_CATEGORY_OPTIONS = [
  { value: "LODGING", label: "숙박", icon: BedDouble },
  { value: "AIR", label: "항공", icon: Plane },
  { value: "TRANSPORT", label: "교통", icon: Car },
  { value: "ATTRACTION", label: "관광", icon: MapPinned },
  { value: "FOOD", label: "식비", icon: Utensils },
  { value: "SHOPPING", label: "쇼핑", icon: ShoppingBag },
  { value: "OTHER", label: "기타", icon: MoreHorizontal },
] as const;

export type ExpenseCategoryUiValue = ExpenseCategory | "AIR";

type CategorySelectorProps = {
  value: ExpenseCategoryUiValue | "";
  disabled?: boolean;
  onChange: (nextCategory: ExpenseCategoryUiValue) => void;
};

export function CategorySelector({ value, disabled = false, onChange }: CategorySelectorProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {EXPENSE_CATEGORY_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          className={`flex shrink-0 flex-col items-center gap-2 ${
            disabled ? "cursor-default opacity-80" : ""
          }`}
          onClick={() => {
            if (disabled) return;
            onChange(option.value);
          }}
        >
          <span
            className={`flex size-12 items-center justify-center rounded-[14px] ${
              value === option.value ? "bg-[#55d2c3] text-white" : "bg-[#f3f4f6] text-[#6a7282]"
            }`}
          >
            <option.icon className="size-5" />
          </span>
          <span
            className={`text-xs leading-4 ${
              value === option.value ? "font-semibold text-[#101828]" : "text-[#6a7282]"
            }`}
          >
            {option.label}
          </span>
        </button>
      ))}
    </div>
  );
}
