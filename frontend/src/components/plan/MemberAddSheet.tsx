"use client";

import {
  useState,
  useRef,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { X, Pencil, Check, Loader2, Copy, RefreshCw } from "lucide-react";
import { reissueInviteLink } from "@/api/memberapi";
import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { cn } from "@/lib/utils/cn";

// ─── 타입 ─────────────────────────────────────────────────────────────────────

export type SheetMember = {
  id: string;
  /** 전체 이름. Avatar 이니셜은 내부에서 fullName.slice(0, 1)로 파생합니다. */
  fullName: string;
  variant: AvatarVariant;
  /** 프로필 이미지 URL. 있으면 이니셜 대신 사진을 표시합니다. */
  imageUrl?: string | null;
  /** true이면 임시(TEMP) 멤버 — 수정/삭제 가능. false이면 실제 유저(REAL)로 해당 조작 UI 숨김. */
  isTemp?: boolean;
};

export type MemberAddSheetProps = {
  /** 시트 열림 여부 */
  open: boolean;
  /** 시트 닫기 콜백 */
  onClose: () => void;
  /** 초기 멤버 목록 (선택) — API 연동 시 서버 응답으로 교체 */
  initialMembers?: SheetMember[];

  /**
   * 멤버 추가 콜백.
   * API 연동 시: POST /plans/{planId}/members 등을 여기서 호출합니다.
   * @param memberName 입력된 전체 이름
   * @returns 서버가 발급한 실제 멤버 ID를 반환하면 낙관적 tempId를 교체합니다.
   *          ID를 반환하지 않으면 tempId가 그대로 유지됩니다(API 미연동 상태).
   */
  onAdd?: (memberName: string) => Promise<{ id: string } | void> | { id: string } | void;

  /**
   * 멤버 삭제 콜백.
   * API 연동 시: DELETE /plans/{planId}/members/{memberId} 등을 여기서 호출합니다.
   * @param memberId 삭제할 멤버의 id
   */
  onRemove?: (memberId: string) => Promise<void> | void;

  /**
   * 멤버 이름 수정 콜백.
   * API 연동 시: PATCH /plans/{planId}/members/{memberId} 등을 여기서 호출합니다.
   * @param memberId 수정할 멤버의 id
   * @param newName  변경된 전체 이름
   */
  onEdit?: (memberId: string, newName: string) => Promise<void> | void;

  /** 플랜 소유자 여부. true일 때만 멤버 추가/수정/삭제 UI가 활성화됩니다. */
  isOwner?: boolean;
  /** 초대 링크용 토큰. 전달 시 하단에 참여 링크 섹션이 표시됩니다. */
  inviteToken?: string | null;
  /** 링크 재발급 API 호출에 필요한 플랜 ID. isOwner가 true일 때만 사용됩니다. */
  planId?: number;
};

// ─── 상수 ─────────────────────────────────────────────────────────────────────

const MAX_MEMBERS = 10;
const MAX_NAME_LENGTH = 20;

// ─── 색상 팔레트 (순환 배정) ───────────────────────────────────────────────────

const VARIANT_CYCLE: AvatarVariant[] = ["purple", "red", "yellow", "blue"];

// 초대 URL의 origin은 클라이언트에서만 확정되므로 하이드레이션 불일치를 피하기 위해 스냅샷으로 읽는다.
function subscribeOrigin(listener: () => void) {
  void listener;
  return () => {};
}

function getOriginSnapshot() {
  return typeof window === "undefined" ? "" : window.location.origin;
}

function getServerOriginSnapshot() {
  return "";
}

function nextVariant(members: SheetMember[]): AvatarVariant {
  return VARIANT_CYCLE[members.length % VARIANT_CYCLE.length];
}

// ─── 컴포넌트 ─────────────────────────────────────────────────────────────────

export function MemberAddSheet({
  open,
  onClose,
  initialMembers = [],
  onAdd,
  onRemove,
  onEdit,
  isOwner = false,
  inviteToken,
  planId,
}: MemberAddSheetProps) {
  // ── 로컬 UI 상태 ────────────────────────────────────────────────────────────
  const [members, setMembers] = useState<SheetMember[]>(initialMembers);
  const [inputValue, setInputValue] = useState("");

  // 편집 중인 멤버 id → null이면 편집 모드 아님
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  // 각 액션별 로딩 ID 집합 (동시에 여러 행이 로드 중일 수 있음)
  const [addLoading, setAddLoading] = useState(false);
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());

  // 삭제 확인 모달: 삭제 대상 멤버 id (null이면 모달 닫힘)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const deleteTarget = members.find((m) => m.id === deleteTargetId) ?? null;

  const inputRef = useRef<HTMLInputElement>(null);
  const copyTimeoutRef = useRef<number | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [loadingRefresh, setLoadingRefresh] = useState(false);
  const [linkError, setLinkError] = useState("");
  // 서버 초기 렌더는 빈 origin, 클라이언트 하이드레이션 이후에는 실제 origin을 사용한다.
  const origin = useSyncExternalStore(
    subscribeOrigin,
    getOriginSnapshot,
    getServerOriginSnapshot,
  );
  const baseInviteUrl = useMemo(
    () => (inviteToken ? `${origin}/invite/${inviteToken}` : null),
    [inviteToken, origin],
  );
  const [refreshedInvite, setRefreshedInvite] = useState<{
    inviteToken?: string | null;
    inviteUrl: string | null;
  } | null>(null);
  const inviteUrl =
    refreshedInvite && refreshedInvite.inviteToken === inviteToken
      ? refreshedInvite.inviteUrl
      : baseInviteUrl;

  async function handleCopyLink() {
    if (!inviteUrl) return;
    setLinkError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = inviteUrl;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setIsCopied(true);
      // 복사 완료 표시 타이머가 언마운트 이후 setState를 호출하지 않도록 기존 타이머를 정리한다.
      if (copyTimeoutRef.current) {
        window.clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = window.setTimeout(() => {
        setIsCopied(false);
        copyTimeoutRef.current = null;
      }, 2000);
    } catch {
      setLinkError("링크 복사에 실패했습니다.");
    }
  }

  async function handleRefreshLink() {
    if (!planId || loadingRefresh) return;
    setLinkError("");
    setLoadingRefresh(true);
    try {
      const result = await reissueInviteLink(planId);
      setRefreshedInvite({ inviteToken: result.inviteToken, inviteUrl: result.inviteUrl });
    } catch {
      setLinkError("링크 재발급에 실패했습니다.");
    } finally {
      setLoadingRefresh(false);
    }
  }

  // ── 시트 열릴 때 포커스 & initialMembers 동기화 ─────────────────────────────
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        setMembers(initialMembers);
        inputRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    }
    // open이 닫힐 때 입력값·편집 상태 초기화
    const timer = setTimeout(() => {
      setInputValue("");
      setEditingId(null);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    // 시트가 닫히거나 컴포넌트가 사라질 때 복사 완료 초기화 타이머를 정리한다.
    return () => {
      if (copyTimeoutRef.current) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  // ── 로딩 헬퍼 ───────────────────────────────────────────────────────────────
  function markLoading(id: string) {
    setLoadingIds((prev) => new Set(prev).add(id));
  }
  function unmarkLoading(id: string) {
    setLoadingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  // ── 멤버 관리 ────────────────────────────────────────────────────────────────
  async function handleAdd() {
    const fullName = inputValue.trim();
    if (!fullName || addLoading || members.length >= MAX_MEMBERS) return;

    // 낙관적 업데이트: UI를 먼저 반영 (name은 fullName에서 파생)
    const tempId = `temp-${Date.now()}`;
    const optimistic: SheetMember = {
      id: tempId,
      fullName,
      variant: nextVariant(members),
      isTemp: true,
    };
    setMembers((prev) => [...prev, optimistic]);
    setInputValue("");

    if (onAdd) {
      setAddLoading(true);
      try {
        const result = await onAdd(fullName);
        // 서버가 실제 ID를 반환하면 tempId를 실제 ID로 교체
        if (result?.id) {
          setMembers((prev) =>
            prev.map((m) => (m.id === tempId ? { ...m, id: result.id } : m)),
          );
        }
      } catch {
        // 실패 시 낙관적 항목 롤백
        setMembers((prev) => prev.filter((m) => m.id !== tempId));
        setInputValue(fullName); // 입력값 복원
      } finally {
        setAddLoading(false);
      }
    }

    inputRef.current?.focus();
  }

  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") handleAdd();
  }

  // ── 멤버 삭제 ────────────────────────────────────────────────────────────────
  async function handleRemove(id: string) {
    if (loadingIds.has(id)) return;

    // 낙관적 업데이트: 원래 index와 멤버를 기억해 둠
    const originalIndex = members.findIndex((m) => m.id === id);
    const removed = members[originalIndex];
    setMembers((prev) => prev.filter((m) => m.id !== id));
    if (editingId === id) setEditingId(null);

    if (onRemove) {
      markLoading(id);
      try {
        await onRemove(id);
      } catch {
        // 실패 시 원래 위치에 복원
        if (removed) {
          setMembers((prev) => {
            const next = [...prev];
            next.splice(originalIndex, 0, removed);
            return next;
          });
        }
      } finally {
        unmarkLoading(id);
      }
    }
  }

  // ── 삭제 확인 모달 제어 ──────────────────────────────────────────────────────
  /** 삭제 버튼 클릭 → 확인 모달 열기 */
  function requestRemove(id: string) {
    if (loadingIds.has(id)) return;
    setDeleteTargetId(id);
  }

  /** 확인 모달에서 "삭제" → 실제 삭제 실행 */
  async function confirmRemove() {
    if (!deleteTargetId) return;
    const id = deleteTargetId;
    setDeleteTargetId(null);
    await handleRemove(id);
  }

  /** 확인 모달 취소 */
  function cancelRemove() {
    setDeleteTargetId(null);
  }

  // ── 멤버 편집 ────────────────────────────────────────────────────────────────
  function handleEditStart(member: SheetMember) {
    setEditingId(member.id);
    setEditValue(member.fullName);
  }

  async function handleEditConfirm(id: string) {
    const newName = editValue.trim();
    if (!newName || loadingIds.has(id)) return;

    const original = members.find((m) => m.id === id);

    // 낙관적 업데이트 (name 필드 없음 — fullName에서 파생)
    setMembers((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, fullName: newName } : m,
      ),
    );
    setEditingId(null);

    if (onEdit) {
      markLoading(id);
      try {
        await onEdit(id, newName);
      } catch {
        // 실패 시 롤백
        if (original) {
          setMembers((prev) =>
            prev.map((m) => (m.id === id ? original : m)),
          );
        }
      } finally {
        unmarkLoading(id);
      }
    }
  }

  function handleEditKeyDown(e: KeyboardEvent<HTMLInputElement>, id: string) {
    if (e.key === "Enter") handleEditConfirm(id);
    if (e.key === "Escape") setEditingId(null);
  }

  // ── 오버레이 클릭 닫기 ───────────────────────────────────────────────────────
  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  // ── 렌더 ────────────────────────────────────────────────────────────────────
  return (
    <>
      {/* 딤 배경 오버레이 */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/40 transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
        )}
        onClick={handleOverlayClick}
        aria-hidden="true"
      />

      {/* 바텀 시트 */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-sheet-title"
        className={cn(
          "fixed bottom-0 left-1/2 z-50 w-full max-w-[var(--app-max-width)] -translate-x-1/2",
          "rounded-t-[20px] bg-white px-5 pb-8 pt-5 shadow-[0_-4px_24px_rgba(0,0,0,0.12)]",
          "transition-transform duration-300 ease-out",
          open ? "translate-y-0" : "translate-y-full",
        )}
      >
        {/* ── 헤더 ── */}
        <div className="mb-5 flex items-center justify-between">
          <h2 id="member-sheet-title" className="text-[18px] font-bold leading-6 text-[#101828]">멤버 관리</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex size-8 items-center justify-center rounded-full text-[#6a7282] transition hover:bg-[#f3f4f6]"
          >
            <X className="size-5" strokeWidth={2} />
          </button>
        </div>

        {/* ── 비소유자 안내 문구 ── */}
        {!isOwner && (
          <p className="mb-4 text-[12px] text-[#9ca3af]">멤버 추가는 방장만 가능합니다.</p>
        )}

        {/* ── 이름 입력 행 (소유자에게만 노출) ── */}
        {isOwner && (
          <div className="mb-5">
            <p className="mb-1.5 text-[12px] leading-4 text-[#6a7282]">이름</p>
            <div className="flex gap-2">
              <label className="flex h-11 flex-1 items-center rounded-[12px] border border-transparent bg-[#f3f4f6] px-4 transition-colors focus-within:border-[#55d2c3]/60 focus-within:ring-1 focus-within:ring-[#55d2c3]/40 hover:border-[#55d2c3]/40">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="멤버 이름을 입력하세요"
                  disabled={addLoading || members.length >= MAX_MEMBERS}
                  maxLength={MAX_NAME_LENGTH}
                  className="min-w-0 flex-1 bg-transparent text-[14px] text-[#101828] outline-none placeholder:text-[#9ca3af] disabled:cursor-not-allowed"
                />
                <span className="ml-2 shrink-0 text-[11px] text-[#9ca3af]">
                  {inputValue.length}/{MAX_NAME_LENGTH}
                </span>
              </label>

              {/* 추가 버튼 */}
              <button
                type="button"
                onClick={handleAdd}
                disabled={!inputValue.trim() || addLoading || members.length >= MAX_MEMBERS}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-[#55d2c3] px-4 text-[14px] font-medium text-white transition hover:brightness-95 disabled:opacity-40"
              >
                {addLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "추가"
                )}
              </button>
            </div>
            {members.length >= MAX_MEMBERS && (
              <p className="mt-1.5 text-[11px] text-[#da4346]">최대 {MAX_MEMBERS}명까지 추가할 수 있습니다.</p>
            )}
          </div>
        )}

        {/* ── 멤버 목록 ── */}
        {members.length > 0 && (
          <div>
            <p className="mb-3 text-[14px] font-bold leading-5 text-[#101828]">
              멤버목록
              <span className="ml-2 text-[12px] font-normal text-[#9ca3af]">{members.length}/{MAX_MEMBERS}</span>
            </p>
            <ul className="flex flex-col gap-0.5 max-h-[260px] overflow-y-auto pr-1">
              {members.map((member) => {
                const isRowLoading = loadingIds.has(member.id);
                // 소유자이면서 TEMP 멤버일 때만 편집 가능
                const canEdit = isOwner && member.isTemp === true;
                return (
                  <li
                    key={member.id}
                    className={cn(
                      "flex items-center gap-3 rounded-[12px] px-1 py-2 transition hover:bg-[#f9fafb]",
                      isRowLoading && "opacity-50",
                    )}
                  >
                    {/* 아바타: 프로필 이미지 우선, 없으면 이니셜 표시 */}
                    <Avatar
                      name={member.fullName}
                      variant={member.variant}
                      imageUrl={member.imageUrl ?? undefined}
                      className="size-9 shrink-0 text-[14px]"
                    />

                    {/* 이름 — 편집 모드 분기 */}
                    {editingId === member.id ? (
                      <input
                        autoFocus
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => handleEditKeyDown(e, member.id)}
                        maxLength={MAX_NAME_LENGTH}
                        className="min-w-0 flex-1 rounded-[8px] border border-[#55d2c3]/60 bg-[#f3f4f6] px-3 py-1 text-[14px] text-[#101828] outline-none"
                      />
                    ) : (
                      <span className="flex-1 text-[14px] font-medium leading-5 text-[#101828]">
                        {member.fullName}
                      </span>
                    )}

                    {/* REAL 멤버: 편집 불가 뱃지 */}
                    {!canEdit && (
                      <span className="shrink-0 rounded-full bg-[#f3f4f6] px-2.5 py-1 text-[11px] font-medium text-[#6a7282]">
                        참여중
                      </span>
                    )}

                    {/* 행 로딩 스피너 */}
                    {canEdit && (
                      isRowLoading ? (
                        <Loader2 className="size-4 animate-spin text-[#6a7282]" />
                      ) : editingId === member.id ? (
                        /* 편집 확인 버튼 */
                        <button
                          type="button"
                          onClick={() => handleEditConfirm(member.id)}
                          aria-label="수정 완료"
                          className="flex size-8 items-center justify-center rounded-full text-[#55d2c3] transition hover:bg-[#f3f4f6]"
                        >
                          <Check className="size-4" strokeWidth={2.5} />
                        </button>
                      ) : (
                        /* 편집 시작 버튼 */
                        <button
                          type="button"
                          onClick={() => handleEditStart(member)}
                          aria-label={`${member.fullName} 수정`}
                          className="flex size-8 items-center justify-center rounded-full text-[#6a7282] transition hover:bg-[#f3f4f6]"
                        >
                          <Pencil className="size-4" strokeWidth={2} />
                        </button>
                      )
                    )}

                    {/* 삭제 버튼 — REAL 멤버 및 로딩 중엔 숨김 */}
                    {canEdit && !isRowLoading && (
                      <button
                        type="button"
                        onClick={() => requestRemove(member.id)}
                        aria-label={`${member.fullName} 삭제`}
                        className="flex size-8 items-center justify-center rounded-full text-[#6a7282] transition hover:bg-[#f3f4f6] hover:text-[#da4346]"
                      >
                        <X className="size-4" strokeWidth={2} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* ── 참여 링크 ── */}
        {inviteUrl && (
          <div className="mt-5 border-t border-[#f3f4f6] pt-5">
            <p className="mb-2 text-[14px] font-bold text-[#101828]">참여 링크 공유하기</p>
            <div className="flex items-center gap-2 overflow-hidden rounded-xl border border-[#f3f4f6] bg-[#f9fafb] p-2 pr-1">
              <span className="flex-1 truncate pl-2 text-[13px] text-[#364153]">{inviteUrl}</span>
              <button
                type="button"
                onClick={handleCopyLink}
                disabled={loadingRefresh}
                className={cn(
                  "flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-bold transition-all active:scale-95 disabled:opacity-50",
                  isCopied ? "bg-[#34c759] text-white" : "border border-[#f3f4f6] bg-white text-[#101828] shadow-sm",
                )}
              >
                {isCopied ? (
                  <><Check className="size-4" />복사됨</>
                ) : (
                  <><Copy className="size-4" />복사</>
                )}
              </button>
              {isOwner && planId != null && (
                <button
                  type="button"
                  onClick={handleRefreshLink}
                  disabled={loadingRefresh}
                  aria-label="참여 링크 새로 만들기"
                  title="참여 링크 새로 만들기"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#f3f4f6] bg-white text-[#364153] shadow-sm transition hover:bg-[#f9fafb] disabled:opacity-50"
                >
                  <RefreshCw className={cn("size-4", loadingRefresh && "animate-spin")} strokeWidth={2} />
                </button>
              )}
            </div>
          </div>
        )}

        {linkError && (
          <p className="mt-3 rounded-[12px] bg-[#fff1f2] px-4 py-3 text-[13px] leading-5 text-[#be123c]">
            {linkError}
          </p>
        )}
      </div>

      {/* ── 삭제 확인 모달 ── */}
      <ConfirmDialog
        open={!!deleteTargetId}
        title="멤버를 삭제하시겠습니까?"
        description={`삭제된 멤버는 복구할 수 없으며,\n관련 데이터가 손실될 수 있습니다.`}
        targetLabel={deleteTarget?.fullName}
        confirmLabel="삭제"
        confirmVariant="danger"
        onConfirm={confirmRemove}
        onCancel={cancelRemove}
      />
    </>
  );
}
