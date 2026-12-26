import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router';
import { CardFace } from '../components/Card';
import { kindName } from '../components/names';
import RoomScanner from '../components/RoomScanner';
import { unlockAudio } from '../components/sounds';
import { Bottom, Dialog, Icon, LanguageChoice, Screen } from '../components/ui';
import { useLanguage } from '../i18n/useLanguage';
import { lastRoom } from '../multiplayer/guestSession';
import { groupsOf, parseRoomCode } from '../multiplayer/roomCode';
import { forgetGame, loadGame } from '../multiplayer/savedGame';
import { joinUrl } from '../multiplayer/transport';
import { updateNow, useUpdateReady } from '../pwa';
import { loadLearned, saveLearned } from '../tutorial/lessons';

const FAN = [
  { id: 32, look: '-rotate-24 left-[4%] top-[24%]' }, // 7 of clubs
  { id: 20, look: '-rotate-12 left-[18%] top-[8%]' }, // 8 of hearts
  { id: 52, look: 'left-[35.500%] top-[1%]' }, // joker
  { id: 22, look: 'rotate-12 left-[53%] top-[8%]' }, // 10 of hearts
  { id: 0, look: 'rotate-24 left-[67%] top-[24%]' }, // ace of spades
];

export default function Home() {
  const { t, digits, list } = useLanguage();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(loadGame);
  const [room] = useState(lastRoom);
  const [code, setCode] = useState('');
  const [isBad, setIsBad] = useState(false);
  const [asking, setAsking] = useState<'/host' | '/host?bots' | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const joinButton = useRef<HTMLButtonElement>(null);
  // new here, as far as this phone knows
  const [isInvited, setIsInvited] = useState(() => !saved && !room && loadLearned() === null);
  const updateReady = useUpdateReady();
  const showCode = (roomId: string) => digits(groupsOf(roomId).join(' '));

  // the code goes in the page's own query, like in a QR code
  const join = (roomId: string) => window.location.assign(joinUrl(roomId));
  const open = (path: '/host' | '/host?bots') => {
    unlockAudio();
    void navigate(path, { state: { fromHome: true } });
  };
  const start = (path: '/host' | '/host?bots') => (saved ? setAsking(path) : open(path));
  const card = 'flex items-center justify-between gap-3 rounded-[14px] bg-white px-4 py-3 text-start text-ink';
  const roomFirst = room !== null && room.at > (saved?.savedAt ?? 0);
  const arrow = <Icon path="M9 5l7 7-7 7" className="size-5.5 shrink-0 rtl:-scale-x-100" />;
  const rejoin = room && (
    <button type="button" className={card} onClick={() => join(room.roomId)}>
      <b>{t('rejoin', { code: showCode(room.roomId) })}</b>{arrow}
    </button>
  );

  return (
    <Screen>
      <div className="w-44 self-end"><LanguageChoice dark /></div>
      <div aria-hidden="true" dir="ltr" className="relative mx-auto aspect-[360/236] w-full max-w-[360px] shrink-0">
        {FAN.map(({ id, look }) => (
          <span key={id} className={`absolute block w-[29%] rounded-[14%/11%] shadow-[-4px_6px_0_rgb(4_38_43/0.35)] ${look}`}><CardFace id={id} className="w-full" /></span>
        ))}
      </div>
      <div className="text-center">
        <h1 className="text-[72px] leading-none">{t('chinaso').replace('!', '')}</h1>
        <p className="mt-1 text-[17px] text-soft">{t('tagline')}</p>
      </div>
      <div className="flex-1" />
      <Bottom>
        {updateReady && (
          <div className="flex items-center gap-3">
            <span className="flex-1">{t('updateReady')}</span>
            <button type="button" className="btn btn-quiet" onClick={() => void updateNow()}>{t('updateNow')}</button>
          </div>
        )}
        {isInvited && (
          <div className="flex items-stretch rounded-[14px] bg-line">
            <button type="button" className="min-w-0 flex-1 px-4 py-2.5 text-start" onClick={() => void navigate('/learn')}>
              <b className="block">{t('inviteTitle')}</b><span className="text-[15px]">{t('inviteText')}</span>
            </button>
            <button type="button" aria-label={t('close')} className="grid w-12 shrink-0 place-items-center" onClick={() => {
              saveLearned();
              setIsInvited(false);
            }}><Icon path="M6 6l12 12M18 6L6 18" className="size-5" /></button>
          </div>
        )}
        {roomFirst && rejoin}
        {saved && (
          <button type="button" className={card} onClick={() => open('/host')}>
            <span className="min-w-0">
              <b>{t(saved.game || saved.solo ? 'resumeGame' : 'resumeLobby')}</b>
              <span className="block text-[15px]">
                {kindName(t, saved.kind)}{' · '}
                {saved.game && saved.players.length > 1
                  ? t(saved.kind === 'chinaso' ? 'resumeHand' : 'resumeRound', { hand: saved.game.hand.number, names: list(saved.players.filter(p => !p.isHost).map(p => p.name)) })
                  : saved.solo ? t('resumeBots') : t('resumeRoom', { code: showCode(saved.roomId) })}
              </span>
            </span>
            {arrow}
          </button>
        )}
        {!roomFirst && rejoin}
        <button type="button" className="btn btn-main min-h-14 text-lg" onClick={() => start('/host')}>{t('openRoom')}</button>
        <button type="button" className="btn btn-quiet" onClick={() => start('/host?bots')}>{t('playBots')}</button>
        <form className="flex flex-col gap-2" onSubmit={event => {
          event.preventDefault();
          const roomId = parseRoomCode(code);
          if (roomId) join(roomId);
          else setIsBad(true);
        }}>
          <label htmlFor="code" className="text-[15px] font-semibold">{t('joinLabel')}</label>
          <div className="flex gap-2">
            <div dir="ltr" className="relative min-w-0 flex-1">
              <input id="code" dir="ltr" inputMode="numeric" autoComplete="off" value={code} placeholder={digits('123 456 789')}
                aria-invalid={isBad} aria-describedby={isBad ? 'code-error' : undefined}
                onChange={event => {
                  setCode(event.target.value);
                  setIsBad(false);
                }}
                className="h-[52px] w-full rounded-xl bg-white ps-3.5 pe-13 text-xl font-semibold text-ink placeholder:text-[#5b7478]" />
              <button type="button" aria-label={t('scanTitle')} aria-haspopup="dialog" onClick={() => setIsScanning(true)} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-ink">
                <Icon path="M4 8h3.500l1.500-3h6l1.500 3H20v11H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6" className="size-6.5" />
              </button>
            </div>
            <button ref={joinButton} type="submit" aria-describedby="code" className="btn btn-quiet px-6">{t('join')}</button>
          </div>
          {isBad && <p id="code-error" role="alert" className="text-[15px]">{t('badCode')}</p>}
        </form>
        <div className="flex gap-2">
          <button type="button" className="btn min-h-11 flex-1" onClick={() => void navigate('/rules')}>{t('howToPlay')}</button>
          {!isInvited && <button type="button" className="btn min-h-11 flex-1" onClick={() => void navigate('/learn')}>{t('learn')}</button>}
        </div>
      </Bottom>
      {isScanning && (
        <RoomScanner onClose={() => setIsScanning(false)} onFound={roomId => {
          // the button can only have the focus once the dialog is gone
          flushSync(() => {
            setCode(showCode(roomId));
            setIsBad(false);
            setIsScanning(false);
          });
          joinButton.current?.focus();
        }} />
      )}
      {asking && (
        <Dialog title={t(asking === '/host' ? 'replaceTitle' : 'replaceBotsTitle')} onClose={() => setAsking(null)}>
          <p>{t(saved?.solo ? 'replaceSoloText' : 'replaceText')}</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-light flex-1" onClick={() => setAsking(null)}>{t('cancel')}</button>
            <button type="button" className="btn btn-main flex-1" onClick={() => {
              forgetGame();
              setSaved(null);
              open(asking);
            }}>{t(asking === '/host' ? 'openNew' : 'startNew')}</button>
          </div>
        </Dialog>
      )}
    </Screen>
  );
}
