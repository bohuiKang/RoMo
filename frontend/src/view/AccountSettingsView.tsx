"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Camera, Lock, UserX, ClipboardList } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { useAuthStore } from "@/stores/auth.store";
import { updateMyUsername, onboardUser, uploadProfileImage, deleteMyAccount } from "@/api/userapi";
import { logout } from "@/api/authapi";
import { ensureAuthenticated, getSafeDisplayErrorMessage } from "@/api/client";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthSelect } from "@/components/auth/AuthSelect";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { logger } from "@/lib/logger";
import { validateImageFile, compressImageWithFallback } from "@/lib/utils/imageUtils";
import type { UserProfile } from "@/types/auth";

const BANKS = [
  "NH농협", "KB국민", "신한", "우리", "하나", "IBK기업", "SC제일", "씨티",
  "대구", "부산", "광주", "제주", "전북", "경남", "새마을", "신협",
  "상호저축은행", "산림조합", "우체국", "카카오뱅크", "케이뱅크", "토스뱅크",
];

export function AccountSettingsView() {
  const { user, isLoading, setUser } = useAuthStore();

  if (isLoading) {
    return (
      <AppShell className="bg-background">
        <div className="flex flex-1 items-center justify-center">
          <p className="text-[#6a7282]">불러오는 중...</p>
        </div>
      </AppShell>
    );
  }

  if (!user) return null;

  return <AccountSettingsContent key={user.userId} user={user} setUser={setUser} />;
}

type AccountSettingsContentProps = {
  user: UserProfile;
  setUser: (user: UserProfile | null) => void;
};

function AccountSettingsContent({ user, setUser }: AccountSettingsContentProps) {
  const router = useRouter();
  const isLoading = false;

  const [username, setUsername] = useState(user?.username || "");
  const [bankName, setBankName] = useState(user?.bankName || "");
  const [accountNumber, setAccountNumber] = useState(user?.accountNumber || "");
  const [profileImageUrl, setProfileImageUrl] = useState(user?.profileImageUrl || "");
  const [previewUrl, setPreviewUrl] = useState(user?.profileImageUrl || "");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [showWithdrawalDialog, setShowWithdrawalDialog] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const compressionSeqRef = useRef(0);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    // 계정 설정은 민감 정보 수정 화면이라 진입 시 refresh 세션이 만료됐으면 전역 로그아웃 처리로 돌린다.
    void ensureAuthenticated().catch(() => undefined);
  }, []);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  if (isLoading) {
    return (
      <AppShell className="bg-background">
        <div className="flex flex-1 items-center justify-center">
          <p className="text-[#6a7282]">불러오는 중...</p>
        </div>
      </AppShell>
    );
  }

  if (!user) return null;

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageError(null);

    const validation = await validateImageFile(file);
    if (!validation.valid) {
      setImageError(validation.error ?? "올바르지 않은 파일입니다.");
      return;
    }

    const seq = ++compressionSeqRef.current;
    const localUrl = URL.createObjectURL(file);
    const previousBlobUrl = blobUrlRef.current;
    const previousPreviewUrl = previewUrl;
    blobUrlRef.current = localUrl;
    setPreviewUrl(localUrl);
    setIsUploading(true);
    try {
      const fileToUpload = await compressImageWithFallback(file);
      if (seq !== compressionSeqRef.current) return;
      const uploadedValue = await uploadProfileImage(fileToUpload);
      if (seq !== compressionSeqRef.current) return;
      if (previousBlobUrl) URL.revokeObjectURL(previousBlobUrl);
      setProfileImageUrl(uploadedValue);
    } catch (error) {
      if (seq !== compressionSeqRef.current) return;
      URL.revokeObjectURL(localUrl);
      blobUrlRef.current = previousBlobUrl;
      logger.error("프로필 이미지 업로드 실패", error);
      setImageError(getSafeDisplayErrorMessage(error, "이미지 업로드 중 오류가 발생했습니다."));
      setPreviewUrl(previousPreviewUrl);
    } finally {
      if (seq === compressionSeqRef.current) setIsUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      setIsSaving(true);
      if (username !== user.username) {
        await updateMyUsername(username);
      }

      const updatedUser = await onboardUser({
        username,
        profileImageUrl,
        bankName: bankName || undefined,
        accountNumber: accountNumber || undefined,
      });

      setUser(updatedUser);
      setAccountNumber(updatedUser.accountNumber || "");

      alert("정보가 수정되었습니다.");
      router.back();
    } catch (error) {
      logger.error("계정 설정 수정 실패", error);
      alert("수정 중 오류가 발생했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleWithdrawal = () => {
    setShowWithdrawalDialog(true);
  };

  const handleWithdrawalConfirm = async () => {
    if (isWithdrawing) return;
    try {
      setIsWithdrawing(true);
      await deleteMyAccount();
      await logout().catch(() => {});
      setUser(null);
      setShowWithdrawalDialog(false);
      router.push("/login");
    } catch (error) {
      logger.error("회원 탈퇴 처리 실패", error);
      alert("탈퇴 처리 중 오류가 발생했습니다. 다시 시도해 주세요.");
      setShowWithdrawalDialog(false);
    } finally {
      setIsWithdrawing(false);
    }
  };

  return (
    <AppShell className="bg-background">
      <ConfirmDialog
        open={showWithdrawalDialog}
        title="정말 탈퇴하시겠어요?"
        description={"탈퇴하면 모든 데이터가 영구 삭제되며\n복구할 수 없습니다."}
        confirmLabel={isWithdrawing ? "처리 중..." : "탈퇴하기"}
        cancelLabel="취소"
        confirmVariant="danger"
        onConfirm={handleWithdrawalConfirm}
        onCancel={() => { if (!isWithdrawing) setShowWithdrawalDialog(false); }}
      />
      {/* 상단 네비게이션 */}
      <header className="flex h-[65px] shrink-0 items-center px-5">
        <button
          onClick={() => {
            // 마이페이지 하위 화면은 히스토리 대신 /me로 고정 복귀합니다.
            router.push("/me");
          }}
          className="flex size-8 items-center justify-center text-[#364153]"
        >
          <ChevronLeft className="size-6" />
        </button>
      </header>

      <main className="flex flex-1 flex-col gap-8 px-5 pb-12 overflow-y-auto">
        <div className="flex flex-col gap-2">
          <h1 className="text-[30px] font-bold leading-9 text-[#101828]">계정 설정</h1>
          <p className="text-[15px] text-[#6a7282]">나의 프로필과 결제 정보를 관리합니다.</p>
        </div>

        {/* 프로필 이미지 섹션 */}
        <section className="flex flex-col items-center">
          <div className="relative">
            <Avatar
              name={username || user.email}
              imageUrl={previewUrl ?? undefined}
              size="lg"
              className="size-32 text-4xl shadow-sm"
            />
            <label
              htmlFor="profile-settings-upload"
              className="absolute bottom-1 right-1 flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-white text-[#364153] shadow-md transition hover:bg-gray-50 active:scale-95"
            >
              <Camera className="size-5" />
              <input 
                id="profile-settings-upload"
                type="file" 
                accept="image/*" 
                onChange={handleImageChange} 
                className="hidden" 
              />
            </label>
            {isUploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/10 rounded-full">
                <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (blobUrlRef.current) {
                URL.revokeObjectURL(blobUrlRef.current);
                blobUrlRef.current = null;
              }
              setProfileImageUrl("");
              setPreviewUrl("");
            }}
            className="mt-3 text-xs text-[#6a7282] underline underline-offset-4 hover:text-[#364153]"
          >
            기본 이미지로 변경
          </button>
          {imageError ? <p className="mt-2 text-sm text-[#fb2c36]">{imageError}</p> : null}
        </section>

        {/* 기본 정보 섹션 */}
        <div className="flex flex-col gap-6">
          <AuthField label="닉네임" required hint="멤버들이 보게 될 이름이에요.">
            <AuthInput
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="닉네임을 입력해 주세요."
            />
          </AuthField>

          <AuthField label="이메일">
            <AuthInput
              value={user.email}
              disabled
            />
          </AuthField>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <AuthField label="은행명(선택)" hint="정산 받을 은행을 선택해 주세요.">
              <AuthSelect
                value={bankName}
                onChange={(val) => setBankName(val)}
                options={BANKS}
                placeholder="은행 선택"
              />
            </AuthField>

            <AuthField label="계좌번호(선택)" hint="하이픈(-) 없이 입력해 주세요.">
              <AuthInput
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="계좌번호 입력"
                maxLength={20}
              />
            </AuthField>
          </div>
        </div>

        {/* 기타 설정 */}
        <div className="mt-4 flex flex-col gap-4">
          <h2 className="text-[14px] font-bold text-[#6a7282] uppercase tracking-wider px-1">기타 설정</h2>
          
          <div className="flex flex-col gap-3">
            {user.hasPassword && (
              <button 
                // 계정 설정의 비밀번호 변경 항목을 전용 변경 페이지로 연결한다.
                onClick={() => router.push("/me/settings/password")}
                className="flex w-full items-center justify-between rounded-2xl border border-[#f3f4f6] bg-white p-5 transition active:scale-[0.98] shadow-sm"
              >
                <div className="flex items-center gap-3 text-[#101828]">
                  <Lock className="size-5 text-[#6a7282]" />
                  <span className="text-[16px] font-medium">비밀번호 변경</span>
                </div>
                <ChevronLeft className="size-5 text-[#99a1af] rotate-180" />
              </button>
            )}

            <div className="rounded-2xl border border-[#f3f4f6] bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3 text-[#6a7282] mb-4">
                <ClipboardList className="size-5" />
                <span className="text-[16px] font-medium text-[#101828]">약관</span>
              </div>
              <div className="flex flex-col divide-y divide-[#f9fafb]">
                <button 
                  onClick={() => router.push("/terms/service?from=/me/settings")}
                  className="flex items-center justify-between py-3 text-[15px] text-[#364153] hover:text-[#101828]"
                >
                  서비스 이용약관
                  <ChevronLeft className="size-4 text-[#99a1af] rotate-180" />
                </button>
                <button 
                  onClick={() => router.push("/terms/privacy?from=/me/settings")}
                  className="flex items-center justify-between py-3 text-[15px] text-[#364153] hover:text-[#101828]"
                >
                  개인정보 처리방침
                  <ChevronLeft className="size-4 text-[#99a1af] rotate-180" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 하단 버튼 */}
        <div className="mt-4 flex flex-col gap-3">
          <Button
            onClick={handleSaveProfile}
            disabled={isSaving || isUploading}
            fullWidth
            className="h-14 text-lg font-bold shadow-lg"
          >
            {isSaving ? "저장 중..." : "설정 저장하기"}
          </Button>

          <button 
            onClick={handleWithdrawal}
            className="flex w-full items-center justify-center gap-2 py-4 text-[#ff3b30] text-[14px] font-medium"
          >
            <UserX className="size-4" />
            회원 탈퇴하기
          </button>
        </div>
      </main>
    </AppShell>
  );
}
