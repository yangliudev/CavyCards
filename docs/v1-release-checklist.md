# Cavy Cards: v1 release checklist

From the v1 readiness review on 2026-12-07, kept to work through before launch. Ticked items are done; the date says when. The game design and what's built are in [game-design-brief.md](game-design-brief.md).

## The verdict (2026-12-07)

The game itself is complete for v1: everything in the brief's v1 scope is built, the systems fit together, and the game logic is well tested. What was missing was mostly release packaging and Google Play requirements, plus a few things players would notice. The review was made from the code, the config and the docs, and by running the checks. Nobody played it on a phone for it.

**What's strong:**
- Every system feeds the collection: packs, breeding, combining, evolving and the herd all lead back to the binder. Removing the Cavy Show was the right call.
- It avoids the genre's known complaints: odds are shown, bad luck is capped by guarantees, spare copies have uses, and no randomness is for sale, so loot-box rules don't apply.
- The engineering is solid: pure game logic with tests, idle sums worked out from timestamps, and versioned save upgrades tested through zustand.
- Content length is right: the set simulation has an engaged player finishing in about 24 days.

## Must fix before submitting

- [x] **Expo template branding** (2026-12-07). The launcher icon, adaptive icon (foreground, background, monochrome for themed icons), splash and notification icon are drawn from the game's own art: Cookie in front of a gold card. `npm run make-art` redraws them (`scripts/art/`). The app name is "Cavy Cards".
- [x] **Test tools hidden in store builds** (2026-12-07). They show only in development and in `preview` builds, which set `EXPO_PUBLIC_TEST_TOOLS` (eas.json). Note: an EAS Update to the preview channel only has them if that environment sets the variable too. Since then the game cheats (packs, coins, skipping time) have moved to a hidden menu in Settings, in every build: seven taps on the version line.
- [x] **Template leftovers removed** (2026-12-07). The Explore screen, the themed components, the web and iOS template files, the template images and the reset-project script are gone; with them went the only typecheck and lint errors. `userInterfaceStyle` is `light`, so system dialogs match the cream screens on dark-mode phones.
- [x] **EAS build profiles** (2026-12-07). `production` builds an app bundle with the version code raised by EAS (`appVersionSource: remote`, `autoIncrement`), on the `production` update channel. `preview` builds an APK for testers, on the `preview` channel.
- [x] **expo-updates in the first build** (2026-12-07), so later sets can ship as updates. The runtime version uses the `fingerprint` policy: an update only reaches builds with the same native code. See the data note under Play Console below.
- [ ] **Play Console paperwork:**
  - [ ] Host [privacy-policy.md](privacy-policy.md) as a web page (GitHub Pages works) and put its URL in the store listing. The same text is in the app under Settings › Privacy policy; change both together.
  - [ ] Data safety form. Without expo-updates the answer would be "no data collected". With it, each update check sends a random per-install ID (the `EAS-Client-ID` header, made by `expo-eas-client`) and, like any request, the IP address, to Expo's servers. That most likely means declaring "Device or other IDs", collected for app functionality and not shared. Check Google's current definitions. If you'd rather say nothing is collected, remove expo-updates and ship new sets as store releases.
  - [ ] Content rating questionnaire (IARC).
  - [ ] Target audience including children, which brings the Families policy review. Check the current policy.
  - [ ] Store listing: the 512 × 512 icon is at `docs/store/icon-512.png`. Still needed: a 1024 × 500 feature graphic, phone screenshots, short and full descriptions, and a contact email (the in-app policy points to the one on the Play page).
  - [ ] If the developer account is a personal one created after November 2023: a closed test with at least 12 testers for 14 days before production. Check the current rule. Start this early: it's the longest wait.
- [ ] **Check the permissions** in the first production build (Play Console lists them). Microphone and old storage permissions are blocked in app.json; notifications add `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED` (to restore reminders after a restart).

## Worth adding before launch: all built (2026-12-07)

- [x] **First-run guide.** One short tip at a time, where it's useful: a welcome, a nudge to meet the herd, how the herd earns, daily goals, decorating, evolving and the binder (`src/features/guide/`). "Got it" dismisses a tip for good; Settings › Show tips again brings them back. The herd's status line already coaches feeding, petting and popcorn. The Breed tab already explains itself, so it has no tip.
- [x] **Reminders.** Local notifications when a free pack is ready (or the free packs fill up) and when the herd's coins are full, never between 8 pm and 9 am (`src/game/reminders.ts`, tested; `src/features/reminders/`). Off until the player says yes: the Packs tab asks once, after the free packs run out, and Settings has a switch. Nothing leaves the phone.
- [x] ~~**Sound.**~~ Built, then taken out (2026-12-07): not needed for v1. Haptics carry the feel.
- [x] **Settings and About.** A gear on the Packs tab opens it: vibration and reminders switches, Show tips again, Pack odds, the privacy policy, the version, and Start over (asked twice). Seven taps on the version show a hidden cheat menu.
- [x] **Crash and save safety.** A crash shows a "Try again" screen instead of a blank one. Before a save is upgraded, or if it can't be read, the raw save is copied aside (`src/game/save-backup.ts`, tested), and Start over keeps the old save aside too. Nothing restores them yet; a later update could.

## Test before release

- [ ] **Speed on a cheap phone, in a release build** (`npx eas-cli@latest build -p android --profile preview`). The only speed test was on a Pixel 6a in development mode, before the pen became one canvas redrawn every frame.
- [ ] **The largest system font size.** Nothing caps text scaling, so pills and card text could overflow.
- [ ] **The new pieces on a phone:**
  - [ ] the icon on the launcher, including themed (monochrome) icons on Android 13+;
  - [ ] the splash screen;
  - [ ] the first-run tips on a fresh install, in order;
  - [ ] a reminder arriving with the app closed, including on a phone with aggressive battery saving;
  - [ ] the lucky pack banner, now in the bottom bar while revealing and in the headline at the end.
- [ ] **The numbers, with real players.** All odds, prices and earnings are placeholders until play-testing. The closed test can double as this, ideally with a kid or two playing.

## Can wait

- Moving the phone's clock forward gives free packs. It only matters once trading arrives in version 2.
- What players do after finishing the set: set 2. Aim to have it about a month after launch.
- Restoring a backed-up save from inside the game.

## Decisions to make

- **A third card type (food, say)?** Asked 2026-12-07. Claude's recommendation: not for v1. The answer is in the conversation of that day; it's summarized here:
  - Saves keep cards by id with a count, so a new type of card added later is just new ids: no save is wiped. Version upgrades already handle bigger changes (seven so far, each tested), and saves are now backed up before upgrading.
  - What can't change after release: card ids (never rename or reuse one) and what an existing card is. Turning existing item cards into food cards would need an upgrade step, which is still possible.
  - A food card would be used up when fed, which clashes with two decisions: veggies are free forever (section 2 of the brief), and cards are for collecting. Food items like Carrots and Peaflakes already exist as pen items that count as the "food" basic.
  - Future sets: card ids share one namespace across sets, so set 2's ids must not repeat set 1's names (prefix them, for example).
- **expo-updates or "no data collected"?** See the Data safety item above.
