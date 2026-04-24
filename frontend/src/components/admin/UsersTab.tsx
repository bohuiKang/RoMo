"use client";

import { useEffect, useState } from "react";
import { getAdminUsers } from "@/api/adminapi";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { AdminUser, PageResponse } from "@/types/admin";
import { formatDate } from "./utils";

export function UsersTab({ setError }: { setError: (msg: string | null) => void }) {
  const [userKeyword, setUserKeyword] = useState("");
  const [usersPage, setUsersPage] = useState<PageResponse<AdminUser> | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const usersPageIndex = 0;

  const loadUsers = async () => {
    setError(null);
    setIsBusy(true);
    try {
      const response = await getAdminUsers(userKeyword.trim() || undefined, usersPageIndex);
      setUsersPage(response);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "관리자 데이터를 불러오지 못했습니다.");
    } finally {
      setIsBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const initLoad = async () => {
      setError(null);
      setIsBusy(true);
      try {
        const response = await getAdminUsers(userKeyword.trim() || undefined, usersPageIndex);
        if (!cancelled) setUsersPage(response);
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "관리자 데이터를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    };
    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [userKeyword, setError, usersPageIndex]);

  return (
    <section className="space-y-4">
      <div className="flex gap-3">
        <Input
          value={userKeyword}
          onChange={(event) => setUserKeyword(event.target.value)}
          placeholder="이름 또는 이메일 검색"
        />
        <Button type="button" onClick={() => void loadUsers()} disabled={isBusy}>
          조회
        </Button>
      </div>
      <div className="space-y-3">
        {usersPage?.content.map((user) => (
          <Card key={user.id} className="p-4">
            <div className="flex items-start gap-4">
              <Avatar name={user.username || user.email} imageUrl={user.profileImageUrl ?? undefined} />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm text-[#101828]">{user.username}</strong>
                  <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                    {user.role}
                  </span>
                  <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                    {user.provider ?? "LOCAL"}
                  </span>
                </div>
                <p className="text-sm text-[#4a5565]">{user.email}</p>
                <p className="text-xs text-[#6a7282]">가입일 {formatDate(user.createdAt)}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
