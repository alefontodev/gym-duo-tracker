import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';

const TIMER_NOTIF_ID = 7701;

export async function triggerLightHaptic(enabled = true): Promise<void> {
  if (!enabled) return;
  try {
    if (Capacitor.isNativePlatform()) {
      await Haptics.impact({ style: ImpactStyle.Light });
      return;
    }
    if ('vibrate' in navigator) {
      navigator.vibrate(25);
    }
  } catch {
    // non bloccante
  }
}

export async function triggerTimerDoneAlert(
  soundEnabled: boolean,
  vibrateEnabled: boolean,
): Promise<void> {
  if (vibrateEnabled) {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.notification({ type: NotificationType.Success });
        setTimeout(() => {
          void Haptics.vibrate({ duration: 300 });
        }, 220);
      } else if ('vibrate' in navigator) {
        navigator.vibrate([250, 120, 250, 120, 350]);
      }
    } catch {
      // ignora
    }
  }

  if (soundEnabled) {
    playTimerChime();
  }
}

function playTimerChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const beeps = [
      { time: 0, freq: 880, dur: 0.14 },
      { time: 0.2, freq: 1174.66, dur: 0.24 },
    ];

    for (const b of beeps) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(b.freq, now + b.time);
      gain.gain.setValueAtTime(0.001, now + b.time);
      gain.gain.exponentialRampToValueAtTime(0.22, now + b.time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + b.time + b.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + b.time);
      osc.stop(now + b.time + b.dur + 0.02);
    }

    window.setTimeout(() => {
      void ctx.close();
    }, 800);
  } catch {
    // audio bloccato dal browser fino al gesto utente
  }
}

export async function scheduleRestNotification(durationSec: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return;
    }
    await LocalNotifications.cancel({ notifications: [{ id: TIMER_NOTIF_ID }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: TIMER_NOTIF_ID,
          title: 'Recupero terminato!',
          body: 'È ora della prossima serie 💪',
          schedule: { at: new Date(Date.now() + durationSec * 1000) },
          smallIcon: 'ic_stat_gymduo',
          sound: undefined,
        },
      ],
    });
  } catch {
    // ignora su dispositivi senza permesso
  }
}

export async function cancelRestNotification(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: TIMER_NOTIF_ID }] });
  } catch {
    // ignora
  }
}
