import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { cn } from "@/lib/utils/cn";

type AvatarStackItem = {
  id: string;
  name: string;
  imageUrl?: string;
  variant?: AvatarVariant;
};

type AvatarStackProps = {
  members: AvatarStackItem[];
  max?: number;
  className?: string;
};

// 여러 Avatar를 겹쳐 표시하고 숨겨진 인원 수를 함께 보여주는 컴포넌트입니다.
export function AvatarStack({ members, max = 4, className }: AvatarStackProps) {
  const visibleMembers = members.slice(0, max);
  const hiddenCount = Math.max(members.length - max, 0);

  return (
    <div className={cn("flex items-center", className)}>
      {visibleMembers.map((member, index) => (
        <Avatar
          key={member.id}
          name={member.name}
          imageUrl={member.imageUrl}
          variant={member.variant}
          size="sm"
          className={cn(
            "size-7 text-[11px]",
            index > 0 && "-ml-1.5",
            "ring-2 ring-background",
          )}
        />
      ))}
      {hiddenCount > 0 ? (
        <span className="ml-1 text-[11px] font-semibold leading-4 text-[#6a7282]">
          +{hiddenCount}
        </span>
      ) : null}
    </div>
  );
}
