# 任务中心

[English](README.en.md) · [使用说明](USAGE.zh-CN.md)

汇总 Markdown 待办，按日期和标签筛选，在原笔记中勾选完成。

## 开发预览

插件版本 0.1.0，面向配套的 NoteGen 0.42.0 开发版桌面主窗口，使用 SDK 0.1.15、协议 `^0.1.13`。完整功能依赖宿主能力 `note-query` / `note-patch`。

使用 `notes.list`、`notes.read`、`notes.open`、`notes.write`（可选）。插件在本地运行，不申请网络或凭据权限。使用范围和数据处理见[使用说明](USAGE.zh-CN.md)。

准备好配套 SDK 和工作区依赖后，在此目录运行 `pnpm dev`，从开发者模式导入目录。此版本尚未上架。
