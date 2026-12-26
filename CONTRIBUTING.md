# 参与贡献

感谢你愿意改进 muse-space-runtime。本仓库是 Muse 空间
`@hatch/space-sdk` 的社区兼容层（非官方），目标是让空间源码
脱离 Muse 平台也能独立编译运行。

## 兼容原则

- 只实现空间源码实际用到的 SDK 子集，不要凭空发明平台没有的 API；
- 新增兼容 API 时，附一个真实空间用法或最小复现，说明签名来源；
- 平台账号、分享、推送、平台存储不在兼容范围内，相关请求请先开 Issue 讨论。

## 提交前检查

- `bun x tsc --noEmit` 通过；
- 用一个真实空间源码（如 bili-shortlink）实测：编译成功、首页 200、
  至少调用一个 action 返回正常，PR 描述里贴结果；
- `ctx.invalidateQueries` 目前是 no-op，改动它时请说明多端同步方案。

## 贡献者

- [鈴木](https://github.com/plank-bbbl) — 作者
- [Muse](https://github.com/museonplank) — 贡献者
