# Project Glossary

[简体中文](README.md) · [Usage](USAGE.md)

Type `/` in chat and select **Project Glossary** under **Plugin references** to search saved Markdown. Definitions at the start of a line rank above incidental mentions. Each result includes its relative path and line number.

Requires `chat.context.provide`, `notes.list` and `notes.read`. The lookup uses local keyword search. The current model receives only the references selected at send time.

## Development preview

Version 0.1.0 targets the desktop main window. The manifest requires NoteGen 0.42.0 or newer **and** protocol ^0.1.13. Use the paired SDK 0.1.15 candidate and a host with the new protocol.

With the workspace dependencies and SDK ready, run `pnpm dev` in this directory and import the directory in Developer Mode. This preview has no production market entry.
