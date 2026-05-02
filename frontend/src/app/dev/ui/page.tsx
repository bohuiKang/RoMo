import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppShell } from "@/components/layout/AppShell";
import { BottomActionBar } from "@/components/layout/BottomActionBar";
import { PageContainer } from "@/components/layout/PageContainer";
import { Avatar } from "@/components/ui/Avatar";
import { AvatarStack } from "@/components/ui/AvatarStack";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";

export const metadata: Metadata = {
  title: "개발 UI | RoMo",
};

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

        {/* Input과 FormField 컴포넌트의 기본 입력, 안내 문구, 오류 상태를 확인합니다. */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Input / FormField
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              label, placeholder, hint, required, error, invalid 조합을
              확인합니다.
            </p>
          </div>

          <div className="space-y-5 rounded-[var(--radius-md)] border border-border bg-surface p-5 shadow-card">
            {/* 기본 label과 placeholder가 있는 입력 필드를 확인합니다. */}
            <FormField label="Plan name" htmlFor="showcase-plan-name">
              <Input
                id="showcase-plan-name"
                placeholder="여행 이름을 입력하세요"
              />
            </FormField>

            {/* required 표시와 hint 문구가 함께 보이는지 확인합니다. */}
            <FormField
              label="Member name"
              htmlFor="showcase-member-name"
              required
              hint="초대할 멤버의 이름을 입력합니다."
            >
              <Input id="showcase-member-name" placeholder="예: 김싸피" />
            </FormField>

            {/* invalid input border와 error message가 danger 색상으로 표시되는지 확인합니다. */}
            <FormField
              label="Budget"
              htmlFor="showcase-budget"
              error="예산은 0보다 큰 숫자로 입력해야 합니다."
            >
              <Input
                id="showcase-budget"
                inputMode="numeric"
                invalid
                placeholder="0"
                defaultValue="-1000"
              />
            </FormField>

            {/* disabled 입력 필드가 브라우저 기본 비활성 상태와 함께 보이는지 확인합니다. */}
            <FormField
              label="Invite code"
              htmlFor="showcase-invite-code"
              hint="초대 코드가 발급되면 자동으로 채워집니다."
            >
              <Input
                id="showcase-invite-code"
                disabled
                placeholder="자동 생성 예정"
              />
            </FormField>
          </div>
        </section>

        {/* Card와 Chip 컴포넌트의 surface, border, selected 상태를 확인합니다. */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Card / Chip
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Card의 기본 surface와 Chip의 기본, selected 상태를 확인합니다.
            </p>
          </div>

          <div className="space-y-5">
            {/* Card 기본 surface, border, shadow가 적용되는지 확인합니다. */}
            <Card className="p-5">
              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">
                  Basic card
                </p>
                <h3 className="text-lg font-semibold text-foreground">
                  제주 여행 정산
                </h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  여행 비용, 참여자, 정산 상태를 요약해서 보여주는 카드
                  예시입니다.
                </p>
              </div>
            </Card>

            {/* Card 안에서 정보 행과 액션 영역이 자연스럽게 배치되는지 확인합니다. */}
            <Card className="p-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Expense card
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-foreground">
                      저녁 식사
                    </h3>
                  </div>
                  <p className="shrink-0 text-base font-semibold text-foreground">
                    48,000원
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-[var(--radius-sm)] bg-surface-subtle p-3">
                    <p className="text-muted-foreground">결제자</p>
                    <p className="mt-1 font-medium text-foreground">김싸피</p>
                  </div>
                  <div className="rounded-[var(--radius-sm)] bg-surface-subtle p-3">
                    <p className="text-muted-foreground">참여자</p>
                    <p className="mt-1 font-medium text-foreground">4명</p>
                  </div>
                </div>
              </div>
            </Card>

            {/* Chip 기본 상태, selected 상태, disabled 상태를 한 줄에서 비교합니다. */}
            <Card className="p-5">
              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">Chips</p>
                <div className="flex flex-wrap gap-2">
                  <Chip selected>전체</Chip>
                  <Chip>식비</Chip>
                  <Chip>교통</Chip>
                  <Chip>숙소</Chip>
                  <Chip disabled>비활성</Chip>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Avatar와 AvatarStack 컴포넌트의 크기, fallback initial, +N 표시를 확인합니다. */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Avatar / AvatarStack
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              단일 Avatar 크기와 여러 멤버가 겹쳐 보이는 AvatarStack 상태를
              확인합니다.
            </p>
          </div>

          <Card className="space-y-5 p-5">
            {/* Avatar size별 원형 크기와 initial 텍스트 크기를 비교합니다. */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">Sizes</p>
              <div className="flex flex-wrap items-center gap-4">
                <Avatar name="김싸피" size="sm" />
                <Avatar name="이로모" size="md" />
                <Avatar name="박정산" size="lg" />
              </div>
            </div>

            {/* imageUrl이 없을 때 이름의 첫 글자가 fallback으로 표시되는지 확인합니다. */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">
                Fallback initials
              </p>
              <div className="flex flex-wrap gap-3">
                <Avatar name="Alice" />
                <Avatar name="Bob" />
                <Avatar name="최여행" />
                <Avatar name="" />
              </div>
            </div>

            {/* AvatarStack이 멤버를 겹쳐 보여주고 max 초과 인원을 +N으로 표시하는지 확인합니다. */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">
                AvatarStack
              </p>
              <AvatarStack
                max={4}
                members={[
                  { id: "1", name: "김싸피" },
                  { id: "2", name: "이로모" },
                  { id: "3", name: "박정산" },
                  { id: "4", name: "최여행" },
                  { id: "5", name: "정모임" },
                  { id: "6", name: "한친구" },
                ]}
              />
            </div>
          </Card>
        </section>
      </PageContainer>

      <BottomActionBar>
        <Button fullWidth>Primary action</Button>
      </BottomActionBar>
    </AppShell>
  );
}
