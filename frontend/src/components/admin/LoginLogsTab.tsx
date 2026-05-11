"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getAdminLoginLogs, deleteAllAdminLoginLogs } from "@/api/adminapi";
import { Card } from "@/components/ui/Card";
import type { AdminLoginLog } from "@/types/admin";
import { formatDate } from "./utils";
import { ShieldCheck, ShieldAlert, Monitor, Globe, Trash2 } from "lucide-react";

interface LoginLogsTabProps {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

export function LoginLogsTab({ setError, setNotice }: LoginLogsTabProps) {
  const [logs, setLogs] = useState<AdminLoginLog[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  // API 응답이 늦게 도착해도 언마운트된 컴포넌트에는 상태를 반영하지 않기 위한 플래그입니다.
  const isMountedRef = useRef(true);

  const loadLogs = useCallback(async () => {
    if (!isMountedRef.current) return;

    setIsBusy(true);
    setError(null);
    try {
      const response = await getAdminLoginLogs();
      if (!isMountedRef.current) return;
      // 최신순 정렬 (이미 백엔드에서 정렬되어 올 수 있지만 확실히 하기 위해)
      setLogs(response.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    } catch (caughtError) {
      if (!isMountedRef.current) return;
      setError(caughtError instanceof Error ? caughtError.message : "로그인 기록을 불러오지 못했습니다.");
    } finally {
      if (isMountedRef.current) {
        setIsBusy(false);
      }
    }
  }, [setError]);

  const handleDeleteAll = async () => {
    if (window.confirm("정말로 모든 로그인 기록을 삭제하시겠습니까? (이 작업은 되돌릴 수 없습니다)")) {
      setIsBusy(true);
      setError(null);
      try {
        await deleteAllAdminLoginLogs();
        setNotice("모든 로그인 기록이 삭제되었습니다.");
        setLogs([]);
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "삭제에 실패했습니다.");
      } finally {
        setIsBusy(false);
      }
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    // set-state-in-effect 규칙을 피하면서 최초 진입 시 로그인 기록을 비동기로 불러옵니다.
    void Promise.resolve().then(() => loadLogs());

    return () => {
      isMountedRef.current = false;
    };
  }, [loadLogs]);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-[#101828]">최근 접속 이력</h3>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => void loadLogs()} 
            disabled={isBusy}
            className="text-sm font-medium text-primary hover:underline"
          >
            새로고침
          </button>
          <button 
            onClick={() => void handleDeleteAll()} 
            disabled={isBusy || logs.length === 0}
            className="flex items-center gap-1 text-sm font-medium text-red-500 hover:text-red-700 disabled:opacity-50"
          >
            <Trash2 size={14} />
            <span>전체 삭제</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {logs.map((log) => (
          <Card key={log.id} className="p-4 overflow-hidden border-[#f3f4f6]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className={`mt-1 flex size-8 shrink-0 items-center justify-center rounded-full ${
                  log.success ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
                }`}>
                  {log.success ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#101828]">
                      {log.username ? `${log.username} (${log.email || '이메일 없음'})` : (log.userId ? `사용자 #${log.userId}` : "알 수 없는 사용자")}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      log.loginType === 'SOCIAL' ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {log.loginType}
                    </span>
                    {!log.success && (
                      <span className="text-[10px] font-medium text-red-500">
                        ({log.failReason || "실패"})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6a7282]">
                    <div className="flex items-center gap-1">
                      <Globe size={12} />
                      {log.ipAddress}
                    </div>
                    <div className="flex items-center gap-1 truncate max-w-[200px]">
                      <Monitor size={12} />
                      {log.userAgent}
                    </div>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] font-medium text-[#98a2b3]">
                  {formatDate(log.createdAt)}
                </p>
              </div>
            </div>
          </Card>
        ))}
        {logs.length === 0 && !isBusy && (
          <div className="py-20 text-center">
            <p className="text-sm text-[#667085]">로그인 기록이 없습니다.</p>
          </div>
        )}
      </div>
    </section>
  );
}
