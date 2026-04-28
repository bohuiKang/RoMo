"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Save, User as UserIcon, CreditCard, Lock, UserX, ClipboardList } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { useAuthStore } from "@/stores/auth.store";
import { updateMyUsername, onboardUser, uploadProfileImage } from "@/api/userapi";
import { cn } from "@/lib/utils/cn";

export function AccountSettingsView() {
  const router = useRouter();
  const { user, isLoading } = useAuthStore();

  const [username, setUsername] = useState(user?.username || "");
  const [bankName, setBankName] = useState(user?.bankName || "");
  const [accountNumber, setAccountNumber] = useState(user?.accountNumber || "");
  const [profileImageUrl, setProfileImageUrl] = useState(user?.profileImageUrl || "");
  const [previewUrl, setPreviewUrl] = useState(user?.profileImageUrl || "");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  if (isLoading) {
    return (
      <AppShell className="bg-[#f9fafb]">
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

    // 1. 즉시 로컬 프리뷰 생성
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);

    try {
      setIsUploading(true);
      // 2. S3 업로드
      const uploadedValue = await uploadProfileImage(file);
      // 3. 서버에서 받은 경로 저장 (저장 버튼 누를 때 사용)
      setProfileImageUrl(uploadedValue);
    } catch (error) {
      console.error(error);
      alert("이미지 업로드 중 오류가 발생했습니다.");
      // 실패 시 원래 이미지로 복구
      setPreviewUrl(profileImageUrl);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      setIsSaving(true);
      // 닉네임 업데이트
      if (username !== user.username) {
        await updateMyUsername(username);
      }
      
      // 프로필 이미지 업데이트 (변경된 경우에만)
      if (profileImageUrl !== user.profileImageUrl) {
        await onboardUser({
          username,
          profileImageUrl,
          bankName,
          accountNumber
        });
        // 전역 상태 업데이트는 router.refresh()나 별도 로직으로 처리
      } else {
        // 계좌 정보만 업데이트
        await onboardUser({
          username,
          profileImageUrl: user.profileImageUrl,
          bankName,
          accountNumber
        });
      }
      
      alert("정보가 수정되었습니다.");
      router.refresh();
      router.back();
    } catch (error) {
      console.error(error);
      alert("수정 중 오류가 발생했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleWithdrawal = () => {
    if (confirm("정말로 탈퇴하시겠습니까? 모든 데이터가 삭제됩니다.")) {
      // 탈퇴 API 연결 필요
      alert("탈퇴 처리는 준비 중입니다.");
    }
  };

  return (
    <AppShell className="bg-[#f9fafb]">
      {/* 상단 네비게이션 */}
      <header className="flex h-16 items-center justify-between border-b border-[#f3f4f6] bg-white px-5">
        <button onClick={() => router.back()} className="p-1">
          <ChevronLeft className="size-6 text-[#101828]" />
        </button>
        <h1 className="text-[18px] font-bold text-[#101828]">계정 설정</h1>
        <button 
          onClick={handleSaveProfile} 
          disabled={isSaving || isUploading}
          className="text-[16px] font-medium text-[#007aff] disabled:opacity-50"
        >
          {isSaving ? "저장 중" : "저장"}
        </button>
      </header>

      <main className="flex flex-1 flex-col gap-6 px-5 py-8 overflow-y-auto">
        {/* 프로필 이미지 섹션 */}
        <section className="flex flex-col items-center justify-center py-4">
          <div className="relative">
            <div className="size-24 overflow-hidden rounded-full border-2 border-white bg-white shadow-sm">
              {previewUrl ? (
                <img 
                  src={previewUrl} 
                  alt="프로필" 
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center bg-[#f3f4f6]">
                  <UserIcon className="size-10 text-[#99a1af]" />
                </div>
              )}
              {isUploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <div className="size-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                </div>
              )}
            </div>
            <label className="absolute bottom-0 right-0 flex size-8 cursor-pointer items-center justify-center rounded-full bg-[#101828] text-white shadow-md transition active:scale-90">
              <UserIcon className="size-4" />
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleImageChange} 
                className="hidden" 
              />
            </label>
          </div>
          <p className="mt-3 text-[14px] font-medium text-[#6a7282]">프로필 사진 변경</p>
        </section>

        {/* 프로필 섹션 */}
        <section>
          <div className="mb-3 flex items-center gap-2 px-1">
            <UserIcon className="size-4 text-[#6a7282]" />
            <h2 className="text-[14px] font-semibold text-[#6a7282] uppercase tracking-wider">기본 정보</h2>
          </div>
          <div className="rounded-[24px] border border-[#f3f4f6] bg-white p-5 space-y-4">
            <div>
              <label className="text-[13px] font-medium text-[#99a1af] ml-1">닉네임</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="닉네임을 입력하세요"
                className="mt-1 w-full rounded-xl border border-[#f3f4f6] bg-[#f9fafb] px-4 py-3 text-[16px] outline-none focus:border-[#007aff] transition-all"
              />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#99a1af] ml-1">이메일</label>
              <input
                type="text"
                value={user.email}
                disabled
                className="mt-1 w-full rounded-xl border border-[#f3f4f6] bg-[#f3f4f6] px-4 py-3 text-[16px] text-[#99a1af]"
              />
            </div>
          </div>
        </section>

        {/* 계좌 정보 섹션 */}
        <section>
          <div className="mb-3 flex items-center gap-2 px-1">
            <CreditCard className="size-4 text-[#6a7282]" />
            <h2 className="text-[14px] font-semibold text-[#6a7282] uppercase tracking-wider">정산 정보</h2>
          </div>
          <div className="rounded-[24px] border border-[#f3f4f6] bg-white p-5 space-y-4">
            <div>
              <label className="text-[13px] font-medium text-[#99a1af] ml-1">은행명</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="예: 우리은행"
                className="mt-1 w-full rounded-xl border border-[#f3f4f6] bg-[#f9fafb] px-4 py-3 text-[16px] outline-none focus:border-[#007aff] transition-all"
              />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#99a1af] ml-1">계좌번호</label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="하이픈(-) 없이 입력"
                className="mt-1 w-full rounded-xl border border-[#f3f4f6] bg-[#f9fafb] px-4 py-3 text-[16px] outline-none focus:border-[#007aff] transition-all"
              />
            </div>
          </div>
        </section>

        {/* 보안 섹션 */}
        <section>
          <div className="mb-3 flex items-center gap-2 px-1">
            <Lock className="size-4 text-[#6a7282]" />
            <h2 className="text-[14px] font-semibold text-[#6a7282] uppercase tracking-wider">보안</h2>
          </div>
          <button 
            onClick={() => alert("비밀번호 변경 페이지로 이동합니다.")}
            className="flex w-full items-center justify-between rounded-[24px] border border-[#f3f4f6] bg-white p-5 transition active:scale-[0.98]"
          >
            <span className="text-[16px] font-small text-[#101828]">비밀번호 변경</span>
            <Lock className="size-5 text-[#99a1af]" />
          </button>
        </section>
        {/* 서비스 정보 섹션 */}
        <section>
          <div className="mb-3 flex items-center gap-2 px-1">
            <ClipboardList className="size-4 text-[#6a7282]" />
            <h2 className="text-[14px] font-semibold text-[#6a7282] uppercase tracking-wider">서비스 정보</h2>
          </div>
          <button 
            onClick={() => router.push("/terms")}
            className="flex w-full items-center justify-between rounded-[24px] border border-[#f3f4f6] bg-white p-5 transition active:scale-[0.98]"
          >
            <span className="text-[16px] font-small text-[#101828]">서비스 약관 확인</span>
            <ChevronLeft className="size-5 text-[#99a1af] rotate-180" />
          </button>
        </section>
        {/* 탈퇴 섹션 */}
        <section className="mt-4 pb-10">
          <button 
            onClick={handleWithdrawal}
            className="flex w-full items-center justify-center gap-2 rounded-[24px] bg-[#fff0f0] p-5 text-[#ff3b30] transition active:scale-[0.98]"
          >
            <UserX className="size-5" />
            <span className="text-[16px] font-bold">회원 탈퇴</span>
          </button>
        </section>
      </main>
    </AppShell>
  );
}
