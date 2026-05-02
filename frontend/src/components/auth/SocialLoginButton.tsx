"use client";

import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { setPostLoginRedirectPath } from "@/lib/auth/postLoginRedirect";
import { trackEvent } from "@/lib/analytics";

type SocialProvider = "naver" | "kakao" | "google";

type SocialLoginButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  provider: SocialProvider;
};

const providerConfig: Record<
  SocialProvider,
  {
    label: string;
    icon: ReactNode;
    className: string;
    oauthPath: string | null;
  }
> = {
  naver: {
    label: "네이버로 시작하기",
    icon: (
      <span
        aria-hidden="true"
        className="flex size-[18px] items-center justify-center text-[26px] font-black leading-none text-white"
      >
        N
      </span>
    ),
    className: "bg-[#03a94d] text-white",
    oauthPath: null,
  },
  kakao: {
    label: "카카오로 시작하기",
    icon: (
      <svg aria-hidden="true" className="h-[23px] w-6" viewBox="0 0 24 23" fill="none">
        <path
          d="M12 1.5C5.9 1.5 1 5.32 1 10.04c0 3.02 2 5.67 5.02 7.18l-.88 3.25c-.08.3.25.55.51.38l3.86-2.55c.8.17 1.64.26 2.49.26 6.08 0 11-3.82 11-8.52S18.08 1.5 12 1.5Z"
          fill="black"
        />
      </svg>
    ),
    className: "bg-[#fee500] text-[rgba(0,0,0,0.85)]",
    oauthPath: "/oauth2/authorization/kakao",
  },
  google: {
    label: "Google로 시작하기",
    icon: (
      <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84Z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06L5.84 9.9C6.71 7.31 9.14 5.38 12 5.38Z"
        />
      </svg>
    ),
    className:
      "bg-surface text-[#636363] shadow-[0_0_3px_rgba(0,0,0,0.08),0_2px_3px_rgba(0,0,0,0.17)]",
    oauthPath: "/oauth2/authorization/google",
  },
};

export function SocialLoginButton({
  provider,
  className,
  type = "button",
  disabled,
  onClick,
  ...props
}: SocialLoginButtonProps) {
  const config = providerConfig[provider];
  const isDisabled = disabled || !config.oauthPath;
  const searchParams = useSearchParams();

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);

    if (event.defaultPrevented || isDisabled || !config.oauthPath) {
      return;
    }

    setPostLoginRedirectPath(searchParams.get("next"));
    trackEvent("click_social_login", {
      provider,
    });
    window.location.assign(config.oauthPath);
  };

  return (
    <button
      type={type}
      disabled={isDisabled}
      onClick={handleClick}
      className={cn(
        "grid h-12 w-full grid-cols-[32px_1fr_32px] items-center rounded-[var(--radius-pill)] px-7 text-sm font-semibold leading-6 tracking-normal transition disabled:cursor-not-allowed disabled:opacity-50",
        config.className,
        className,
      )}
      {...props}
    >
      <span className="flex items-center justify-start">{config.icon}</span>
      <span className="text-center">{config.label}</span>
      <span aria-hidden="true" />
    </button>
  );
}
