"use client";

import { useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppShell } from "@/components/layout/AppShell";
import { PageContainer } from "@/components/layout/PageContainer";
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
  const [activeTab, setActiveTab] = useState<AdminTab>("users");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleTabChange = (tabId: AdminTab) => {
    setActiveTab(tabId);
    setError(null);
    setNotice(null);
  };

  return (
    <AuthGuard>
      <AppShell>
        <AppHeader
          title="관리자 대시보드"
          description="서비스 운영 및 관리"
        />
        <PageContainer className="space-y-6 pb-20">
          <section className="border-b border-border">
            <div className="flex w-full">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={cn(
                  "flex-1 border-b-2 px-4 py-3 text-center text-sm font-semibold transition",
                  activeTab === tab.id
                    ? "border-primary text-primary"
                    : "border-transparent text-[#667085] hover:border-[#d0d5dd] hover:text-[#344054]",
                )}
              >
                {tab.label}
              </button>
            ))}
            </div>
          </section>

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
        </PageContainer>
      </AppShell>
    </AuthGuard>
  );
}
