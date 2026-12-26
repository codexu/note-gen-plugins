# Memory Relay

[简体中文](README.md) · [Usage](USAGE.md)

Save a selected chat message. Later, type `/` in chat and choose **Plugin references → Memory Relay** to search, preview and attach excerpts. The default NoteGen local store works offline without a key.

| Storage | Save and search | Scope |
| --- | --- | --- |
| NoteGen local vectors | Offline 2,048-dimensional word and character features. Literal matches first, then cosine similarity. | Private plugin and workspace data outside the note index |
| [Mem0](https://docs.mem0.ai/openapi.json) | v3 message storage with inference off and search filtered by user | `user_id` |
| [Supermemory](https://supermemory.ai/docs) | Document ingestion and chunk retrieval. Repeated saves can append to a document. | `namespace` |
| Custom service | Existing PUT and search contract | Account isolation enforced by the service |

Local mode requires `chat.message.read` and `chat.context.provide`. Cloud modes additionally need the optional `credentials.use` and `network.fetch` grants. Each operation uses one selected destination. There is no migration, background sync, fallback or history scan. Custom and Supermemory destinations share a limit of 1,000 remote ID mappings per workspace.

## Custom service contract

- `PUT /memories/{opaqueId}` accepts `{"text":"Example"}`. Upsert by account and 32-digit hexadecimal ID. Return 200, 201, 202 or 204.
- `POST /search` accepts `{"query":"Example","limit":10}`. Return 200 with an array such as `[{"id":"a","title":"Example","source":"Project notes","text":"A memory"}]`. Use unique IDs, titles up to 180 characters and sources up to 300. Excerpts are clipped to 6,000 characters. Respect the count and the 128,000-character response limit.
- NoteGen adds Bearer authorization. Verify account access independently of document IDs and never echo credentials.

## Development

Version 0.2.0 targets the desktop main window with the SDK 0.1.15 candidate and protocol `^0.1.13`. The manifest minimum is 0.42.0. Local mode needs `workspace-vectors` and Mem0 needs `credential-token`. With the matching SDK and workspace dependencies installed, run `pnpm dev` here and import this directory in Developer Mode. This version is unpublished.
