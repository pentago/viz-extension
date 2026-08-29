# viz

A minimal Chrome extension providing a subset of [Vimium](https://chromewebstore.google.com/detail/vimium/dbepggeogbaibhgnhhndojpepiihcmeb) keyboard shortcuts.

## Shortcuts

| Key | Action |
|---|---|
| `gg` | Scroll to top of page |
| `G` | Scroll to bottom of page |
| `yt` | Duplicate current tab |
| `x` | Close current tab |
| `X` | Restore last closed tab |
| `r` | Reload page |
| `yy` | Copy page URL to clipboard |
| `/` | Enter search mode (highlights matches as you type) |
| `Enter` | Confirm search, keep highlights, enter nav mode |
| `n` | Jump to next search match |
| `N` (Shift+n) | Jump to previous search match |
| `Esc` | Cancel search / clear highlights |

## Search

Press `/` to open the search box (bottom-left). Type to highlight all matches on the page — the current match is shown in orange, others in yellow, with a live match count. Press `Enter` to confirm and use `n` / `N` to cycle through matches. Press `Esc` to cancel and clear highlights.

## Exclusions

Click the extension icon to open the exclusion editor. The input is prefilled with `*.currentdomain.com` based on the active tab. Add or remove URL patterns using `*` as a wildcard (e.g. `*mail.google.com*`).

Sites with their own vim-like keybindings (Gmail, Google Calendar/Docs/Sheets/Slides) are excluded by default on first run.

## Sync

Exclusion settings are stored in `chrome.storage.sync` and sync automatically across Chrome instances signed into the same Google account. No backend, no account setup.

## Install

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right)
3. Click **Load unpacked** and select this directory
4. (Optional) Pin the icon for quick access to the exclusion editor

## Notes

- Shortcuts are ignored while typing in input fields, textareas, or contenteditable elements.
- Scroll is instant (no smooth scrolling).
- MV3 manifest, minimal permissions: `storage`, `tabs`, `sessions`, `clipboardWrite`.
