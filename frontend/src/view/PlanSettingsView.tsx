"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Camera } from "lucide-react";

import { getSafeDisplayErrorMessage } from "@/api/client";
import { deletePlan, getPlanDetail, updatePlan, uploadPlanThumbnail } from "@/api/planapi";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { PlanBasicInfoForm } from "@/components/plan/create/PlanBasicInfoForm";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { logger } from "@/lib/logger";
import { compressImageWithFallback, validateImageFile } from "@/lib/utils/imageUtils";
import { getPlanDateErrors, type PlanType } from "@/lib/validators/planCreate";

const REVERSE_PLAN_TYPE_MAP: Record<string, PlanType> = {
  TRAVEL: "travel",
  DAY_PROMISE: "daily",
  MEETING: "club",
  OTHER: "other",
};

export function PlanSettingsView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const planId = Number(params.planId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const compressionSeqRef = useRef(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailError, setThumbnailError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [planType, setPlanType] = useState<string | null>(null);

  const [cachedPlan, setCachedPlan] = useState<{
    totalBudget: number | null;
    sharedBudgetEnabled: boolean;
    personalBudgetEnabled: boolean;
    publicEditAllowed: boolean;
  } | null>(null);

  const mappedPlanType = planType ? REVERSE_PLAN_TYPE_MAP[planType] || "other" : null;
  const { startDateError, endDateError } = getPlanDateErrors(mappedPlanType, startDate, endDate);
  const hasDateError = Boolean(startDateError || endDateError);

  const handleBackToPlanDetail = () => {
    router.push(`/plans/${planId}`);
  };

  useEffect(() => {
    getPlanDetail(planId)
      .then((plan) => {
        setThumbnail(plan.thumbnail);
        setName(plan.title);
        setStartDate(plan.planStart ?? "");
        setEndDate(plan.planEnd ?? "");
        setPlanType(plan.type ?? null);
        setCachedPlan({
          totalBudget: plan.totalBudget,
          sharedBudgetEnabled: plan.sharedBudgetEnabled,
          personalBudgetEnabled: plan.personalBudgetEnabled,
          publicEditAllowed: plan.publicEditAllowed,
        });
      })
      .catch((error) => {
        logger.error("플랜 설정 조회 실패", error, { planId });
        setLoadError("설정 정보를 불러오지 못했습니다.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [planId]);

  function handleThumbnailClick() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setThumbnailError(null);

    const validation = await validateImageFile(file);
    if (!validation.valid) {
      setThumbnailError(validation.error ?? "올바르지 않은 파일입니다.");
      return;
    }

    const seq = ++compressionSeqRef.current;
    try {
      const fileToUse = await compressImageWithFallback(file);
      if (seq !== compressionSeqRef.current) return;
      setThumbnailFile(fileToUse);
      setThumbnail(URL.createObjectURL(fileToUse));
    } catch (err) {
      if (seq !== compressionSeqRef.current) return;
      setThumbnailError(getSafeDisplayErrorMessage(err, "이미지 처리 중 오류가 발생했습니다."));
    }
  }

  async function handleSave() {
    if (!name.trim() || saving || hasDateError) return;

    setSaving(true);
    const isMeetingPlan = planType === "MEETING";

    try {
      let finalThumbnail = thumbnail;
      if (thumbnailFile) {
        finalThumbnail = await uploadPlanThumbnail(planId, thumbnailFile);
      }

      await updatePlan(planId, {
        title: name.trim(),
        thumbnail: finalThumbnail,
        planStart: startDate || null,
        planEnd: isMeetingPlan ? null : endDate || null,
        totalBudget: cachedPlan?.totalBudget ?? null,
        isSharedBudgetEnabled: cachedPlan?.sharedBudgetEnabled,
        isPersonalBudgetEnabled: cachedPlan?.personalBudgetEnabled,
        isPublicEditAllowed: cachedPlan?.publicEditAllowed,
      });

      router.push(`/plans/${planId}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    try {
      await deletePlan(planId);
      router.push("/plans");
    } catch (error) {
      logger.error("플랜 삭제 실패", error, { planId });
      setDeleteConfirmOpen(false);
    }
  }

  return (
    <>
      <AppShell>
        <DetailHeader title="설정" onBack={handleBackToPlanDetail} />

        <main className="flex flex-1 flex-col px-5 pb-8 pt-2">
          {loading ? (
            <div className="flex flex-1 items-center justify-center">
              <p className="text-[14px] text-[#6a7282]">불러오는 중...</p>
            </div>
          ) : loadError ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
              <p className="text-[14px] text-[#6a7282]">{loadError}</p>
              <button
                type="button"
                onClick={handleBackToPlanDetail}
                className="flex h-[44px] items-center justify-center rounded-[14px] bg-[#55d2c3] px-5 text-[15px] font-medium text-white transition hover:brightness-95"
              >
                돌아가기
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-6">
              <button
                type="button"
                onClick={handleThumbnailClick}
                className="relative w-full overflow-hidden rounded-[16px]"
                aria-label="썸네일 변경"
              >
                {thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumbnail}
                    alt="플랜 썸네일"
                    className="h-[180px] w-full object-cover"
                  />
                ) : (
                  <div className="flex h-[180px] w-full items-center justify-center bg-[#f3f4f6]" />
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <Camera className="size-8 text-white" strokeWidth={1.8} />
                </div>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              {thumbnailError ? <p className="text-sm text-[#fb2c36]">{thumbnailError}</p> : null}

              <PlanBasicInfoForm
                name={name}
                onNameChange={setName}
                startDate={startDate}
                onStartDateChange={setStartDate}
                endDate={endDate}
                onEndDateChange={setEndDate}
                planType={mappedPlanType}
                startDateError={startDateError}
                endDateError={endDateError}
              />

              <section className="mt-2 border-t border-[#f3f4f6] pt-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#101828]">방 삭제</h2>
                    <p className="mt-1 text-[12px] leading-[18px] text-[#8e95a3]">
                      모든 데이터가 삭제되며 복구 불가합니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="flex h-[32px] items-center justify-center rounded-[8px] bg-[#fff1f1] px-3 text-[13px] font-medium text-[#da4346] transition hover:bg-[#ffe4e4]"
                  >
                    삭제
                  </button>
                </div>
              </section>

              <div className="mt-auto flex gap-3 pt-6">
                <button
                  type="button"
                  onClick={handleBackToPlanDetail}
                  className="flex h-[52px] flex-1 items-center justify-center rounded-[14px] bg-[#f3f4f6] text-[16px] font-medium text-[#101828] transition hover:brightness-95"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!name.trim() || saving || hasDateError}
                  className="flex h-[52px] flex-1 items-center justify-center rounded-[14px] bg-[#55d2c3] text-[16px] font-medium text-white transition hover:brightness-95 disabled:opacity-50"
                >
                  {saving ? "저장 중..." : "확인"}
                </button>
              </div>
            </div>
          )}
        </main>
      </AppShell>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="방을 삭제하시겠어요?"
        description="방을 삭제하면 멤버, 지출, 예산 기록이 모두 삭제되며 복구할 수 없습니다."
        confirmLabel="방 삭제"
        confirmVariant="danger"
        cancelLabel="취소"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </>
  );
}
