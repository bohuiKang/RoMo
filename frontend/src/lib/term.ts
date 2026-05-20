import type { TermResponse } from "@/types/term";

export type TermDocumentKind = "terms" | "privacy" | "thirdParty" | "marketing";

export const termDocumentConfig = {
  terms: {
    heading: "서비스 이용약관",
    fallbackIndex: 0,
    href: "/terms/service",
    keywords: ["서비스 이용약관", "이용약관", "약관"],
  },
  privacy: {
    heading: "개인정보 처리방침",
    fallbackIndex: 1,
    href: "/terms/privacy",
    keywords: ["개인정보", "처리방침"],
  },
  thirdParty: {
    heading: "개인정보 제3자 제공 동의",
    fallbackIndex: 2,
    href: "/terms/thirdparty",
    keywords: ["제3자", "제3자 제공", "정보 제공"],
  },
  marketing: {
    heading: "마케팅 정보 수신 동의",
    fallbackIndex: 3,
    href: "/terms/marketing",
    keywords: ["마케팅", "수신 동의"],
  },
} satisfies Record<
  TermDocumentKind,
  {
    heading: string;
    fallbackIndex: number;
    href: string;
    keywords: string[];
  }
>;

export const termDocumentKinds = ["terms", "privacy", "thirdParty", "marketing"] as const;

export function findTermDocument(terms: TermResponse[], kind: TermDocumentKind) {
  const config = termDocumentConfig[kind];
  const matchedTerm = terms.find((term) =>
    config.keywords.some((keyword) => term.title.includes(keyword)),
  );

  if (matchedTerm) {
    return matchedTerm;
  }

  return terms.filter((term) => term.isRequired)[config.fallbackIndex] ?? null;
}
