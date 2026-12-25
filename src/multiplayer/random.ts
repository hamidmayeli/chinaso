/** A secret or an ID. `crypto.randomUUID` doesn't exist on plain-http pages, such as a phone testing a dev server. */
export function randomId(length = 16) {
  return Array.from(crypto.getRandomValues(new Uint8Array(Math.ceil(length / 2))), byte =>
    byte.toString(16).padStart(2, '0')).join('').slice(0, length);
}

/** A fair whole number from 0 up to, but not including, `below`. */
export function secureRandom(below: number) {
  const limit = Math.floor(2 ** 32 / below) * below; // numbers from here on would favour the low results
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer); while (buffer[0] >= limit);
  return buffer[0] % below;
}
