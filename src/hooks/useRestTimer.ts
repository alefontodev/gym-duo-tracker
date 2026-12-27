import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cancelRestNotification,
  scheduleRestNotification,
  triggerLightHaptic,
  triggerTimerDoneAlert,
} from '../lib/haptics';

const TIMER_KEY = 'gymduo_timer_v1';

interface StoredTimer {
  endAt: number;
  totalSec: number;
}

function loadTimer(): StoredTimer | null {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTimer;
    if (!parsed || typeof parsed.endAt !== 'number' || parsed.endAt <= Date.now()) {
      localStorage.removeItem(TIMER_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function persistTimer(state: StoredTimer | null): void {
  try {
    if (!state) localStorage.removeItem(TIMER_KEY);
    else localStorage.setItem(TIMER_KEY, JSON.stringify(state));
  } catch {
    // ignora
  }
}

export function useRestTimer(options: { soundEnabled: boolean; vibrateEnabled: boolean }) {
  const initial = useRef<StoredTimer | null>(loadTimer());
  const [endAt, setEndAt] = useState<number | null>(initial.current?.endAt ?? null);
  const [totalSec, setTotalSec] = useState<number>(initial.current?.totalSec ?? 90);
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    initial.current ? Math.max(0, Math.ceil((initial.current.endAt - Date.now()) / 1000)) : 0,
  );
  const [finishedFlag, setFinishedFlag] = useState(false);

  const optsRef = useRef(options);
  optsRef.current = options;

  const start = useCallback((seconds: number) => {
    const clamped = Math.max(5, Math.min(3600, Math.round(seconds)));
    const nextEnd = Date.now() + clamped * 1000;
    setTotalSec(clamped);
    setEndAt(nextEnd);
    setRemainingSec(clamped);
    setFinishedFlag(false);
    persistTimer({ endAt: nextEnd, totalSec: clamped });
    void triggerLightHaptic(optsRef.current.vibrateEnabled);
    void scheduleRestNotification(clamped);
  }, []);

  const addSeconds = useCallback(
    (delta: number) => {
      if (!endAt) return;
      const base = Math.max(endAt, Date.now());
      const nextEnd = base + delta * 1000;
      const nextRemaining = Math.ceil((nextEnd - Date.now()) / 1000);
      if (nextRemaining <= 0) {
        setEndAt(null);
        setRemainingSec(0);
        setFinishedFlag(false);
        persistTimer(null);
        void cancelRestNotification();
        return;
      }
      const nextTotal = Math.max(totalSec, nextRemaining);
      setEndAt(nextEnd);
      setTotalSec(nextTotal);
      setRemainingSec(nextRemaining);
      persistTimer({ endAt: nextEnd, totalSec: nextTotal });
      void scheduleRestNotification(nextRemaining);
    },
    [endAt, totalSec],
  );

  const stop = useCallback(() => {
    setEndAt(null);
    setRemainingSec(0);
    setFinishedFlag(false);
    persistTimer(null);
    void cancelRestNotification();
  }, []);

  const dismissFinished = useCallback(() => {
    setFinishedFlag(false);
  }, []);

  useEffect(() => {
    if (!endAt) return;

    const tick = () => {
      const rem = Math.ceil((endAt - Date.now()) / 1000);
      if (rem <= 0) {
        setEndAt(null);
        setRemainingSec(0);
        setFinishedFlag(true);
        persistTimer(null);
        void triggerTimerDoneAlert(optsRef.current.soundEnabled, optsRef.current.vibrateEnabled);
        return;
      }
      setRemainingSec(rem);
    };

    tick();
    const id = window.setInterval(tick, 250);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [endAt]);

  const isRunning = endAt !== null && remainingSec > 0;
  const progress = isRunning && totalSec > 0 ? Math.min(1, Math.max(0, remainingSec / totalSec)) : 0;

  return {
    isRunning,
    remainingSec,
    totalSec,
    progress,
    finishedFlag,
    start,
    addSeconds,
    stop,
    dismissFinished,
  };
}
