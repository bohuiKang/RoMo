import type { Metadata } from "next";
import { NoticeDetailView } from "@/view/NoticeDetailView";

export const metadata: Metadata = {
  title: "공지사항 상세 | RoMo",
};

export default function NoticeDetailPage() {
  return <NoticeDetailView />;
}
