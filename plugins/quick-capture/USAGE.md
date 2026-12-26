# Quick Capture

Grant read and write access to your inbox and daily folders. Defaults are `Notes/Inbox.md` and `Daily/{{year}}/{{month}}/{{date}}.md`. Match the path and time zone manually if Daily Notes uses custom settings. A new daily note starts with a date heading.

1. Run **Quick capture** or select text and choose **Capture selection**. The latter requires optional editor read access.
2. Typed captures support `{{date}}` and `{{time}}`. Selection captures preserve literal text. Choose the inbox, today’s note or a Markdown path. Optionally add a task.
3. Enter a heading to append at the end of that section. A missing heading becomes a level-two heading. Duplicate headings stop the operation. Leave it blank to append at the end of the file.
4. Click the eye icon to preview the path, location and expanded content. Check the confirmation box and click the save icon. The back arrow returns to editing. Close with × to cancel. Close open target editors and preview again after changes. Missing files are created without overwriting existing files.

Input is limited to 10,000 characters. Targets support 500,000 characters and 30,000 lines. Check the destination before retrying an interrupted save.
