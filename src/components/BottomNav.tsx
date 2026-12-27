import { ClipboardList, History, Home, Settings, TrendingUp } from 'lucide-react';
import type { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  pendingCount: number;
}

const ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Allena', icon: Home },
  { id: 'templates', label: 'Schede', icon: ClipboardList },
  { id: 'history', label: 'Storico', icon: History },
  { id: 'progress', label: 'Progressi', icon: TrendingUp },
  { id: 'settings', label: 'Opzioni', icon: Settings },
];

export function BottomNav({ activeTab, onChange, pendingCount }: BottomNavProps) {
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-30 border-t border-zinc-800/90 bg-zinc-950/95 backdrop-blur-md"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)' }}
      aria-label="Navigazione principale"
    >
      <div className="mx-auto flex max-w-lg items-center justify-around px-1 pt-2">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 transition-colors ${
                active ? 'text-emerald-400' : 'text-zinc-500 active:text-zinc-300'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
                {item.id === 'history' && pendingCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-zinc-950">
                    {pendingCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
