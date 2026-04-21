import { cn } from "@/lib/utils/cn";

type AvatarSize = "sm" | "md" | "lg";

type AvatarProps = {
  name: string;
  imageUrl?: string;
  size?: AvatarSize;
  className?: string;
};

const sizeClassName: Record<AvatarSize, string> = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-2xl",
};

// 사용자 또는 멤버를 원형 이니셜이나 이미지로 표시하는 컴포넌트입니다.
export function Avatar({ name, imageUrl, size = "md", className }: AvatarProps) {
  const initial = name.trim().slice(0, 1) || "?";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-center font-semibold text-primary-foreground",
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
