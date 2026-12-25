import { beforeEach, expect, it, vi } from 'vitest';
import { startPwa, updateNow } from './pwa';

const sw = vi.hoisted(() => ({ options: {} as { onNeedReload?: () => void; onNeedRefresh?: () => void } }));
vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: typeof sw.options) => {
    sw.options = options;
    return () => Promise.resolve();
  },
}));

const reload = vi.fn();
beforeEach(() => { vi.stubGlobal('location', { ...window.location, reload }); });

it('only reloads the page that asked for the new version, as another one may be in a game', async () => {
  startPwa();
  sw.options.onNeedReload!();
  expect(reload).not.toHaveBeenCalled();
  await updateNow();
  reload.mockClear();
  sw.options.onNeedReload!();
  expect(reload).toHaveBeenCalledOnce();
});
