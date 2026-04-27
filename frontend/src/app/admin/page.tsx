"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { UsersTab } from "@/components/admin/UsersTab";
import { PlansTab } from "@/components/admin/PlansTab";
import { InquiriesTab } from "@/components/admin/InquiriesTab";
import { FaqTab } from "@/components/admin/FaqTab";
import { TermsTab } from "@/components/admin/TermsTab";
import { cn } from "@/lib/utils/cn";

type AdminTab = "users" | "plans" | "inquiries" | "faq" | "terms";

const tabs: { id: AdminTab; label: string }[] = [
  { id: "users", label: "유저" },
  { id: "plans", label: "플랜" },
  { id: "inquiries", label: "문의" },
  { id: "faq", label: "FAQ" },
  { id: "terms", label: "약관" },
];

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("users");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleTabChange = (tabId: AdminTab) => {
    setActiveTab(tabId);
    setError(null);
    setNotice(null);
  };

  const handleLogout = () => {
    if (window.confirm("로그아웃 하시겠습니까?")) {
      window.localStorage.removeItem("accessToken");
      window.localStorage.removeItem("refreshToken");
      router.replace("/login");
    }
  };

  return (
    <AuthGuard>
      <AppShell className="bg-[#f9fafb]">
        <main className="flex min-h-0 flex-1 flex-col px-5 pb-7 pt-8 overflow-y-auto">
          {/* 페이지 제목 영역 - 마이페이지 스타일 적용 */}
          <header className="mb-9 flex items-start justify-between">
            <div>
              <h1 className="text-[30px] font-bold leading-9 text-[#101828]">
                관리자 모드
              </h1>
              <p className="mt-2 text-[16px] leading-6 text-[#6a7282]">
                서비스 운영 및 데이터 관리
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-xl border border-[#f3f4f6] bg-white px-4 py-2 text-[14px] font-bold text-[#6a7282] shadow-sm transition hover:bg-[#fef2f2] hover:text-[#ef4444]"
            >
              <LogOut className="size-4" />
              <span>로그아웃</span>
            </button>
          </header>

          {/* 탭 네비게이션 - 프리미엄 스타일 적용 */}
          <section className="mb-6 overflow-hidden rounded-[20px] border border-[#f3f4f6] bg-white p-1 shadow-sm">
            <div className="flex w-full">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={cn(
                  "flex-1 rounded-[16px] px-2 py-2.5 text-center text-[14px] font-bold transition-all",
                  activeTab === tab.id
                    ? "bg-[#101828] text-white shadow-md"
                    : "text-[#6a7282] hover:bg-[#f9fafb] hover:text-[#101828]",
                )}
              >
                {tab.label}
              </button>
            ))}
            </div>
          </section>

          <div className="space-y-6">

          {notice ? (
            <div className="rounded-[var(--radius-lg)] bg-white border border-blue-100 px-4 py-3 text-sm text-blue-600 shadow-[var(--shadow-card)]">
              {notice}
            </div>
          ) : null}

          {error ? (
            <div className="rounded-[var(--radius-lg)] bg-white border border-red-100 px-4 py-3 text-sm text-danger shadow-[var(--shadow-card)]">
              {error}
            </div>
          ) : null}

          <div className="min-h-[400px]">
            {activeTab === "users" ? <UsersTab setError={setError} setNotice={setNotice} /> : null}
            {activeTab === "plans" ? <PlansTab setError={setError} setNotice={setNotice} /> : null}
            {activeTab === "inquiries" ? <InquiriesTab setError={setError} setNotice={setNotice} /> : null}
            {activeTab === "faq" ? <FaqTab setError={setError} setNotice={setNotice} /> : null}
            {activeTab === "terms" ? <TermsTab setError={setError} setNotice={setNotice} /> : null}
          </div>
        </div>
      </main>
    </AppShell>
    </AuthGuard>
  );
}
