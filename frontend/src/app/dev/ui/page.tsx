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

        {/* Button 컴포넌트의 variant, size, 상태, 아이콘 조합을 한 화면에서 확인합니다. */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Button</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              variant, size, disabled, fullWidth, icon 조합을 확인합니다.
            </p>
          </div>

          <div className="space-y-5 rounded-[var(--radius-md)] border border-border bg-surface p-5 shadow-card">
            {/* Button variant별 시각 차이를 확인합니다. */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">Variants</p>
              <div className="flex flex-wrap gap-3">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="outline">Outline</Button>
              </div>
            </div>

            {/* Button size별 높이, padding, 텍스트 크기를 비교합니다. */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">Sizes</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
              </div>
            </div>

            {/* disabled 상태에서 opacity와 클릭 불가 상태가 보이는지 확인합니다. */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">States</p>
              <div className="flex flex-wrap gap-3">
                <Button disabled>Disabled</Button>
                <Button variant="outline" disabled>
                  Disabled outline
                </Button>
              </div>
            </div>

            {/* leftIcon, rightIcon이 텍스트와 자연스럽게 정렬되는지 확인합니다. */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">Icons</p>
              <div className="flex flex-wrap gap-3">
                <Button leftIcon={<span aria-hidden="true">+</span>}>
                  Add expense
                </Button>
                <Button
                  variant="outline"
                  rightIcon={<span aria-hidden="true">→</span>}
                >
                  Next
                </Button>
              </div>
            </div>

            {/* fullWidth가 부모 영역 너비를 제대로 채우는지 확인합니다. */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">Full width</p>
              <Button fullWidth>Continue</Button>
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
