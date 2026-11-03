# Arabic Language Pack

[简体中文](README.md) · [Usage](USAGE.md) · [中文使用说明](USAGE.zh-CN.md)

Adds **العربية** to NoteGen. Initial version `0.1.0` is planned for release alongside NoteGen `0.40.0` and has not been published.

## Install and switch

Install and enable the plugin in the current workspace. Open Settings → General Settings → Interface Settings → Language and choose **العربية**. The declared minimum is NoteGen `0.39.1`; the new interface messages serve `0.40.0`. Desktop compatibility acceptance remains pending.

Desktop only. This independent declarative resource pack has no executable scripts, extra permissions, network requests or runtime dependencies. It does not read or translate note content or control AI response languages. Mobile fields are retained without implying mobile installation support.

This Arabic resource pack provides translations only. It does not enable host-wide RTL layout, which requires a separate host change.

## Translation coverage

Includes settings, records, AI chat, editor, synchronization, canvases, plugin management, LLM Wiki, folder activity status and common messages. The host baseline has 5,340 fields: 5,338 supplied messages and two inherited Mermaid ER code templates. Five empty fields match the source.

Drafted with a local translation model, with authored plural messages, metadata and revisions to key terms. Models and authoring tools are not shipped. Field coverage and English-residue checks do not establish native-language quality; native review and desktop UI acceptance remain pending. See [translation-baseline.json](translation-baseline.json) for sources, model provenance and check status.

## Maintenance

- Preserve ICU argument names, plural syntax, technical identifiers and the `__PATH__` image-save marker.
- Preserve executable Mermaid code. Two ER examples inherit host values for older ICU validator compatibility.
- Missing messages follow host fallback rules. Other plugins maintain their own translations.
- If no other provider remains after disabling or uninstalling, the host temporarily uses its default language while retaining the preference for re-enablement. Enabled plugins are scoped to the workspace.

## Developer import

These commands have not been run and are provided for a later approved build and packaging stage:

```bash
pnpm --filter @notegen/plugin-language-pack-ar build
pnpm --filter @notegen/plugin-language-pack-ar validate
pnpm --filter @notegen/plugin-language-pack-ar run plugin:pack
```

Enable Developer Mode in NoteGen and import the generated `.notegen/package`. Source directories and marketplace registration do not constitute packaging, signing or publication.

## Pending acceptance

Inspect settings, Wiki, folder status and Agent navigation in the target language. Check long text, counts, interpolation, image paths and Mermaid samples. Verify restart, workspace switching, disable/uninstall fallback and accurate data effects in deletion and overwrite notices.
