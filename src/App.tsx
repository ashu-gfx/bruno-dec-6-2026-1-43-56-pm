import { useCallback, useEffect, useRef, useState } from 'react';
import { BagDrawer } from './components/BagDrawer';
import { CatalogOverlays, type ActiveNavTab } from './components/CatalogOverlays';
import { HotspotOverlay } from './components/HotspotOverlay';
import { LookDrawer, type BagEntry } from './components/LookDrawer';
import { RunwayHUD } from './components/RunwayHUD';
import { TopNav } from './components/TopNav';
import { INITIAL_LOOK_INDEX, LOOKS, type GarmentPiece, type LookItem } from './data/lookbook';
import {
  StudioStage,
  type HotspotScreenPosition,
  type ImportedModelRequest,
} from './three/StudioStage';

export default function App() {
  const [activeIndex, setActiveIndex] = useState<number>(INITIAL_LOOK_INDEX);
  const [isInspecting, setIsInspecting] = useState<boolean>(false);
  const [focusedPieceId, setFocusedPieceId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveNavTab>('runway');
  const [bagOpen, setBagOpen] = useState<boolean>(false);
  const [bagItems, setBagItems] = useState<BagEntry[]>([]);
  const [hotspots, setHotspots] = useState<HotspotScreenPosition[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [importedModel, setImportedModel] = useState<ImportedModelRequest | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeLook = LOOKS[activeIndex] || LOOKS[0];

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Keyboard navigation (ArrowLeft / ArrowRight in Runway mode, Escape to exit Inspect)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (bagOpen) {
        if (e.key === 'Escape') setBagOpen(false);
        return;
      }
      if (activeTab !== 'runway') {
        if (e.key === 'Escape') setActiveTab('runway');
        return;
      }
      if (isInspecting) {
        if (e.key === 'Escape') {
          if (focusedPieceId) {
            setFocusedPieceId(null);
          } else {
            setIsInspecting(false);
          }
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % LOOKS.length);
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + LOOKS.length) % LOOKS.length);
      } else if (e.key === 'Enter') {
        setIsInspecting(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bagOpen, activeTab, isInspecting, focusedPieceId]);

  const handleSelectLookIndex = useCallback((idx: number) => {
    setActiveIndex(idx);
    setFocusedPieceId(null);
  }, []);

  const handleEnterInspect = useCallback((idx: number) => {
    setActiveIndex(idx);
    setIsInspecting(true);
    setFocusedPieceId(null);
    setActiveTab('runway');
  }, []);

  const handleCloseInspect = useCallback(() => {
    setIsInspecting(false);
    setFocusedPieceId(null);
  }, []);

  const handleAddPieceToBag = useCallback(
    (piece: GarmentPiece, size: string) => {
      setBagItems((prev) => {
        const existingIdx = prev.findIndex(
          (entry) => entry.piece.id === piece.id && entry.size === size
        );
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            quantity: updated[existingIdx].quantity + 1,
          };
          return updated;
        }
        return [...prev, { piece, size, quantity: 1 }];
      });
      showToast(`Added ${piece.name} (${size}) to your bag`);
    },
    [showToast]
  );

  const handleAddFullLook = useCallback(
    (look: LookItem, sizes: Record<string, string>) => {
      setBagItems((prev) => {
        const next = [...prev];
        for (const piece of look.pieces) {
          const size = sizes[piece.id] || piece.defaultSize;
          const idx = next.findIndex(
            (entry) => entry.piece.id === piece.id && entry.size === size
          );
          if (idx >= 0) {
            next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
          } else {
            next.push({ piece, size, quantity: 1 });
          }
        }
        return next;
      });
      showToast(`Added full ${look.wordmark} look to your bag (15% off applied)`);
    },
    [showToast]
  );

  const handleUpdateQty = useCallback((pieceId: string, size: string, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((entry) =>
          entry.piece.id === pieceId && entry.size === size
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  }, []);

  const handleRemoveItem = useCallback((pieceId: string, size: string) => {
    setBagItems((prev) =>
      prev.filter((entry) => !(entry.piece.id === pieceId && entry.size === size))
    );
  }, []);

  const bagCount = bagItems.reduce((sum, entry) => sum + entry.quantity, 0);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#dae5f5]">
      {/* Persistent Full-Viewport Three.js Studio Runway */}
      <StudioStage
        looks={LOOKS}
        activeIndex={activeIndex}
        isInspecting={isInspecting && activeTab === 'runway'}
        focusedPieceId={focusedPieceId}
        importedModel={importedModel}
        onSelectLookIndex={handleSelectLookIndex}
        onEnterInspect={handleEnterInspect}
        onSelectPiece={(pieceId) => setFocusedPieceId(pieceId)}
        onHotspotsUpdate={setHotspots}
        onImportStatus={showToast}
      />

      {/* Hidden file input for user-downloaded Renderpeople .glb / .fbx / .obj models */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf,.fbx,.obj"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setImportedModel((prev) => ({
            lookIndex: activeIndex,
            file,
            seq: (prev?.seq ?? 0) + 1,
          }));
          setActiveTab('runway');
          e.target.value = '';
        }}
      />

      {/* Top Navigation Contract */}
      <TopNav
        activeTab={activeTab}
        bagCount={bagCount}
        isInspecting={isInspecting && activeTab === 'runway'}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'runway') {
            setFocusedPieceId(null);
          }
        }}
        onOpenBag={() => setBagOpen(true)}
        onResetHome={() => {
          setActiveTab('runway');
          setIsInspecting(false);
          setFocusedPieceId(null);
        }}
      />

      {/* Runway Browse HUD (Title + 9-Look Thumbnail Carousel) */}
      <RunwayHUD
        looks={LOOKS}
        activeIndex={activeIndex}
        visible={!isInspecting && activeTab === 'runway'}
        onSelectIndex={handleSelectLookIndex}
        onInspectActive={() => handleEnterInspect(activeIndex)}
      />

      {/* 3D-Projected Garment Hotspot Pins + Reset Zoom Button */}
      <HotspotOverlay
        pieces={activeLook.pieces}
        positions={hotspots}
        focusedPieceId={focusedPieceId}
        isInspecting={isInspecting && activeTab === 'runway'}
        onSelectPiece={(id) => setFocusedPieceId(id)}
        onResetZoom={() => setFocusedPieceId(null)}
      />

      {/* Right Split Matte-Black Shop-the-Look Drawer */}
      <LookDrawer
        look={activeLook}
        isOpen={isInspecting && activeTab === 'runway'}
        focusedPieceId={focusedPieceId}
        bagItems={bagItems}
        onClose={handleCloseInspect}
        onFocusPiece={(id) => setFocusedPieceId(id)}
        onAddPieceToBag={handleAddPieceToBag}
        onAddFullLook={handleAddFullLook}
      />

      {/* Secondary Editorial Views (New in / Collections / Journal) */}
      <CatalogOverlays
        activeTab={activeTab}
        onClose={() => setActiveTab('runway')}
        onSelectLookOnFloor={(idx, openInspect) => {
          setActiveIndex(idx);
          setIsInspecting(Boolean(openInspect));
          setFocusedPieceId(null);
        }}
        onQuickAddPiece={(piece) => handleAddPieceToBag(piece, piece.defaultSize)}
        onTriggerModelImport={() => fileInputRef.current?.click()}
      />

      {/* Slide-Over Shopping Bag Drawer */}
      <BagDrawer
        isOpen={bagOpen}
        items={bagItems}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearBag={() => setBagItems([])}
      />

      {/* Subtle Bottom-Center Action Toast (frame 00:12) */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-white text-[#111111] border border-black/10 shadow-md px-4 py-2 rounded-md text-[12px] font-medium whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </main>
  );
}
