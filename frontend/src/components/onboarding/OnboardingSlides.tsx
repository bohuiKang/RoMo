"use client";

import Image from "next/image";
import Link from "next/link";
import { Camera, CircleUserRound, type LucideIcon } from "lucide-react";
import { type MouseEvent, type PointerEvent, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

type OnboardingSlide = {
  title: string;
  subtitle: string;
  imageSrc?: string;
  imageAlt: string;
  imageClassName?: string;
  Icon?: LucideIcon;
  iconText?: string;
};

const slides: OnboardingSlide[] = [
  {
    title: "가족, 친구, 지인",
    subtitle: "누구나 함께",
    imageSrc: "/images/family_friend.png",
    imageAlt: "가족, 친구, 지인이 함께 쓰는 정산 목록 화면",
    // PNG에 포함된 오른쪽 그림자 여백 때문에 휴대폰 본체가 왼쪽으로 보여서 시각 중심을 보정한다.
    imageClassName: "translate-x-[18%]",
    Icon: CircleUserRound,
  },
  {
    title: "영수증 사진으로",
    subtitle: "자동으로 기록",
    imageSrc: "/images/recip.png",
    imageAlt: "영수증 사진으로 지출을 자동 기록하는 화면",
    // 같은 목업 export 기준을 사용하므로 1번 슬라이드와 동일한 중심 보정을 적용한다.
    imageClassName: "translate-x-[18%]",
    Icon: Camera,
  },
  {
    title: "가장 간단한 정산",
    subtitle: "최단의 루트",
    imageSrc: "/images/calculate.png",
    imageAlt: "멤버별 지출과 송금 방법을 보여주는 정산 화면",
    // 같은 목업 export 기준을 사용하므로 1번 슬라이드와 동일한 중심 보정을 적용한다.
    imageClassName: "translate-x-[18%]",
    iconText: "₩",
  },
];

type OnboardingSlidesProps = {
  onComplete: () => void;
};

export function OnboardingSlides({ onComplete }: OnboardingSlidesProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const pointerStartXRef = useRef<number | null>(null);
  const ignoreNextClickRef = useRef(false);
  const isLastSlide = activeIndex === slides.length - 1;

  const goNext = () => {
    if (isLastSlide) {
      onComplete();
      return;
    }

    setActiveIndex((current) => current + 1);
  };

  const goPrevious = () => {
    setActiveIndex((current) => Math.max(current - 1, 0));
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    pointerStartXRef.current = event.clientX;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (pointerStartXRef.current === null) return;

    setDragOffset(event.clientX - pointerStartXRef.current);
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    if (pointerStartXRef.current === null) return;

    // 포인터 이벤트를 사용해 PC 마우스 드래그와 모바일 스와이프를 같은 로직으로 처리한다.
    const distance = pointerStartXRef.current - event.clientX;
    const shouldMove = Math.abs(distance) > 40;

    if (shouldMove) {
      ignoreNextClickRef.current = true;
    }

    if (distance > 40) {
      goNext();
    }
    if (distance < -40) {
      goPrevious();
    }

    pointerStartXRef.current = null;
    setDragOffset(0);
    setIsDragging(false);
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const resetDrag = () => {
    pointerStartXRef.current = null;
    setDragOffset(0);
    setIsDragging(false);
  };

  const handleSlideClick = (event: MouseEvent<HTMLElement>) => {
    if (ignoreNextClickRef.current) {
      ignoreNextClickRef.current = false;
      return;
    }

    // 화면 왼쪽 절반은 이전, 오른쪽 절반은 다음으로 이동한다.
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - left;

    if (clickX < width / 2) {
      goPrevious();
      return;
    }

    goNext();
  };

  return (
    <main className="flex flex-1 flex-col overflow-hidden bg-background px-5 pt-12">
      <section
        className="flex min-h-0 w-full flex-1 cursor-pointer touch-pan-y select-none overflow-hidden"
        onClick={handleSlideClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={resetDrag}
        onLostPointerCapture={resetDrag}
      >
        <div
          className={cn(
            "flex w-full flex-1 ease-out",
            isDragging ? "transition-none" : "transition-transform duration-300",
          )}
          style={{
            transform: `translateX(calc(-${activeIndex * 100}% + ${dragOffset}px))`,
          }}
        >
          {slides.map((slide) => {
            const Icon = slide.Icon;
            return (
              <article
                key={slide.title}
                className="flex min-w-full shrink-0 flex-col items-center"
                aria-hidden={slides[activeIndex].title !== slide.title}
              >
                <div className="flex h-12 items-center justify-center text-primary">
                  {Icon ? (
                    <Icon className="size-12" strokeWidth={1.7} />
                  ) : (
                    <span className="text-[40px] leading-none">{slide.iconText}</span>
                  )}
                </div>

                <h1 className="mt-4 text-center text-[24px] font-bold leading-7 text-foreground">
                  {slide.title}
                </h1>
                <p className="mt-2 text-center text-[20px] leading-[24px] text-foreground">
                  {slide.subtitle}
                </p>

                <div className="flex min-h-0 w-full flex-1 items-center justify-center py-6">
                  {slide.imageSrc ? (
                    <Image
                      src={slide.imageSrc}
                      alt={slide.imageAlt}
                      width={269}
                      height={551}
                      priority={activeIndex === 0}
                      draggable={false}
                      className={cn(
                        "pointer-events-none mx-auto block h-auto max-h-[58dvh] w-auto max-w-[72vw] object-contain",
                        slide.imageClassName,
                      )}
                    />
                  ) : (
                    <div
                      className="h-[min(58dvh,551px)] w-[min(72vw,269px)]"
                      aria-label={slide.imageAlt}
                    />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <footer className="shrink-0 pb-10">
        <div className="mb-5 flex justify-center gap-2">
          {slides.map((slide, index) => (
            <button
              key={slide.title}
              type="button"
              aria-label={`${index + 1}번째 온보딩 화면으로 이동`}
              onClick={() => setActiveIndex(index)}
              className={cn(
                "h-2 rounded-full transition-all",
                activeIndex === index ? "w-6 bg-primary" : "w-2 bg-border",
              )}
            />
          ))}
        </div>

        <Link
          href="/login"
          className="flex h-10 items-center justify-center text-[16px] font-medium leading-6 text-muted transition hover:text-foreground"
        >
          이미 계정이 있어요
        </Link>
      </footer>
    </main>
  );
}
