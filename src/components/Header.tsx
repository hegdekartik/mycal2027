import React from 'react';
import { Calendar, Download, Images, ShieldCheck } from 'lucide-react';

export type ActiveTab = 'curate' | 'export';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  totalPhotos: number;
  monthsFilled: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  totalPhotos,
  monthsFilled,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-[#e5e2da]/80 bg-[#f7f6f2]/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onTabChange('curate')}
          className="flex items-center gap-2 sm:gap-3 text-left rounded-xl shrink-0 focus-visible:outline-offset-4"
        >
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#18181b] text-[#faf9f6] flex items-center justify-center shadow-sm shrink-0">
            <Calendar className="w-4 h-4 sm:w-[18px] sm:h-[18px]" strokeWidth={1.9} />
          </div>
          <div className="leading-tight">
            <div className="flex items-baseline gap-1 sm:gap-1.5">
              <span className="font-serif font-bold text-lg sm:text-[22px] tracking-[-0.025em] text-[#18181b]">
                myCal
              </span>
              <span className="cal-num text-xs sm:text-sm font-medium tracking-[0.04em] text-[#b84d27]">
                2027
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-[#4a4641] tracking-tight">
              Digital memory &amp; collage calendar
            </p>
          </div>
        </button>

        {/* Primary 2-step switcher */}
        <nav
          aria-label="Calendar steps"
          className="flex items-center p-1 rounded-full bg-white/90 border border-[#e5e2da] shadow-xs shrink-0"
        >
          <button
            type="button"
            onClick={() => onTabChange('curate')}
            aria-current={activeTab === 'curate' ? 'page' : undefined}
            className={`min-h-9 px-3 sm:px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap flex items-center gap-1.5 transition-all ${
              activeTab === 'curate'
                ? 'bg-[#18181b] text-white shadow-xs'
                : 'text-[#4a4641] hover:text-[#18181b]'
            }`}
          >
            <Images className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
            <span>Curate</span>
            {totalPhotos > 0 && (
              <span
                className={`ml-0.5 text-[11px] tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                  activeTab === 'curate'
                    ? 'bg-white/20 text-white'
                    : 'bg-stone-100 text-[#4a4641]'
                }`}
              >
                {totalPhotos}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('export')}
            aria-current={activeTab === 'export' ? 'page' : undefined}
            className={`min-h-9 px-3 sm:px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap flex items-center gap-1.5 transition-all ${
              activeTab === 'export'
                ? 'bg-[#18181b] text-white shadow-xs'
                : 'text-[#4a4641] hover:text-[#18181b]'
            }`}
          >
            <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
            <span className="sm:hidden">Preview</span>
            <span className="hidden sm:inline">Preview &amp; Save</span>
          </button>
        </nav>

        {/* Privacy indicator (desktop) */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-[#4a4641]">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50/80 border border-emerald-200/70 text-emerald-800 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} />
            Private · On-device
          </span>
          <span className="text-[11px] tabular-nums text-[#666058]">
            {monthsFilled}/12 mo
          </span>
        </div>
      </div>
    </header>
  );
};
