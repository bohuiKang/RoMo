import Link from "next/link";
import { ChartColumn, House, UserRound } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type BottomNavItem = {
  label: string;
  href: string;
  icon: "home" | "chart" | "user";
};

type BottomNavProps = {
  active?: "home" | "chart" | "user";
  className?: string;
};

const items: BottomNavItem[] = [
  { label: "홈", href: "/plans", icon: "home" },
  { label: "통계", href: "/statistics", icon: "chart" },
  { label: "마이", href: "/me", icon: "user" },
];

function NavIcon({ icon }: { icon: BottomNavItem["icon"] }) {
  const className = "size-6";

  if (icon === "chart") {
    return <ChartColumn aria-hidden="true" className={className} strokeWidth={1.8} />;
  }

  if (icon === "user") {
    return <UserRound aria-hidden="true" className={className} strokeWidth={1.8} />;
  }

  return <House aria-hidden="true" className={className} strokeWidth={1.8} />;
}

export function BottomNav({ active = "home", className }: BottomNavProps) {
  return (
    <nav
      aria-label="하단 내비게이션"
      className={cn(
        "sticky bottom-0 z-20 grid h-16 shrink-0 grid-cols-3 border-t border-[#eef0f3] bg-white",
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.icon === active;

        return (
          <Link
            key={item.icon}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-col items-center justify-center gap-1 text-xs leading-4 transition",
              isActive ? "text-primary" : "text-[#99a1af] hover:text-[#6a7282]",
            )}
          >
            <NavIcon icon={item.icon} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
