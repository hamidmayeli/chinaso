import { QRCodeSVG } from 'qrcode.react';
import { useLanguage } from '../i18n/useLanguage';
import { groupsOf } from '../multiplayer/roomCode';
import { joinUrl } from '../multiplayer/transport';

export default function RoomCode({ roomId }: { roomId: string }) {
  const { t, digits } = useLanguage();
  const code = digits(groupsOf(roomId).join(' '));
  return (
    <div className="self-center rounded-[18px] bg-white px-3.5 pt-3.5 pb-1.5 text-center text-ink">
      <QRCodeSVG value={joinUrl(roomId)} size={196} fgColor="#0b3a40" title={t('qrLabel', { code })} className="mx-auto" />
      <div dir="ltr" className="text-[28px] font-bold">{code}</div>
    </div>
  );
}
