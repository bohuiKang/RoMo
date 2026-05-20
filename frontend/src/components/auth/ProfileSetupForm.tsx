"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { getMyProfile, onboardUser, uploadProfileImage } from "@/api/userapi";
import { getSafeDisplayErrorMessage } from "@/api/client";
import { useAuthStore } from "@/stores/auth.store";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthSelect } from "@/components/auth/AuthSelect";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { logger } from "@/lib/logger";
import { validateImageFile, compressImageWithFallback } from "@/lib/utils/imageUtils";
import type { UserProfile } from "@/types/user";

const USERNAME_MAX_LENGTH = 20;

// 세션 스토리지에 임시 저장하는 프로필 입력값만 복원하므로 필요한 필드로 타입을 좁힙니다.
type SavedProfileSetupFormState = Partial<
  Pick<UserProfile, "username" | "bankName" | "accountNumber">
>;

const BANKS = [
  "NH농협",
  "KB국민",
  "신한",
  "우리",
  "하나",
  "IBK기업",
  "SC제일",
  "씨티",
  "대구",
  "부산",
  "광주",
  "제주",
  "전북",
  "경남",
  "새마을",
  "신협",
  "상호저축은행",
  "산림조합",
  "우체국",
  "카카오뱅크",
  "케이뱅크",
  "토스뱅크",
];

function resolveInitialUsername(profile: UserProfile) {
  const trimmed = profile.username?.trim();
  if (!trimmed || trimmed === profile.email.trim()) {
    return profile.email.split("@")[0] ?? "";
  }
  return trimmed;
}

export function ProfileSetupForm() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [username, setUsername] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  // 백엔드 전송용 (S3 key 또는 초기 프로필 URL)
  const [currentImageKey, setCurrentImageKey] = useState<string | null>(null);
  // Avatar 표시용 (blob URL 또는 presigned URL)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const compressionSeqRef = useRef(0);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const state = {
      username,
      bankName,
      accountNumber,
    };
    sessionStorage.setItem("profile_setup_form_state", JSON.stringify(state));
  }, [username, bankName, accountNumber]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const nextProfile = await getMyProfile();
        if (!isMounted) {
          return;
        }

        setProfile(nextProfile);

        // 아직 저장 안 한 내용이 있으면 브라우저 세션 스토리지에서 먼저 가져옴
        const saved = sessionStorage.getItem("profile_setup_form_state");
        let savedData: SavedProfileSetupFormState | null = null;
        if (saved) {
          try {
            savedData = JSON.parse(saved);
          } catch (e) {
            console.error("세션 데이터 파싱 실패", e);
          }
        }

        setUsername(savedData?.username ?? resolveInitialUsername(nextProfile));
        setBankName(savedData?.bankName ?? nextProfile.bankName ?? "");
        setAccountNumber(savedData?.accountNumber ?? nextProfile.accountNumber ?? "");
        setCurrentImageKey(nextProfile.profileImageUrl ?? null);
        setPreviewUrl(nextProfile.profileImageUrl ?? null);
      } catch (error) {
        if (isMounted) {
          setErrorMessage(getSafeDisplayErrorMessage(error, "프로필을 불러오지 못했습니다."));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  const trimmedUsername = username.trim();
  const isUsernameValid =
    trimmedUsername.length > 0 && trimmedUsername.length <= USERNAME_MAX_LENGTH;

  const handleSubmit = async () => {
    if (!profile) {
      return;
    }

    if (!isUsernameValid) {
      setErrorMessage(`유저네임은 1자 이상 ${USERNAME_MAX_LENGTH}자 이하여야 합니다.`);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const trimmedBankName = bankName.trim();
    const trimmedAccountNumber = accountNumber.trim();

    // 은행명이나 계좌번호 중 하나만 입력된 경우 체크
    if ((trimmedBankName && !trimmedAccountNumber) || (!trimmedBankName && trimmedAccountNumber)) {
      setErrorMessage("은행명과 계좌번호는 둘 다 입력하거나 둘 다 비워두어야 합니다.");
      setIsSubmitting(false);
      return;
    }

    try {
      const updatedUser = await onboardUser({
        username: trimmedUsername,
        profileImageUrl: currentImageKey,
        bankName: trimmedBankName || undefined,
        accountNumber: trimmedAccountNumber || undefined,
      });
      setUser(updatedUser);
      sessionStorage.removeItem("profile_setup_form_state");
      router.replace("/plans");
    } catch (error) {
      setErrorMessage(getSafeDisplayErrorMessage(error, "프로필 저장에 실패했습니다."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);

    const validation = await validateImageFile(file);
    if (!validation.valid) {
      setErrorMessage(validation.error ?? "올바르지 않은 파일입니다.");
      return;
    }

    const seq = ++compressionSeqRef.current;
    // 업로드 완료 전에도 즉시 미리보기
    const localUrl = URL.createObjectURL(file);
    const previousBlobUrl = blobUrlRef.current;
    const previousPreviewUrl = previewUrl;
    blobUrlRef.current = localUrl;
    setPreviewUrl(localUrl);
    setIsSubmitting(true);
    try {
      const fileToUpload = await compressImageWithFallback(file);
      if (seq !== compressionSeqRef.current) return;
      const key = await uploadProfileImage(fileToUpload);
      if (seq !== compressionSeqRef.current) return;
      // 업로드 성공 시 이전 blob URL 해제
      if (previousBlobUrl) URL.revokeObjectURL(previousBlobUrl);
      setCurrentImageKey(typeof key === "string" ? key : (key as { data: string }).data);
    } catch (error) {
      if (seq !== compressionSeqRef.current) return;
      // 업로드 실패 시 새로 만든 blob URL 해제 후 이전 미리보기로 복구
      URL.revokeObjectURL(localUrl);
      blobUrlRef.current = previousBlobUrl;
      setErrorMessage(getSafeDisplayErrorMessage(error, "이미지 업로드에 실패했습니다."));
      setPreviewUrl(previousPreviewUrl);
      logger.error("프로필 이미지 업로드 실패", error);
    } finally {
      if (seq === compressionSeqRef.current) setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <p className="text-center text-sm text-[#6a7282]">프로필을 준비하고 있어요...</p>;
  }

  if (!profile) {
    return <p className="text-center text-sm text-danger">{errorMessage ?? "프로필을 찾지 못했습니다."}</p>;
  }

  return (
    <div className="flex flex-col gap-7">
      <h1 className="text-[30px] font-bold leading-9 text-[#101828]">프로필 설정</h1>

      {/* 프로필 이미지 섹션 (상단) */}
      <div className="flex flex-col items-center">
        <div className="relative">
          <Avatar
            name={trimmedUsername || profile.email}
            imageUrl={previewUrl ?? undefined}
            size="lg"
            className="size-32 text-4xl shadow-sm"
          />
          <label
            htmlFor="profile-image-upload"
            className="absolute bottom-1 right-1 flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-white text-[#364153] shadow-md transition hover:bg-gray-50 active:scale-95"
          >
            <Camera className="size-5" />
            <input
              id="profile-image-upload"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>
        </div>

        <div className="mt-4">
          <button
            type="button"
            onClick={() => {
              if (blobUrlRef.current) {
                URL.revokeObjectURL(blobUrlRef.current);
                blobUrlRef.current = null;
              }
              setCurrentImageKey(null);
              setPreviewUrl(null);
            }}
            className="text-xs text-[#6a7282] underline underline-offset-4 hover:text-[#364153]"
          >
            기본 이미지로 변경
          </button>
        </div>
      </div>

      <AuthField
        label="유저네임"
        htmlFor="profile-setup-username"
        required
        hint="함께하는 멤버들이 보게 될 이름이에요."
      >
        <AuthInput
          id="profile-setup-username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="유저네임을 입력해 주세요."
          invalid={Boolean(username) && !isUsernameValid}
          maxLength={USERNAME_MAX_LENGTH}
        />
      </AuthField>

      <AuthField
        label="은행명(선택)"
        htmlFor="profile-setup-bankName"
        hint="정산을 위한 은행 이름을 선택해 주세요."
      >
        <AuthSelect
          id="profile-setup-bankName"
          value={bankName}
          onChange={(value) => setBankName(value)}
          options={BANKS}
          placeholder="은행 선택"
        />
      </AuthField>

      <AuthField
        label="계좌번호(선택)"
        htmlFor="profile-setup-accountNumber"
        hint="정산을 위한 계좌번호를 입력해 주세요."
      >
        <AuthInput
          id="profile-setup-accountNumber"
          value={accountNumber}
          onChange={(event) => setAccountNumber(event.target.value)}
          placeholder="계좌번호를 입력해 주세요."
          maxLength={20}
        />
      </AuthField>

      {errorMessage ? <p className="text-center text-sm text-danger">{errorMessage}</p> : null}

      <Button
        type="button"
        fullWidth
        disabled={isSubmitting}
        onClick={handleSubmit}
        className="h-12 text-sm shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)]"
      >
        {isSubmitting ? "저장 중..." : "완료"}
      </Button>
    </div>
  );
}
