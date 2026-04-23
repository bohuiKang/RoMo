"use client";

import type { ChangeEvent, FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthPasswordInput } from "@/components/auth/AuthPasswordInput";
import { Button } from "@/components/ui/Button";
import { signup } from "@/features/auth/api";
import { cn } from "@/lib/utils/cn";

type SignupValues = {
  username: string;
  email: string;
  password: string;
  passwordConfirm: string;
};

type SignupErrors = Partial<Record<keyof SignupValues, string>>;

const initialValues: SignupValues = {
  username: "",
  email: "",
  password: "",
  passwordConfirm: "",
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateSignup(values: SignupValues): SignupErrors {
  const errors: SignupErrors = {};

  if (!values.username.trim()) {
    errors.username = "사용자명을 입력해주세요.";
  }

  if (!values.email.trim()) {
    errors.email = "이메일을 입력해주세요.";
  } else if (!emailPattern.test(values.email)) {
    errors.email = "올바른 이메일 형식이 아닙니다.";
  }

  if (!values.password) {
    errors.password = "비밀번호를 입력해주세요.";
  } else if (values.password.length < 8) {
    errors.password = "비밀번호는 8자 이상이어야 합니다.";
  }

  if (!values.passwordConfirm) {
    errors.passwordConfirm = "비밀번호를 한번 더 입력해주세요.";
  } else if (values.password !== values.passwordConfirm) {
    errors.passwordConfirm = "비밀번호가 일치하지 않습니다.";
  }

  return errors;
}

export function SignupForm() {
  const router = useRouter();
  const [values, setValues] = useState<SignupValues>(initialValues);
  const [errors, setErrors] = useState<SignupErrors>({});
  // 백엔드 에러 메시지를 폼 전체 에러로 보여주기 위함
  const [formError, setFormError] = useState<string | null>(null);
  // 회원가입 api 요청 중인지 표시하는 상태
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEmailReady = emailPattern.test(values.email.trim());

  const updateValue =
    (field: keyof SignupValues) => (event: ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({
        ...current,
        [field]: event.target.value,
      }));

      setErrors((current) => ({
        ...current,
        [field]: undefined,
      }));
    };

  /**
   * 회원가입 폼 validation을 실행한 뒤 백엔드 회원가입 API를 호출합니다.
   */
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    // 브라우저가 자동 새로고침하는거 막음
    event.preventDefault();
    setFormError(null);

    const nextErrors = validateSignup(values);
    setErrors(nextErrors);
    
    // validation 에러가 있으면 API 요청을 보내지 않음
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    
    // 제출 진행 중
    setIsSubmitting(true);
    
    try {
      await signup({
        // username, email 공백제거
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
        termIds: [1, 2], // TODO: 약관 UI/API 연결 시 동적 약관 ID로 교체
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
          />
        </AuthField>

        <AuthField label="이메일" htmlFor="signup-email" error={errors.email}>
          <div className="flex h-14 gap-2">
            <AuthInput
              id="signup-email"
              type="email"
              value={values.email}
              onChange={updateValue("email")}
              placeholder="이메일을 입력해주세요."
              invalid={Boolean(errors.email)}
            />
            <button
              type="button"
              disabled={!isEmailReady}
              className={cn(
                "h-14 w-16 shrink-0 rounded-[var(--radius-pill)] bg-primary text-sm font-medium leading-5 text-primary-foreground shadow-[0_6px_20px_rgba(0,0,0,0.05)] transition",
                isEmailReady ? "opacity-100" : "opacity-50",
              )}
            >
              전송
            </button>
          </div>
        </AuthField>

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
            placeholder="비밀번호를 한번 더 입력해주세요."
            invalid={Boolean(errors.passwordConfirm)}
          />
        </AuthField>
      </div>

        {formError ? (
          <p className="text-center text-sm leading-5 text-danger">{formError}</p>
        ) : null}

      <Button
        type="submit"
        fullWidth
        disabled={isSubmitting}
        className="h-12 text-sm leading-5 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)]"
      >
        {isSubmitting ? "회원가입 중..." : "회원가입"}
      </Button>
    </form>
  );
}
