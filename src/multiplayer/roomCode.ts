/** 9 digits: every keyboard has them, and there are too many codes to find a room by trying. */
export function newRoomCode() {
  const [random] = crypto.getRandomValues(new Uint32Array(1));
  return String(100_000_000 + (random % 900_000_000));
}

/** Codes are easier to read out and type in groups of three. */
export const groupsOf = (code: string) => code.match(/\d{1,3}/g) ?? [];

/** Reads a code typed with or without spaces, also in Farsi or Arabic digits. Null if it can't be one. */
export function parseRoomCode(text: string) {
  const code = text
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\s-]/g, '');
  return /^\d{9}$/.test(code) ? code : null;
}

/** The room in the link of a QR code. Null if it is the code of something else. */
export function roomFromLink(text: string) {
  try {
    return parseRoomCode(new URL(text).searchParams.get('join') ?? '');
  } catch {
    return null; // not a link
  }
}
