"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getMyProfile, updateMyProfileImage, updateMyUsername } from "@/api/userapi";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";
import type { UserProfile } from "@/types/user";

type ImageMode = "social" | "default";

const USERNAME_MAX_LENGTH = 20;

function resolveInitialUsername(profile: UserProfile) {
  const trimmed = profile.username.trim();
  if (!trimmed || trimmed === profile.email.trim()) {
    return profile.email.split("@")[0] ?? "";
  }
  return trimmed;
}

export function ProfileSetupForm() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [username, setUsername] = useState("");
  const [imageMode, setImageMode] = useState<ImageMode>("default");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const nextProfile = await getMyProfile();
        if (!isMounted) {
          return;
        }

        setProfile(nextProfile);
        setUsername(resolveInitialUsername(nextProfile));
        setImageMode(nextProfile.profileImageUrl ? "social" : "default");
      } catch (error) {
        if (isMounted) {
          setErrorMessage(error instanceof Error ? error.message : "프로필을 불러오지 못했습니다.");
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

  const socialImageUrl = profile?.profileImageUrl ?? null;
  const canUseSocialImage = Boolean(socialImageUrl);
  const previewImageUrl = imageMode === "social" ? socialImageUrl ?? undefined : undefined;
  const trimmedUsername = username.trim();
  const isUsernameValid =
    trimmedUsername.length > 0 && trimmedUsername.length <= USERNAME_MAX_LENGTH;

  const imageHint = useMemo(() => {
    if (canUseSocialImage) {
      return "가져온 소셜 프로필을 그대로 쓰거나 기본 이미지로 시작할 수 있어요.";
    }
    return "가져온 프로필 사진이 없어서 기본 이미지로 시작할게요.";
  }, [canUseSocialImage]);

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

    try {
      await updateMyUsername(trimmedUsername);
      await updateMyProfileImage(imageMode === "social" ? socialImageUrl : null);
      router.replace("/plans");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "프로필 저장에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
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
      <div className="flex flex-col items-center gap-4 text-center">
        <Avatar
          name={trimmedUsername || profile.email}
          imageUrl={previewImageUrl}
          size="lg"
          className="size-24 text-3xl"
        />
        <div className="space-y-1">
          <h1 className="text-[30px] font-bold leading-9 text-[#101828]">프로필 설정</h1>
          <p className="text-sm leading-6 text-[#6a7282]">
            로그인은 끝났어요. 이제 보여질 이름과 프로필 사진만 정하면 됩니다.
          </p>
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

      <AuthField label="프로필 사진" hint={imageHint}>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={!canUseSocialImage}
            onClick={() => setImageMode("social")}
            className={cn(
              "flex min-h-28 flex-col items-center justify-center gap-3 rounded-[24px] border bg-surface p-4 text-sm text-[#364153] transition",
              imageMode === "social" ? "border-primary shadow-[0_6px_18px_rgba(15,23,42,0.08)]" : "border-border",
              !canUseSocialImage && "opacity-50",
            )}
          >
            <Avatar
              name={trimmedUsername || profile.email}
              imageUrl={socialImageUrl ?? undefined}
              size="md"
              className="size-14 text-xl"
            />
            <span>소셜 사진 사용</span>
          </button>

          <button
            type="button"
            onClick={() => setImageMode("default")}
            className={cn(
              "flex min-h-28 flex-col items-center justify-center gap-3 rounded-[24px] border bg-surface p-4 text-sm text-[#364153] transition",
              imageMode === "default" ? "border-primary shadow-[0_6px_18px_rgba(15,23,42,0.08)]" : "border-border",
            )}
          >
            <Avatar name={trimmedUsername || profile.email} size="md" className="size-14 text-xl" />
            <span>기본 이미지 사용</span>
          </button>
        </div>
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
