import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../App';
import { roomFromLink } from '../multiplayer/roomCode';
import RoomCode from './RoomCode';

/** What the camera sees. */
const seen = vi.hoisted(() => ({ text: null as string | null }));
vi.mock('jsqr', () => ({ default: () => {
  if (seen.text === 'broken') throw new Error('broken');
  return seen.text === null ? null : { data: seen.text };
} }));

const user = userEvent.setup();
const tracks: { stop: ReturnType<typeof vi.fn>; addEventListener: ReturnType<typeof vi.fn> }[] = [];
const openCamera = vi.fn();
const newStream = () => {
  const track = { stop: vi.fn(), addEventListener: vi.fn() };
  tracks.push(track);
  return { getTracks: () => [track], getVideoTracks: () => [track] };
};
const allStopped = () => tracks.every(track => track.stop.mock.calls.length > 0);

beforeEach(() => {
  seen.text = null;
  tracks.length = 0;
  openCamera.mockReset().mockImplementation(() => Promise.resolve(newStream()));
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator) as Navigator, { mediaDevices: { getUserMedia: openCamera } }));
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(640);
  vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(480);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn(), getImageData: () => ({ data: [] }) } as never);
  localStorage.setItem('chinaso.language', 'en');
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const openScanner = async () => {
  render(<StrictMode><App /></StrictMode>);
  await user.click(screen.getByRole('button', { name: 'Scan the QR code' }));
};

it('fills in the code of the room, after ignoring other codes', async () => {
  await openScanner();
  seen.text = 'https://example.com/menu';
  expect(await screen.findByText(/not the code of a Chinaso room/)).toBeTruthy();
  expect(allStopped()).toBe(false);
  seen.text = 'https://chinaso.example/?join=482913057';
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByLabelText<HTMLInputElement>('Or join with a room code').value).toBe('482 913 057');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Join' }));
  expect(allStopped()).toBe(true);
});

it('turns the camera off when it is closed, also while the phone still asks', async () => {
  await openScanner();
  await vi.waitFor(() => expect(tracks.length).toBeGreaterThan(0));
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(allStopped()).toBe(true);

  let allow = () => {};
  openCamera.mockImplementation(() => new Promise(resolve => { allow = () => resolve(newStream()); }));
  await user.click(screen.getByRole('button', { name: 'Scan the QR code' }));
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await act(async () => allow());
  expect(allStopped()).toBe(true);
});

it.each([['NotAllowedError', /not allowed/], ['NotFoundError', /can't be used here/]])('explains %s', async (name, text) => {
  openCamera.mockRejectedValue(new DOMException('', name));
  await openScanner();
  expect((await screen.findByRole('alert')).textContent).toMatch(text);
});

it('explains that there is no camera outside of https', async () => {
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator) as Navigator, { mediaDevices: undefined }));
  await openScanner();
  expect((await screen.findByRole('alert')).textContent).toMatch(/can't be used here/);
});

it('closes when the app goes to the background, but not while the phone asks for permission', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const hide = () => act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  let allow = () => {};
  openCamera.mockImplementation(() => new Promise(resolve => {
    const before = allow;
    allow = () => {
      before();
      resolve(newStream());
    };
  }));
  await openScanner();
  hide();
  expect(screen.getByRole('dialog')).toBeTruthy();
  await act(async () => allow());
  hidden.mockReturnValue(false);
  hide();
  expect(screen.getByRole('dialog')).toBeTruthy();
  hidden.mockReturnValue(true);
  hide();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(allStopped()).toBe(true);
});

it.each(['a picture that can\'t be read', 'a camera that is taken away'])('turns the camera off and says so after %s', async problem => {
  await openScanner();
  await vi.waitFor(() => expect(tracks.some(track => track.addEventListener.mock.calls.length > 0)).toBe(true));
  if (problem.startsWith('a picture')) seen.text = 'broken';
  else act(() => tracks.forEach(track => track.addEventListener.mock.calls.forEach(([, ended]) => (ended as () => void)())));
  expect((await screen.findByRole('alert')).textContent).toMatch(/can't be used here/);
  expect(allStopped()).toBe(true);
});

it('reads the code that the host shows, with the real reader', async () => {
  const { default: jsQR } = await vi.importActual<typeof import('jsqr')>('jsqr');
  const { container } = render(<RoomCode roomId="482913057" />);
  const svg = container.querySelector('svg')!;
  const modules = Number(svg.getAttribute('viewBox')!.split(' ')[2]);
  const scale = 6;
  const margin = 4;
  const size = (modules + 2 * margin) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  // the dark parts are drawn as rows: "M4,0h3v1H4z", or "M4 0h3v1H4z" for a whole row
  for (const [, x, y, width] of svg.querySelectorAll('path')[1].getAttribute('d')!.matchAll(/M\s*(\d+)[ ,](\d+)\s*h(\d+)/g)) {
    for (let row = 0; row < scale; row++) {
      for (let column = 0; column < Number(width) * scale; column++) {
        const at = (((Number(y) + margin) * scale + row) * size + (Number(x) + margin) * scale + column) * 4;
        pixels.fill(0, at, at + 3);
      }
    }
  }
  expect(roomFromLink(jsQR(pixels, size, size)!.data)).toBe('482913057');
});
