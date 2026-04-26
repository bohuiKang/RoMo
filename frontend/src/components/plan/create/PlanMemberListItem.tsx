"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import type { PlanMember } from "./PlanMemberForm";

type PlanMemberListItemProps = {
  member: PlanMember;
  onEdit: (name: string) => void;
  onRemove: () => void;
};

export function PlanMemberListItem({
  member,
  onEdit,
  onRemove,
}: PlanMemberListItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(member.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  function handleSave() {
    const trimmed = editValue.trim();
    if (trimmed) onEdit(trimmed);
    else setEditValue(member.name);
    setIsEditing(false);
  }

  function handleCancel() {
    setEditValue(member.name);
    setIsEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") handleSave();
    if (e.key === "Escape") handleCancel();
  }

  return (
    <div className="flex items-center gap-3 py-3">
      <Avatar name={member.name} size="sm" />

      {isEditing ? (
        <>
          <input
            ref={inputRef}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleSave}
            className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-primary bg-surface px-3 py-1.5 text-sm text-foreground outline-none"
            maxLength={20}
          />
          <button
            type="button"
            onClick={handleSave}
            className="flex size-7 shrink-0 items-center justify-center text-primary"
          >
            <Check className="size-4" />
          </button>
        </>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
            {member.name}
          </span>
          {member.isOwner && (
            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              나
            </span>
          )}
          {!member.isOwner && (
            <>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="flex size-7 shrink-0 items-center justify-center text-muted hover:text-foreground"
              >
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
                onClick={onRemove}
                className="flex size-7 shrink-0 items-center justify-center text-muted hover:text-danger"
              >
                <X className="size-4" />
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
