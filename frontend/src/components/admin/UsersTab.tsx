"use client";

import type { ChangeEvent } from "react";
import { useEffect, useState } from "react";
import { getAdminUsers, deleteAdminUser } from "@/api/adminapi";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { AdminUser, PageResponse } from "@/types/admin";
import { formatDate } from "./utils";
import { Search, Trash2, ChevronLeft, ChevronRight } from "lucide-react";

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

  // 검색어 변경과 페이지 초기화를 입력 이벤트에서 함께 처리해 effect 안의 즉시 setState를 피합니다.
  const handleUserKeywordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setUserKeyword(event.target.value);
    setPage(0);
  };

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
            onChange={handleUserKeywordChange}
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

      {/* 페이지네이션 컨트롤 */}
      {usersPage && usersPage.totalPages > 0 && (
        <div className="flex items-center justify-between border-t border-[#f2f4f7] pt-4 mt-2">
          <div className="text-xs text-[#667085]">
            전체 <span className="font-bold text-[#101828]">{usersPage.totalElements}</span>명 중 {page * 10 + 1}-{Math.min((page + 1) * 10, usersPage.totalElements)} 표시
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0 || isBusy}
              className="h-8 px-3 text-xs"
            >
              <ChevronLeft size={14} className="mr-1" />
            </Button>
            <div className="flex items-center px-2 text-xs font-medium text-[#344054]">
              {page + 1} / {usersPage.totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p + 1)}
              disabled={!usersPage.hasNext || isBusy}
              className="h-8 px-3 text-xs"
            >
              <ChevronRight size={14} className="ml-1" />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
