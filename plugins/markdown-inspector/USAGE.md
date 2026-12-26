# Markdown Inspector

Open a Markdown note in source mode in the main window. Choose **Inspect Markdown** from the editor toolbar, context menu or command palette. Results appear in the **Lint** tab. Inspection requires editor read access. Locating issues and applying fixes require optional editor write access.

- Click a finding to select its line. Review heading jumps and unclosed YAML or fences manually.
- Click the eye icon to preview repeated blank lines, missing heading spacing, mixed consecutive bullet styles, trailing whitespace and missing final newlines. Spaces appear as · and newlines as ↵.
- Review every preview page before clicking the checkmark to apply the fixes. A batch contains up to 100 fixes and can be undone in the source editor. Inspect again if the document changed after preview.

The inspector preserves two-space hard breaks and skips YAML, fenced and indented code and blockquote lines. Limits are 500,000 characters, 30,000 lines and 500 issues. Rules are built in. External rule files are unsupported.
