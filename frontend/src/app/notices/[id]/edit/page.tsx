import type { Metadata } from "next";
import { NoticeWriteView } from "@/view/NoticeWriteView";

export const metadata: Metadata = {
  title: "공지사항 수정 | RoMo",
};

export default function NoticeEditPage() {
  return <NoticeWriteView />;
}
