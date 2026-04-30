"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { PlanMemberListItem } from "./PlanMemberListItem";

export type PlanMember = {
  id: string;
  name: string;
  isOwner: boolean;
};

const MAX_MEMBERS = 10; // 계획 생성에서는 본인을 포함해 최대 10명까지 참여할 수 있습니다.

type PlanMemberFormProps = {
  members: PlanMember[];
  onAddMember: (name: string) => void;
  onEditMember: (id: string, name: string) => void;
  onRemoveMember: (id: string) => void;
};

export function PlanMemberForm({
  members,
  onAddMember,
  onEditMember,
  onRemoveMember,
}: PlanMemberFormProps) {
  const [inputValue, setInputValue] = useState("");

  const canAdd = members.length < MAX_MEMBERS && inputValue.trim().length > 0;

  function handleAdd() {
    if (!canAdd) return;
    onAddMember(inputValue.trim());
    setInputValue("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-foreground">이름</label>
        <div className="flex gap-2">
          <Input
            placeholder="멤버 이름을 입력하세요."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={20}
            className="flex-1"
          />
          <Button onClick={handleAdd} disabled={!canAdd} size="md" className="shrink-0">
            추가
          </Button>
        </div>
        {members.length >= MAX_MEMBERS && (
          <p className="text-sm text-muted-foreground">
            현재 플랜에는 나를 포함해 최대 10명까지 참여할 수 있습니다.
          </p>
        )}
      </div>

      {members.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-foreground">멤버목록</p>
          <div className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface px-4">
            {members.map((member) => (
              <PlanMemberListItem
                key={member.id}
                member={member}
                onEdit={(name) => onEditMember(member.id, name)}
                onRemove={() => onRemoveMember(member.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
