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
    <header className="sticky top-0 z-40 pt-safe border-b border-[#e4e0d6]/85 bg-[#f7f6f2]/88 backdrop-blur-md">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#18181b] focus:text-white focus:text-sm focus:font-medium focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="px-safe">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onTabChange('curate')}
            className="min-h-11 sm:min-h-0 flex items-center gap-1.5 sm:gap-3 text-left rounded-xl shrink-0 focus-visible:outline-offset-4"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#18181b] text-[#faf9f6] flex items-center justify-center shadow-sm shrink-0">
              <Calendar className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" strokeWidth={1.9} />
            </div>
            <div className="leading-tight">
              <div className="flex items-baseline gap-1 sm:gap-1.5">
                <span className="font-serif font-bold text-[17px] sm:text-[22px] tracking-[-0.025em] text-[#18181b]">
                  myCal
                </span>
                <span className="cal-num text-[11px] sm:text-sm font-medium tracking-[0.04em] text-[#b84d27]">
                  2027
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-[#524d47] tracking-tight">
                Private photo memory calendar
              </p>
            </div>
          </button>

          {/* Primary 2-step switcher */}
          <nav
            aria-label="Calendar steps"
            className="flex items-center p-1 rounded-full bg-white/95 border border-[#e4e0d6] shadow-xs min-w-0 shrink-0"
          >
            <button
              type="button"
              onClick={() => onTabChange('curate')}
              aria-current={activeTab === 'curate' ? 'page' : undefined}
              className={`min-h-11 sm:min-h-9 px-2.5 sm:px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap flex items-center gap-1 sm:gap-1.5 transition-all ${
                activeTab === 'curate'
                  ? 'bg-[#18181b] text-white shadow-xs'
                  : 'text-[#524d47] hover:text-[#18181b]'
              }`}
            >
              <Images className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span className="hidden md:inline text-[11px] opacity-65 tabular-nums">1.</span>
              <span>Curate</span>
              {totalPhotos > 0 && (
                <span
                  className={`ml-0.5 text-[11px] tabular-nums px-1.5 py-0.5 rounded-full leading-none shrink-0 max-w-[3.25rem] truncate ${
                    activeTab === 'curate'
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-100 text-[#524d47]'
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
              className={`min-h-11 sm:min-h-9 px-2.5 sm:px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap flex items-center gap-1 sm:gap-1.5 transition-all ${
                activeTab === 'export'
                  ? 'bg-[#18181b] text-white shadow-xs'
                  : 'text-[#524d47] hover:text-[#18181b]'
              }`}
            >
              <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span className="hidden md:inline text-[11px] opacity-65 tabular-nums">2.</span>
              <span className="sm:hidden">Save</span>
              <span className="hidden sm:inline">Preview &amp; Save</span>
            </button>
          </nav>

          {/* Privacy + completion indicator */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#524d47] shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-medium tabular-nums ${
                monthsFilled === 12
                  ? 'bg-emerald-50 border-emerald-200/80 text-emerald-800'
                  : 'bg-white/80 border-[#e4e0d6] text-[#524d47]'
              }`}
              title={`${monthsFilled} of 12 months have photos`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  monthsFilled === 12
                    ? 'bg-emerald-600'
                    : monthsFilled > 0
                    ? 'bg-[#b84d27]'
                    : 'bg-stone-300'
                }`}
                aria-hidden="true"
              />
              {monthsFilled}/12
            </span>
            <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50/80 border border-emerald-200/70 text-emerald-800 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} />
              On-device
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
