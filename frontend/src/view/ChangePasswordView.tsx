"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { updateMyPassword } from "@/api/userapi";
import { ApiError } from "@/api/client";
import { AuthField } from "@/components/auth/AuthField";
import { AuthPasswordInput } from "@/components/auth/AuthPasswordInput";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { logger } from "@/lib/logger";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 20;
const PASSWORD_PATTERN = /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[@#$%^&+=!*?]).+$/;

// 각 비밀번호 입력칸에 표시할 검증 메시지를 필드별로 관리한다.
type PasswordErrors = {
  currentPassword?: string;
  newPassword?: string;
  newPasswordConfirm?: string;
};

export function ChangePasswordView() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // API 호출 전에 빈 값, 비밀번호 정책, 확인값 일치 여부를 먼저 검증한다.
  const validate = () => {
    const nextErrors: PasswordErrors = {};

    if (!currentPassword) {
      nextErrors.currentPassword = "기존 비밀번호를 입력해주세요.";
    }

    if (!newPassword) {
      nextErrors.newPassword = "새 비밀번호를 입력해주세요.";
    } else if (newPassword.length < PASSWORD_MIN_LENGTH) {
      nextErrors.newPassword = `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상이어야 합니다.`;
    } else if (newPassword.length > PASSWORD_MAX_LENGTH) {
      nextErrors.newPassword = `비밀번호는 ${PASSWORD_MAX_LENGTH}자 이내여야 합니다.`;
    } else if (!PASSWORD_PATTERN.test(newPassword)) {
      nextErrors.newPassword = "비밀번호는 영문, 숫자, 특수문자를 포함해야 합니다.";
    } else if (currentPassword && currentPassword === newPassword) {
      nextErrors.newPassword = "새 비밀번호는 기존 비밀번호와 달라야 합니다.";
    }

    if (!newPasswordConfirm) {
      nextErrors.newPasswordConfirm = "새 비밀번호를 한 번 더 입력해주세요.";
    } else if (newPassword !== newPasswordConfirm) {
      nextErrors.newPasswordConfirm = "새 비밀번호가 일치하지 않습니다.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  // 검증을 통과한 경우에만 PATCH /api/users/password 요청을 보낸다.
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);

    if (!validate() || isSubmitting) return;

    try {
      setIsSubmitting(true);
      await updateMyPassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setNewPasswordConfirm("");
      setErrors({});
      router.push("/me/settings");
    } catch (error) {
      logger.error("비밀번호 변경 실패", error);
      setMessage(
        error instanceof ApiError
          ? error.message
          : "비밀번호 변경 중 오류가 발생했습니다.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell className="bg-background">
      <header className="flex h-[65px] shrink-0 items-center px-5">
        <button
          type="button"
          onClick={() => router.push("/me/settings")}
          className="flex size-8 items-center justify-center text-[#364153]"
          aria-label="뒤로 가기"
        >
          <ChevronLeft className="size-6" />
        </button>
      </header>

      <main className="flex flex-1 flex-col px-5 pb-12">
        <h1 className="mb-8 text-[30px] font-bold leading-9 tracking-normal text-[#101828]">
          비밀번호 변경
        </h1>

        <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
          <AuthField
            label="기존 비밀번호"
            htmlFor="current-password"
            error={errors.currentPassword}
          >
            <AuthPasswordInput
              id="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              placeholder="기존 비밀번호를 입력해주세요."
              autoComplete="current-password"
              invalid={Boolean(errors.currentPassword)}
            />
          </AuthField>

          <AuthField
            label="새 비밀번호"
            htmlFor="new-password"
            error={errors.newPassword}
          >
            <AuthPasswordInput
              id="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="새 비밀번호를 입력해주세요."
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              invalid={Boolean(errors.newPassword)}
            />
          </AuthField>

          <AuthField
            label="새 비밀번호 확인"
            htmlFor="new-password-confirm"
            error={errors.newPasswordConfirm}
          >
            <AuthPasswordInput
              id="new-password-confirm"
              value={newPasswordConfirm}
              onChange={(event) => setNewPasswordConfirm(event.target.value)}
              placeholder="새 비밀번호를 한 번 더 입력해주세요."
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              invalid={Boolean(errors.newPasswordConfirm)}
            />
          </AuthField>

          {message ? (
            <p className="text-sm leading-5 text-[#364153]" role="status">
              {message}
            </p>
          ) : null}

          <Button
            type="submit"
            size="lg"
            fullWidth
            disabled={isSubmitting}
            className="mt-1 text-lg font-bold shadow-lg"
          >
            {isSubmitting ? "변경 중..." : "비밀번호 변경"}
          </Button>
        </form>
      </main>
    </AppShell>
  );
}
