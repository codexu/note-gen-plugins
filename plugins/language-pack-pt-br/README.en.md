# Brazilian Portuguese Language Pack

[简体中文](README.md) · [Usage](USAGE.md) · [中文使用说明](USAGE.zh-CN.md)

Adds **Português (Brasil)** to NoteGen. Version `0.1.2` targets NoteGen `0.41.0` on desktop and requires `0.40.0` or later. Use a compatible historical release for NoteGen 0.39.x.

## Install and switch

Install and enable the pack in the current workspace. Open Settings → General Settings → Interface Settings → Language and choose **Português (Brasil)**. NoteGen includes Simplified Chinese and English.

This declarative language pack has no scripts, extra permissions, network requests or runtime dependencies. It does not read or translate notes or change the AI response language.

## Coverage and maintenance

`messages/pt-BR.json` supplies 6,055 messages, including shared messages under `common`. The host supplies two Mermaid ER code templates, bringing the total to 6,057 fields for NoteGen 0.41.0.

Since the November 3 baseline, the host added 737 fields, changed 57 Chinese or English source messages and removed 20 fields. This update covers scheduled tasks, chat archiving and recovery, sync setup, Wiki knowledge graphs, speech and onboarding.

This update combines existing translations, local Argos drafts and separately written messages for counts, task actions and deletion warnings. Authoring tools are excluded from the package. See [translation-baseline.json](translation-baseline.json) for the source commit, file hashes and review status.

- The onboarding prompt uses `{path}` for the practice note. Image saving uses the literal `__PATH__` marker. Image hosting examples display filename tokens and R2 addresses literally.
- Preserve ICU arguments and branches. Both Mermaid ER examples inherit host code because `o{` is literal syntax in the diagram.
- Missing messages fall back to English and then Simplified Chinese. Other plugins maintain their own translations.

## Lifecycle

Activation follows the current workspace. If no provider remains after disabling or uninstalling the pack, NoteGen temporarily uses Simplified Chinese and retains the language preference for reactivation. For overlapping translations, the lexically earlier plugin ID wins.

## Developer import

Run these commands in the plugin repository.

```bash
pnpm --filter @notegen/plugin-language-pack-pt-br build
pnpm --filter @notegen/plugin-language-pack-pt-br validate
pnpm --filter @notegen/plugin-language-pack-pt-br run plugin:pack
```

Enable Developer Mode in NoteGen and import the generated `.notegen/package`. Marketplace registration supplies metadata only. Packaging, signing and publishing are separate steps.

## Pending acceptance

Check installation, upgrades, language selection, restart, workspace switching, disabling and removal. Review practice note paths, image hosting examples, counts, archive recovery and permanent deletion warnings. Native review is pending.
