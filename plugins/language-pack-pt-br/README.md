# 巴西葡萄牙语语言包

[English](README.en.md) · [中文使用说明](USAGE.zh-CN.md) · [English usage](USAGE.md)

为 NoteGen 添加 **Português (Brasil)** 界面。版本 `0.1.2` 适配桌面版 NoteGen `0.41.0`，最低要求 `0.40.0`。NoteGen 0.39.x 请继续使用兼容的历史版本。

## 安装与切换

安装并在当前工作空间启用插件后，打开「设置 → 通用设置 → 界面设置 → 语言」，选择 **Português (Brasil)**。简体中文和英语由 NoteGen 内置。

本插件仅提供声明式语言资源，无运行脚本、额外权限、网络请求或运行时依赖。它不读取或翻译笔记正文，也不改变 AI 的回复语言。

## 翻译范围与基线

`messages/pt-BR.json` 提供 6,055 项文案，公共消息位于 `common` 下。另有两项 Mermaid ER 代码模板继承宿主，合计覆盖 0.41.0 的 6,057 个字段。

相较 11 月 3 日的基线，新增 737 项，移除宿主已弃用的 20 项，更新涉及 57 项中英文源文变动。包括定时任务、对话归档与恢复、同步设置、Wiki 知识图谱、语音和新手引导。

沿用已有译文，使用本地 Argos 模型起稿，另行编写计数、任务操作和删除提示等文案。翻译工具不随包分发。源提交、文件哈希和审阅状态见 [translation-baseline.json](translation-baseline.json)。

- 新手引导通过 `{path}` 传入练习笔记路径。图片保存提示保留 `__PATH__`。图床提示中的文件名变量和 R2 地址示例按字面量显示。
- 保留 ICU 参数和分支。两项 Mermaid ER 示例中的 `o{` 不是 ICU 参数，直接使用宿主代码。
- 缺少的文案优先回退到英语，再回退到简体中文。其他插件的译文由各插件维护。

## 生命周期

切换工作空间时，语言包跟随该工作空间的启用状态。停用或卸载后，若没有其他提供者，界面暂用简体中文并保留语言偏好，再次启用后恢复。多个插件提供同一语言时，插件 ID 字典序靠前者优先。

## 开发导入

在插件仓库运行以下命令。

```bash
pnpm --filter @notegen/plugin-language-pack-pt-br build
pnpm --filter @notegen/plugin-language-pack-pt-br validate
pnpm --filter @notegen/plugin-language-pack-pt-br run plugin:pack
```

在 NoteGen 开启开发者模式，导入生成的 `.notegen/package`。市场登记仅包含元数据，打包、签名和发布需另行完成。

## 待验收

检查安装升级、语言切换、重启、工作空间切换、停用和卸载。确认练习笔记路径、图床示例、计数、归档恢复和永久删除提示显示正确，并进行母语审校。
