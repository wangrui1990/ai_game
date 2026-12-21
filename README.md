# 灰盒战场

桌面浏览器 2v2 回合制像素英雄射击原型。当前版本包含游隼、铁壁、织网、锚爪四名英雄、1 张对称地图、本地 Bot 练习和 Colyseus 专用服务器房间。

## 开发

需要 Node.js 22 或更高版本。

```powershell
npm.cmd install
```

在第一个终端启动客户端：

```powershell
npm.cmd run dev:client
```

在第二个终端启动房间服务器：

```powershell
npm.cmd run dev:server
```

打开 `http://localhost:5173`，可以选择“本地 Bot 沙盒”。在线房间默认连接 `ws://localhost:2567`；也可以用 `?server=ws://host:port` 指定服务端地址。

服务端使用 `tsc` 先编译再启动，这是 Colyseus Schema 装饰器在原生 TypeScript 运行器中无法稳定初始化的兼容要求。

## 生产构建

```powershell
npm.cmd run typecheck
npm.cmd run build
```

客户端静态文件输出到 `dist/client`，游戏服务输出到 `apps/server/dist`。

## 运行服务端

```powershell
$env:PORT = "2567"
$env:ALLOWED_ORIGINS = "https://your-game.example"
npm.cmd run start:server
```

健康检查：`GET /health`。

也可以使用 Docker：

```powershell
docker compose up --build -d
```

## 操作

- `WASD`：移动
- 鼠标：瞄准
- 鼠标左键：射击
- `E`：核心技能
- `Shift`：战术技能
- `Q`：终极技能（每回合一次）

游隼：E 两次折跃，Shift 留下信标并再次按下返回，Q 黏附爆弹。铁壁：E 举盾/收盾，Shift 肩撞，Q 放置可破坏屏障。织网：E 放置绊线，Shift 扫描，Q 三角电子围栏。锚爪：E 飞行钩索，Shift 震退，Q 延迟牵引绞盘。放置技能以鼠标方向和距离为准，可破坏装置均有血条。

本地练习会自动加入一名蓝队队友和两名红队 Bot；开始前可以将敌方 AI 设为简单、标准或困难（蓝队队友维持标准强度）。在线房间需要 4 名玩家，房主点击“房主开始比赛”。
