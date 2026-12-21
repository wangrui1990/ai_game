import { GameRoomClient, type IuiuGameClient } from "@iuiu-game/sdk";
import { MATCH_PLAYERS, PROTOCOL_VERSION, type HeroId } from "@ai-game/shared";

export type Seat = { name: string; hero: HeroId; protocol: number };
type Room = GameRoomClient<Seat>;
export type ArenaConnection = { room: Room; setBotMatch: (active: boolean) => void };
type Listing = { code: string; count: number };
type Directory = GameRoomClient<Listing>;

// iuiu's public directory also admits passive overlay viewers and has delayed counts.
// Only seekers and waiting hosts use this private, protocol-specific rendezvous.
const directoryCode = `GB2V2Q${PROTOCOL_VERSION}`;
function openDirectory(game: IuiuGameClient): Promise<Directory> {
  // Joining a missing code implicitly creates a public room. Reusing a fixed
  // code via create keeps the directory private even after it expires.
  return game.rooms.create<Listing>({
    roomCode: directoryCode, name: "灰盒战场 · 自动匹配", maxPlayers: 32, isPublic: false
  }, { autoReconnect: false });
}

function isRoomCode(code: string) {
  return typeof code === "string" && !/^GB2V2[VQ]\d+$/.test(code) && /^[A-Z0-9]{4,12}$/.test(code);
}

// When several people arrive together, let the earliest seeker create the first
// room. The others can all join as soon as the host advertises the available seats.
async function findSeat(directory: Directory, excluded: Set<string>): Promise<string | undefined> {
  const deadline = Date.now() + 12000;
  while (directory.connected) {
    const peers = directory.players.filter(p => p.connected);
    const open = peers.map(p => p.state)
      .filter(s => isRoomCode(s?.code) && s.count > 0 && s.count < MATCH_PLAYERS && !excluded.has(s.code))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
    if (open.length) return open[0].code;
    const first = peers.filter(p => !p.state?.code)
      .sort((a, b) => a.joinedAt - b.joinedAt || a.playerId.localeCompare(b.playerId))[0];
    if (first?.playerId === directory.myPlayerId) return;
    if (Date.now() > deadline) throw new Error("匹配超时，请重试");
    await new Promise(resolve => setTimeout(resolve, 120));
  }
  throw new Error("匹配服务连接中断，请重试");
}

async function joinByCode(game: IuiuGameClient, code: string, seat: Seat): Promise<Room> {
  if (!isRoomCode(code)) throw new Error("房间码无效");
  // Keep the handle before connect resolves. A rejected SDK join otherwise keeps
  // retrying in the background and can occupy a second seat when someone leaves.
  const room = new GameRoomClient<Seat>(code, {
    endpoint: game.endpoint, projectId: game.projectId, publishableKey: game.publishableKey,
    getPlayerId: () => game.auth.getCachedPlayer()!.id,
    getToken: async () => (await game.auth.ensureSession()).token,
    requestVoiceToken: async () => { throw new Error("语音未启用"); }
  }, { initialPlayerState: seat, autoReconnect: true });
  let timer: number | undefined;
  let unsubscribe: (() => void) | undefined;
  try {
    await Promise.race([room.connect(), new Promise<never>((_, reject) => {
      unsubscribe = room.onStatusChange(status => {
        if (status === "reconnecting" || status === "disconnected") reject(new Error("房间连接中断"));
      });
      timer = window.setTimeout(() => reject(new Error("加入房间超时")), 8000);
    })]);
  } catch {
    room.leave();
    throw new Error("无法加入，房间可能已满或已关闭，请检查房间码和网络后重试");
  } finally {
    unsubscribe?.();
    clearTimeout(timer);
  }
  // AI occupies simulation slots, so the transport alone cannot enforce capacity.
  if (room.state.botMatch && !room.isHost) {
    room.leave();
    throw new Error("这间房已由 AI 补齐并开战，请重新匹配");
  }
  return room;
}

// Keep a live listing while a room is recruiting. A new host takes over when
// the original host leaves. A running game never advertises empty spectator slots.
function advertise(game: IuiuGameClient, room: Room, directory?: Directory): ArenaConnection {
  let opening = false;
  let stopped = false;
  let count = -1;
  let retry: number | undefined;
  const sync = () => {
    if (stopped || opening) return;
    if (!room.connected || !room.isHost || room.state.botMatch || room.players.length >= MATCH_PLAYERS) {
      clearTimeout(retry);
      const old = directory;
      directory = undefined;
      count = -1;
      old?.leave();
      return;
    }
    if (!directory?.connected) {
      opening = true;
      void openDirectory(game).then(next => {
        opening = false;
        if (stopped) return next.leave();
        directory = next;
        count = -1;
        watch(next);
        sync();
      }).catch(() => {
        opening = false;
        if (!stopped) retry = window.setTimeout(sync, 2000);
      });
    } else if (count !== room.players.length) {
      count = room.players.length;
      directory.setMyState({ code: room.roomCode, count }, { immediate: true });
    }
  };
  const watch = (current: Directory) => current.onStatusChange(status => {
    if (status === "disconnected" && directory === current) sync();
  });
  if (directory) watch(directory);
  room.onPlayersChange(sync);
  room.onStateChange(sync);
  room.onHostChange(sync);
  room.onStatusChange(sync);
  window.addEventListener("pagehide", () => {
    stopped = true;
    clearTimeout(retry);
    directory?.leave();
  }, { once: true });
  return {
    room,
    setBotMatch(active) {
      if (!room.isHost || Boolean(room.state.botMatch) === active) return;
      room.setRoomState({ botMatch: active });
      sync();
    }
  };
}

export async function matchArena(game: IuiuGameClient, requested: string, seat: Seat): Promise<ArenaConnection> {
  if (requested) {
    const room = await joinByCode(game, requested, seat);
    if (room.players.some(p => p.state?.protocol != null && p.state.protocol !== PROTOCOL_VERSION)) {
      room.leave();
      throw new Error("房间版本不同，请所有玩家刷新游戏后重新匹配");
    }
    return advertise(game, room);
  }
  const directory = await openDirectory(game).catch(() => {
    throw new Error("暂时无法连接匹配服务，请稍后重试");
  });
  try {
    const attempted = new Set<string>();
    for (;;) {
      const code = await findSeat(directory, attempted);
      if (!code) {
        const room = await game.rooms.create<Seat>({
          name: "灰盒战场 2v2", maxPlayers: MATCH_PLAYERS, isPublic: false
        }, { initialPlayerState: seat });
        return advertise(game, room, directory);
      }
      try {
        const room = await joinByCode(game, code, seat);
        return advertise(game, room, directory);
      } catch {
        // A concurrent join or a direct invite may have taken the last slot.
        attempted.add(code);
      }
    }
  } catch (error) {
    directory.leave();
    throw error;
  }
}
