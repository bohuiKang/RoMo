import { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type AuthSelectProps = {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  className?: string;
  id?: string;
};

export function AuthSelect({
  options,
  value,
  onChange,
  placeholder,
  invalid,
  className,
  id,
}: AuthSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (option: string) => {
    onChange(option);
    setIsOpen(false);
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <button
        id={id}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex h-14 w-full items-center justify-between rounded-[var(--radius-pill)] border bg-surface px-6 text-sm transition-all shadow-[0_6px_20px_2px_rgba(0,0,0,0.05)]",
          invalid ? "border-danger" : "border-transparent",
          "hover:border-primary/50",
          isOpen ? "border-primary/50 ring-1 ring-primary/50" : "",
          !value && "text-[#717182]",
          className,
        )}
      >
        <span className="truncate">{value || placeholder}</span>
        <ChevronDown
          className={cn("size-5 text-[#667085] transition-transform duration-200", isOpen && "rotate-180")}
        />
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-2 max-h-60 w-full overflow-auto rounded-[24px] border border-border bg-white p-2 shadow-[0_10px_30px_rgba(0,0,0,0.1)] animate-in fade-in zoom-in-95 duration-200">
          {placeholder && (
            <button
              type="button"
              onClick={() => handleSelect("")}
              className="flex h-11 w-full items-center rounded-[12px] px-4 text-left text-sm text-[#717182] transition-colors hover:bg-gray-50"
            >
              선택 안 함
            </button>
          )}
          {options.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => handleSelect(option)}
              className={cn(
                "flex h-11 w-full items-center rounded-[12px] px-4 text-left text-sm transition-colors hover:bg-gray-50",
                value === option ? "bg-primary/5 font-semibold text-primary" : "text-[#101828]",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
