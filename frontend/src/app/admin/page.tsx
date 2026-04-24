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
  { id: "users", label: "유저 관리" },
  { id: "plans", label: "플랜 조회" },
  { id: "inquiries", label: "문의사항" },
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
        description="유저, 플랜, 문의, FAQ, 약관을 한 화면에서 관리합니다."
      />
      <PageContainer className="space-y-6">
        <section className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={cn(
                "rounded-full px-4 py-2 text-sm transition",
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-subtle text-[#4a5565]",
              )}
            >
              {tab.label}
            </button>
          ))}
        </section>

        {notice ? (
          <div className="rounded-[16px] bg-surface px-4 py-3 text-sm text-[#1d4ed8] shadow-[var(--shadow-card)]">
            {notice}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-[16px] bg-surface px-4 py-3 text-sm text-danger shadow-[var(--shadow-card)]">
            {error}
          </div>
        ) : null}

        {activeTab === "users" ? <UsersTab setError={setError} /> : null}
        {activeTab === "plans" ? <PlansTab setError={setError} /> : null}
        {activeTab === "inquiries" ? <InquiriesTab setError={setError} setNotice={setNotice} /> : null}
        {activeTab === "faq" ? <FaqTab setError={setError} setNotice={setNotice} /> : null}
        {activeTab === "terms" ? <TermsTab setError={setError} setNotice={setNotice} /> : null}
      </PageContainer>
    </AppShell>
  );
}
