import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { TextKey } from '../i18n/en';
import { useLanguage } from '../i18n/useLanguage';
import { roomFromLink } from '../multiplayer/roomCode';
import { Dialog } from './ui';

const LOOK_EVERY = 150;
const SIZE = 480; // enough for the code, and quick to search

/** Reads the QR code of a room with the camera. The pictures stay on this phone. */
export default function RoomScanner({ onFound, onClose }: { onFound: (roomId: string) => void; onClose: () => void }) {
  const { t } = useLanguage();
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<TextKey | null>(null);
  const [isOther, setIsOther] = useState(false);

  /** Whether it was the code of a room. */
  const read = useEffectEvent((text: string) => {
    const roomId = roomFromLink(text);
    if (roomId) onFound(roomId);
    else setIsOther(true);
    return roomId !== null;
  });
  const close = useEffectEvent(onClose);

  useEffect(() => {
    let isOver = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stream: MediaStream | undefined;
    // a phone may freeze the picture in the background; not while it asks for permission, which may hide the page too
    const onHidden = () => {
      if (document.hidden) close();
    };
    const stop = () => {
      isOver = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHidden);
      stream?.getTracks().forEach(track => track.stop());
    };
    const fail = (error: unknown) => {
      if (isOver) return;
      stop();
      setProblem(error instanceof DOMException && error.name === 'NotAllowedError' ? 'cameraBlocked' : 'cameraFailed');
    };
    const start = async () => {
      // the camera first: iOS wants it soon after the tap
      const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream = opened;
      if (isOver) return stop(); // closed while the phone was asking
      document.addEventListener('visibilitychange', onHidden);
      opened.getVideoTracks()[0].addEventListener('ended', () => fail(null)); // another app took it
      const picture = video.current!;
      picture.srcObject = opened;
      const [{ default: jsQR }] = await Promise.all([import('jsqr'), picture.play()]);
      const context = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }).getContext('2d', { willReadFrequently: true })!;
      const look = () => {
        if (isOver) return;
        try {
          // the square in the middle, as on the screen
          const side = Math.min(picture.videoWidth, picture.videoHeight);
          if (side > 0) {
            context.drawImage(picture, (picture.videoWidth - side) / 2, (picture.videoHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
            const found = jsQR(context.getImageData(0, 0, SIZE, SIZE).data, SIZE, SIZE, { inversionAttempts: 'dontInvert' });
            if (found?.data && read(found.data)) return stop();
          }
          timer = setTimeout(look, LOOK_EVERY);
        } catch (error) {
          fail(error);
        }
      };
      look();
    };
    start().catch(fail);
    return stop;
  }, []);

  return (
    <Dialog title={t('scanTitle')} onClose={onClose}>
      {problem ? <p role="alert">{t(problem)}</p> : (
        <>
          <video ref={video} muted playsInline aria-hidden="true" className="mx-auto aspect-square w-full max-w-[min(100%,50dvh)] rounded-2xl bg-ink object-cover" />
          <p role="status">{t(isOther ? 'scanOther' : 'scanText')}</p>
        </>
      )}
      <button type="button" className="btn btn-light" onClick={onClose}>{t(problem ? 'close' : 'cancel')}</button>
    </Dialog>
  );
}
