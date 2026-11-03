# 印度尼西亚语语言包

[English](README.en.md) · [中文使用说明](USAGE.zh-CN.md) · [English usage](USAGE.md)

为 NoteGen 添加 **Bahasa Indonesia** 界面。初始版本 `0.1.0`，计划随 NoteGen `0.40.0` 一起发布，目前尚未发布。

## 安装与切换

在当前工作空间安装并启用插件，打开「设置 → 通用设置 → 界面设置 → 语言」，选择 **Bahasa Indonesia**。最低声明支持 NoteGen `0.39.1`，本轮新增界面文案供 `0.40.0` 使用。兼容性尚待桌面验收。

仅支持桌面端。此插件是独立的声明式语言资源：无运行脚本、额外权限、网络请求或运行时依赖，不读取或翻译笔记正文，不改变 AI 模型输出语言。文件中保留移动端消息，不代表移动端可以安装本插件。

## 翻译范围

包含设置、记录、AI 对话、编辑器、同步、画布、插件管理、LLM Wiki、文件夹活动状态与公共消息。宿主基线共 5,340 个字段，包内提供 5,338 项；两项 Mermaid ER 代码模板继承宿主。5 个空字段与源文一致。

使用本地翻译模型起稿，并人工编写复数提示、插件介绍及修订关键用语。翻译模型和起稿工具不随插件分发。字段覆盖与英文残留检查不等同于母语质量审校；母语审校和桌面界面验收仍待完成。基线、模型来源和检查状态见 [translation-baseline.json](translation-baseline.json)。

## 维护约定

- 保留 ICU 参数名、复数语法、技术标识及图片保存路径的 `__PATH__` 标记。
- Mermaid 示例保留可执行代码；两条 ER 示例继承宿主，以兼容旧版 ICU 校验。
- 缺项遵循宿主语言回退；其他插件自己的译文由对应插件维护。
- 停用或卸载后，若没有其他语言提供者，界面暂用默认语言并保留原语言偏好；再次启用后恢复。插件启用状态按工作空间保存。

## 开发导入

以下命令尚未运行，仅供后续获批的构建与打包使用：

```bash
pnpm --filter @notegen/plugin-language-pack-id build
pnpm --filter @notegen/plugin-language-pack-id validate
pnpm --filter @notegen/plugin-language-pack-id run plugin:pack
```

在 NoteGen 开启开发者模式，导入生成的 `.notegen/package`。源码目录和市场登记不代表完成打包、签名或发布。

## 待验收

切换到目标语言后查看设置、Wiki、文件夹状态和 Agent 导航；检查长文案、计数、参数替换、图片路径与 Mermaid 示例。另需检查重启、工作空间切换、停用和卸载后的语言恢复行为，以及删除、覆盖等提示的数据影响是否准确。
