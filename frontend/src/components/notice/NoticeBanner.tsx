"use client";

import React, { useEffect, useState } from "react";
import { Megaphone, X, ChevronRight } from "lucide-react";
import Link from "next/link";
import { getFloatingNotices } from "@/api/notice";
import type { Notice } from "@/types/notice";

export function NoticeBanner() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const fetchNotices = async () => {
      try {
        const result = await getFloatingNotices();
        setNotices(result);
      } catch (error) {
        console.error("Failed to fetch floating notices:", error);
      }
    };
    fetchNotices();
  }, []);

  useEffect(() => {
    if (notices.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % notices.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [notices]);

  if (!isVisible || notices.length === 0) return null;

  const currentNotice = notices[currentIndex];

  return (
    <div className="relative w-full bg-primary-50 border-b border-primary-100">
      <div className="mx-auto max-w-[var(--app-max-width)] px-5 h-10 flex items-center gap-3">
        <div className="flex shrink-0 items-center justify-center size-6 rounded-full bg-primary-100 text-primary-600">
          <Megaphone size={14} />
        </div>
        
        <Link 
          href={`/notices/${currentNotice.id}`}
          className="flex-1 min-w-0 flex items-center gap-1 group"
        >
          <span className="text-[13px] font-bold text-primary-700 uppercase tracking-tight shrink-0">
            [공지]
          </span>
          <p className="flex-1 text-[13px] font-medium text-gray-700 truncate group-hover:text-primary transition-colors">
            {currentNotice.title}
          </p>
          <ChevronRight size={14} className="text-gray-400 group-hover:text-primary transition-colors" />
        </Link>

        <button 
          onClick={() => setIsVisible(false)}
          className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="공지 배너 닫기"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
