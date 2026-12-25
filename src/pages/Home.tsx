import { useState } from 'react';
import { useNavigate } from 'react-router';
import { CardFace } from '../components/Card';
import { unlockAudio } from '../components/sounds';
import { Bottom, Dialog, Icon, LanguageChoice, Screen } from '../components/ui';
import { useLanguage } from '../i18n/useLanguage';
import { lastRoom } from '../multiplayer/guestSession';
import { groupsOf, parseRoomCode } from '../multiplayer/roomCode';
import { forgetGame, loadGame } from '../multiplayer/savedGame';
import { joinUrl } from '../multiplayer/transport';
import { updateNow, useUpdateReady } from '../pwa';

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
  const [asking, setAsking] = useState(false);
  const updateReady = useUpdateReady();
  const showCode = (roomId: string) => digits(groupsOf(roomId).join(' '));

  // the code goes in the page's own query, like in a QR code
  const join = (roomId: string) => window.location.assign(joinUrl(roomId));
  const openRoom = () => {
    unlockAudio();
    void navigate('/host', { state: { fromHome: true } });
  };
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
        {roomFirst && rejoin}
        {saved && (
          <button type="button" className={card} onClick={openRoom}>
            <span className="min-w-0">
              <b>{t(saved.game ? 'resumeGame' : 'resumeLobby')}</b>
              <span className="block text-[15px]">
                {saved.game && saved.players.length > 1
                  ? t('resumeHand', { hand: saved.game.hand.number, names: list(saved.players.filter(p => !p.isHost).map(p => p.name)) })
                  : t('resumeRoom', { code: showCode(saved.roomId) })}
              </span>
            </span>
            {arrow}
          </button>
        )}
        {!roomFirst && rejoin}
        <button type="button" className="btn btn-main min-h-14 text-lg" onClick={() => (saved ? setAsking(true) : openRoom())}>{t('openRoom')}</button>
        <form className="flex flex-col gap-2" onSubmit={event => {
          event.preventDefault();
          const roomId = parseRoomCode(code);
          if (roomId) join(roomId);
          else setIsBad(true);
        }}>
          <label htmlFor="code" className="text-[15px] font-semibold">{t('joinLabel')}</label>
          <div className="flex gap-2">
            <input id="code" dir="ltr" inputMode="numeric" autoComplete="off" value={code} placeholder={digits('123 456 789')}
              aria-invalid={isBad} aria-describedby={isBad ? 'code-error' : undefined}
              onChange={event => {
                setCode(event.target.value);
                setIsBad(false);
              }}
              className="h-[52px] min-w-0 flex-1 rounded-xl bg-white px-3.5 text-xl font-semibold text-ink placeholder:text-[#5b7478]" />
            <button type="submit" className="btn btn-quiet px-6">{t('join')}</button>
          </div>
          {isBad && <p id="code-error" role="alert" className="text-[15px]">{t('badCode')}</p>}
        </form>
        <button type="button" className="btn min-h-11" onClick={() => void navigate('/rules')}>{t('howToPlay')}</button>
      </Bottom>
      {asking && (
        <Dialog title={t('replaceTitle')} onClose={() => setAsking(false)}>
          <p>{t('replaceText')}</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-light flex-1" onClick={() => setAsking(false)}>{t('cancel')}</button>
            <button type="button" className="btn btn-main flex-1" onClick={() => {
              forgetGame();
              setSaved(null);
              openRoom();
            }}>{t('openNew')}</button>
          </div>
        </Dialog>
      )}
    </Screen>
  );
}
