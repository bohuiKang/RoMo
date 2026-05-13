"use client";

import { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type DetailHeaderProps = {
  title: string;
  right?: ReactNode;
  onBack?: () => void;
  className?: string;
};

export function DetailHeader({ title, right, onBack, className }: DetailHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  return (
    <header className={cn("grid h-[65px] shrink-0 grid-cols-[56px_minmax(0,1fr)_auto] items-center px-5", className)}>
      <button
        type="button"
        onClick={handleBack}
        aria-label="뒤로 가기"
        className="flex items-center text-[#101828]"
      >
        <ArrowLeft className="size-5" strokeWidth={2} />
      </button>
      
      <h1 className="min-w-0 truncate text-center text-[18px] font-semibold leading-7 text-[#101828]">
        {title}
      </h1>
      
      <div className="flex min-w-[56px] items-center justify-end gap-3 text-[#101828]">
        {right}
      </div>
    </header>
  );
}
