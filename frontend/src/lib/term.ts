import type { TermResponse } from "@/types/term";

export type TermDocumentKind = "terms" | "privacy";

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
} satisfies Record<
  TermDocumentKind,
  {
    heading: string;
    fallbackIndex: number;
    href: string;
    keywords: string[];
  }
>;

export const termDocumentKinds = ["terms", "privacy"] as const;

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
