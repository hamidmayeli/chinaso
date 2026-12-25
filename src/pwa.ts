import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

// A new version waits until the player asks for it, as reloading in the middle of a game would be a nuisance
let isReady = false;
let asked = false;
const listeners = new Set<() => void>();
let update: ((reload?: boolean) => Promise<void>) | undefined;
let registration: ServiceWorkerRegistration | undefined;

export function startPwa() {
  update = registerSW({
    onNeedRefresh() {
      isReady = true;
      listeners.forEach(listener => listener());
    },
    // another tab started the new version; this one may be in the middle of a game, and works on without it
    onNeedReload() {
      if (asked) window.location.reload();
    },
    onRegisteredSW(_, registered) { registration = registered; },
  });
}

export const useUpdateReady = () => useSyncExternalStore(listener => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}, () => isReady);

/** Looks for a new version, and starts it. */
export async function updateNow() {
  asked = true;
  try {
    if (!isReady) await registration?.update();
    const { installing } = registration ?? {};
    if (installing) {
      await new Promise<void>(resolve => {
        installing.addEventListener('statechange', () => { if (installing.state !== 'installing') resolve(); });
        setTimeout(resolve, 10_000);
      });
    }
    if (registration?.waiting && update) {
      await update(true);
      setTimeout(() => window.location.reload(), 3_000); // in case the new version doesn't do it
      return;
    }
  } catch {
    // offline, so a reload is all that is left
  }
  window.location.reload();
}
