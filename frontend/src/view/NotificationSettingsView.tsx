"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Bell, CalendarPlus, UserPlus, CircleDollarSign, CheckCircle2 } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { getNotificationSettings, updateNotificationSettings, type NotificationSettings } from "@/api/notificationapi";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils/cn";

export function NotificationSettingsView() {
  const router = useRouter();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const data = await getNotificationSettings();
        setSettings(data);
      } catch (error) {
        logger.error("알림 설정 조회 실패", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleToggle = async (key: keyof NotificationSettings) => {
    if (!settings) return;

    const newSettings = { ...settings, [key]: !settings[key] };
    setSettings(newSettings); // Optimistic update

    try {
      await updateNotificationSettings(newSettings);
    } catch (error) {
      logger.error("알림 설정 변경 실패", error);
      setSettings(settings); // Rollback on error
      alert("설정 변경에 실패했습니다.");
    }
  };

  if (isLoading) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <div className="flex flex-1 items-center justify-center">
          <p className="text-[#6a7282]">불러오는 중...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell className="bg-[#f9fafb]">
      {/* 상단 네비게이션 */}
      <header className="flex h-16 items-center border-b border-[#f3f4f6] bg-white px-5">
        <button
          onClick={() => {
            // 마이페이지 하위 화면은 히스토리 대신 /me로 고정 복귀합니다.
            router.push("/me");
          }}
          className="p-1"
        >
          <ChevronLeft className="size-6 text-[#101828]" />
        </button>
        <h1 className="ml-2 text-[18px] font-bold text-[#101828]">알림 설정</h1>
      </header>

      <main className="flex flex-1 flex-col gap-6 px-5 py-8 overflow-y-auto">
        <section>
          <div className="mb-3 flex items-center gap-2 px-1">
            <Bell className="size-4 text-[#6a7282]" />
            <h2 className="text-[14px] font-semibold text-[#6a7282] uppercase tracking-wider">푸시 알림</h2>
          </div>
          
          <div className="rounded-[24px] border border-[#f3f4f6] bg-white overflow-hidden">
            <ToggleRow 
              icon={<UserPlus className="size-5 text-[#4a5565]" />}
              label="멤버 참여 알림"
              description="플랜에 새로운 멤버가 들어오면 알려드립니다."
              enabled={settings?.joinAlert || false}
              onToggle={() => handleToggle("joinAlert")}
            />
            <ToggleRow 
              icon={<CircleDollarSign className="size-5 text-[#4a5565]" />}
              label="지출 알림"
              description="나에게 요청된 정산 내역이나 플랜의 지출 내역을 알려드립니다."
              enabled={settings?.expenseAlert || false}
              onToggle={() => handleToggle("expenseAlert")}
              isLast
            />
          </div>
        </section>
        
        <p className="px-2 text-[13px] leading-5 text-[#99a1af]">
          * 중요 공지사항이나 서비스 이용에 필수적인 알림은 설정과 관계없이 발송될 수 있습니다.
        </p>
      </main>
    </AppShell>
  );
}

function ToggleRow({ 
  icon, 
  label, 
  description, 
  enabled, 
  onToggle, 
  isLast = false 
}: { 
  icon: React.ReactNode; 
  label: string; 
  description: string; 
  enabled: boolean; 
  onToggle: () => void;
  isLast?: boolean;
}) {
  return (
    <div className={cn(
      "flex items-center justify-between p-5",
      !isLast && "border-b border-[#f3f4f6]"
    )}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{icon}</div>
        <div>
          <p className="text-[16px] font-medium text-[#101828]">{label}</p>
          <p className="mt-0.5 text-[13px] text-[#6a7282]">{description}</p>
        </div>
      </div>
      <button 
        onClick={onToggle}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ease-in-out outline-none",
          enabled ? "bg-[#34c759]" : "bg-[#e5e7eb]"
        )}
      >
        <span 
          className={cn(
            "inline-block h-6 w-6 transform rounded-full bg-white transition duration-200 ease-in-out shadow-sm",
            enabled ? "translate-x-5" : "translate-x-1"
          )}
        />
      </button>
    </div>
  );
}
