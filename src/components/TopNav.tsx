import type { ActiveNavTab } from './CatalogOverlays';

interface TopNavProps {
  activeTab: ActiveNavTab;
  bagCount: number;
  isInspecting: boolean;
  onSelectTab: (tab: ActiveNavTab) => void;
  onOpenBag: () => void;
  onResetHome: () => void;
}

const NAV_ITEMS: { id: ActiveNavTab; label: string }[] = [
  { id: 'new-in', label: 'New in' },
  { id: 'collections', label: 'Collections' },
  { id: 'runway', label: 'Runway' },
  { id: 'journal', label: 'Journal' },
];

export function TopNav({
  activeTab,
  bagCount,
  isInspecting,
  onSelectTab,
  onOpenBag,
  onResetHome,
}: TopNavProps) {
  return (
    <header
      className={`fixed top-0 left-0 z-40 px-6 md:px-10 py-6 flex items-center justify-between gap-6 transition-all duration-500 ${
        isInspecting ? 'w-full lg:w-1/2' : 'w-full'
      }`}
    >
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={onResetHome}
        className="text-[21px] font-semibold tracking-[-0.03em] text-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
      >
        Bruno.
      </button>

      {/* Zone 2 & 3: 4 Nav Links + Bag Primary Action */}
      <div className="flex items-center gap-5 md:gap-7 shrink-0">
        <nav className="hidden sm:flex items-center gap-5 md:gap-7">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative text-[12.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors pb-0.5 ${
                  active ? 'text-[#111111]' : 'text-[#4c4f58] hover:text-[#111111]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#111111]" />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenBag}
          className="text-[12.5px] font-medium text-[#111111] hover:opacity-70 transition-opacity whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
        >
          Bag ({bagCount})
        </button>
      </div>
    </header>
  );
}
