import { cn } from "@/lib/utils/cn";

type AvatarSize = "sm" | "md" | "lg";
export type AvatarVariant = "default" | "purple" | "red" | "yellow" | "blue" | "black";

type AvatarProps = {
  name: string;
  imageUrl?: string;
  size?: AvatarSize;
  variant?: AvatarVariant;
  className?: string;
};

const sizeClassName: Record<AvatarSize, string> = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-2xl",
};

const variantClassName: Record<AvatarVariant, string> = {
  default: "bg-primary text-primary-foreground",
  purple: "bg-[rgba(125,85,210,0.2)] text-[#7d55d2]",
  red: "bg-[rgba(218,67,70,0.2)] text-[#da4346]",
  yellow: "bg-[rgba(206,191,94,0.2)] text-[#cebf5e]",
  blue: "bg-[rgba(72,183,213,0.2)] text-[#48b7d5]",
  black: "bg-[rgba(0,0,0,0.2)] text-black",
};

// 사용자 또는 멤버를 원형 이니셜이나 이미지로 표시하는 컴포넌트입니다.
export function Avatar({ name, imageUrl, size = "md", variant = "default", className }: AvatarProps) {
  const initial = name.trim().slice(0, 1) || "?";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full text-center font-semibold",
        variantClassName[variant],
        sizeClassName[size],
        className,
      )}
      aria-label={name}
    >
      {imageUrl ? (
        // 이미지가 있는 계정은 사진을 우선 사용하고, 없으면 이니셜을 표시합니다.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="size-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}
