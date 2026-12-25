import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { BattleRoom } from "./room.js";

const configuredPort = Number(process.env.PORT ?? 2567);
const port = Number.isInteger(configuredPort) && configuredPort > 0 && configuredPort < 65_536 ? configuredPort : 2567;
const allowedOrigins = process.env.ALLOWED_ORIGINS ?? "*";
const logLevels = ["trace", "debug", "info", "warn", "error", "silent"] as const;
type LogLevel = typeof logLevels[number];
const configuredLogLevel = process.env.LOG_LEVEL as LogLevel | undefined;
const logLevel: LogLevel = configuredLogLevel && logLevels.includes(configuredLogLevel) ? configuredLogLevel : "info";
const logPriority: Record<LogLevel, number> = { trace: 0, debug: 1, info: 2, warn: 3, error: 4, silent: 5 };
const logger = Object.fromEntries((logLevels.slice(0, 5) as Array<Exclude<LogLevel, "silent">>).map(level => [
  level,
  logPriority[level] >= logPriority[logLevel]
    ? console[level] as (...args: unknown[]) => void
    : () => undefined
])) as Pick<Console, "debug" | "error" | "info" | "trace" | "warn">;
const gameServer = new Server({
  logger,
  transport: new WebSocketTransport({
    pingInterval: 5000,
    beforeUpgrade: (request) => {
      const origin = request.headers.get("origin");
      const allowed = allowedOrigins === "*" || (origin && allowedOrigins.split(",").map(item => item.trim()).includes(origin));
      return allowed ? undefined : new Response("Origin not allowed", { status: 403 });
    }
  }),
  express: (app) => {
    app.get("/health", (_request: unknown, response: { setHeader: (name: string, value: string) => void; json: (value: unknown) => void }) => {
      response.setHeader("Access-Control-Allow-Origin", allowedOrigins);
      response.json({ ok: true, service: "greybox-arena" });
    });
  }
});
gameServer.define("battle_room", BattleRoom).filterBy(["mode"]).sortBy({ clients: -1 });

gameServer.onShutdown(() => {
  logger.info("Greybox Arena server shutting down");
});
await gameServer.listen(port);
logger.info(`Greybox Arena server listening on :${port}`);
