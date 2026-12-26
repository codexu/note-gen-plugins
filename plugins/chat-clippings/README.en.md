# Chat Clippings

[简体中文](README.md) · [Usage](USAGE.md)

Save individual messages and search them in the left sidebar. Only `chat.message.read` is required. Each save consumes one host-issued token. The plugin has no access to adjacent messages, attachments or hidden reasoning and leaves the draft untouched.

## Development preview

Version 0.1.0 targets the desktop main window. The manifest requires NoteGen 0.42.0 or newer **and** protocol ^0.1.13. Use the paired SDK 0.1.15 candidate and a host with the new protocol.

With the workspace dependencies and SDK ready, run `pnpm dev` in this directory and import the directory in Developer Mode. This preview has no production market entry.
