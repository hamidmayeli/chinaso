import { botOf } from '../games/bots';
import { defaultOptions, rulesOf, type AllOptions, type AnyAction, type GameKind } from '../games/registry';
import type { BaseGame, Seat, SystemAction } from '../games/rules';
import {
  parseClientMessage, PROTOCOL, type ActionRefusal, type HostMessage, type RejectReason, type RoomView,
} from './protocol';
import { randomId, secureRandom } from './random';
import { newRoomCode } from './roomCode';
import { add, addPerson, move, publicPlayers, update, withoutExtraBots, type Player } from './roster';
import { forgetGame, isOwner, loadGame, saveGame, takeOwnership, watchOwnership, type SavedGame } from './savedGame';
import type { HostTransport, NetError, OpenHost } from './transport';

/** `replaced`: the host opened the game in another tab. */
export type HostStatus = 'opening' | 'open' | 'replaced' | NetError;

/** Someone without a token who says that an offline seat is theirs, for example after changing phones. */
export type SeatRequest = { connId: string; name: string; seat: Seat };

export type HostSnapshot = {
  status: HostStatus;
  roomId: string;
  /** Only the host and bots. There is no room, so it works without internet. */
  isSolo: boolean;
  view: RoomView;
  requests: SeatRequest[];
  /** False if this browser can't keep the game, so that a reload would end it. */
  saved: boolean;
  /** False while the matchmaker can't be reached. Whoever is connected plays on, but nobody can join. */
  joinable: boolean;
  /** Why the host's own last action was not allowed. A new object each time. */
  refusal: { reason: ActionRefusal } | null;
};

/** The game itself. It runs on the host's phone, and tells every other phone only what its player may know. */
export interface HostSession {
  subscribe(listener: () => void): () => void;
  /** The same object until something changes. */
  getSnapshot(): HostSnapshot;
  /** Opens the room. Also works again after `close`. */
  open(): void;
  /** Disconnects but keeps the game, for when the page goes away. */
  close(): void;
  /** Gives up on the old room code when it can't be opened again. Everyone has to join anew, and gets their seat back. */
  useNewCode(): void;
  act(action: AnyAction): void;
  /** Which game to play. Only in the lobby. */
  setKind(kind: GameKind): void;
  setOptions(options: Partial<AllOptions>): void;
  movePlayer(playerId: Seat, by: -1 | 1): void;
  removePlayer(playerId: Seat): void;
  /** Fills a seat. Only in the lobby. */
  addBot(name: string): void;
  startGame(): void;
  /** Back to the lobby after a game. */
  newGame(): void;
  /** Starts the next hand without waiting for everyone. */
  nextHand(): void;
  /** Ends the pause after the host came back. */
  continueGame(): void;
  skipNow(): void;
  keepWaiting(): void;
  answerRequest(connId: string, accept: boolean): void;
  /** Tells the guests, then closes the room for good. */
  end(): void;
}

export const SKIP_AFTER = 30_000;
const SLEEP_LIMIT = 10_000;
const HEARTBEAT = 2_000;
/** When this phone loses its WiFi, the others vanish one by one. So a claim or the next hand waits a moment for each. */
export const DROP_GRACE = 5_000;
const BAD_MESSAGES_ALLOWED = 20;
const CODES_TO_TRY = 5;
/** A bot takes a moment, so that everyone can follow what happens. */
export const BOT_PAUSE = { min: 900, max: 1_500 };
/** Longer while a person could still undo their move, or a bot would be too quick for them. */
export const UNDO_PAUSE = 2_000;
const ANSWERS = ['claim', 'ready', 'answerUndo'];

/** What a room is to someone who plays alone. */
const nobody: HostTransport = { send() {}, close() {}, destroy() {} };

export function createHostSession({ open: openTransport, hostName, saved, kind = 'chinaso', solo }: { open: OpenHost } & (
  /** `solo`: the names of the bots to play with, without a room. */
  | { hostName: string; kind?: GameKind; solo?: string[]; saved?: undefined }
  | { saved: SavedGame; kind?: undefined; hostName?: undefined; solo?: undefined }
)): HostSession {
  const me = randomId(); // this tab
  let roomId = newRoomCode();
  let peerToken = randomId(32);
  let wasOpen = false; // the room exists, so its code must stay the same
  let codesTried = 0;

  let status: HostStatus = 'opening';
  let rules = rulesOf(kind);
  let options = defaultOptions;
  let players: Player[] = saved ? [] : add([], { token: randomId(32), name: hostName!, connId: null, isHost: true }, 1) as Player[];
  let isSolo = solo !== undefined;
  let game: BaseGame | null = null;
  let paused = false;
  /** `skipAt` is null while nobody else is online either, or while the host chose to wait. */
  let away: { turn: number; seat: Seat; skipAt: number | null; held: boolean } | null = null;
  const removedTokens = new Set<string>();
  let isKept = saved !== undefined; // there is a saved game of ours

  const addBot = (name: string) => {
    const joined = add(players, { token: randomId(32), name, connId: null, isBot: true }, rules.players.max);
    if (joined !== 'full') players = joined;
  };
  solo?.forEach(addBot);
  /** Bots are always there, unless they left the game. */
  const alone = (list: Player[]) => list.map(player => ({
    ...player, connId: null, online: player.isHost || (player.isBot === true && !removedTokens.has(player.token)),
  }));

  const isUnfinished = () => game !== null && game.phase !== 'over';
  function restore(from: SavedGame) {
    ({ roomId, peerToken, kind, options, game } = from);
    rules = rulesOf(kind);
    isSolo = from.solo ?? false;
    wasOpen = true;
    removedTokens.clear();
    from.removedTokens.forEach(token => removedTokens.add(token));
    players = alone(from.players);
    paused = isUnfinished();
  }
  if (saved) restore(saved);
  const hostId = players.find(player => player.isHost)!.id;

  let transport: HostTransport | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let botTimer: ReturnType<typeof setTimeout> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let lastBeat = 0;
  let ended = false;
  let isSaved = true;
  let joinable = true;
  let ownsGame = false;
  let refusal: HostSnapshot['refusal'] = null;
  let stopWatching: (() => void) | undefined;
  const listeners = new Set<() => void>();
  const strangers = new Map<string, { token: string; name: string; seat: Seat | null }>();
  const badMessages = new Map<string, number>();
  const droppedAt = new Map<Seat, number>();
  let graceTimer: ReturnType<typeof setTimeout> | undefined;
  let shownSeats = ''; // the open seats that the strangers know of
  let rejections: { connId: string; reason: RejectReason }[] = []; // to send once the reason for them is saved

  const isOnline = (seat: Seat) => players.some(player => player.id === seat && player.online);
  const isGone = (seat: Seat) => game?.gone.includes(seat) ?? false;
  const inGame = () => players.filter(player => !isGone(player.id));
  /** With every guest offline, it is most likely this phone that has no connection. Nobody should lose out by that. */
  const isCutOff = () => !inGame().some(player => !player.isHost && !player.isBot && player.online);
  const context = () => ({ now: Date.now(), random: secureRandom, online: isExpected });
  /** Bots play on, so a claim among them can't wait for people who are gone. The next hand can. */
  const waitsForAll = () => isCutOff() && !(game?.phase === 'playing' && inGame().some(player => player.isBot));
  const isExpected = (seat: Seat) => isOnline(seat) || waitsForAll() || Date.now() - (droppedAt.get(seat) ?? 0) < DROP_GRACE;

  const roomView = (you: Seat, now: number): RoomView => ({
    you,
    players: publicPlayers(players),
    kind,
    options: options[kind],
    game: game && rules.viewFor(game, you, now),
    paused,
    away: game && away && rules.turn(game) && {
      seat: away.seat,
      skipInMs: away.skipAt === null ? null : Math.max(0, away.skipAt - now),
      missed: game.missed[away.seat] ?? 0,
    },
    at: now,
  } as RoomView);
  const makeSnapshot = (): HostSnapshot => ({
    status, roomId, isSolo, view: roomView(hostId, Date.now()), saved: isSaved, joinable, refusal,
    requests: [...strangers].flatMap(([connId, { name, seat }]) => (seat ? [{ connId, name, seat }] : [])),
  });
  let snapshot = makeSnapshot();
  const notify = () => {
    snapshot = makeSnapshot();
    listeners.forEach(listener => listener());
  };

  const send = (connId: string, message: HostMessage) => transport?.send(connId, message);
  const reject = (connId: string, reason: RejectReason) => {
    send(connId, { type: 'rejected', reason });
    strangers.delete(connId);
    badMessages.delete(connId);
    transport?.close(connId);
  };

  /** Another tab has the game now. The guests aren't told that it ended, so they reconnect to that tab. */
  const isReplaced = () => {
    if (status !== 'replaced' && !ended && ownsGame && !isOwner(me)) {
      shutDown();
      status = 'replaced';
      notify();
    }
    return status === 'replaced';
  };

  function save() {
    isSaved = saveGame({ roomId, peerToken, players, kind, options, game, removedTokens: [...removedTokens], solo: isSolo, savedAt: Date.now() } as SavedGame);
    isKept ||= isSaved;
  }

  /** Follows whether the current player is offline, and since when. */
  function watchAway() {
    const turn = game && rules.turn(game);
    if (game?.phase === 'playing' && !turn && !paused) {
      if (away) away.skipAt = null; // the same turn may go on in a moment, and the host may have chosen to wait
      return;
    }
    if (!turn || paused || isOnline(turn.seat)) {
      away = null;
      return;
    }
    if (away?.turn !== turn.id) away = { turn: turn.id, seat: turn.seat, skipAt: null, held: false };
    if (away.held || isCutOff()) away.skipAt = null;
    else away.skipAt ??= Date.now() + SKIP_AFTER;
  }

  function schedule() {
    clearTimeout(timer);
    if (ended || paused || game?.phase !== 'playing') return;
    const times = [rules.deadline(game), away?.skipAt].filter(time => time != null);
    if (times.length === 0) return;
    const due = Math.min(...times);
    timer = setTimeout(() => {
      if (hasSlept()) return;
      if (away?.skipAt != null && Date.now() >= away.skipAt) run({ type: 'skip', turn: away.turn });
      else run({ type: 'tick' });
      schedule(); // a timer may fire a moment early
    }, Math.max(0, due - Date.now()));
  }

  function scheduleBots() {
    clearTimeout(botTimer);
    if (ended || paused || !game || game.phase === 'over' || !inGame().some(player => player.isBot)) return;
    const undoable = rules.undoable?.(game);
    const extra = players.some(player => player.id === undoable && !player.isBot) ? UNDO_PAUSE : 0;
    botTimer = setTimeout(() => {
      if (!hasSlept()) playBots();
    }, extra + BOT_PAUSE.min + Math.random() * (BOT_PAUSE.max - BOT_PAUSE.min));
  }

  /** All bots answer a question to everyone at once. Otherwise there is one move at a time. */
  function playBots() {
    for (const { id } of inGame().filter(player => player.isBot)) {
      if (!game || isGone(id)) continue;
      let action: AnyAction | null = null;
      let isStuck: boolean;
      try {
        action = botOf(kind)(game, id, secureRandom);
        isStuck = action !== null && play(id, action) !== null;
      } catch (error) {
        console.error(error);
        isStuck = true;
      }
      const turn = rules.turn(game);
      // should never happen, but a bot must not hold up the game
      if (isStuck && turn?.seat === id) return run({ type: 'skip', turn: turn.id });
      if (action && !ANSWERS.includes(action.type)) return;
    }
  }

  /** Timers stand still on a locked phone. Nobody could answer meanwhile, so everyone gets the full time again. */
  function hasSlept() {
    const now = Date.now();
    const slept = now - lastBeat > SLEEP_LIMIT;
    lastBeat = now;
    if (isReplaced()) return true;
    if (!slept || !game || paused) return false;
    away = null;
    game = rules.apply(game, { type: 'restartClock' }, context());
    changed();
    return true;
  }

  /** Saves first, so that no player ever sees something that a crash would undo. */
  function changed() {
    if (ended || isReplaced()) return;
    if (paused && inGame().every(player => player.online)) unpause();
    watchAway();
    save();
    schedule();
    scheduleBots();
    rejections.splice(0).forEach(({ connId, reason }) => reject(connId, reason));
    updateStrangers();
    const now = Date.now();
    for (const player of players) {
      if (player.connId) send(player.connId, { type: 'view', v: PROTOCOL, view: roomView(player.id, now) });
    }
    notify();
  }

  function setGame(next: BaseGame) {
    const left = next.gone.filter(seat => !game?.gone.includes(seat));
    game = next;
    for (const seat of left) {
      const player = players.find(p => p.id === seat);
      if (!player) continue;
      removedTokens.add(player.token);
      if (player.connId) rejections.push({ connId: player.connId, reason: 'removed' });
      players = update(players, seat, { online: false, connId: null });
    }
  }

  function run(action: SystemAction) {
    if (!game) return;
    const next = rules.apply(game, action, context());
    if (next === game) return;
    setGame(next);
    changed();
  }

  /** Returns why it isn't allowed, or null. */
  function play(seat: Seat, action: AnyAction): ActionRefusal | null {
    if (!game) return 'stale';
    if (paused) return 'paused';
    const next = rules.apply(game, action, context(), seat);
    if (typeof next === 'string') return next as ActionRefusal;
    if (next !== game) {
      setGame(next);
      changed();
    }
    return null;
  }

  function unpause() {
    paused = false;
    away = null;
    if (!game) return;
    setGame(rules.apply(game, { type: 'restartClock' }, context()));
    setGame(rules.apply(game, { type: 'tick' }, context())); // nobody waits for those who are still away
  }

  const playersChanged = (next: Player[]) => {
    players = next;
    changed();
  };

  /** Connects a phone to its player's seat. */
  const seatPlayer = (player: Player, connId: string, token = player.token) => {
    if (player.connId && player.connId !== connId) reject(player.connId, 'replaced');
    if (game) game = rules.apply(game, { type: 'back', seat: player.id }, context());
    playersChanged(update(players, player.id, { online: true, connId, token }));
  };

  const openSeats = () => (game ? inGame().filter(player => !player.isHost && !player.online) : []);

  const offerSeats = (connId: string) => {
    const seats = openSeats().map(({ id, name }) => ({ id, name }));
    if (seats.length === 0) reject(connId, 'started');
    else send(connId, { type: 'seats', v: PROTOCOL, seats });
  };

  /** Keeps those who are choosing a seat up to date with the seats that are still free. */
  function updateStrangers() {
    const seats = openSeats().map(({ id }) => id);
    if (seats.join() === shownSeats) return;
    shownSeats = seats.join();
    for (const [connId, stranger] of strangers) {
      if (stranger.seat && seats.includes(stranger.seat)) continue; // still waiting for an answer
      stranger.seat = null;
      offerSeats(connId);
    }
  }

  const greet = (connId: string, { v, token, name }: { v: number; token: string; name: string }) => {
    if (v !== PROTOCOL) return reject(connId, 'version');
    if (removedTokens.has(token)) return reject(connId, 'removed');
    const known = players.find(player => player.token === token);
    // the host's own token never leaves this phone, but nobody else may sit there anyway
    if (known && !known.isHost && !known.isBot) return seatPlayer(known, connId);
    if (game) {
      strangers.set(connId, { token, name, seat: null });
      return offerSeats(connId);
    }
    const joined = addPerson(players, { token, name, connId }, rules.players.max);
    if (joined === 'full') return reject(connId, 'full');
    playersChanged(joined);
  };

  const onMessage = (connId: string, data: unknown) => {
    if (ended) return;
    hasSlept();
    if (isReplaced()) return;
    const message = parseClientMessage(data, kind);
    if (!message) {
      const count = (badMessages.get(connId) ?? 0) + 1;
      badMessages.set(connId, count);
      if (count > BAD_MESSAGES_ALLOWED) {
        transport?.close(connId);
        onClose(connId);
      }
      return;
    }
    const player = players.find(p => p.connId === connId);
    if (message.type === 'hello') {
      if (!player) greet(connId, message);
      return;
    }
    if (message.type === 'askSeat') {
      const stranger = strangers.get(connId);
      if (!stranger) return;
      if (!openSeats().some(({ id }) => id === message.seat)) return offerSeats(connId);
      stranger.seat = message.seat;
      return notify();
    }
    if (!player) return;
    if (message.type === 'leave') {
      transport?.close(connId);
      return leave(player);
    }
    const reason = play(player.id, message);
    if (reason) send(connId, { type: 'refused', reason });
  };

  function onClose(connId: string) {
    badMessages.delete(connId);
    if (strangers.delete(connId)) return notify();
    const player = players.find(p => p.connId === connId);
    if (!player) return;
    droppedAt.set(player.id, Date.now());
    clearTimeout(graceTimer);
    // whoever stays away no longer holds up a claim, or the next hand
    graceTimer = setTimeout(() => { if (!paused) run({ type: 'tick' }); }, DROP_GRACE);
    playersChanged(update(players, player.id, { online: false, connId: null }));
  }

  /** For good, unless a new game starts. */
  function leave(player: Player) {
    if (!game) return playersChanged(players.filter(p => p.id !== player.id));
    players = update(players, player.id, { online: false, connId: null });
    if (game.phase === 'over') {
      removedTokens.add(player.token); // not in the next game either
      changed();
    } else run({ type: 'remove', seat: player.id });
  }

  function connect() {
    if (isSolo) {
      transport = nobody;
      status = 'open';
      return changed();
    }
    status = 'opening';
    const current = openTransport({ roomId, token: peerToken, reopen: wasOpen }, {
      onReady() {
        if (transport !== current || isReplaced()) return;
        status = 'open';
        wasOpen = true;
        joinable = true;
        changed();
      },
      onService(ok) {
        if (transport !== current || joinable === ok) return;
        joinable = ok;
        notify();
      },
      onMessage: (connId, data) => { if (transport === current) onMessage(connId, data); },
      onClose: connId => { if (transport === current) onClose(connId); },
      onError(error) {
        if (transport !== current) return;
        transport = null;
        if (error === 'taken' && !wasOpen && ++codesTried < CODES_TO_TRY) {
          roomId = newRoomCode();
          return connect();
        }
        status = error;
        notify();
      },
    });
    transport = current;
  }

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') hasSlept();
  };

  function shutDown() {
    clearTimeout(timer);
    clearTimeout(botTimer);
    clearTimeout(graceTimer);
    clearInterval(heartbeat);
    stopWatching?.();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    const old = transport;
    transport = null;
    old?.destroy();
    strangers.clear();
    badMessages.clear();
    rejections = [];
    droppedAt.clear();
    players = alone(players);
  }

  function open() {
    if (ended || transport || isReplaced()) return;
    stopWatching?.();
    ownsGame = takeOwnership(me);
    // another tab may have played on since this one loaded the game
    const latest = isKept ? loadGame() : null;
    if (latest) restore(latest);
    stopWatching = watchOwnership(isReplaced);
    document.addEventListener('visibilitychange', onVisibilityChange);
    clearInterval(heartbeat);
    lastBeat = Date.now();
    heartbeat = setInterval(hasSlept, HEARTBEAT);
    codesTried = 0;
    connect();
    notify();
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => snapshot,
    open,
    close() {
      if (ended || status === 'replaced') return;
      shutDown();
      paused = isUnfinished();
      away = null;
    },
    useNewCode() {
      if (ended || transport || isReplaced()) return;
      roomId = newRoomCode();
      peerToken = randomId(32);
      save(); // `open` starts from the saved game
      open();
    },
    act(action) {
      const reason = play(hostId, action);
      if (!reason) return;
      refusal = { reason };
      notify();
    },
    setOptions(next) {
      if (game) return;
      options = { ...options, ...next };
      changed();
    },
    setKind(next) {
      if (game || kind === next) return;
      kind = next;
      rules = rulesOf(kind);
      playersChanged(withoutExtraBots(players, rules.players.max));
    },
    movePlayer(playerId, by) {
      if (!game) playersChanged(move(players, playerId, by));
    },
    addBot(name) {
      if (game) return;
      addBot(name);
      changed();
    },
    removePlayer(playerId) {
      const player = players.find(p => p.id === playerId);
      if (!player || player.isHost) return;
      if (!game) {
        removedTokens.add(player.token);
        if (player.connId) reject(player.connId, 'removed');
        playersChanged(players.filter(p => p.id !== playerId));
      } else if (game.phase === 'over') {
        if (player.connId) rejections.push({ connId: player.connId, reason: 'removed' });
        leave(player);
      } else run({ type: 'remove', seat: playerId });
    },
    startGame() {
      if (game || players.length < rules.players.min || players.length > rules.players.max) return;
      game = rules.start(players.map(player => player.id), options[kind], context());
      changed();
    },
    newGame() {
      if (game?.phase !== 'over') return;
      players = players.filter(player => !isGone(player.id) && !removedTokens.has(player.token));
      game = null;
      away = null;
      removedTokens.clear();
      for (const [connId, { token, name }] of [...strangers]) {
        strangers.delete(connId);
        const joined = addPerson(players, { token, name, connId }, rules.players.max);
        if (joined === 'full') reject(connId, 'full');
        else players = joined;
      }
      changed();
    },
    nextHand: () => run({ type: 'nextHand' }),
    continueGame() {
      if (!paused) return;
      unpause();
      changed();
    },
    skipNow() {
      if (away) run({ type: 'skip', turn: away.turn });
    },
    keepWaiting() {
      if (!away) return;
      away = { ...away, held: true };
      changed();
    },
    answerRequest(connId, accept) {
      const stranger = strangers.get(connId);
      if (!stranger?.seat) return;
      const player = openSeats().find(({ id }) => id === stranger.seat);
      if (!accept || !player) {
        reject(connId, 'declined');
        return notify();
      }
      strangers.delete(connId);
      seatPlayer(player, connId, stranger.token);
    },
    end() {
      if (ended || isReplaced()) return;
      for (const player of players) if (player.connId) send(player.connId, { type: 'ended' });
      strangers.forEach((_, connId) => send(connId, { type: 'ended' }));
      forgetGame();
      ended = true;
      shutDown();
    },
  };
}
