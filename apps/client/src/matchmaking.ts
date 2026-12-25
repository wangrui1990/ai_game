import { GameRoomClient, type CreateRoomOptions, type IuiuGameClient, type RoomPlayer } from "@iuiu-game/sdk";
import { MODES, type MatchMode, PROTOCOL_VERSION, type RoundChoice } from "@ai-game/shared";

export type Seat = {
  mode: MatchMode;
  name: string;
  protocol: number;
  ready: boolean;
  roundChoice?: RoundChoice;
  waitingSince: number;
  fill: string;
};
type Room = GameRoomClient<Seat>;
export type ArenaConnection = { room: Room; setWaitingSeats: (count: number) => void };
type Listing = { code: string; count: number };
type Directory = GameRoomClient<Listing>;
type Progress = (message: string) => void;
const connectTimeout = 8000;

// Reserve the private room separately from opening the socket. A failed handshake
// must retry the same code, and the client must be able to close a pending socket.
async function reserveRoom(game: IuiuGameClient, options: CreateRoomOptions, progress?: Progress): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) {
      progress?.("房间服务暂时无响应，正在重试…");
      await new Promise(resolve => setTimeout(resolve, 600));
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), connectTimeout);
    try {
      const session = await game.auth.ensureSession();
      const response = await fetch(`${game.endpoint}/api/v1/rooms`, {
        method: "POST", signal: controller.signal,
        headers: {
          "content-type": "application/json", "x-iuiu-project": game.projectId,
          "x-iuiu-key": game.publishableKey, authorization: `Bearer ${session.token}`
        },
        body: JSON.stringify(options)
      });
      if (response.status === 401 && !attempt) {
        // Let the SDK renew an expired guest session using its normal auth flow.
        await game.auth.getMe();
        continue;
      }
      if (response.status >= 500 || response.status === 408) continue;
      if (!response.ok) throw new Error(`创建房间失败（${response.status}），请稍后重试`);
      const { room } = await response.json();
      if (typeof room?.roomCode === "string" && room.roomCode) return room.roomCode;
    } catch (error) {
      if (!controller.signal.aborted && !(error instanceof TypeError)) throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("房间服务暂时不可用，请稍后重试");
}

async function connectRoom<T extends Seat | Listing>(
  game: IuiuGameClient, code: string, autoReconnect: boolean, progress?: Progress
): Promise<GameRoomClient<T>> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) {
      progress?.("实时连接中断，正在重新连接同一房间…");
      await new Promise(resolve => setTimeout(resolve, 700));
    }
    const room = new GameRoomClient<T>(code, {
      endpoint: game.endpoint, projectId: game.projectId, publishableKey: game.publishableKey,
      getPlayerId: () => game.auth.getCachedPlayer()!.id,
      getToken: async () => (await game.auth.ensureSession()).token,
      requestVoiceToken: async () => { throw new Error("语音未启用"); }
    }, { autoReconnect });
    let timer: number | undefined;
    try {
      await Promise.race([room.connect(), new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error("实时连接超时")), connectTimeout);
      })]);
      if (room.connected) return room;
    } catch {
      // A rejected SDK connection may still have a reconnect scheduled.
    } finally {
      clearTimeout(timer);
    }
    room.leave();
  }
  throw new Error("实时连接失败，请切换网络或将 11i.xyz 设为直连后重试");
}

// The platform overlay can connect passive viewers. Only the game screen publishes ready.
export function readySeats(room: Room, mode: MatchMode) {
  return room.players.filter(p => p.connected && p.state?.ready === true &&
    p.state.mode === mode && p.state.protocol === PROTOCOL_VERSION && Number.isFinite(p.state.waitingSince))
    .sort((a, b) => a.joinedAt - b.joinedAt || a.playerId.localeCompare(b.playerId));
}

export function rosterKey(seats: RoomPlayer<Seat>[]) {
  return seats.map(p => p.playerId + "/" + p.joinedAt).join(",");
}

// Only players seeking a match use this private, protocol-specific directory.
async function openDirectory(game: IuiuGameClient, mode: MatchMode, progress?: Progress): Promise<Directory> {
  // Terrain is local to each client. Keep the old 5v5 deck out of this queue
  // without splitting players on the unchanged 2v2 map.
  const layout = mode === "5v5" ? "5V5R2" : "2V2";
  // Joining a missing code implicitly creates a public room. Reusing a fixed
  // code via create keeps the directory private even after it expires.
  const code = await reserveRoom(game, {
    roomCode: `GB${layout}Q${PROTOCOL_VERSION}`, name: "灰盒战场 · 自动匹配", maxPlayers: 32, isPublic: false
  }, progress);
  return connectRoom<Listing>(game, code, false, progress);
}

function isRoomCode(code: string) {
  return typeof code === "string" && !/^GB(?:2V2|5V5(?:R\d+)?)[VQ]\d+$/.test(code) && /^[A-Z0-9]{4,12}$/.test(code);
}

// When several people arrive together, let the earliest seeker create the first
// room. The others join once the first ready player advertises the available seats.
async function findSeat(directory: Directory, mode: MatchMode, excluded: Set<string>): Promise<string | undefined> {
  const deadline = Date.now() + 22000;
  let firstSince = 0;
  while (directory.connected) {
    const peers = directory.players.filter(p => p.connected);
    const open = peers.map(p => p.state)
      .filter(s => isRoomCode(s?.code) && s.count > 0 && s.count < MODES[mode].players && !excluded.has(s.code))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
    if (open.length) return open[0].code;
    const first = peers.filter(p => !p.state?.code)
      .sort((a, b) => a.joinedAt - b.joinedAt || a.playerId.localeCompare(b.playerId))[0];
    if (first?.playerId === directory.myPlayerId) {
      // A previous seeker may still be announcing its room after a reconnect.
      firstSince ||= Date.now();
      if (Date.now() - firstSince >= 700) return;
    } else firstSince = 0;
    if (Date.now() > deadline) throw new Error("匹配超时，请重试");
    await new Promise(resolve => setTimeout(resolve, 120));
  }
  throw new Error("匹配服务连接中断，请重试");
}

async function joinByCode(game: IuiuGameClient, mode: MatchMode, code: string, progress?: Progress): Promise<Room> {
  if (!isRoomCode(code)) throw new Error("房间码无效");
  const room = await connectRoom<Seat>(game, code, true, progress);
  const seats = readySeats(room, mode);
  if (room.players.some(p => p.connected && p.state?.protocol != null && (p.state.protocol !== PROTOCOL_VERSION || p.state.mode !== mode))) {
    room.leave();
    throw new Error("房间版本不同，请所有玩家刷新游戏后重新匹配");
  }
  const roster = rosterKey(seats);
  if (seats.length >= MODES[mode].players || seats.some(p => p.state.fill === roster)) {
    room.leave();
    throw new Error("该房间已经开战，请重新匹配");
  }
  return room;
}

// A waiting client advertises its own room. Duplicate listings are harmless:
// attempts are tracked by room code and disappear as each player starts or leaves.
function advertise(game: IuiuGameClient, mode: MatchMode, room: Room, directory?: Directory): ArenaConnection {
  let opening = false;
  let count = 0;
  let retry: number | undefined;
  const sync = () => {
    if (opening) return;
    clearTimeout(retry);
    if (!room.connected || count < 1 || count >= MODES[mode].players) {
      const old = directory;
      directory = undefined;
      old?.leave();
    } else if (!directory?.connected) {
      opening = true;
      void openDirectory(game, mode).then(next => {
        opening = false;
        directory = next;
        watch(next);
        sync();
      }).catch(() => {
        opening = false;
        retry = window.setTimeout(sync, 2000);
      });
    } else {
      directory.setMyState({ code: room.roomCode, count }, { immediate: true });
    }
  };
  const watch = (current: Directory) => current.onStatusChange(status => {
    if (status === "disconnected" && directory === current) sync();
  });
  if (directory) watch(directory);
  room.onStatusChange(sync);
  return {
    room,
    setWaitingSeats(next) {
      if (count === next && next > 0) return;
      count = next;
      sync();
    }
  };
}

export async function matchArena(game: IuiuGameClient, mode: MatchMode, progress: Progress): Promise<ArenaConnection> {
  const directory = await openDirectory(game, mode, progress);
  try {
    const attempted = new Set<string>();
    const retried = new Set<string>();
    for (;;) {
      const code = await findSeat(directory, mode, attempted);
      if (!code) {
        progress(`正在创建 ${mode} 房间…`);
        const newCode = await reserveRoom(game, {
          name: `灰盒战场 ${mode}`, maxPlayers: MODES[mode].players, isPublic: false
        }, progress);
        return advertise(game, mode, await joinByCode(game, mode, newCode, progress), directory);
      }
      try {
        progress("已找到空位，正在加入房间…");
        return advertise(game, mode, await joinByCode(game, mode, code, progress), directory);
      } catch {
        // A concurrent join or a direct invite may have taken the last slot.
        if (retried.has(code)) attempted.add(code);
        else {
          retried.add(code);
          await new Promise(resolve => setTimeout(resolve, 450));
        }
      }
    }
  } catch (error) {
    directory.leave();
    throw error;
  }
}
