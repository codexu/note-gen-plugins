# Note Views

Run **Open Note Views** from the plugin command palette to open the **Views** tab. Allow listing, reading and opening notes in one folder. Save this example as Reading/Example.md in that folder.

~~~md
---
status: reading
author: Yu Hua
rating: 5
tags: [books]
---
# To Live
~~~

1. Expand **Filters and columns**. Enter Reading as the subfolder, books as the tag, status as the field and reading as the value. Apply.
2. Use `status, author, rating` as the columns. Property sorting uses the field or the first column. Leave the value blank to sort without filtering.
3. Name and save up to 12 views per workspace. Replacing an existing view requires confirmation. Deleting a view leaves the notes intact.
4. Click a note name to open it. Each page shows 25 results. Click the plus icon to include another group of files. Sorting and filters cover loaded data. Saving a note refreshes the initial group.

Supports scalar YAML fields, simple lists, inline tags and up to six custom columns. Only filter settings persist. Tables are read-only.
