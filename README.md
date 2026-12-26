<div align="center">

# 🚀 muse-space-runtime

**把 Muse 空间（TypeScript Space）的编译/运行环境搬出来，脱离平台独立运行**

[![License: MIT](https://img.shields.io/github/license/plank-bbbl/muse-space-runtime)](LICENSE)
[![Stars](https://img.shields.io/github/stars/plank-bbbl/muse-space-runtime)](https://github.com/plank-bbbl/muse-space-runtime/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/plank-bbbl/muse-space-runtime)](https://github.com/plank-bbbl/muse-space-runtime/commits)
[![Bun](https://img.shields.io/badge/Bun-1.3%2B-black)](https://bun.sh)

</div>

---

Muse 空间源码依赖平台包 `@hatch/space-sdk`（指向平台本机 tgz），离开 Muse 编译不了。本仓库是同名兼容包的独立实现 + 独立服务端：空间源码一行不改，换掉这一个依赖，就能在任何装了 [Bun](https://bun.sh) 的机器上编译运行。

> [!NOTE]
> 这是社区兼容层，**非 Muse 官方项目**。实现只按空间源码实际用到的 SDK 表面编写，不包含平台 SDK 的任何源码。平台的账号、分享、推送等能力不在兼容范围内。

## ✨ 功能

- 📦 **同名兼容包** — 包名就是 `@hatch/space-sdk`，空间源码的 import 一行不用改
- ⚡ **一条命令运行** — `muse-space dev <space-dir>` 自动编译前端、跑迁移、起服务
- 🗄️ **自带数据库** — `ctx.db` 用 Drizzle + `bun:sqlite`，启动时自动执行 `drizzle/*.sql` 迁移
- 🎨 **前端打包** — `buildClient()` 用 Bun 打包 `client/index.html`，含 Tailwind CSS v4 处理与生产模式 React
- 🔌 **类型化 RPC** — `createActionClient` 把 `{action, args}` POST 到 `./actions`，服务端按 zod schema 校验
- 🧩 **fields 宏垫片** — `actionFields` 的 macro import 在打包时自动改写为运行时 Proxy

## 🚀 快速开始

以 [bili-shortlink](https://github.com/plank-bbbl/bili-shortlink)（B站短链生成空间）为例：

```bash
# 1. 拉前置环境和空间源码
git clone https://github.com/plank-bbbl/muse-space-runtime.git
git clone https://github.com/plank-bbbl/bili-shortlink.git

# 2. 把空间的 @hatch/space-sdk 依赖换成本仓库
cd bili-shortlink
#    编辑 package.json:
#    "@hatch/space-sdk": "file:/opt/hatch/skills/spaces/ts-runtime/dist/space-sdk.tgz"
#    改为:
#    "@hatch/space-sdk": "file:../muse-space-runtime"
bun install

# 3. 一条命令跑起来（自动编译前端 + 数据库迁移 + 起服务）
bun ../muse-space-runtime/bin/muse-space.ts dev . --port 3000
# → Space running at http://localhost:3000
```

也可以只编译前端：

```bash
bun ../muse-space-runtime/bin/muse-space.ts build .
# 或在空间目录里: bun run build
```

## 📖 兼容的 SDK 表面

| 入口 | 导出 | 说明 |
| --- | --- | --- |
| `@hatch/space-sdk` | `defineAction`、`z`、`Ctx`、`ActionsModule` | 服务端 action 定义；`z` 转出 zod |
| `@hatch/space-sdk/client` | `createActionClient`、`spaceQueryClient`、`SafeAreaTopScrim`、`ApiRequest`、`ApiResponse` | 前端 RPC 客户端与 QueryClient |
| `@hatch/space-sdk/fields` | `actionFields` | 表单字段 props（见下方说明） |
| `@hatch/space-sdk/build` | `buildClient` | 前端打包（Bun + Tailwind v4） |
| `@hatch/space-sdk/server` | `serveSpace` | 独立服务端（本仓库新增） |

### ctx 说明

- `ctx.db<typeof schema>()` — Drizzle 数据库句柄，SQLite 文件默认在空间根目录 `app.db`
- `ctx.invalidateQueries()` — **no-op**。平台靠它推送刷新；独立运行时没有推送通道，客户端在自己的 mutation 后 refetch 即可，多人实时同步不在兼容范围内

### actionFields 说明

平台版是 Bun macro，按 action 的 zod schema 在编译期生成字段 props（name/required/maxLength 等）。泛型参数在 macro 执行前已被擦除，独立实现拿不到 schema，所以 `buildClient()` 会把 `with { type: "macro" }` 改写为运行时 Proxy，`FIELDS.<action>.<field>` 返回 `{ name: "<field>" }`。表单照常工作，真正的约束由服务端 zod 校验兜底。

## 🗂️ 项目结构

```
muse-space-runtime/
├── bin/muse-space.ts   # CLI: dev / build
├── src/
│   ├── index.ts        # defineAction / z / Ctx / ActionsModule
│   ├── client.tsx      # createActionClient / spaceQueryClient / SafeAreaTopScrim
│   ├── fields.ts       # actionFields 运行时 Proxy
│   ├── build.ts        # buildClient（Bun 打包 + Tailwind + macro 垫片）
│   └── server.ts       # serveSpace（静态文件 + /actions RPC + 迁移）
└── package.json        # 包名 @hatch/space-sdk，与平台包同名
```

## ✅ 实测

用 bili-shortlink 源码（仅替换 `@hatch/space-sdk` 依赖）验证：

- `bun run build` — 服务端 + 前端（JS 242 KB / CSS 74 KB）编译成功
- `muse-space dev` — 5 个数据库迁移自动执行，首页 HTTP 200
- `POST /actions` `listHistory` / `generate BV1xx411c7mD` — 返回正常，真实生成 b23.tv 短链并写入 SQLite

## ⚠️ 已知不兼容

- 平台能力（账号登录、空间分享/发布、推送刷新、平台存储服务）不在兼容范围内
- `ctx.invalidateQueries()` 为 no-op，无多端实时同步
- `actionFields` 只提供 `name`，不含 required/maxLength 等 schema 派生 props
- 只实现了空间源码实际用到的 SDK 子集；用到未列出导出的空间需要补实现

## 🤝 参与贡献

欢迎 Issue 和 Pull Request。补 SDK 表面时请附一个用到它的空间源码片段和实测结果。

## 📄 开源协议

[MIT License](LICENSE) © 2026 鈴木

---

<div align="center">

如果这个项目对你有帮助，点个 ⭐ Star 吧

</div>
