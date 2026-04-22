import { AppHeader } from "@/components/layout/AppHeader";
import { AppShell } from "@/components/layout/AppShell";
import { BottomActionBar } from "@/components/layout/BottomActionBar";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/Button";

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

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Layout</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              AppShell, AppHeader, PageContainer, BottomActionBar 기본
              조합입니다.
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-border bg-surface p-5 shadow-card">
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium text-foreground">AppShell</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  모바일 앱 폭과 배경을 잡는 최상위 shell입니다.
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">AppHeader</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  제목, 설명, 좌우 액션 영역을 제공하는 header입니다.
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  PageContainer
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  페이지 본문 padding과 flex 영역을 담당합니다.
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  BottomActionBar
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  화면 하단 CTA 영역을 고정합니다.
                </p>
              </div>
            </div>
          </div>
        </section>
      </PageContainer>

      <BottomActionBar>
        <Button fullWidth>Primary action</Button>
      </BottomActionBar>
    </AppShell>
  );
}
