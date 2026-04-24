"use client";

import { useState } from "react";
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
    <AppShell>
      <AppHeader
        title="Admin"
        description="서비스 운영 및 관리를 위한 대시보드입니다."
      />
      <PageContainer className="space-y-6 pb-20">
        <section className="flex flex-wrap gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={cn(
                "whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition",
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-surface-subtle text-[#4a5565] hover:bg-gray-200",
              )}
            >
              {tab.label}
            </button>
          ))}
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
  );
}
