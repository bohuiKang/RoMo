import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DevAuthClient } from "./DevAuthClient";

export const metadata: Metadata = {
  title: "개발 인증 | RoMo",
};

export default function DevAuthPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <DevAuthClient />;
}
