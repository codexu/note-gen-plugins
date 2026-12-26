# Memory Relay

## Start locally

1. Enable the plugin and allow reading a confirmed message and providing references. Leave **NoteGen local vectors** selected. Website access and credentials are optional.
2. Choose **Save to Memory Relay** on a completed message and confirm its text. Try “Project 1392 ships on Friday.” Saving that message again updates its local copy.
3. Type `/` in a new chat. Choose **Plugin references → Memory Relay**, search for “1392”, preview the excerpts and attach the ones you want. Sending your message shares the attached excerpts with the chat model.

Search uses exact text and similar words or character fragments. Try a name, phrase or number from the original. Each workspace can hold up to 1,000 entries and 32 MiB. Text and vectors are stored in NoteGen’s local database without separate encryption. Deleting the chat leaves the copy intact. Run **Memory Relay · Clear local memories** and confirm to erase only this workspace’s local memories. Original chats, notes, existing backups and remote data remain intact.

## Connect a service

1. Choose a destination in **Settings → Memory Relay → Memory storage**. If upgrading and keeping your previous endpoint, choose **Custom service**.
2. Open Memory Relay permissions under **Settings → Plugins → Installed**. Allow credentials and network access for the selected HTTPS origin only. Omit paths and keys.
   - Mem0 uses `https://api.mem0.ai`.
   - Supermemory uses `https://api.supermemory.ai`.
   - For a custom service, set the same public HTTPS origin in **Custom service origin**. See the [service contract](README.en.md).
3. In Memory Relay settings, configure the service credential or run **Memory Relay · Configure key**. Verify the origin and alias `memory`. Paste the raw API key only into the host credential dialog. Omit the Token or Bearer prefix.
4. A blank cloud scope gives each workspace a random scope for Mem0 or Supermemory. To share within a cloud project, set the same scope on each device before saving. Use 1–100 letters, digits, underscores or hyphens. People with access to that scope can retrieve the same data.
5. Save and search as above. Check the destination before confirming. The service receives confirmed text, scope or document identifiers and submitted queries. Switching destinations or scopes leaves existing data in place.

Indexing may take time. Repeating a save may create another Mem0 entry or append to a Supermemory document. Search before retrying a timeout. Check the credential and grants after 401 or 403. Wait before retrying 429. Manage remote records at the service. Removing keys, revoking access, clearing local memories and uninstalling the plugin leave remote data intact.
