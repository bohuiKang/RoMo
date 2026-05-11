export function getPostLoginPath(role?: string | null, needsOnboarding = false) {
  if (needsOnboarding) {
    return "/profile-setup";
  }

  if (role === "ROLE_ADMIN" || role === "ADMIN") {
    return "/admin";
  }

  return "/plans";
}
