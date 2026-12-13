import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { LookItem } from '../data/lookbook';
import { getLookPortraitThumbnail } from '../utils/garmentThumbnails';

interface RunwayHUDProps {
  looks: LookItem[];
  activeIndex: number;
  visible: boolean;
  onSelectIndex: (index: number) => void;
  onInspectActive: () => void;
}

export function RunwayHUD({
  looks,
  activeIndex,
  visible,
  onSelectIndex,
  onInspectActive,
}: RunwayHUDProps) {
  const hudRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hudRef.current;
    if (!el) return;
    if (visible) {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.45,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    } else {
      gsap.to(el, {
        opacity: 0,
        y: 16,
        duration: 0.32,
        ease: 'power2.in',
        overwrite: 'auto',
      });
    }
  }, [visible]);

  const handlePrev = () => {
    onSelectIndex((activeIndex - 1 + looks.length) % looks.length);
  };

  const handleNext = () => {
    onSelectIndex((activeIndex + 1) % looks.length);
  };

  return (
    <div
      ref={hudRef}
      className={`fixed inset-x-0 bottom-0 z-20 px-6 md:px-10 pb-7 pt-4 flex flex-col md:flex-row md:items-end justify-between gap-6 ${
        visible ? 'pointer-events-none' : 'pointer-events-none'
      }`}
    >
      {/* Bottom-Left Editorial Title & Prompt */}
      <div className="pointer-events-auto max-w-xs">
        <h1 className="text-[clamp(1.65rem,2.3vw,2.1rem)] font-medium tracking-[-0.028em] text-[#111111] leading-[1.12]">
          Nine looks, one floor.
        </h1>
        <p className="text-[12.5px] text-[#45474f] leading-[1.45] mt-2">
          Each piece drapes on a real silhouette.
          <br />
          <button
            type="button"
            onClick={onInspectActive}
            className="text-[#111111] underline underline-offset-4 decoration-black/30 hover:decoration-black transition-colors cursor-pointer"
          >
            Tap a look to shop every layer.
          </button>
        </p>
      </div>

      {/* Bottom-Center 9-Look Thumbnail Carousel Bar */}
      <div className="pointer-events-auto flex items-center gap-2.5 md:absolute md:left-1/2 md:-translate-x-1/2 md:bottom-7">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous look"
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#2c2e34] hover:text-[#111111] hover:bg-black/5 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto max-w-[72vw] sm:max-w-none py-1 px-0.5">
          {looks.map((look, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={look.id}
                type="button"
                onClick={() => (isActive ? onInspectActive() : onSelectIndex(idx))}
                aria-label={`Select ${look.title}`}
                aria-pressed={isActive}
                className={`relative w-8 h-11 sm:w-9 sm:h-12 rounded-[3px] overflow-hidden shrink-0 transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'ring-[1.5px] ring-[#111111] ring-offset-1 ring-offset-[#dfd1be] scale-[1.06] z-10'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <img
                  src={getLookPortraitThumbnail(look)}
                  alt={look.wordmark}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Next look"
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#2c2e34] hover:text-[#111111] hover:bg-black/5 transition-colors cursor-pointer shrink-0"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Subtle right-side desktop CTA to inspect current look */}
      <div className="hidden lg:flex pointer-events-auto items-center">
        <button
          type="button"
          onClick={onInspectActive}
          className="text-[12px] font-medium text-[#111111] bg-white/80 hover:bg-white border border-black/10 px-4 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Shop {looks[activeIndex]?.wordmark} look
        </button>
      </div>
    </div>
  );
}
