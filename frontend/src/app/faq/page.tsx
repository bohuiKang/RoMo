import type { Metadata } from "next";
import { FaqView } from "@/view/FaqView";

export const metadata: Metadata = {
  title: "자주 묻는 질문 | RoMo",
  description: "로모 서비스 이용 중 궁금한 점을 해결해 드립니다.",
};

export default function FaqPage() {
  return <FaqView />;
}
