import type { Metadata } from "next";
import { NoticeWriteView } from "@/view/NoticeWriteView";

export const metadata: Metadata = {
  title: "공지사항 작성 | RoMo",
};

export default function NoticeCreatePage() {
  return <NoticeWriteView />;
}
