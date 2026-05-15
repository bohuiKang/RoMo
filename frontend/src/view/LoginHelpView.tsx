"use client";

import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthPasswordInput } from "@/components/auth/AuthPasswordInput";
import { Button } from "@/components/ui/Button";
import {
  checkEmailExists,
  findPassword,
  resetPassword,
  verifyResetCode,
} from "@/api/authapi";
import { cn } from "@/lib/utils/cn";

type HelpMode = "account" | "password";

const EMAIL_MAX_LENGTH = 255;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 255;
const VERIFICATION_CODE_LENGTH = 6;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[@#$%^&+=!*?]).+$/;

export function LoginHelpView() {
  const router = useRouter();
  const [mode, setMode] = useState<HelpMode>("account");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isResetCodeSent, setIsResetCodeSent] = useState(false);
  const [isResetVerified, setIsResetVerified] = useState(false);
  const trimmedEmail = email.trim();
  const isEmailReady = emailPattern.test(trimmedEmail) && trimmedEmail.length <= EMAIL_MAX_LENGTH;

  const updateEmail = (event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsResetCodeSent(false);
    setIsResetVerified(false);
    setCode("");
  };

  const handleFindAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isEmailReady) {
      setErrorMessage("올바른 이메일을 입력해주세요.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await checkEmailExists(trimmedEmail);
      if (result.registered) {
        setSuccessMessage("가입된 계정입니다. 이메일과 비밀번호 또는 소셜 로그인으로 로그인해 보세요.");
      } else {
        setErrorMessage("가입 이력을 확인할 수 없는 이메일입니다.");
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "계정 정보를 확인하는 중 오류가 발생했습니다.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendResetCode = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isEmailReady) {
      setErrorMessage("올바른 이메일을 입력해주세요.");
      return;
    }

    setIsLoading(true);

    try {
      await findPassword({ email: trimmedEmail });
      setIsResetCodeSent(true);
      setIsResetVerified(false);
      setCode("");
      setSuccessMessage("비밀번호 재설정 인증 코드가 발송되었습니다.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "인증 코드를 발송하는 중 오류가 발생했습니다.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyResetCode = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (code.trim().length !== VERIFICATION_CODE_LENGTH) {
      setErrorMessage(`인증번호 ${VERIFICATION_CODE_LENGTH}자리를 입력해주세요.`);
      return;
    }

    setIsLoading(true);

    try {
      await verifyResetCode({
        email: trimmedEmail,
        code: code.trim(),
      });
      setIsResetVerified(true);
      setSuccessMessage("인증이 완료되었습니다. 새 비밀번호를 입력해주세요.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "인증번호를 확인하는 중 오류가 발생했습니다.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isResetVerified) {
      setErrorMessage("이메일 인증을 먼저 완료해주세요.");
      return;
    }

    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      setErrorMessage(`비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상이어야 합니다.`);
      return;
    }

    if (newPassword.length > PASSWORD_MAX_LENGTH) {
      setErrorMessage(`비밀번호는 ${PASSWORD_MAX_LENGTH}자 이내여야 합니다.`);
      return;
    }

    if (!passwordPattern.test(newPassword)) {
      setErrorMessage("비밀번호는 영문, 숫자, 특수문자를 포함해야 합니다.");
      return;
    }

    if (newPassword !== newPasswordConfirm) {
      setErrorMessage("비밀번호가 일치하지 않습니다.");
      return;
    }

    setIsLoading(true);

    try {
      await resetPassword({
        email: trimmedEmail,
        newPassword,
      });
      setSuccessMessage("비밀번호가 변경되었습니다. 새 비밀번호로 로그인해주세요.");
      setCode("");
      setNewPassword("");
      setNewPasswordConfirm("");
      setIsResetCodeSent(false);
      setIsResetVerified(false);
      router.replace("/login");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "비밀번호를 변경하는 중 오류가 발생했습니다.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background">
        <header className="flex h-[65px] shrink-0 items-center px-5">
          <Link
            href="/login"
            aria-label="로그인 화면으로 이동"
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <ArrowLeft className="size-5" />
          </Link>
        </header>

        <main className="flex flex-col gap-[26px] px-[21px] pb-10">
          <h1 className="text-[30px] font-bold leading-9 tracking-normal text-[#101828]">
            로그인 문제 해결
          </h1>

          <div className="grid grid-cols-2 gap-2 rounded-[var(--radius-pill)] bg-surface-subtle p-1">
            <button
              type="button"
              className={cn(
                "h-10 rounded-[var(--radius-pill)] text-sm font-medium transition",
                mode === "account"
                  ? "bg-surface text-[#101828] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                  : "text-[#6a7282]",
              )}
              onClick={() => setMode("account")}
            >
              계정 찾기
            </button>
            <button
              type="button"
              className={cn(
                "h-10 rounded-[var(--radius-pill)] text-sm font-medium transition",
                mode === "password"
                  ? "bg-surface text-[#101828] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                  : "text-[#6a7282]",
              )}
              onClick={() => setMode("password")}
            >
              비밀번호 변경
            </button>
          </div>

          {mode === "account" ? (
            <form className="flex flex-col gap-4" onSubmit={handleFindAccount}>
              <AuthField label="이메일" htmlFor="help-account-email">
                <AuthInput
                  id="help-account-email"
                  type="email"
                  value={email}
                  onChange={updateEmail}
                  placeholder="가입한 이메일을 입력해주세요."
                  maxLength={EMAIL_MAX_LENGTH}
                />
              </AuthField>

              <Button
                type="submit"
                fullWidth
                disabled={isLoading}
                className="h-12 text-sm leading-5 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)]"
              >
                {isLoading ? "확인 중..." : "계정 확인"}
              </Button>
            </form>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={handleResetPassword}>
              <AuthField
                label="이메일"
                htmlFor="help-password-email"
                hint={
                  isResetCodeSent && !isResetVerified
                    ? "인증 메일이 오지 않았다면 스팸함을 확인해 주세요."
                    : undefined
                }
              >
                <div className="flex h-14 gap-2">
                  <AuthInput
                    id="help-password-email"
                    type="email"
                    value={email}
                    onChange={updateEmail}
                    placeholder="가입한 이메일을 입력해주세요."
                    maxLength={EMAIL_MAX_LENGTH}
                  />
                  <button
                    type="button"
                    disabled={!isEmailReady || isLoading}
                    className={cn(
                      "h-14 w-16 shrink-0 rounded-[var(--radius-pill)] bg-primary text-sm font-medium leading-5 text-primary-foreground shadow-[0_6px_20px_rgba(0,0,0,0.05)] transition",
                      isEmailReady && !isLoading ? "opacity-100" : "opacity-50",
                    )}
                    onClick={handleSendResetCode}
                  >
                    {isLoading ? "전송중" : isResetCodeSent ? "재전송" : "전송"}
                  </button>
                </div>
              </AuthField>

              {isResetCodeSent ? (
                <AuthField
                  label="인증번호"
                  htmlFor="help-reset-code"
                >
                  <div className="flex h-14 gap-2">
                    <AuthInput
                      id="help-reset-code"
                      inputMode="numeric"
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      placeholder="인증번호 6자리를 입력해주세요."
                      maxLength={VERIFICATION_CODE_LENGTH}
                      disabled={isResetVerified}
                    />
                    <button
                      type="button"
                      disabled={isResetVerified || code.trim().length !== VERIFICATION_CODE_LENGTH || isLoading}
                      className={cn(
                        "h-14 w-16 shrink-0 rounded-[var(--radius-pill)] bg-primary text-sm font-medium leading-5 text-primary-foreground shadow-[0_6px_20px_rgba(0,0,0,0.05)] transition",
                        !isResetVerified && code.trim().length === VERIFICATION_CODE_LENGTH && !isLoading
                          ? "opacity-100"
                          : "opacity-50",
                      )}
                      onClick={handleVerifyResetCode}
                    >
                      {isResetVerified ? "완료" : "확인"}
                    </button>
                  </div>
                  {!isResetVerified ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={!isEmailReady || isLoading}
                        onClick={handleSendResetCode}
                        className={cn(
                          "text-sm font-medium leading-5 text-primary transition",
                          isEmailReady && !isLoading ? "opacity-100" : "opacity-50",
                        )}
                      >
                        인증번호 재전송
                      </button>
                    </div>
                  ) : null}
                </AuthField>
              ) : null}

              <AuthField label="새 비밀번호" htmlFor="help-new-password">
                <AuthPasswordInput
                  id="help-new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="새 비밀번호를 입력해주세요."
                  maxLength={PASSWORD_MAX_LENGTH}
                />
              </AuthField>

              <AuthField label="새 비밀번호 확인" htmlFor="help-new-password-confirm">
                <AuthPasswordInput
                  id="help-new-password-confirm"
                  value={newPasswordConfirm}
                  onChange={(event) => setNewPasswordConfirm(event.target.value)}
                  placeholder="새 비밀번호를 한 번 더 입력해주세요."
                  maxLength={PASSWORD_MAX_LENGTH}
                />
              </AuthField>

              <Button
                type="submit"
                fullWidth
                disabled={isLoading}
                className="h-12 text-sm leading-5 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)]"
              >
                {isLoading ? "변경 중..." : "비밀번호 변경"}
              </Button>
            </form>
          )}

          {successMessage ? (
            <p className="text-center text-sm leading-5 text-primary">{successMessage}</p>
          ) : null}

          {errorMessage ? (
            <p className="text-center text-sm leading-5 text-danger">{errorMessage}</p>
          ) : null}

          <div className="mt-8 flex flex-col gap-4 rounded-xl border border-dashed border-border p-5 text-center">
            <p className="text-sm font-medium text-[#101828]">여전히 해결이 안 되시나요?</p>
            <div className="flex justify-center gap-6">
              <Link href="/faq" className="text-sm font-medium text-[#4a5565] hover:text-primary">
                자주 묻는 질문
              </Link>
              <div className="h-4 w-px bg-border" />
              <Link href="/notices" className="text-sm font-medium text-[#4a5565] hover:text-primary">
                공지사항
              </Link>
              <div className="h-4 w-px bg-border" />
              <Link
                href="/me/inquiries/new"
                className="text-sm font-medium text-[#4a5565] hover:text-primary"
              >
                1:1 문의하기
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
