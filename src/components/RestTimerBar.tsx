import { useState } from 'react';
import { BellRing, ChevronDown, ChevronUp, Plus, Timer, X } from 'lucide-react';
import { formatClock } from '../lib/utils';

interface RestTimerBarProps {
  isRunning: boolean;
  remainingSec: number;
  progress: number;
  finishedFlag: boolean;
  defaultRestSec: number;
  onStart: (seconds: number) => void;
  onAddSeconds: (delta: number) => void;
  onStop: () => void;
  onDismissFinished: () => void;
  /** Offset dal fondo (es. sopra la BottomNav oppure appena sopra il bordo inferiore) */
  aboveBottomNav?: boolean;
}

const PRESETS = [60, 90, 120, 180];

export function RestTimerBar({
  isRunning,
  remainingSec,
  progress,
  finishedFlag,
  defaultRestSec,
  onStart,
  onAddSeconds,
  onStop,
  onDismissFinished,
  aboveBottomNav = true,
}: RestTimerBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [customSec, setCustomSec] = useState(String(defaultRestSec || 90));

  const bottomStyle = aboveBottomNav
    ? 'calc(max(env(safe-area-inset-bottom, 0px), 8px) + 66px)'
    : 'max(env(safe-area-inset-bottom, 0px), 12px)';

  if (finishedFlag) {
    return (
      <div
        className="fixed inset-x-0 z-40 mx-auto max-w-lg px-3"
        style={{ bottom: bottomStyle }}
      >
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/60 bg-emerald-950/95 px-4 py-3 shadow-2xl shadow-emerald-950/60 backdrop-blur-md">
          <div className="flex items-center gap-2.5 text-emerald-200">
            <BellRing className="h-5 w-5 animate-bounce text-emerald-400" />
            <div>
              <p className="text-sm font-bold text-emerald-100">Recupero terminato!</p>
              <p className="text-xs text-emerald-300/90">Pronto per la prossima serie</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStart(defaultRestSec)}
              className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-zinc-950 active:bg-emerald-400"
            >
              Riavvia
            </button>
            <button
              type="button"
              onClick={onDismissFinished}
              className="rounded-xl bg-emerald-900/80 p-2 text-emerald-200 active:bg-emerald-800"
              aria-label="Chiudi avviso timer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-x-0 z-30 mx-auto max-w-lg px-3 pointer-events-none"
      style={{ bottom: bottomStyle }}
    >
      <div className="pointer-events-auto overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/95 shadow-xl shadow-black/50 backdrop-blur-md">
        {isRunning && (
          <div className="h-1 w-full bg-zinc-800">
            <div
              className="h-full bg-emerald-400 transition-[width] duration-200 ease-linear"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex min-w-0 items-center gap-2 text-left"
          >
            <Timer
              className={`h-4 w-4 shrink-0 ${
                isRunning ? 'text-emerald-400' : 'text-zinc-400'
              }`}
            />
            {isRunning ? (
              <span className="font-mono text-lg font-bold tracking-tight text-emerald-300">
                {formatClock(remainingSec)}
              </span>
            ) : (
              <span className="text-xs font-medium text-zinc-300">Timer recupero</span>
            )}
            {expanded ? (
              <ChevronDown className="h-4 w-4 text-zinc-500" />
            ) : (
              <ChevronUp className="h-4 w-4 text-zinc-500" />
            )}
          </button>

          {isRunning ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onAddSeconds(-15)}
                className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 active:bg-zinc-700"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => onAddSeconds(15)}
                className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 active:bg-zinc-700"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={onStop}
                className="rounded-lg bg-red-500/15 px-2.5 py-1.5 text-xs font-semibold text-red-300 active:bg-red-500/25"
              >
                Stop
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              {PRESETS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onStart(sec)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                    sec === defaultRestSec
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'bg-zinc-800 text-zinc-300 active:bg-zinc-700'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          )}
        </div>

        {expanded && (
          <div className="border-t border-zinc-800 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <div className="flex flex-1 flex-wrap gap-1.5">
                {[30, 45, 60, 90, 120, 150, 180, 240].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      onStart(sec);
                      setExpanded(false);
                    }}
                    className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-200 active:bg-emerald-500 active:text-zinc-950"
                  >
                    {sec >= 60 && sec % 60 === 0 ? `${sec / 60}m` : `${sec}s`}
                  </button>
                ))}
              </div>
              <form
                className="flex items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = Number(customSec);
                  if (Number.isFinite(val) && val >= 5) {
                    onStart(val);
                    setExpanded(false);
                  }
                }}
              >
                <input
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={3600}
                  value={customSec}
                  onChange={(e) => setCustomSec(e.target.value)}
                  className="w-16 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-center text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  placeholder="sec"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-bold text-zinc-950 active:bg-emerald-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Via
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
