import { X } from 'lucide-react';
import type { GarmentPiece } from '../data/lookbook';
import type { HotspotScreenPosition } from '../three/StudioStage';
import { getGarmentThumbnail } from '../utils/garmentThumbnails';

interface HotspotOverlayProps {
  pieces: GarmentPiece[];
  positions: HotspotScreenPosition[];
  focusedPieceId: string | null;
  isInspecting: boolean;
  onSelectPiece: (pieceId: string) => void;
  onResetZoom: () => void;
}

export function HotspotOverlay({
  pieces,
  positions,
  focusedPieceId,
  isInspecting,
  onSelectPiece,
  onResetZoom,
}: HotspotOverlayProps) {
  if (!isInspecting) return null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {/* 3D-Projected Floating Garment Pins */}
      {pieces.map((piece) => {
        const pos = positions.find((p) => p.pieceId === piece.id);
        if (!pos || !pos.visible) return null;
        const isFocused = focusedPieceId === piece.id;

        // Only show active pin prominently when zoomed, or subtle dots when in full-body inspect
        return (
          <button
            key={piece.id}
            type="button"
            onClick={() => onSelectPiece(piece.id)}
            style={{
              transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`,
            }}
            className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-2 rounded-full transition-opacity duration-200 cursor-pointer ${
              isFocused
                ? 'bg-[#ffffff] text-[#111111] pl-1 pr-3 py-1 shadow-md opacity-100'
                : focusedPieceId
                ? 'opacity-0 pointer-events-none'
                : 'bg-[#ffffff]/90 hover:bg-[#ffffff] text-[#111111] pl-1 pr-2.5 py-1 shadow-sm opacity-90'
            }`}
          >
            <span className="w-6 h-6 rounded-full overflow-hidden bg-[#f3f4f6] border border-black/10 shrink-0">
              <img
                src={getGarmentThumbnail(piece)}
                alt={piece.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="text-[11px] font-medium whitespace-nowrap">{piece.name}</span>
          </button>
        );
      })}

      {/* Reset-zoom circular X button at bottom center of left viewport (seen in frame 00:07) */}
      {focusedPieceId && (
        <div className="fixed bottom-6 left-1/2 lg:left-1/4 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onResetZoom}
            aria-label="Reset camera to full silhouette"
            className="w-9 h-9 rounded-full bg-white text-[#111111] shadow-md border border-black/10 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
