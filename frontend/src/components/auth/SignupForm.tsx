"use client";

import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthPasswordInput } from "@/components/auth/AuthPasswordInput";
import { Button } from "@/components/ui/Button";
import { checkEmail, sendEmail, signup, verifyEmail } from "@/api/authapi";
import { getTerms } from "@/api/termsapi";
import { cn } from "@/lib/utils/cn";
import { trackEvent } from "@/lib/analytics";
import { TermAgreementView } from "@/view/TermAgreementView";
import type { TermResponse } from "@/types/term";

type SignupValues = {
  username: string;
  email: string;
  verificationCode: string;
  password: string;
  passwordConfirm: string;
};

type SignupErrors = Partial<Record<keyof SignupValues, string>>;

const initialValues: SignupValues = {
  username: "",
  email: "",
  verificationCode: "",
  password: "",
  passwordConfirm: "",
};

const USERNAME_MAX_LENGTH = 20;
const EMAIL_MAX_LENGTH = 255;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 255;
const VERIFICATION_CODE_LENGTH = 6;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[@#$%^&+=!*?]).+$/;

function validateSignup(values: SignupValues, isEmailVerified: boolean): SignupErrors {
  const errors: SignupErrors = {};
  const username = values.username.trim();
  const email = values.email.trim();

  if (!username) {
    errors.username = "사용자명을 입력해주세요.";
  } else if (username.length > USERNAME_MAX_LENGTH) {
    errors.username = `사용자명은 ${USERNAME_MAX_LENGTH}자 이내여야 합니다.`;
  }

  if (!email) {
    errors.email = "이메일을 입력해주세요.";
  } else if (email.length > EMAIL_MAX_LENGTH) {
    errors.email = `이메일은 ${EMAIL_MAX_LENGTH}자 이내여야 합니다.`;
  } else if (!emailPattern.test(email)) {
    errors.email = "올바른 이메일 형식이 아닙니다.";
  } else if (!isEmailVerified) {
    errors.email = "이메일 인증을 완료해주세요.";
  }

  if (!values.password) {
    errors.password = "비밀번호를 입력해주세요.";
  } else if (values.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상이어야 합니다.`;
  } else if (values.password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `비밀번호는 ${PASSWORD_MAX_LENGTH}자 이내여야 합니다.`;
  } else if (!passwordPattern.test(values.password)) {
    errors.password = "비밀번호는 영문, 숫자, 특수문자를 포함해야 합니다.";
  }

  if (!values.passwordConfirm) {
    errors.passwordConfirm = "비밀번호를 한 번 더 입력해주세요.";
  } else if (values.password !== values.passwordConfirm) {
    errors.passwordConfirm = "비밀번호가 일치하지 않습니다.";
  }

  return errors;
}

export function SignupForm() {
  const router = useRouter();
  const [values, setValues] = useState<SignupValues>(initialValues);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [agreedTermIds, setAgreedTermIds] = useState<number[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  const [isEmailCodeSent, setIsEmailCodeSent] = useState(false);
  const emailVerificationBypass = process.env.NEXT_PUBLIC_EMAIL_VERIFICATION_ENABLED === "false";
  const [isEmailVerified, setIsEmailVerified] = useState(emailVerificationBypass);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [terms, setTerms] = useState<TermResponse[]>([]);
  const [isTermsLoading, setIsTermsLoading] = useState(true);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);

  // 입력 데이터 유지 로직
  useEffect(() => {
    const saved = sessionStorage.getItem("signup_form_state");
    if (saved) {
      try {
        const {
          values: savedValues,
          agreedTermIds: savedTerms,
          isEmailCodeSent: savedSent,
          isEmailVerified: savedVerified,
          verifiedEmail: savedVerifiedEmail,
        } = JSON.parse(saved);

        if (savedValues) setValues(savedValues);
        if (savedTerms) setAgreedTermIds(savedTerms);
        if (savedSent) setIsEmailCodeSent(savedSent);
        if (savedVerified !== undefined) setIsEmailVerified(savedVerified);
        if (savedVerifiedEmail) setVerifiedEmail(savedVerifiedEmail);
      } catch (e) {
        console.error("회원가입 상태 복구 실패", e);
      }
    }
  }, []);

  useEffect(() => {
    const state = {
      values,
      agreedTermIds,
      isEmailCodeSent,
      isEmailVerified,
      verifiedEmail,
    };
    sessionStorage.setItem("signup_form_state", JSON.stringify(state));
  }, [values, agreedTermIds, isEmailCodeSent, isEmailVerified, verifiedEmail]);

  const email = values.email.trim();
  const verificationCode = values.verificationCode.trim();
  const isEmailReady = email.length <= EMAIL_MAX_LENGTH && emailPattern.test(email);
  const isVerificationReady = verificationCode.length === VERIFICATION_CODE_LENGTH;
  
  const requiredTermIds = useMemo(
    () => terms.filter((term) => term.isRequired).map((term) => term.id),
    [terms],
  );

  const allTermIds = useMemo(() => terms.map((term) => term.id), [terms]);
  const isAllAgreed = terms.length > 0 && agreedTermIds.length === terms.length;
  const isRequiredAgreed = requiredTermIds.every((id) => agreedTermIds.includes(id));

  useEffect(() => {
    let ignore = false;

    async function loadTerms() {
      try {
        const nextTerms = await getTerms();
        if (!ignore) {
          setTerms(nextTerms);
        }
      } catch (error) {
        if (!ignore) {
          setFormError(
            error instanceof Error
              ? error.message
              : "약관 정보를 불러오는 중 오류가 발생했습니다.",
          );
        }
      } finally {
        if (!ignore) {
          setIsTermsLoading(false);
        }
      }
    }

    loadTerms();

    return () => {
      ignore = true;
    };
  }, []);

  const handleToggleAllTerms = () => {
    if (isAllAgreed) {
      setAgreedTermIds([]);
    } else {
      setAgreedTermIds(allTermIds);
    }
  };

  const handleToggleTerm = (id: number) => {
    setAgreedTermIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const updateValue =
    (field: keyof SignupValues) => (event: ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.target.value;

      setValues((current) => ({
        ...current,
        [field]: nextValue,
        ...(field === "email" ? { verificationCode: "" } : {}),
      }));

      setErrors((current) => ({
        ...current,
        [field]: undefined,
        ...(field === "email" ? { verificationCode: undefined } : {}),
      }));

      setFormMessage(null);

      if (field === "email") {
        setIsEmailCodeSent(false);
        setIsEmailVerified(false);
        setVerifiedEmail(null);
      }
    };

  const handleSendEmail = async () => {
    setFormError(null);
    setFormMessage(null);

    if (!isEmailReady) {
      setErrors((current) => ({
        ...current,
        email: "올바른 이메일을 입력해주세요.",
      }));
      return;
    }

    setIsSendingEmail(true);

    try {
      await checkEmail({ email });
      await sendEmail({ email });
      setIsEmailCodeSent(true);
      setIsEmailVerified(false);
      setVerifiedEmail(null);
      setValues((current) => ({
        ...current,
        verificationCode: "",
      }));
      setErrors((current) => ({
        ...current,
        verificationCode: undefined,
      }));
      trackEvent("send_signup_email_code");
      setFormMessage("인증 코드가 발송되었습니다.");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "인증 코드를 발송하는 중 오류가 발생했습니다.",
      );
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleVerifyEmail = async () => {
    setFormError(null);
    setFormMessage(null);

    if (!isVerificationReady) {
      setErrors((current) => ({
        ...current,
        verificationCode: `인증번호 ${VERIFICATION_CODE_LENGTH}자리를 입력해주세요.`,
      }));
      return;
    }

    setIsVerifyingEmail(true);

    try {
      await verifyEmail({
        email,
        code: verificationCode,
      });
      setIsEmailVerified(true);
      setVerifiedEmail(email);
      trackEvent("verify_signup_email");
      setFormMessage("이메일 인증이 완료되었습니다.");
    } catch (error) {
      setIsEmailVerified(false);
      setVerifiedEmail(null);
      setFormError(
        error instanceof Error
          ? error.message
          : "이메일 인증 중 오류가 발생했습니다.",
      );
    } finally {
      setIsVerifyingEmail(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFormMessage(null);

    const nextErrors = validateSignup(values, emailVerificationBypass || (isEmailVerified && verifiedEmail === email));
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    if (isTermsLoading) {
      setFormError("약관 정보를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
      return;
    }

    if (!isRequiredAgreed) {
      setFormError("필수 약관에 모두 동의해주세요.");
      return;
    }

    setIsSubmitting(true);

    try {
      await signup({
        username: values.username.trim(),
        email,
        password: values.password,
        termIds: agreedTermIds,
      });

      sessionStorage.removeItem("signup_form_state");

      trackEvent("sign_up", {
        method: "email",
      });

      router.push("/login");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "회원가입 중 오류가 발생했습니다.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="flex flex-col gap-[26px]" onSubmit={handleSubmit}>
      <div className="flex flex-col gap-4">
        <AuthField
          label="사용자명"
          htmlFor="signup-username"
          error={errors.username}
        >
          <AuthInput
            id="signup-username"
            value={values.username}
            onChange={updateValue("username")}
            placeholder="사용자명을 입력해주세요."
            invalid={Boolean(errors.username)}
            maxLength={USERNAME_MAX_LENGTH}
          />
        </AuthField>

        <AuthField
          label="이메일"
          htmlFor="signup-email"
          error={errors.email}
          hint={
            isEmailCodeSent && !isEmailVerified
              ? "인증 메일이 오지 않았다면 스팸함을 확인해 주세요."
              : undefined
          }
        >
          <div className="flex h-14 gap-2">
            <AuthInput
              id="signup-email"
              type="email"
              value={values.email}
              onChange={updateValue("email")}
              placeholder="이메일을 입력해주세요."
              invalid={Boolean(errors.email)}
              maxLength={EMAIL_MAX_LENGTH}
            />
            {!emailVerificationBypass && (
              <button
                type="button"
                disabled={!isEmailReady || isSendingEmail}
                onClick={handleSendEmail}
                className={cn(
                  "h-14 w-16 shrink-0 rounded-[var(--radius-pill)] bg-primary text-sm font-medium leading-5 text-primary-foreground shadow-[0_6px_20px_rgba(0,0,0,0.05)] transition",
                  isEmailReady && !isSendingEmail ? "opacity-100" : "opacity-50",
                )}
              >
                {isSendingEmail ? "전송중" : isEmailCodeSent ? "재전송" : "전송"}
              </button>
            )}
          </div>
        </AuthField>

        {isEmailCodeSent && !emailVerificationBypass ? (
          <AuthField
            label="인증번호"
            htmlFor="signup-verification-code"
            error={errors.verificationCode}
          >
            <div className="flex h-14 gap-2">
              <AuthInput
                id="signup-verification-code"
                inputMode="numeric"
                value={values.verificationCode}
                onChange={updateValue("verificationCode")}
                placeholder="인증번호 6자리를 입력해주세요."
                invalid={Boolean(errors.verificationCode)}
                disabled={isEmailVerified}
                maxLength={VERIFICATION_CODE_LENGTH}
              />
              <button
                type="button"
                disabled={isEmailVerified || !isVerificationReady || isVerifyingEmail}
                onClick={handleVerifyEmail}
                className={cn(
                  "h-14 w-16 shrink-0 rounded-[var(--radius-pill)] bg-primary text-sm font-medium leading-5 text-primary-foreground shadow-[0_6px_20px_rgba(0,0,0,0.05)] transition",
                  !isEmailVerified && isVerificationReady && !isVerifyingEmail
                    ? "opacity-100"
                    : "opacity-50",
                )}
              >
                {isEmailVerified ? "완료" : isVerifyingEmail ? "확인중" : "확인"}
              </button>
            </div>
            {!isEmailVerified ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!isEmailReady || isSendingEmail}
                  onClick={handleSendEmail}
                  className={cn(
                    "text-sm font-medium leading-5 text-primary transition",
                    isEmailReady && !isSendingEmail ? "opacity-100" : "opacity-50",
                  )}
                >
                  인증번호 재전송
                </button>
              </div>
            ) : null}
          </AuthField>
        ) : null}

        <AuthField
          label="비밀번호"
          htmlFor="signup-password"
          error={errors.password}
        >
          <AuthPasswordInput
            id="signup-password"
            value={values.password}
            onChange={updateValue("password")}
            placeholder="비밀번호를 입력해주세요."
            invalid={Boolean(errors.password)}
            maxLength={PASSWORD_MAX_LENGTH}
          />
        </AuthField>

        <AuthField
          label="비밀번호 확인"
          htmlFor="signup-password-confirm"
          error={errors.passwordConfirm}
        >
          <AuthPasswordInput
            id="signup-password-confirm"
            value={values.passwordConfirm}
            onChange={updateValue("passwordConfirm")}
            placeholder="비밀번호를 한 번 더 입력해주세요."
            invalid={Boolean(errors.passwordConfirm)}
            maxLength={PASSWORD_MAX_LENGTH}
          />
        </AuthField>
      </div>

      <div className="flex flex-col gap-4 rounded-lg border border-border bg-[#f9fafb] p-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <input
            type="checkbox"
            id="all-terms"
            checked={isAllAgreed}
            onChange={handleToggleAllTerms}
            className="size-5 rounded border-gray-300 text-primary focus:ring-primary"
          />
          <label htmlFor="all-terms" className="text-sm font-bold text-[#101828] cursor-pointer">
            전체 동의하기
          </label>
        </div>
        <div className="flex flex-col gap-3">
          {terms.map((term) => (
            <div key={term.id} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id={`term-${term.id}`}
                  checked={agreedTermIds.includes(term.id)}
                  onChange={() => handleToggleTerm(term.id)}
                  className="size-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <label htmlFor={`term-${term.id}`} className="text-sm text-[#4a5565] cursor-pointer">
                  {term.title} <span className={term.isRequired ? "text-primary" : "text-[#98a2b3]"}>
                    {term.isRequired ? "(필수)" : "(선택)"}
                  </span>
                </label>
              </div>
              <button
                type="button"
                onClick={() => setIsTermsModalOpen(true)}
                className="text-xs text-[#98a2b3] underline"
              >
                보기
              </button>
            </div>
          ))}
        </div>
      </div>

      <TermAgreementView
        open={isTermsModalOpen}
        onClose={() => setIsTermsModalOpen(false)}
      />

      {formMessage ? (
        <p className="text-center text-sm leading-5 text-primary">{formMessage}</p>
      ) : null}

      {formError ? (
        <p className="text-center text-sm leading-5 text-danger">{formError}</p>
      ) : null}

      <Button
        type="submit"
        fullWidth
        disabled={isSubmitting || isTermsLoading}
        className="h-12 text-sm leading-5 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)]"
      >
        {isTermsLoading
          ? "약관 불러오는 중..."
          : isSubmitting
            ? "회원가입 중..."
            : "회원가입"}
      </Button>
    </form>
  );
}
