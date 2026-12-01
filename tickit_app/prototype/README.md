# Tickit Prototype

A clickable, phone-sized Tickit prototype. The splash is custom. Every other main screen is the original `code.html` layout, loaded exactly as designed, with real navigation added around it. Secondary flows (quick add, search, approvals, rules, settings, conflicts) are custom screens built in the same Warm Pill Productivity style.

## Open it

1. Open `tickit_app/prototype/index.html` in a browser.
2. Keep an internet connection on first load. The screens use Tailwind CDN, Google Fonts, Material Symbols, and sample images.
3. Use the left toolbar to jump to any screen, or click through the phone.

If the browser blocks local files, run a tiny server from this folder:

```powershell
# Option A: Python
python -m http.server 4173

# Option B: Node
npx serve .
```

Then open `http://localhost:4173`.

## What is in the prototype

There are 19 screens:

| Group | Screens |
| --- | --- |
| Custom splash | Splash |
| Original layouts | Sign In, Workspace Setup, Today, Timeline, Incoming Tray, Boards, Task Focus, Me |
| Added flows | Quick Add, Workspace Switcher, Notifications, Note Editor, Channels & Threads, Rules & Automations, Rule Setup, Settings & Privacy, Conflict Review, Search |

Important behavior:

- **Tray “Snooze” is now “Edit.”** It opens Task Focus instead of hiding the item.
- **Workspace switcher** is started from the workspace chip in any header, from Me, or from Settings.
- **Offline / conflict states** are in the toolbar. “Toggle offline / sync” shows the saved-on-device badge. “Show conflict badge” opens Conflict Review.
- **Search** opens from the search icon in any original header. Type to filter, choose a type chip, press Enter to open the first result, or press Esc to close.
- **Back button / hash navigation** works. Each main screen has a `#hash`, so you can link straight to `index.html#tray`.
- **Reduced motion** is respected. Animations switch off when the operating system asks for it.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Prototype shell, toolbar, custom splash, added screens, sheet overlays |
| `styles.css` | Prototype shell, splash, added screens, sheet styling, motion |
| `app.js` | Navigation, frame loading, click behavior inside frames, toasts, offline/conflict/search/chat/rule states |
| `frames-data.js` | Generated copy of the eight original pages, injected into the same-origin iframe |
| `build-frames.js` | Rebuilds `frames-data.js` from the original `code.html` files |
| `WORKFLOW.md` | Screen-by-screen workflow in simple language |
| `BACKEND_WIRING.md` | How to connect this UI to a separately built backend |

## How the original layouts are kept exact

Each original page is loaded into an iframe with `srcdoc`. Because the iframe is same-origin, the parent can attach click behavior without changing the original markup or CSS. `app.js` only adds behavior and corrects the active dock tab. The visual layout stays the source page's layout.

If you change any original `code.html` file, rebuild the embedded copies:

```powershell
cd tickit_app/prototype
node build-frames.js
```

## Prototype vs production

This iframe approach is a prototype technique. It is ideal for reviewing exact layouts and click flow. A production app should implement the same screens as real components and call the backend directly. `BACKEND_WIRING.md` describes that next layer.

## Related docs

- [Screen-by-screen workflow](WORKFLOW.md)
- [Backend wiring guide](BACKEND_WIRING.md)
