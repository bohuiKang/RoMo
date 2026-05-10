export function getPostLoginPath(role?: string | null, needsOnboarding = false) {
  if (needsOnboarding) {
    // 첫 로그인 사용자는 기존 프로필 설정 온보딩을 먼저 완료한다.
    return "/profile-setup";
  }

  if (role === "ROLE_ADMIN" || role === "ADMIN") {
    return "/admin";
  }

  return "/plans";
}
