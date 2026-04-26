"use client";

import { useEffect, useState } from "react";
import { getAdminUsers, deleteAdminUser } from "@/api/adminapi";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { AdminUser, PageResponse } from "@/types/admin";
import { formatDate } from "./utils";
import { Search, Trash2 } from "lucide-react";

interface UsersTabProps {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

export function UsersTab({ setError, setNotice }: UsersTabProps) {
  const [userKeyword, setUserKeyword] = useState("");
  const [usersPage, setUsersPage] = useState<PageResponse<AdminUser> | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [page, setPage] = useState(0);

  const runAction = async (action: () => Promise<void>) => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      await action();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "작업에 실패했습니다.");
    } finally {
      setIsBusy(false);
    }
  };

  const loadUsers = async () => {
    const response = await getAdminUsers(userKeyword.trim() || undefined, page);
    setUsersPage(response);
  };

  useEffect(() => {
    let cancelled = false;
    const initLoad = async () => {
      setIsBusy(true);
      setError(null);
      try {
        const response = await getAdminUsers(userKeyword.trim() || undefined, page);
        if (!cancelled) setUsersPage(response);
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "유저 데이터를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    };
    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [userKeyword, setError, page]);

  const handleDeleteUser = async (user: AdminUser) => {
    if (window.confirm(`정말로 ${user.username || user.email} 유저를 삭제하시겠습니까?`)) {
      await runAction(async () => {
        await deleteAdminUser(user.id);
        setNotice("유저를 삭제했습니다.");
        await loadUsers();
      });
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Input
            value={userKeyword}
            onChange={(event) => setUserKeyword(event.target.value)}
            placeholder="이름 또는 이메일 검색"
            className="pl-10"
          />
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        </div>
        <Button type="button" onClick={() => void loadUsers()} disabled={isBusy}>
          조회
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
        {usersPage?.content.map((user) => (
          <Card key={user.id} className="relative p-4 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-4">
              <Avatar name={user.username || user.email} imageUrl={user.profileImageUrl ?? undefined} className="h-12 w-12 shrink-0" />
              <div className="min-w-0 flex-1 pr-8">
                <div className="flex items-center gap-2 mb-0.5">
                  <strong className="text-base font-bold text-[#101828] truncate">{user.username}</strong>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    user.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                  }`}>
                    {user.role}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-[#475467]">
                  <span className="truncate">{user.email}</span>
                  <span className="text-xs uppercase text-[#98a2b3]">{user.provider || "LOCAL"}</span>
                </div>
                <p className="text-[11px] text-[#98a2b3] mt-1">가입일: {formatDate(user.createdAt)}</p>
              </div>
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#98a2b3] hover:text-red-500 p-2 transition-colors"
                onClick={() => handleDeleteUser(user)}
                disabled={isBusy}
              >
                <Trash2 size={18} />
              </button>
            </div>
          </Card>
        ))}
        {usersPage?.content.length === 0 && !isBusy && (
          <div className="py-20 text-center">
            <p className="text-sm text-[#667085]">검색 결과가 없습니다.</p>
          </div>
        )}
      </div>
    </section>
  );
}
