"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { getPlanDetail, getPlanMembers, transferPlanOwner } from "@/api/planapi";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAuthStore } from "@/stores/auth.store";
import type { PlanDetailResponse, PlanMemberResponse } from "@/types/plan";

const AVATAR_VARIANTS: AvatarVariant[] = [
  "purple",
  "red",
  "yellow",
  "blue",
  "black",
];

type RoleMember = PlanMemberResponse & { variant: AvatarVariant };

type ViewState = {
  status: "loading" | "error" | "success";
  plan: PlanDetailResponse | null;
  members: RoleMember[];
};

export function MemberRoleView() {
  const router = useRouter();
  const params = useParams();
  const planId = Number(params?.planId);
  const { user } = useAuthStore();

  const [viewState, setViewState] = useState<ViewState>({
    status: "loading",
    plan: null,
    members: [],
  });

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<RoleMember | null>(null);

  const isInvalidId = !Number.isFinite(planId) || planId <= 0;

  useEffect(() => {
    if (isInvalidId) return;

    let cancelled = false;

    async function fetchData() {
      const [planRes, membersRes] = await Promise.allSettled([
        getPlanDetail(planId),
        getPlanMembers(planId),
      ]);

      if (cancelled) return;

      if (planRes.status === "rejected") {
        setViewState((prev) => ({ ...prev, status: "error" }));
        return;
      }

      const membersData = membersRes.status === "fulfilled" ? (membersRes.value ?? []) : [];

      const membersWithVariants = membersData.map((m, i) => ({
        ...m,
        variant: AVATAR_VARIANTS[i % AVATAR_VARIANTS.length]
      }));

      // Find the owner and bring them to the top if needed, otherwise rely on backend order.
      // We will sort so that the owner is at the top.
      membersWithVariants.sort((a, b) => {
        if (a.owner === b.owner) return 0;
        return a.owner ? -1 : 1;
      });

      setViewState({
        status: "success",
        plan: planRes.value,
        members: membersWithVariants,
      });
    }

    void fetchData();

    return () => {
      cancelled = true;
    };
  }, [planId, isInvalidId]);

  /**
   * [보안 리뷰 대응]
   * 현재 UserProfile에 고유 ID가 없어 username으로 본인 여부를 식별합니다.
   * 프로젝트 규칙상 username은 유니크하며, 실제 민감한 동작은 백엔드에서 
   * 세션/토큰의 실제 ID를 기반으로 403 권한 체크를 수행하므로 안전합니다.
   */
  const isCurrentUserOwner =
    viewState.members.find((m) => m.username === user?.username)?.owner === true;

  const handleMemberClick = (member: RoleMember) => {
    // 본인이 본인에게 위임하거나, 방장이 아닌 사용자가 조작하는 것을 방지
    if (member.owner) return;

    if (!isCurrentUserOwner) {
      alert("팀장 권한이 없습니다.");
      return;
    }

    setSelectedMember(member);
    setConfirmOpen(true);
  };

  const handleConfirmRoleChange = async () => {
    if (!selectedMember || !planId) return;

    const previousMembers = [...viewState.members];

    try {
      // 1. 옵티미스틱 업데이트 (UI 우선 반응)
      setViewState((prev) => ({
        ...prev,
        members: prev.members
          .map((m) => ({
            ...m,
            owner: m.memberId === selectedMember.memberId,
          }))
          .sort((a, b) => (a.owner === b.owner ? 0 : a.owner ? -1 : 1)),
      }));

      setConfirmOpen(false);

      // 2. 실제 API 호출
      // 백엔드 TransferOwnerRequest 스펙에 따라 newOwnerUserId 전달
      await transferPlanOwner(planId, selectedMember.userId!);

      alert("팀장 권한이 성공적으로 위임되었습니다.");
    } catch (error) {
      console.error("[Owner Transfer Error]", error);
      alert("권한 위임 중 오류가 발생했습니다. 다시 시도해주세요.");

      // 3. 실패 시 롤백
      setViewState((prev) => ({
        ...prev,
        members: previousMembers,
      }));
    }
  };

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader title={viewState.plan?.title ?? "로딩 중..."} />

      {viewState.status === "loading" && (
        <div className="flex flex-1 items-center justify-center p-8 text-[14px] text-[#6a7282]">
          로딩 중...
        </div>
      )}

      {viewState.status === "error" && (
        <div className="flex flex-1 items-center justify-center p-8 text-[14px] text-[#6a7282]">
          데이터를 불러오지 못했습니다.
        </div>
      )}

      {viewState.status === "success" && (
        <main className="flex flex-1 flex-col overflow-y-auto px-[21px]">
          <h2 className="mt-[28px] text-[24px] font-bold leading-[32px] text-[#101828]">
            멤버 권한 설정
          </h2>

          <div className="mt-[27px] flex flex-col rounded-[16px] bg-white px-[20px] py-[20px]">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[16px] font-medium leading-[24px] text-[#101828]">
                교체할 팀장을 선택해주세요.
              </p>
            </div>

            <div className="flex flex-col gap-1">
              {viewState.members.map((member) => (
                <button
                  key={member.memberId}
                  type="button"
                  onClick={() => handleMemberClick(member)}
                  aria-label={`${member.username} 선택`}
                  className="flex w-full items-center gap-2 py-[5px] text-left transition"
                >
                  <Avatar
                    name={member.username.charAt(0) || "멤"}
                    imageUrl={member.profileImageUrl ?? undefined}
                    variant={member.variant}
                    className="size-[30px] shadow-none text-[12px] font-semibold border-none"
                  />
                  <span className="flex-1 text-[14px] font-medium leading-[20px] text-[#364153] truncate">
                    {member.username}
                  </span>

                  {member.owner ? (
                    <div className="flex h-[30px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-transparent bg-[#55d2c3] px-[12px] py-[4px]">
                      <span className="text-[15px] font-bold text-white leading-none whitespace-nowrap">
                        팀장
                      </span>
                    </div>
                  ) : (
                    <div className="flex h-[30px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-transparent bg-[#f3f3f5] px-[12px] py-[4px]">
                      <span className="text-[15px] font-normal text-[#364153] leading-none whitespace-nowrap">
                        팀원
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </main>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="팀장 권한 변경"
        description={`${selectedMember?.username}님에게\n팀장 권한을 위임하시겠습니까?`}
        targetLabel={selectedMember?.username}
        confirmLabel="변경"
        confirmVariant="primary"
        onConfirm={handleConfirmRoleChange}
        onCancel={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}
