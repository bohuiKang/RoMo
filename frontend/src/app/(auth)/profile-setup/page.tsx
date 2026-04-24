import { ProfileSetupForm } from "@/components/auth/ProfileSetupForm";

export default function ProfileSetupPage() {
  return (
    <div className="min-h-dvh bg-background text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background px-[21px] py-10">
        <div className="my-auto">
          <ProfileSetupForm />
        </div>
      </div>
    </div>
  );
}
