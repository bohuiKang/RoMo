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
import { useAuthStore } from "@/stores/auth.store";
import { cn } from "@/lib/utils/cn";
import { logout } from "@/api/authapi";

type MyMenuItem = {
  label: string;
  href?: string;
  icon: "account" | "notification" | "inquiry" | "logout";
  onClick?: () => void;
};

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

function MyMenuRow({ item, isLast = false }: { item: MyMenuItem; isLast?: boolean }) {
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
  const { user, isLoading, setUser } = useAuthStore();

  const handleLogout = async () => {
    try {
      // 서버의 Refresh Token/Access Token 쿠키를 정리하기 위해 백엔드 로그아웃 API를 호출합니다.
      await logout();
    } catch {
      // 서버 로그아웃이 실패해도 클라이언트 인증 상태 정리는 반드시 수행합니다.
    } finally {
      setUser(null);
      router.replace("/login");
    }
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

  const menuItems: MyMenuItem[] = [
    {
      label: "계정 설정",
      href: "/me/settings",
      icon: "account",
    },
    // {
    //   label: "알림 설정",
    //   href: "/me/notifications",
    //   icon: "notification",
    // },
    {
      label: "자주 묻는 질문",
      href: "/faq",
      icon: "inquiry",
    },
    {
      label: "공지사항",
      href: "/notices",
      icon: "notification",
    },
    {
      label: "문의하기",
      href: "/me/inquiries",
      icon: "inquiry",
    },
    {
      // 온보딩 완료 사용자도 review 모드로 체험 흐름을 다시 확인할 수 있습니다.
      label: "튜토리얼 다시 보기",
      href: "/onboarding?mode=review",
      icon: "account",
    },
  ];

  // 어드민 권한인 경우 관리자 도구 메뉴 추가
  if (user.role === "ADMIN" || user.role === "ROLE_ADMIN") {
    menuItems.push({
      label: "관리자 도구",
      href: "/admin",
      icon: "account",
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
        <header>
          <h1 className="text-[30px] font-bold leading-9 text-[#101828]">
            마이페이지
          </h1>
          <p className="mt-2 text-[16px] leading-6 text-[#6a7282]">
            계정 및 설정
          </p>
        </header>

        <section className="mt-9 rounded-[24px] border border-[#f3f4f6] bg-white px-6 py-6">
          <div className="flex items-center gap-4">
            <Avatar
              name={user.username}
              imageUrl={
                user.profileImageUrl?.trim()
                  ? user.profileImageUrl
                  : undefined
              }
              variant="default"
              className="size-16 text-[24px] font-bold"
            />
            <div className="min-w-0">
              <p className="truncate text-[18px] font-bold leading-7 text-[#101828]">
                {user.username}
              </p>
              <p className="truncate text-[14px] leading-5 text-[#6a7282]">
                {user.email}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-6 overflow-hidden rounded-[24px] border border-[#f3f4f6] bg-white">
          {menuItems.map((item, index) => (
            <MyMenuRow
              key={item.label}
              item={item}
              isLast={index === menuItems.length - 1}
            />
          ))}
        </section>

        <p className="mt-8 text-center text-[14px] leading-5 text-[#99a1af]">
          RoMo v1.0.0
        </p>
      </main>
      <BottomNav active="user" />
    </AppShell>
  );
}
