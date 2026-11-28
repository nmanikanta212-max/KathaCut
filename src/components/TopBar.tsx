import type { User } from 'firebase/auth';
import type { ActiveTab } from '../types';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onPrimaryAction: () => void;
  hasActiveProject: boolean;
  user: User | null;
  authBusy: boolean;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'editor', label: 'Editor' },
  { id: 'projects', label: 'Projects' },
  { id: 'account', label: 'Account' },
  { id: 'kit', label: 'Local Kit' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onPrimaryAction,
  hasActiveProject,
  user,
  authBusy,
}: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-40 h-14 border-b border-[#1C2433] bg-[#090C11]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('studio')}
            className="text-lg font-bold tracking-tight text-[#F3F6FB] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] rounded"
          >
            KathaCut
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label="Primary studio navigation"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const isDisabled = item.id === 'editor' && !hasActiveProject;
              const label =
                item.id === 'account' && user?.displayName
                  ? user.displayName.split(' ')[0]
                  : item.label;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 max-w-[120px] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] rounded ${
                    isActive
                      ? 'text-[#F3F6FB]'
                      : isDisabled
                        ? 'text-[#444F63] cursor-not-allowed'
                        : 'text-[#8E9BB0] hover:text-[#EDF1F7]'
                  }`}
                >
                  {label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#E5A93C]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={authBusy}
              onClick={onPrimaryAction}
              className="min-h-[38px] rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#090C11] transition-colors hover:bg-[#F0BC5E] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BC5E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090C11]"
            >
              {user ? 'New Video' : authBusy ? 'Signing In...' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile navigation bar (compact, total sticky height stays under 15% of viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-between overflow-x-auto border-b border-[#1C2433] bg-[#0D1118] px-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const isDisabled = item.id === 'editor' && !hasActiveProject;
          return (
            <button
              key={item.id}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelectTab(item.id)}
              className={`min-h-[44px] px-3 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'border-[#E5A93C] text-[#F3F6FB]'
                  : isDisabled
                    ? 'border-transparent text-[#444F63]'
                    : 'border-transparent text-[#8E9BB0]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </>
  );
}
