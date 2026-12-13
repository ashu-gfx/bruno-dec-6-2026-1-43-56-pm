import { useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import { formatUSD, LOOKS } from '../data/lookbook';
import { getGarmentThumbnail } from '../utils/garmentThumbnails';
import type { BagEntry } from './LookDrawer';

interface BagDrawerProps {
  isOpen: boolean;
  items: BagEntry[];
  onClose: () => void;
  onUpdateQty: (pieceId: string, size: string, delta: number) => void;
  onRemoveItem: (pieceId: string, size: string) => void;
  onClearBag: () => void;
}

export function BagDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearBag,
}: BagDrawerProps) {
  const [orderConfirmed, setOrderConfirmed] = useState<string | null>(null);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, entry) => sum + entry.piece.price * entry.quantity, 0);

  // Calculate automatic 15% savings for any completed 3-piece look
  let bundleSavings = 0;
  for (const look of LOOKS) {
    const allPresent = look.pieces.every((p) => items.some((it) => it.piece.id === p.id));
    if (allPresent) {
      const lookBase = look.pieces.reduce((s, p) => s + p.price, 0);
      bundleSavings += Math.round(lookBase * (look.bundleDiscountPct / 100));
    }
  }
  const total = Math.max(0, subtotal - bundleSavings);

  const handleCheckout = () => {
    const code = `BR-${Math.floor(1000 + Math.random() * 9000)}`;
    setOrderConfirmed(code);
    onClearBag();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
      <div className="w-full max-w-md bg-[#0b0b0d] text-white h-full flex flex-col border-l border-white/10">
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[20px] font-medium tracking-[-0.02em]">Your bag</h2>
            <span className="text-[13px] text-[#84848c] tabular-nums">
              {items.reduce((s, i) => s + i.quantity, 0)} items
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setOrderConfirmed(null);
              onClose();
            }}
            aria-label="Close bag"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#a1a1aa] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto dark-scroll px-6 py-4">
          {orderConfirmed ? (
            <div className="py-16 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#d6dff3] mx-auto" />
              <div className="text-[18px] font-medium">Order #{orderConfirmed} Confirmed</div>
              <p className="text-[13px] text-[#8e8e98] max-w-xs mx-auto leading-relaxed">
                Your studio selection is being prepared for dispatch. Thank you for shopping with
                Bruno.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOrderConfirmed(null);
                  onClose();
                }}
                className="mt-4 px-5 py-2.5 rounded-lg bg-white text-[#0b0b0d] text-[13px] font-semibold cursor-pointer"
              >
                Continue browsing
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <div className="text-[16px] font-medium text-white">Your bag is empty</div>
              <p className="text-[13px] text-[#85858e]">
                Tap any look on the floor to inspect and add garments.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {items.map((entry) => (
                <div key={`${entry.piece.id}-${entry.size}`} className="py-4 flex gap-3.5">
                  <div className="w-16 h-16 rounded-md bg-[#f3f4f6] overflow-hidden shrink-0">
                    <img
                      src={getGarmentThumbnail(entry.piece)}
                      alt={entry.piece.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium truncate">{entry.piece.name}</div>
                        <div className="text-[12px] text-[#85858e] mt-0.5">
                          {entry.piece.category} · Size {entry.size}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(entry.piece.id, entry.size)}
                        aria-label={`Remove ${entry.piece.name}`}
                        className="text-[#787882] hover:text-white p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center gap-2 border border-white/15 rounded-full px-2 py-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(entry.piece.id, entry.size, -1)}
                          className="p-1 text-[#a1a1aa] hover:text-white cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-[12px] tabular-nums w-4 text-center">
                          {entry.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(entry.piece.id, entry.size, 1)}
                          className="p-1 text-[#a1a1aa] hover:text-white cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-[13px] font-medium tabular-nums">
                        {formatUSD(entry.piece.price * entry.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && !orderConfirmed && (
          <div className="px-6 py-5 border-t border-white/10 space-y-3 bg-[#0b0b0d]">
            <div className="flex justify-between text-[13px] text-[#a1a1aa]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatUSD(subtotal)}</span>
            </div>
            {bundleSavings > 0 && (
              <div className="flex justify-between text-[13px] text-[#d6dff3]">
                <span>Complete-the-look savings (15%)</span>
                <span className="tabular-nums">-{formatUSD(bundleSavings)}</span>
              </div>
            )}
            <div className="flex justify-between text-[15px] font-semibold pt-2 border-t border-white/10">
              <span>Total</span>
              <span className="tabular-nums">{formatUSD(total)}</span>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              className="w-full py-3.5 rounded-lg bg-[#d6dff3] hover:bg-[#c8d4ee] text-[#111111] text-[14px] font-semibold transition-colors cursor-pointer"
            >
              Checkout · {formatUSD(total)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
