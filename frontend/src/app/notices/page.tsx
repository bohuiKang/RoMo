import type { Metadata } from "next";
import { NoticeListView } from "@/view/NoticeListView";

export const metadata: Metadata = {
  title: "공지사항 | RoMo",
  description: "로모의 새로운 소식과 안내사항을 확인하세요.",
};

export default function NoticePage() {
  return <NoticeListView />;
}
