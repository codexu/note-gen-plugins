# Using the Brazilian Portuguese Language Pack

1. Install and enable the pack in the current workspace.
2. Open Settings → General Settings → Interface Settings → Language.
3. Choose **Português (Brasil)**. NoteGen refreshes the interface messages.

Simplified Chinese and English are built in. Hosts after the migration use packs for other languages; older hosts retain their built-in languages. Desktop only; no extra permissions are required. This pack does not read or translate note content.

Select another language to switch away. Disabling or uninstalling retains any built-in language or other provider; otherwise it temporarily restores Simplified Chinese while saving your language preference for re-enablement.

If the language is missing, check activation in the current workspace. This version requires NoteGen 0.40.0 or later on desktop. For NoteGen 0.39.x, use an existing compatible version of the pack. See the [README](README.en.md) for details. Source preparation is not packaging, signing or publication.

The translation baseline has 5,340 fields. The pack supplies 5,338 messages and inherits two ER code templates. Future missing fields follow host fallback rules. Code, paths and product names may remain literal. Other plugins maintain their own translations. The 2026-11-03 update adds Wiki, folder activity and Agent change navigation translations and revises RAG wording. Automated checks and builds have not been run for this revision; desktop UI acceptance and native review remain pending.

In version `0.1.1`, the onboarding Agent example names the practice note. This version has yet to be published.
