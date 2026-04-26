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
  // 하단 nav에 들어가는 아이콘 크기를 한 곳에서 통일합니다.
  const className = "size-6";

  if (icon === "chart") {
    return (
      <ChartColumn
        aria-hidden="true"
        className={className}
        strokeWidth={1.8}
      />
    );
  }

  if (icon === "user") {
    return (
      <UserRound
        aria-hidden="true"
        className={className}
        strokeWidth={1.8}
      />
    );
  }

  return (
    <House
      aria-hidden="true"
      className={className}
      strokeWidth={1.8}
    />
  );
}

export function BottomNav({ active = "home", className }: BottomNavProps) {
  return (
    <nav
      aria-label="하단 내비게이션"
      className={cn(
        /**
         * nav 자체는 하단 바의 배경 영역입니다.
         *
         * 여기에는 grid/grid-cols-3을 넣지 않습니다.
         * nav에 grid-cols-3을 넣으면 nav 전체 폭 기준으로 홈/통계/마이가 3등분되어,
         * 화면이 넓어질 때 메뉴 간격이 과하게 벌어질 수 있습니다.
         */
        "sticky bottom-0 z-20 h-16 shrink-0 border-t border-[#eef0f3] bg-white",
        className,
      )}
    >
      {/*
        실제 홈/통계/마이 메뉴 묶음입니다.

        mx-auto:
        - 메뉴 묶음을 nav 가운데에 배치합니다.

        max-w-[320px]:
        - 메뉴 3개가 너무 넓게 벌어지지 않도록 최대 너비를 제한합니다.

        grid-cols-3:
        - 이 내부 묶음 안에서만 홈/통계/마이를 3등분합니다.
      */}
      <div className="mx-auto grid h-full max-w-[320px] grid-cols-3">
        {items.map((item) => {
          const isActive = item.icon === active;

          return (
            <Link
              key={item.icon}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                // 아이콘과 텍스트를 세로 방향으로 가운데 정렬합니다.
                "flex min-w-0 flex-col items-center justify-center gap-1 text-xs leading-4 transition",
                isActive
                  ? "text-primary"
                  : "text-[#99a1af] hover:text-[#6a7282]",
              )}
            >
              <NavIcon icon={item.icon} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}