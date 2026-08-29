# AGENTS.md

Compact Chrome extension (MV3) implementing a subset of Vimium keyboard shortcuts.

## No toolchain

- No build step, no bundler, no transpile, no npm. Files ship as-is.
- No tests, no automated verification. **To verify a change:** reload the extension at `chrome://extensions` (Developer mode → Load unpacked → this dir), then exercise the shortcut on a real page.
- LSP `biome` may flag cosmetic style (template literals, redundant `use strict` in the IIFE). These are hints, not errors — don't "fix" them unless asked.

## Architecture split — get this right before editing

- **`content.js`** runs on every page (`<all_urls>`, `document_idle`). Owns the key buffer state machine, scroll, `/` search overlay, clipboard, and reload. It gates itself on the exclusion list at keydown time.
- **`background.js`** is the MV3 service worker. It handles the tab operations content scripts *cannot* perform: `chrome.tabs.duplicate/remove`, `chrome.sessions.restore`. Tab-level commands flow content → `chrome.runtime.sendMessage` → service worker. **When adding a tab-level command, add the handler in `background.js`, not `content.js`.**
- Service worker is stateless — MV3 may kill it between events. Do not add module-level mutable state in `background.js` expecting it to persist across messages.
- `popup.html` / `popup.js` is the exclusion editor shown on icon click. Prefills `*.currentdomain.com` from the active tab.

## Storage

- `chrome.storage.sync` only, single key: `exclusions` (array of glob strings, e.g. `*mail.google.com*`).
- `content.js` seeds `DEFAULT_EXCLUSIONS` (Gmail, Google Calendar/Docs/Sheets/Slides) on first run when the key is absent.
- 100KB total / 8KB per item ceiling — fine for patterns, would not hold large data.
- `content.js` listens to `chrome.storage.onChanged` and updates `isExcluded` live; no reload needed after a popup edit.
- Glob matching: `*` → `.*`, anchored regex. Built in `globMatch` in `content.js`.

## Search implementation

- Custom DOM highlight overlay, **not** `window.find()`. `performSearch` walks text nodes via `TreeWalker`, wraps each match in `<span class="viz-highlight">`, current match gets `.viz-highlight-current`.
- Re-walks the whole DOM on every keystroke. Fine on normal pages; lags on huge ones. If optimizing, do incremental — but only when it actually lags.
- `n` / `N` cycle matches with `behavior: 'instant'` scroll. Do not switch to smooth scroll (explicit user decision).

## Naming

- Internal DOM IDs/classes use the `viz-` prefix (`viz-search-box`, `viz-highlight`, `viz-status`). The extension was renamed from "Vimlike" — do not reintroduce that name.
- Manifest `name` is lowercase `viz`.

## Icons

- Generated via PIL from **Crete Round** (`https://github.com/google/fonts/raw/main/ofl/creteround/CreteRound-Regular.ttf`). The TTF is not in the repo — refetch it before regenerating.
- Glyph: lowercase `v`, font size `size * 1.35`, ink-bbox centered (not `anchor='mm'`, which centers font metrics and leaves the glyph off-center).

## Scroll

- All scrolling is `behavior: 'instant'`. User explicitly rejected smooth scrolling. Do not change.
