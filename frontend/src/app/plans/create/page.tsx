import { redirect } from "next/navigation";

export default function PlanCreateAliasPage() {
  // 요구 경로(/plans/create)를 기존 생성 경로(/plans/new)와 호환시킨다.
  redirect("/plans/new");
}
