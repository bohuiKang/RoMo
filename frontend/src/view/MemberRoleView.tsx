"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Users, Shield, Copy, Check, Info, RefreshCw } from "lucide-react";
import { ensureAuthenticated } from "@/api/client";
import { reissueInviteLink } from "@/api/memberapi";

import { getPlanDetail, getPlanMembers, transferPlanOwner, updatePlanPublicEditAllowed } from "@/api/planapi";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { logger } from "@/lib/logger";
import { useAuthStore } from "@/stores/auth.store";
import type { PlanDetailResponse, PlanMemberResponse } from "@/types/plan";
import { cn } from "@/lib/utils/cn";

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

type Tab = "members" | "permissions";

export function MemberRoleView() {
  const router = useRouter();
  const params = useParams();
  const planId = Number(params?.planId);
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<Tab>("members");
  const [viewState, setViewState] = useState<ViewState>({
    status: "loading",
    plan: null,
    members: [],
  });

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<RoleMember | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [loadingRefresh, setLoadingRefresh] = useState(false);
  const [refreshedInviteUrl, setRefreshedInviteUrl] = useState<string | null>(null);
  const [linkError, setLinkError] = useState("");

  const isInvalidId = !Number.isFinite(planId) || planId <= 0;

  useEffect(() => {
    // 멤버 권한 설정은 권한 위임/공개 편집 설정을 다루므로 refresh 세션이 만료됐으면 진입 전에 로그아웃 처리한다.
    void ensureAuthenticated().catch(() => undefined);
  }, []);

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

  const isCurrentUserOwner =
    viewState.members.find((m) => m.username === user?.username)?.owner === true;

  const handleMemberClick = (member: RoleMember) => {
    if (member.owner) return;

    if (!isCurrentUserOwner) {
      alert("팀장 권한이 없습니다.");
      return;
    }

    // 임시 멤버(userId === null)는 팀장 위임 불가
    if (member.userId === null || member.memberType === "TEMP") {
      alert("임시 멤버에게는 팀장 권한을 위임할 수 없습니다.");
      return;
    }

    setSelectedMember(member);
    setConfirmOpen(true);
  };

  const handleConfirmRoleChange = async () => {
    if (!selectedMember || !planId) return;

    // userId가 null이면 API 요청 불가 (방어 처리)
    if (selectedMember.userId === null) {
      alert("해당 멤버에게는 팀장 권한을 위임할 수 없습니다.");
      setConfirmOpen(false);
      return;
    }

    const previousMembers = [...viewState.members];

    try {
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
      // 권한 위임 직전에도 refresh 세션을 다시 확인해 만료 세션으로 권한 변경이 나가지 않게 한다.
      await ensureAuthenticated();
      await transferPlanOwner(planId, selectedMember.userId);
      alert("팀장 권한이 성공적으로 위임되었습니다.");
    } catch (error) {
      logger.error("팀장 권한 위임 실패", error, {
        planId,
        memberId: selectedMember.memberId,
        userId: selectedMember.userId,
      });
      alert("권한 위임 중 오류가 발생했습니다.");
      setViewState((prev) => ({ ...prev, members: previousMembers }));
    }
  };

  const handleTogglePublicEdit = async () => {
    if (!viewState.plan || !isCurrentUserOwner || isToggling) return;

    const newValue = !viewState.plan.publicEditAllowed;
    
    try {
      setIsToggling(true);
      // 공개 편집 권한 변경은 플랜 권한 정책을 바꾸므로 실행 직전에 refresh 세션을 확인한다.
      await ensureAuthenticated();
      
      // 낙관적 업데이트
      setViewState(prev => ({
        ...prev,
        plan: prev.plan ? { ...prev.plan, publicEditAllowed: newValue } : null
      }));

      await updatePlanPublicEditAllowed(planId, newValue);

    } catch (error) {
      logger.error("공동 수정 설정 변경 실패", error, {
        planId,
        isPublicEditAllowed: newValue,
      });
      alert("설정 변경 중 오류가 발생했습니다.");
      // 롤백
      setViewState(prev => ({
        ...prev,
        plan: prev.plan ? { ...prev.plan, publicEditAllowed: !newValue } : null
      }));
    } finally {
      setIsToggling(false);
    }
  };

  const currentInviteUrl = refreshedInviteUrl ??
    (viewState.plan?.inviteToken && typeof window !== "undefined"
      ? `${window.location.origin}/invite/${viewState.plan.inviteToken}`
      : null);

  const handleCopyLink = async () => {
    if (!currentInviteUrl) return;
    setLinkError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(currentInviteUrl);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = currentInviteUrl;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      setLinkError("링크 복사에 실패했습니다.");
    }
  };

  const handleRefreshLink = async () => {
    if (!Number.isFinite(planId) || planId <= 0 || loadingRefresh) return;
    setLinkError("");
    setLoadingRefresh(true);
    try {
      // 초대 링크 재발급도 멤버 권한 관리 작업이므로 만료 세션에서는 실행하지 않는다.
      await ensureAuthenticated();
      const result = await reissueInviteLink(planId);
      setRefreshedInviteUrl(result.inviteUrl);
    } catch {
      setLinkError("링크 재발급에 실패했습니다.");
    } finally {
      setLoadingRefresh(false);
    }
  };

  const handleBackToPlanDetail = () => {
    // 플랜 메뉴 하위 화면은 플랜 상세로 고정 복귀합니다.
    router.push(`/plans/${planId}`);
  };

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader title={viewState.plan?.title ?? "로딩 중..."} onBack={handleBackToPlanDetail} />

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

      {viewState.status === "success" && viewState.plan && (
        <main className="flex flex-1 flex-col overflow-y-auto pb-10">
          <div className="px-5 pt-7">
            <h2 className="text-[28px] font-bold tracking-tight text-[#101828]">
              플랜 관리
            </h2>
            <p className="mt-1 text-[15px] text-[#6a7282]">멤버 및 권한 설정을 관리합니다.</p>
          </div>

          {/* 탭 메뉴 */}
          <div className="mt-8 flex border-b border-[#f3f4f6] px-5">
            <button
              onClick={() => setActiveTab("members")}
              className={cn(
                "flex items-center gap-2 border-b-2 px-4 py-3 text-[15px] font-bold transition-all",
                activeTab === "members" 
                  ? "border-primary text-primary" 
                  : "border-transparent text-[#99a1af]"
              )}
            >
              <Users className="size-4" />
              참여 멤버
            </button>
            <button
              onClick={() => setActiveTab("permissions")}
              className={cn(
                "flex items-center gap-2 border-b-2 px-4 py-3 text-[15px] font-bold transition-all",
                activeTab === "permissions" 
                  ? "border-primary text-primary" 
                  : "border-transparent text-[#99a1af]"
              )}
            >
              <Shield className="size-4" />
              권한 설정
            </button>
          </div>

          <div className="mt-6 px-5">
            {activeTab === "members" ? (
              <div className="space-y-6">
                <div className="rounded-[24px] border border-[#f3f4f6] bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between px-1">
                    <span className="text-[14px] font-bold text-[#6a7282]">참여 인원 {viewState.members.length}명</span>
                    {isCurrentUserOwner && (
                      <span className="text-[12px] text-primary font-medium">클릭하여 팀장 위임</span>
                    )}
                  </div>
                  
                  <div className="divide-y divide-[#f9fafb]">
                    {viewState.members.map((member) => (
                      <button
                        key={member.memberId}
                        type="button"
                        onClick={() => handleMemberClick(member)}
                        className={cn(
                          "flex w-full items-center gap-4 py-4 transition first:pt-0 last:pb-0",
                          isCurrentUserOwner && !member.owner && member.memberType === "REAL" && "hover:bg-[#f9fafb] active:scale-[0.98]"
                        )}
                      >
                        <Avatar
                          name={member.username.charAt(0)}
                          imageUrl={member.profileImageUrl ?? undefined}
                          variant={member.variant}
                          className="size-12 text-[16px] font-bold"
                        />
                        <div className="flex flex-1 flex-col items-start min-w-0">
                          <span className="text-[16px] font-bold text-[#101828] truncate w-full text-left">
                            {member.username}
                            {member.username === user?.username && " (나)"}
                          </span>
                          <span className="text-[13px] text-[#6a7282]">
                            {member.owner ? "방장" : member.memberType === "TEMP" ? "임시 멤버" : "팀원"}
                          </span>
                        </div>

                        {member.owner && (
                          <div className="rounded-full bg-primary/10 px-3 py-1">
                            <span className="text-[12px] font-bold text-primary">Owner</span>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[24px] bg-primary/10 p-5">
                  <div className="flex gap-3">
                    <Info className="size-5 text-primary shrink-0" />
                    <p className="text-[13px] leading-relaxed text-primary">
                      팀장(Owner)은 플랜을 삭제하거나 멤버 권한을 위임할 수 있습니다. 위임하면 본인은 팀원으로 변경됩니다.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* 권한 토글 */}
                <div className="rounded-[24px] border border-[#f3f4f6] bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 pr-4">
                      <h3 className="text-[17px] font-bold text-[#101828]">링크로 조회/참여 허용</h3>
                      <p className="mt-1 text-[14px] leading-snug text-[#6a7282]">
                        링크가 있는 사람이 플랜을 미리 보고 가입할 수 있게 합니다. 편집은 가입한 멤버만 가능합니다.
                      </p>
                    </div>
                    <button
                      onClick={handleTogglePublicEdit}
                      disabled={!isCurrentUserOwner || isToggling}
                      className={cn(
                        "relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors focus:outline-none",
                        viewState.plan.publicEditAllowed ? "bg-primary" : "bg-[#e5e7eb]",
                        (!isCurrentUserOwner || isToggling) && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out mt-1",
                          viewState.plan.publicEditAllowed ? "translate-x-6" : "translate-x-1"
                        )}
                      />
                    </button>
                  </div>
                  {!isCurrentUserOwner && (
                    <div className="mt-4 border-t border-[#f9fafb] pt-4">
                      <p className="text-[12px] text-[#ff3b30]">이 설정은 팀장만 변경할 수 있습니다.</p>
                    </div>
                  )}
                </div>

                {/* 참여 링크 */}
                <div className="rounded-[24px] border border-[#f3f4f6] bg-white p-6 shadow-sm">
                  <h3 className="text-[17px] font-bold text-[#101828]">참여 링크 공유하기</h3>
                  <p className="mt-1 text-[14px] text-[#6a7282]">
                    멤버를 초대하거나 링크를 공유하세요.
                  </p>
                  
                  <div className="mt-4 flex items-center gap-2 overflow-hidden rounded-xl bg-[#f9fafb] p-2 pr-1 border border-[#f3f4f6]">
                    <div className="flex-1 truncate pl-2 text-[14px] text-[#364153]">
                      {currentInviteUrl ?? "생성된 토큰이 없습니다."}
                    </div>
                    <button
                      onClick={handleCopyLink}
                      disabled={loadingRefresh}
                      className={cn(
                        "flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-[14px] font-bold transition-all active:scale-95 disabled:opacity-50",
                        isCopied ? "bg-[#34c759] text-white" : "bg-white text-[#101828] shadow-sm border border-[#f3f4f6]"
                      )}
                    >
                      {isCopied ? (
                        <>
                          <Check className="size-4" />
                          복사됨
                        </>
                      ) : (
                        <>
                          <Copy className="size-4" />
                          복사
                        </>
                      )}
                    </button>
                    {isCurrentUserOwner && (
                      <button
                        onClick={handleRefreshLink}
                        disabled={loadingRefresh}
                        aria-label="참여 링크 새로 만들기"
                        title="참여 링크 새로 만들기"
                        className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[#d1d5db] bg-white text-[#364153] transition hover:bg-[#f9fafb] disabled:opacity-60"
                      >
                        <RefreshCw className={cn("size-4", loadingRefresh && "animate-spin")} strokeWidth={2} />
                      </button>
                    )}
                  </div>
                  {linkError && (
                    <p className="mt-3 rounded-[12px] bg-[#fff1f2] px-4 py-3 text-[13px] leading-5 text-[#be123c]">
                      {linkError}
                    </p>
                  )}
                </div>
              </div>
            )}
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
