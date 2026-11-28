# Russian Language Pack

[简体中文](README.md) · [Usage](USAGE.md) · [中文使用说明](USAGE.zh-CN.md)

Adds **Русский** to NoteGen. Version `0.1.2` supplies declarative language resources without executable scripts, permissions, network requests or runtime dependencies.

## Install and switch

Install and enable the pack in the current workspace, then open Settings → General Settings → Interface Settings → Language and choose **Русский**. NoteGen 0.40.0 includes Simplified Chinese and English by default.

This version requires NoteGen `0.40.0` or later on desktop and uses language resource protocol `0.1.2`. For NoteGen 0.39.x, use an existing compatible version of the pack.

## Coverage and maintenance

`messages/ru.json` covers **5,340 fields: 5,338 supplied messages and two ER code templates inherited from the host** from the translation baseline, including `common`. It covers settings, records, tags, AI chat, the editor, files, sync, canvases, plugin management and windows. See [translation-baseline.json](translation-baseline.json) for the source commit, hashes and review status.

Existing translations retained; new plain messages drafted locally with Argos en-ru 1.9, with authored parameter messages and revisions to terminology and critical data-operation notices. The previous baseline passed field coverage, ICU argument checks, host registration and fallback logic, plugin build/pack and the host production build on 2026-11-01. The 2026-11-03 update adds 172 UI messages and revises six existing messages.

- Preserve ICU argument names and compatible plural structures.
- Mermaid templates retain executable syntax. `settings.editor.mermaid.templates.er` and `editor.mermaid.templates.er` are omitted and inherited from the host so older ICU validators do not interpret literal `o{` as an argument. These two code examples are not untranslated UI messages.
- Keep the runtime `__PATH__` replacement marker in image-save messages.
- Missing fields follow host fallback rules; hosts after the migration prefer built-in English, then Simplified Chinese. Other plugins maintain their own translations.
- This pack does not read or translate notes or change AI response languages. Authoring tools and translation models are not shipped.

## Lifecycle

After disabling or uninstalling the pack, a built-in language or another provider remains usable. Otherwise its language option disappears and the interface temporarily uses the default Simplified Chinese while preserving the saved preference. Re-enabling restores it. Restarting and switching workspaces follow the current workspace’s enabled plugins. For overlapping translations, the lexically earlier plugin ID wins.

## Developer import

Run the following commands in the plugin repository.

```bash
pnpm --filter @notegen/plugin-language-pack-ru build
pnpm --filter @notegen/plugin-language-pack-ru validate
pnpm --filter @notegen/plugin-language-pack-ru run plugin:pack
```

Enable Developer Mode in NoteGen and import the generated `.notegen/package`. The source directory is not a published installable package. Marketplace registration prepares metadata only; packaging, signing and publishing remain separate.

## Pending acceptance

Check installation, activation, selection, restart, workspace switching, disable and uninstall behavior; inspect long text, interpolation, counts, Mermaid samples, image paths and missing-field fallback. Review destructive-operation notices for accurate data effects. Complete native review and host compatibility confirmation before release.

## Companion update for NoteGen 0.40.0 (unreleased)

Planned version `0.1.2` adds 172 UI translations and revises six RAG messages, covering LLM Wiki, folder knowledge management and activity status, and Agent change navigation. The pack supplies 5,338 messages and inherits two Mermaid ER code templates from the host. The onboarding Agent prompt now uses `{path}` to name the practice note. It asks the Agent to edit only that note, keep the original, and add the corresponding Chinese or English translation after each paragraph.

The local SDK build, unsigned packaging and full archive validation passed. The NoteGen 0.40.0 language validator accepted registration and unregistration of the full catalog and resolved the practice note path. The CLI rejected the new pack for NoteGen 0.39.0, 0.39.1 and 0.39.2. The signed historical pack passed the 0.39.2 compatibility checks. Manual desktop acceptance, signed upgrade verification and native-language review are pending.
