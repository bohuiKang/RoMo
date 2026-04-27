"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  CircleHelp,
  LogOut,
  Settings,
} from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { BottomNav } from "@/components/layout/BottomNav";
import { Avatar } from "@/components/ui/Avatar";
import { mockMyProfile } from "@/mocks/user.mock";
import { useAuthStore } from "@/stores/auth.store";
import { cn } from "@/lib/utils/cn";

type MyMenuItem = {
  // 메뉴에 표시할 텍스트입니다.
  label: string;

  // 클릭 시 이동할 경로입니다.
  // 로그아웃처럼 이동 경로가 없는 메뉴는 href를 사용하지 않습니다.
  href?: string;

  // 메뉴 왼쪽에 표시할 아이콘입니다.
  icon: "account" | "notification" | "inquiry" | "logout";

  // 로그아웃처럼 클릭 이벤트로 처리해야 하는 경우에 사용합니다.
  onClick?: () => void;
};

// 마이페이지 메뉴 왼쪽 아이콘을 렌더링하는 함수입니다.
// Figma에서는 SVG 이미지였지만, 프로젝트에서는 lucide-react 아이콘을 사용하는 흐름에 맞춥니다.
function MyMenuIcon({ icon }: { icon: MyMenuItem["icon"] }) {
  const className = "size-5 text-[#4a5565]";

  if (icon === "notification") {
    return <Bell aria-hidden="true" className={className} strokeWidth={1.8} />;
  }

  if (icon === "inquiry") {
    return (
      <CircleHelp
        aria-hidden="true"
        className={className}
        strokeWidth={1.8}
      />
    );
  }

  if (icon === "logout") {
    return <LogOut aria-hidden="true" className={className} strokeWidth={1.8} />;
  }

  return <Settings aria-hidden="true" className={className} strokeWidth={1.8} />;
}

type MyMenuRowProps = {
  item: MyMenuItem;
  isLast?: boolean;
};

// 계정 설정, 알림 설정, 문의하기, 로그아웃 메뉴 한 줄을 렌더링합니다.
// href가 있으면 Link로 이동하고, onClick이 있으면 button으로 처리합니다.
function MyMenuRow({ item, isLast = false }: MyMenuRowProps) {
  const content = (
    <>
      <div className="flex items-center gap-3">
        <MyMenuIcon icon={item.icon} />
        <span className="text-[15px] font-medium leading-6 text-[#101828]">
          {item.label}
        </span>
      </div>

      <ChevronRight
        aria-hidden="true"
        className="size-5 text-[#99a1af]"
        strokeWidth={1.8}
      />
    </>
  );

  const className = cn(
    // Figma 기준 한 줄 높이는 약 64px입니다.
    "flex h-16 w-full items-center justify-between px-5 transition",
    "hover:bg-[#f9fafb]",
    !isLast && "border-b border-[#f3f4f6]",
  );

  if (item.href) {
    return (
      <Link href={item.href} className={className}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={item.onClick} className={className}>
      {content}
    </button>
  );
}

export function MyPageView() {
  const router = useRouter();
  const { user, isLoading } = useAuthStore();

  // 로그아웃 처리
  const handleLogout = () => {
    window.localStorage.removeItem("accessToken");
    window.localStorage.removeItem("refreshToken");
    router.replace("/login");
  };

  if (isLoading) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <div className="flex flex-1 items-center justify-center">
          <p className="text-[#6a7282]">불러오는 중...</p>
        </div>
        <BottomNav active="user" />
      </AppShell>
    );
  }

  if (!user) return null;

  const profile = user;

  const menuItems: MyMenuItem[] = [
    {
      label: "계정 설정",
      href: "/me/settings",
      icon: "account",
    },
    {
      label: "알림 설정",
      href: "/me/notifications",
      icon: "notification",
    },
    {
      label: "자주 묻는 질문",
      href: "/faq",
      icon: "inquiry",
    },
    {
      label: "문의하기",
      href: "/me/inquiries",
      icon: "inquiry",
    },
  ];

  // 어드민 권한인 경우 관리자 도구 메뉴 추가
  if (user.role === "ADMIN" || user.role === "ROLE_ADMIN") {
    menuItems.push({
      label: "관리자 도구",
      href: "/admin",
      icon: "account", // 적절한 아이콘으로 변경 가능
    });
  }

  menuItems.push({
    label: "로그아웃",
    icon: "logout",
    onClick: handleLogout,
  });

  return (
    <AppShell className="bg-[#f9fafb]">
      <main className="flex min-h-0 flex-1 flex-col px-5 pb-7 pt-8">
        {/* 페이지 제목 영역입니다. */}
        <header>
          <h1 className="text-[30px] font-bold leading-9 text-[#101828]">
            마이페이지
          </h1>
          <p className="mt-2 text-[16px] leading-6 text-[#6a7282]">
            계정 및 설정
          </p>
        </header>

        {/* 현재 로그인된 사용자 프로필 카드입니다. */}
        <section className="mt-9 rounded-[24px] border border-[#f3f4f6] bg-white px-6 py-6">
          <div className="flex items-center gap-4">
            <Avatar
              name={profile.username}
              imageUrl={
                profile.profileImageUrl?.trim()
                  ? profile.profileImageUrl
                  : undefined
              }
              variant="default"
              className="size-16 text-[24px] font-bold"
            />

            <div className="min-w-0">
              <p className="truncate text-[18px] font-bold leading-7 text-[#101828]">
                {profile.username}
              </p>
              <p className="truncate text-[14px] leading-5 text-[#6a7282]">
                {profile.email}
              </p>
            </div>
          </div>
        </section>

        {/* 설정 메뉴 리스트입니다. */}
        <section className="mt-6 overflow-hidden rounded-[24px] border border-[#f3f4f6] bg-white">
          {menuItems.map((item, index) => (
            <MyMenuRow
              key={item.label}
              item={item}
              isLast={index === menuItems.length - 1}
            />
          ))}
        </section>

        {/* 앱 버전 표시 영역입니다. */}
        <p className="mt-8 text-center text-[14px] leading-5 text-[#99a1af]">
          RoMo v1.0.0
        </p>
      </main>

      {/* 마이페이지에서는 하단 nav의 마이 탭을 활성화합니다. */}
      <BottomNav active="user" />
    </AppShell>
  );
}
