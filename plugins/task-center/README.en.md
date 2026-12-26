# Task Center

[简体中文](README.md) · [Usage](USAGE.md)

Review Markdown tasks by date and tag and update the original checkbox.

## Development preview

Version 0.1.0 targets the main window of the matching NoteGen 0.42.0 development build, SDK 0.1.15 and protocol `^0.1.13`. Required host features for full functionality include `note-query` / `note-patch`.

The plugin requests `notes.list`, `notes.read`, `notes.open`, `notes.write` (optional). It runs locally without network or credential access. See [Usage](USAGE.md) for limits and data handling.

Prepare the matching SDK and workspace dependencies, run `pnpm dev` in this directory, then import the folder in Developer Mode. This version has not been published.
