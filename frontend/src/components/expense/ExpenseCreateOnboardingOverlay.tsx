"use client";

import { type ReactNode, type RefObject, useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/Button";

type CoachmarkPlacement = "top" | "bottom" | "left" | "right";

export type CoachmarkStep = {
  id: string;
  targetRef: RefObject<HTMLElement | null>;
  description: ReactNode;
  placement?: CoachmarkPlacement;
  padding?: number;
  radius?: number;
  tooltipOffsetX?: number;
  tooltipOffsetY?: number;
  keepPlacement?: boolean;
};

type MeasuredStep = CoachmarkStep & {
  rect: DOMRect;
};

type ExpenseCreateOnboardingOverlayProps = {
  open: boolean;
  onClose: () => void;
  steps: CoachmarkStep[];
  confirmLabel?: string;
  lockScroll?: boolean;
};

const OVERLAY_COLOR = "rgba(17, 24, 39, 0.74)";
const MINT = "#8ee6d8";

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getTooltipStyle(step: MeasuredStep): React.CSSProperties {
  const placement = step.placement ?? "bottom";
  const width = Math.min(220, window.innerWidth - 40);
  const gap = 18;
  const tooltipHeight = 72;
  const bottomReserved = 120;
  const padding = step.padding ?? 8;
  const centerX = step.rect.left + step.rect.width / 2;
  const centerY = step.rect.top + step.rect.height / 2;
  const offsetX = step.tooltipOffsetX ?? 0;
  const offsetY = step.tooltipOffsetY ?? 0;

  if (placement === "top") {
    const tooltipBottom = step.rect.top - padding - gap + offsetY;

    return {
      width,
      left: clamp(centerX - width / 2 + offsetX, 20, window.innerWidth - width - 20),
      top: Math.max(20 + tooltipHeight, tooltipBottom),
      textAlign: "center",
      transform: "translateY(-100%)",
    };
  }

  if (placement === "left") {
    return {
      width,
      left: clamp(step.rect.left - width - gap + offsetX, 20, window.innerWidth - width - 20),
      top: clamp(centerY - 42 + offsetY, 20, window.innerHeight - 120),
      textAlign: "right",
    };
  }

  if (placement === "right") {
    return {
      width,
      left: clamp(step.rect.right + gap + offsetX, 20, window.innerWidth - width - 20),
      top: clamp(centerY - 42 + offsetY, 20, window.innerHeight - 120),
      textAlign: "left",
    };
  }

  const bottomTop = step.rect.bottom + gap + offsetY;
  const topFallback = step.rect.top - tooltipHeight - gap + offsetY;

  return {
    width,
    left: clamp(centerX - width / 2 + offsetX, 20, window.innerWidth - width - 20),
    top:
      step.keepPlacement || bottomTop + tooltipHeight <= window.innerHeight - bottomReserved
        ? bottomTop
        : Math.max(20, topFallback),
    textAlign: "center",
  };
}

export function ExpenseCreateOnboardingOverlay({
  open,
  onClose,
  steps,
  confirmLabel = "확인",
  lockScroll = false,
}: ExpenseCreateOnboardingOverlayProps) {
  const [measuredSteps, setMeasuredSteps] = useState<MeasuredStep[]>([]);
  const [touchY, setTouchY] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;

    const measure = () => {
      setMeasuredSteps(
        steps
          .map((step) => {
            const element = step.targetRef.current;
            if (!element) return null;
            return { ...step, rect: element.getBoundingClientRect() };
          })
          .filter((step): step is MeasuredStep => Boolean(step)),
      );
    };

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);

    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, steps]);

  const reactId = useId();
  const maskId = `coachmark-mask-${reactId.replace(/:/g, "")}`;

  if (!open) return null;

  const scrollPage = (deltaY: number) => {
    const scrollContainer =
      document.querySelector<HTMLElement>("main.overflow-y-auto") ??
      document.scrollingElement;

    if (scrollContainer instanceof HTMLElement) {
      scrollContainer.scrollTop += deltaY;
      return;
    }

    window.scrollBy({ top: deltaY });
  };

  return (
    <div
      className="fixed inset-0 z-[120]"
      onWheel={(event) => {
        event.preventDefault();
        if (lockScroll) return;
        scrollPage(event.deltaY);
      }}
      onTouchStart={(event) => setTouchY(event.touches[0]?.clientY ?? null)}
      onTouchMove={(event) => {
        if (touchY == null) return;
        event.preventDefault();
        if (lockScroll) return;
        const nextY = event.touches[0]?.clientY ?? touchY;
        scrollPage(touchY - nextY);
        setTouchY(nextY);
      }}
      onTouchEnd={() => setTouchY(null)}
    >
      <svg className="pointer-events-auto fixed inset-0 size-full touch-none" aria-hidden="true">
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            {measuredSteps.map((step) => {
              const padding = step.padding ?? 8;
              const radius = step.radius ?? 20;
              return (
                <rect
                  key={step.id}
                  x={step.rect.left - padding}
                  y={step.rect.top - padding}
                  width={step.rect.width + padding * 2}
                  height={step.rect.height + padding * 2}
                  rx={radius}
                  fill="black"
                />
              );
            })}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill={OVERLAY_COLOR} mask={`url(#${maskId})`} />
      </svg>

      <div className="pointer-events-none fixed inset-0">
        {measuredSteps.map((step, index) => {
          const padding = step.padding ?? 8;
          const radius = step.radius ?? 20;
          const style = getTooltipStyle(step);

          return (
            <div key={step.id}>
              <div
                className="fixed border-2 shadow-[0_0_0_2px_rgba(255,255,255,0.75),0_0_24px_rgba(142,230,216,0.95)]"
                style={{
                  left: step.rect.left - padding,
                  top: step.rect.top - padding,
                  width: step.rect.width + padding * 2,
                  height: step.rect.height + padding * 2,
                  borderColor: MINT,
                  borderRadius: radius,
                }}
              />
              <div
                className="fixed flex flex-col items-center gap-2 text-white"
                style={style}
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-[#7fd3c7] text-base font-bold text-white shadow-[0_0_12px_rgba(142,230,216,0.7)]">
                  {index + 1}
                </span>
                <div className="whitespace-pre-line break-keep text-[15px] font-bold leading-6 drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
                  {step.description}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="fixed bottom-0 left-0 right-0 border-t border-white/20 bg-black/40 px-5 pb-8 pt-3 backdrop-blur-sm">
        <div className="mx-auto grid w-full max-w-[var(--app-max-width)] grid-cols-2 gap-3">
          <Button
            type="button"
            onClick={onClose}
            className="h-12 rounded-2xl border border-white/30 bg-transparent text-base font-semibold text-white shadow-none hover:bg-white/10"
          >
            건너뛰기
          </Button>
          <Button
            type="button"
            onClick={onClose}
            className="h-12 rounded-2xl bg-[#55d2c3] text-base font-semibold text-white shadow-none hover:brightness-95"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
