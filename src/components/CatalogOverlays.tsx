import { useState } from 'react';
import { ArrowUpRight, Upload, X } from 'lucide-react';
import {
  formatUSD,
  LOOKS,
  type GarmentCategory,
  type GarmentPiece,
  type LookItem,
} from '../data/lookbook';
import { getGarmentThumbnail, getLookPortraitThumbnail } from '../utils/garmentThumbnails';

export type ActiveNavTab = 'runway' | 'new-in' | 'collections' | 'journal';

interface CatalogOverlaysProps {
  activeTab: ActiveNavTab;
  onClose: () => void;
  onSelectLookOnFloor: (index: number, openInspect?: boolean) => void;
  onQuickAddPiece: (piece: GarmentPiece) => void;
  onTriggerModelImport?: () => void;
}

const CATEGORIES: ('All' | GarmentCategory)[] = [
  'All',
  'Knitwear',
  'Outerwear',
  'Tops',
  'Denim',
  'Trousers',
  'Footwear',
  'Accessories',
];

export function CatalogOverlays({
  activeTab,
  onClose,
  onSelectLookOnFloor,
  onQuickAddPiece,
  onTriggerModelImport,
}: CatalogOverlaysProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | GarmentCategory>('All');

  if (activeTab === 'runway') return null;

  const allPieces = LOOKS.flatMap((l) => l.pieces.map((p) => ({ piece: p, look: l })));
  const filteredPieces =
    categoryFilter === 'All'
      ? allPieces
      : allPieces.filter(({ piece }) => piece.category === categoryFilter);

  return (
    <div className="fixed inset-0 z-30 bg-[#f6f6f3] text-[#111111] overflow-y-auto pt-20 pb-16 px-6 md:px-12">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-black/10">
          <div>
            <h1 className="text-[28px] font-medium tracking-[-0.025em]">
              {activeTab === 'collections' && 'Nine looks, one floor.'}
              {activeTab === 'new-in' && 'Autumn / Winter Studio Arrivals'}
              {activeTab === 'journal' && 'Studio Notes — Silhouette & Cloth'}
            </h1>
            <p className="text-[14px] text-[#5c5c63] mt-1">
              {activeTab === 'collections' &&
                'Select any silhouette to step directly onto the 3D studio runway.'}
              {activeTab === 'new-in' &&
                '27 modular garments tailored in Japan, Italy, Scotland, and Portugal.'}
              {activeTab === 'journal' &&
                'Observations on proportion, garment weight, and tactile surfaces.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {activeTab === 'collections' && onTriggerModelImport && (
              <button
                type="button"
                onClick={onTriggerModelImport}
                className="flex items-center gap-1.5 text-[13px] font-medium px-3.5 py-2 rounded-lg bg-[#111111] text-white hover:bg-[#2a2a2f] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Load Renderpeople .GLB / .FBX</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 text-[13px] font-medium px-3.5 py-2 rounded-lg border border-black/15 hover:bg-black hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Back to runway</span>
            </button>
          </div>
        </div>

        {/* COLLECTIONS VIEW */}
        {activeTab === 'collections' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {LOOKS.map((look: LookItem) => (
              <div
                key={look.id}
                onClick={() => {
                  onSelectLookOnFloor(look.index, true);
                  onClose();
                }}
                className="group bg-white border border-black/8 rounded-xl overflow-hidden cursor-pointer transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="aspect-[4/5] bg-[#dce5f3] relative overflow-hidden flex items-center justify-center">
                  <img
                    src={getLookPortraitThumbnail(look)}
                    alt={look.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-3 left-3 text-[12px] font-medium text-[#111111] bg-white/90 px-2.5 py-1 rounded">
                    {look.wordmark}
                  </span>
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-[#111111] truncate">
                      {look.title}
                    </div>
                    <div className="text-[12px] text-[#6b6b73] truncate mt-0.5">
                      {look.pieces.length} pieces · Save {look.bundleDiscountPct}% as look
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#111111] shrink-0 opacity-60 group-hover:opacity-100" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* NEW IN VIEW */}
        {activeTab === 'new-in' && (
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-7">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-[#111111] text-white'
                      : 'bg-white text-[#4b4b52] border border-black/10 hover:text-[#111111]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredPieces.map(({ piece, look }) => (
                <div
                  key={piece.id}
                  className="bg-white border border-black/8 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-square bg-[#f3f4f6] overflow-hidden">
                    <img
                      src={getGarmentThumbnail(piece)}
                      alt={piece.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-[#6e6e77]">
                        {piece.category}
                      </div>
                      <div className="text-[15px] font-medium text-[#111111] mt-0.5">
                        {piece.name}
                      </div>
                      <div className="text-[14px] text-[#45454c] tabular-nums mt-0.5">
                        {formatUSD(piece.price)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-black/6">
                      <button
                        type="button"
                        onClick={() => onQuickAddPiece(piece)}
                        className="flex-1 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-medium hover:bg-[#2a2a2e] transition-colors cursor-pointer"
                      >
                        Add ({piece.defaultSize})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectLookOnFloor(look.index, true);
                          onClose();
                        }}
                        className="px-3 py-2 rounded-lg border border-black/15 text-[12px] font-medium hover:bg-black/5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Try on floor
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* JOURNAL VIEW */}
        {activeTab === 'journal' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <article className="bg-white border border-black/8 rounded-xl p-6 space-y-3">
              <div className="text-[12px] text-[#6e6e77]">01 · Knitwear Architecture</div>
              <h2 className="text-[19px] font-medium tracking-[-0.015em]">
                Five-gauge merino and fisherman rib tension
              </h2>
              <p className="text-[14px] text-[#4c4c54] leading-relaxed">
                Every ribbed sweater on the floor is knitted with dense vertical channels that
                hold volume away from the body while flexing cleanly at the elbow and waist.
              </p>
            </article>

            <article className="bg-white border border-black/8 rounded-xl p-6 space-y-3">
              <div className="text-[12px] text-[#6e6e77]">02 · Denim Drape</div>
              <h2 className="text-[19px] font-medium tracking-[-0.015em]">
                Unbleached ecru and raw indigo selvedge
              </h2>
              <p className="text-[14px] text-[#4c4c54] leading-relaxed">
                Wide-leg silhouettes rely on fourteen-ounce cotton twill that breaks naturally over
                runner midsoles and welted leather shoes without losing a clean vertical column.
              </p>
            </article>

            <article className="bg-white border border-black/8 rounded-xl p-6 space-y-3">
              <div className="text-[12px] text-[#6e6e77]">03 · Studio Cyclorama</div>
              <h2 className="text-[19px] font-medium tracking-[-0.015em]">
                Nine proportional looks on one horizon
              </h2>
              <p className="text-[14px] text-[#4c4c54] leading-relaxed">
                Viewing every silhouette side by side lets color temperature, shoulder drop, and
                trouser width read immediately before zooming in on individual stitching and hardware.
              </p>
            </article>
          </div>
        )}
      </div>
    </div>
  );
}
