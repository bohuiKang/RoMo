import type { Metadata } from "next";
import { InviteView } from "@/view/InviteView";

export const metadata: Metadata = {
  title: "초대 링크 | RoMo",
};

export default function InvitePage() {
  return <InviteView />;
}
