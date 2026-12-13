import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Check, Plus, X } from 'lucide-react';
import { formatUSD, getLookTotals, type GarmentPiece, type LookItem } from '../data/lookbook';
import { getGarmentThumbnail } from '../utils/garmentThumbnails';

export interface BagEntry {
  piece: GarmentPiece;
  size: string;
  quantity: number;
}

interface LookDrawerProps {
  look: LookItem;
  isOpen: boolean;
  focusedPieceId: string | null;
  bagItems: BagEntry[];
  onClose: () => void;
  onFocusPiece: (pieceId: string | null) => void;
  onAddPieceToBag: (piece: GarmentPiece, size: string) => void;
  onAddFullLook: (look: LookItem, sizes: Record<string, string>) => void;
}

export function LookDrawer({
  look,
  isOpen,
  focusedPieceId,
  bagItems,
  onClose,
  onFocusPiece,
  onAddPieceToBag,
  onAddFullLook,
}: LookDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const [expandedPieceId, setExpandedPieceId] = useState<string | null>(null);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});

  // Reset per-look size selections when switching looks
  useEffect(() => {
    const defaults: Record<string, string> = {};
    look.pieces.forEach((p) => {
      defaults[p.id] = p.defaultSize;
    });
    setSelectedSizes(defaults);
    setExpandedPieceId(null);
  }, [look]);

  // Sync expanded row when user clicks a 3D garment or hotspot pin
  useEffect(() => {
    if (focusedPieceId) {
      setExpandedPieceId(focusedPieceId);
    }
  }, [focusedPieceId]);

  // GSAP slide-in / slide-out drawer transition
  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return;
    if (isOpen) {
      gsap.fromTo(
        el,
        { x: '100%', opacity: 0.92 },
        { x: '0%', opacity: 1, duration: 0.65, ease: 'power3.out', overwrite: 'auto' }
      );
    } else {
      gsap.to(el, {
        x: '100%',
        opacity: 0.92,
        duration: 0.5,
        ease: 'power3.in',
        overwrite: 'auto',
      });
    }
  }, [isOpen]);

  const { fullTotal, discountedTotal } = getLookTotals(look);
  const piecesInBagCount = look.pieces.filter((p) =>
    bagItems.some((item) => item.piece.id === p.id)
  ).length;
  const progressPct = (piecesInBagCount / look.pieces.length) * 100;
  const allInBag = piecesInBagCount === look.pieces.length;

  const handleRowToggle = (piece: GarmentPiece) => {
    const nextExpanded = expandedPieceId === piece.id ? null : piece.id;
    setExpandedPieceId(nextExpanded);
    onFocusPiece(nextExpanded ? piece.id : null);
  };

  const handleAddSingle = (piece: GarmentPiece) => {
    const chosenSize = selectedSizes[piece.id] || piece.defaultSize;
    onAddPieceToBag(piece, chosenSize);
    setExpandedPieceId(null);
  };

  return (
    <aside
      ref={drawerRef}
      aria-label="In this look shopping drawer"
      style={{ transform: 'translateX(100%)' }}
      className={`fixed top-0 right-0 bottom-0 z-30 w-full lg:w-1/2 bg-[#0b0b0d] text-white flex flex-col border-l border-white/10 ${
        isOpen ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-7 pt-6 pb-5 border-b border-white/10">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[22px] font-medium tracking-[-0.02em] text-white">In this look</h2>
          <span className="text-[13px] text-[#84848c] tabular-nums">
            {look.pieces.length} pieces
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close look inspector"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#a1a1aa] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Piece List */}
      <div className="flex-1 overflow-y-auto dark-scroll px-7">
        {look.pieces.map((piece) => {
          const isExpanded = expandedPieceId === piece.id;
          const isFocused = focusedPieceId === piece.id;
          const inBag = bagItems.some((item) => item.piece.id === piece.id);
          const currentSize = selectedSizes[piece.id] || piece.defaultSize;

          return (
            <div
              key={piece.id}
              className={`border-b border-white/10 transition-colors ${
                isFocused ? 'bg-white/[0.025]' : ''
              }`}
            >
              <div
                onClick={() => handleRowToggle(piece)}
                className="py-5 flex items-center gap-4 cursor-pointer group"
              >
                <div className="w-[74px] h-[74px] rounded-md overflow-hidden bg-[#f3f4f6] shrink-0">
                  <img
                    src={getGarmentThumbnail(piece)}
                    alt={piece.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-[12px] text-[#85858e] mb-0.5">{piece.category}</div>
                  <div className="text-[15px] font-medium text-white truncate">{piece.name}</div>
                  <div className="text-[14px] text-[#a1a1aa] tabular-nums mt-0.5">
                    {formatUSD(piece.price)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRowToggle(piece);
                  }}
                  aria-label={inBag ? `${piece.name} added to bag` : `Select size for ${piece.name}`}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                    inBag
                      ? 'bg-white text-[#0b0b0d]'
                      : 'border border-white/25 text-white/80 hover:border-white hover:text-white'
                  }`}
                >
                  {inBag ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Plus className="w-4 h-4" />}
                </button>
              </div>

              {/* Inline Size Selector & Add to Bag */}
              {isExpanded && (
                <div className="pb-5 pt-1 space-y-3.5">
                  <p className="text-[12px] text-[#8a8a93] leading-relaxed">
                    {piece.description} <span className="text-[#66666e]">· {piece.materialNote}</span>
                  </p>

                  <div>
                    <div className="text-[11px] text-[#8a8a93] mb-2">{piece.sizeLabel}</div>
                    <div className="flex flex-wrap items-center gap-2">
                      {piece.sizes.map((size) => {
                        const active = currentSize === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() =>
                              setSelectedSizes((prev) => ({ ...prev, [piece.id]: size }))
                            }
                            className={`min-w-[34px] h-[34px] px-2.5 rounded-full text-[12px] font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-white text-[#0b0b0d]'
                                : 'bg-[#1a1a1e] text-[#c4c4cc] border border-white/15 hover:border-white/40'
                            }`}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddSingle(piece)}
                    className="w-full py-3 rounded-lg bg-white text-[#0b0b0d] text-[13px] font-semibold hover:bg-[#e8eaf0] transition-colors cursor-pointer"
                  >
                    {inBag ? 'Add another to bag' : 'Add to bag'}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Sticky Complete-the-Look Bundle */}
      <div className="px-7 py-5 border-t border-white/10 bg-[#0b0b0d]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[13px] font-medium text-white">Complete the look</span>
          <span className="text-[11px] font-semibold bg-white text-[#0b0b0d] px-2 py-0.5 rounded tabular-nums">
            Save {look.bundleDiscountPct}%
          </span>
        </div>

        <div className="w-full h-[3px] bg-white/15 rounded-full overflow-hidden mb-3.5">
          <div
            className="h-full bg-white transition-all duration-300"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>

        <button
          type="button"
          onClick={() => onAddFullLook(look, selectedSizes)}
          className="w-full py-3.5 px-4 rounded-lg bg-[#d6dff3] hover:bg-[#c8d4ee] text-[#111111] flex items-center justify-between text-[14px] font-medium transition-colors cursor-pointer"
        >
          <span>{allInBag ? 'Full look in bag' : 'Add full look'}</span>
          <span className="flex items-center gap-2 tabular-nums">
            <span className="text-[#697184] line-through text-[13px]">
              {formatUSD(fullTotal)}
            </span>
            <span className="font-semibold text-[#111111]">{formatUSD(discountedTotal)}</span>
          </span>
        </button>
      </div>
    </aside>
  );
}
