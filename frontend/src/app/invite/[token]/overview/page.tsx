import type { Metadata } from "next";
import { InviteOverviewView } from "@/view/InviteOverviewView";

export const metadata: Metadata = {
  title: "초대 미리보기 | RoMo",
};

export default function InviteOverviewPage() {
  return <InviteOverviewView />;
}
