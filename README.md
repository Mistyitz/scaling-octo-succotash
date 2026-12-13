# JUSTICE+ rebuild

Two files replace the old ones:

| File | Replaces | What it is |
|---|---|---|
| `index.html` | `index.html` in the repo | The whole site shell: sidebar, home page, account/settings sheet, moderation, sign-in. One file, no Tailwind CDN. |
| `viewer.html` | the "GitHub HTML Viewer" page | Loads `index.html` from GitHub with a loading screen and a Try again button. |
| `Pages/ModBoard.html` | same path | Adds the Roles buttons (Admin, Developer) to each user card. |
| `Pages/Settings.html` | same path | Adds the Sidebar Position picker. |
| `Pages/account.html` | same path | Owner list; stops wiping admin/dev roles at every sign-in. |
| `Pages/chat.html` | same path | Owner list. |
| `Pages/justice-auth.js` | same path | Owner list; counts admins made in ModBoard. |
| `firestore-roles.rules` | — | Rules to merge in the Firebase console so the roles can't be faked. |

## Roles

- **Owners:** `bcarter9@students.wcpss.net` and `pointberry8@gmail.com`. Always admins, can't be changed in ModBoard, and the only people who can make or remove admins.
- **Admins** (made by an owner in ModBoard): can ban, lock apps, and make or remove developers for people who aren't admins.
- **Developers:** the three in the dev list, plus anyone given Developer in ModBoard.

## Every entry

Sidebar and pages (all still loaded from the repo, same paths as before):

| Key | Name | File | Who sees it |
|---|---|---|---|
| 1 `home` | Home | built in | everyone |
| 2 `play` | Play | `Pages/game` | signed in |
| 3 `apps` | Apps | `Pages/apps.html` | signed in |
| 4 `chat` | Chat | `Pages/chat.html` | signed in |
| 5 `listen` | Listen | `Pages/SongSparrow.html` | signed in |
| 6 `watch` | Watch | `Pages/Watch.html` | signed in |
| 7 `browse` | Browse | `Pages/Browser.html` | signed in |
| `modboard` | ModBoard | `Pages/ModBoard.html` | admins |
| `devboard` | Developer Dashboard | `Pages/developer/Dashboard.html` | developers |
| `account` | Account (sheet) | `Pages/account.html` | everyone |
| `settings` | Settings (sheet) | `Pages/Settings.html` | everyone |
| custom apps | from the moderation document | `customApps[]` in Firestore | per app `visibility` |

## What changed

- **Looks:** labelled tooltips, a home page with a tile for every app, a "signed in as" chip, lock dots on apps an admin turned off, stacked toasts, a bottom bar on phones.
- **Easier to use:** number keys 1–9 jump between apps, Esc closes sheets, the address bar remembers the page (`#chat`), so refresh keeps your place.
- **Faster:** no Tailwind CDN (it rebuilds CSS in the browser on every load); custom apps load only when opened; moderation uses the live listener and only falls back to polling if that fails (the old one polled every 10 s on top, and stacked a new timer on every sign-in).
- **Safer:**
  - Messages are only accepted from the site's own frames. Before, any page could post `JUSTICE_AUTH_SIGNED_IN` and change who the site thought was signed in.
  - Custom-app icons are cleaned before use, and error text is escaped (both were inserted as raw HTML).
  - Click handlers are no longer added again on every re-render.
- **Removed:** the right-click / F12 / Ctrl+U blocking (it doesn't stop anyone and gets in the way), and the about:blank game launcher. `openIntentionalGameTab` still exists and opens a normal tab.

## Kept the same, so the other pages keep working

Firebase project and Firestore paths, the `localStorage` keys, `window.JusticeAuth`, `window.reloadGitHubSection`, and the `JUSTICE_*` message names.

## New in this round

- Clock and date in the top-right corner of the home screen.
- Sidebar can sit left, right, top or bottom (Settings → Sidebar Position). On phones it is always a top or bottom bar.
- Browse still blocks pop-ups: that is done inside `Pages/Browser.html`, which was not changed.

## Worth knowing

- The admin and developer email lists only change what the sidebar shows. Anyone can edit the page in their browser, so Firestore security rules must be what actually protects ModBoard data, bans and custom apps.
- Every page now uses the same two owners. `b633003649@gmail.com` is no longer an admin anywhere; an owner can make that account an admin in ModBoard if needed.
- The role buttons only work safely once `firestore-roles.rules` is merged into your Firestore rules. Until then, anyone who knows how could edit their own profile to say they are an admin.
