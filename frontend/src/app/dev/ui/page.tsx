import { AppHeader } from "@/components/layout/AppHeader";
import { AppShell } from "@/components/layout/AppShell";
import { PageContainer } from "@/components/layout/PageContainer";

export default function DevUiPage() {
  return (
    <AppShell>
      <AppHeader
        title="UI Showcase"
        description="공통 레이아웃과 UI 컴포넌트를 확인하는 개발용 페이지입니다."
      />
      <PageContainer className="space-y-6">
        <section className="rounded-[var(--radius-md)] border border-border bg-surface p-5 shadow-card">
          <h2 className="text-lg font-semibold text-foreground">
            Showcase 준비
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            다음 커밋부터 레이아웃, 버튼, 입력, 카드, 칩, 아바타 순서로
            예시를 추가합니다.
          </p>
        </section>
      </PageContainer>
    </AppShell>
  );
}
