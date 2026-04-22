import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/utils/cn";

type AvatarStackItem = {
  id: string;
  name: string;
  imageUrl?: string;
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
          size="md"
          className={cn(index > 0 && "-ml-2", "ring-2 ring-background")}
        />
      ))}
      {hiddenCount > 0 ? (
        <span className="-ml-2 inline-flex size-10 items-center justify-center rounded-full bg-surface-subtle text-sm font-semibold text-muted-foreground ring-2 ring-background">
          +{hiddenCount}
        </span>
      ) : null}
    </div>
  );
}
