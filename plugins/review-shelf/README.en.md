# Review Shelf

[简体中文](README.md) · [Usage](USAGE.md)

Choose Markdown notes from the left sidebar. Use the checkmark to record a review and see today’s progress and the next due date. Reviews use the local calendar and recur after 1, 3, 7 and then 14 days. Progress follows a stable note identity on this device.

Requires folder-scoped `notes.list` and `notes.open` plus `tasks.schedule`. Only list metadata is read. Scheduling is opt-in and runs while the app is open in this workspace. Progress and pagination cursors stay in workspace storage.

## Development preview

Version 0.1.0 targets the desktop main window. The manifest requires NoteGen 0.42.0 or newer **and** protocol ^0.1.13. Use the paired SDK 0.1.15 candidate and a host with the new protocol.

With the workspace dependencies and SDK ready, run `pnpm dev` in this directory and import the directory in Developer Mode. This preview has no production market entry.
