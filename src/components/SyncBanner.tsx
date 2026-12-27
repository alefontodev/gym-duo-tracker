import { CheckCircle2, CloudOff, RefreshCw, UploadCloud } from 'lucide-react';

interface SyncBannerProps {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  configured: boolean;
  onSyncNow: () => void;
}

export function SyncBanner({
  isOnline,
  isSyncing,
  pendingCount,
  configured,
  onSyncNow,
}: SyncBannerProps) {
  if (!isOnline) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
        <div className="flex items-center gap-2">
          <CloudOff className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Offline — salvi in locale{pendingCount > 0 ? ` (${pendingCount} in coda)` : ''}
          </span>
        </div>
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-xs text-zinc-300">
        <div className="flex items-center gap-2">
          <CloudOff className="h-4 w-4 shrink-0 text-zinc-400" />
          <span>Modalità locale — collega Google Sheets nelle Impostazioni</span>
        </div>
      </div>
    );
  }

  if (pendingCount > 0) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-100">
        <div className="flex items-center gap-2 min-w-0">
          <UploadCloud className="h-4 w-4 shrink-0 text-amber-400" />
          <span className="truncate">
            {pendingCount === 1
              ? '1 allenamento in coda'
              : `${pendingCount} allenamenti in coda`}
          </span>
        </div>
        <button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 active:bg-amber-300 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Invio...' : 'Sincronizza ora'}
        </button>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
      <CheckCircle2 className="h-3.5 w-3.5" />
      <span>Online · Sincronizzato</span>
    </div>
  );
}
