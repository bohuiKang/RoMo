import { createContext, useContext } from "react";
import type { UserProfile } from "@/types/auth";

export type AuthState = {
  user: UserProfile | null;
  isLoading: boolean;
};

export const AuthContext = createContext<AuthState>({
  user: null,
  isLoading: true,
});

export function useAuthStore(): AuthState {
  return useContext(AuthContext);
}
