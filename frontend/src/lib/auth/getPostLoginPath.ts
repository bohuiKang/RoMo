export function getPostLoginPath(role?: string | null, needsOnboarding = false) {
  if (needsOnboarding) {
    return "/profile-setup";
  }

  if (role === "ROLE_ADMIN") {
    return "/admin";
  }

  return "/plans";
}
