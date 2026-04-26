import Image from "next/image";

export function AppLogo() {
  return (
    <div>
      <Image src="/romo_logo.svg" alt="RoMo" width={116} height={39} priority />
      <p className="mt-2 text-[16px] leading-6 text-[#6a7282]">정산은 쉽게 기록은 오래</p>
    </div>
  );
}
