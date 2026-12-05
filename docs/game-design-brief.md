# Cavy Cards — Game Design Brief

Handoff notes from the planning session on 2026-12-03/04. Covers what was decided, what was only proposed, what the research found, and what to do first.

**Status:**
- The pack-opening renderer test (section 6) is done. The user tried it on a Pixel 6a and decided to stay with React Native and Skia (2026-12-04).
- The v1 game logic (pack draw, lucky packs, guarantees, odds, the free-pack timer, treats and the herd, daily goals, the Cavy Show, collection, breeding, saving) is built and tested, with placeholder numbers (section 4). The pack screen, the Herd tab, the Show tab, the goals screen, the collection binder, the odds screen and the Breed tab use it. Still to do for v1: the real set of about 60 cards.
- Free packs come from a timer again, and herd treats buy extra packs on top (decided 2026-12-04, after earned-only packs). Full art is a fifth rarity above holo (decided 2026-12-04). Section 4 has both.
- To make the game more fun, the user picked four additions, all built (2026-12-04): daily goals, a hands-on herd, a juicier pack opening and a light Cavy Show (section 4).
- Art: the user is happy with the current art for now and may revisit it later (2026-12-04). The temporary style board was removed. [set-1-draft.md](set-1-draft.md) drafts the first set.

---

## 1. Concept

A collectible card game for Google Play (iOS possibly later) where every card is a guinea pig. Players get free packs on a timer, earn extra ones by caring for the guinea pigs they've collected, fill a collection binder, and chase rare cards. The art is simple and minimalist. The tone is cozy, with no combat.

The loop is inspired by the genre that Pokémon TCG Pocket popularized: daily packs, rarity tiers and an exciting pack-opening moment. **Use the genre's mechanics, but not that game's specific features, currency names, UI layout or card styles, and keep "Pokémon" out of all marketing.**

## 2. Decisions

| Decision | Choice |
|---|---|
| Genre | Collectible card game (pack opening + collection) |
| Name | **Cavy Cards** |
| Platform | Google Play first |
| Stack | React Native + Expo (the user knows it well and has already shipped Doggopedia on it), with Skia for the cards and effects. Confirmed after the phone test (2026-12-04). |

## 3. Proposals, not yet confirmed

Check these with the user before building them.

### Cards and collecting
- **Each card is a guinea pig, drawn as layered vector shapes**: body, coat-pattern mask, hair-type overlay, face. Every variant is just parameters, so there's no hand-drawn sprite per card. The minimalist style is also the production strategy.
- **Fixed, curated sets** (about 60 cards per set) chosen from breed × pattern combinations, so "complete the set" stays a goal. Infinite procedural variety would break that.
- **Rarity comes from card finishes**, not costlier art: foil/holo, gold frame, full art, alternate pose or background. Built so far: plain, gold frame, holo and full art (section 4).
- Real variety to draw from:
  - **Breeds:** Abyssinian (rosettes), Peruvian (long hair), Teddy, Texel (curls), Silkie/Sheltie, Coronet, American, Rex, Skinny pig, Baldwin
  - **Patterns:** Dutch, Himalayan, tortoiseshell, tort-and-white, roan, Dalmatian, brindle, agouti, self (solid)

### Breeding as the use for duplicates
Built (2026-12-04), with the rules in section 4. The ideas behind it:
- Pair two duplicate cards to get a baby card that inherits a mix of the parents' traits (simplified genetics), sometimes a rare one.
- This addresses TCG Pocket's most common complaint: duplicates pile up, and its duplicate currency only works within one set.
- Write the genetics engine as pure TypeScript with Jest tests.
- No existing *game* does guinea pig breeding genetics. Only breeding record-keeping apps exist (CaviaCloud, Pigree).

### Daily loop
- Two ways to get packs (decided 2026-12-04): a free pack every 12 hours, and treats earned in the herd that buy extra packs, up to two extra a day. Daily goals and the show pay treats too. All built; see section 4. Still proposed: limited-time event sets.
- Use real guinea pig behavior as rewards and in notification text: popcorning (happy jumps), wheeking (squealing for food), zoomies, rumblestrutting.
- "Wheek" (an earlier name candidate) is what a guinea pig in the herd says when petted. It could still name a feature.
- An encyclopedia of real breed facts, like Doggopedia.
- Keep it cozy: no energy limits that block play, and ads only when the player chooses to watch one for a reward.

### Play mode: "Cavy Show" instead of battles
- Real cavy shows judge guinea pigs against breed standards, and judges write comments on "remark cards", a nice detail to use.
- Players enter cards and they're judged on traits. This is gentler than combat and far smaller to build than a battle system.
- A light version is built for version 1 (2026-12-04, section 4): one class a day, one entry, three rivals and a remark card. A fuller show mode (several rounds, a season, shows against other players) is still later.

### Lessons from TCG Pocket complaints
- Better odds, with a guarantee after a streak of bad packs
- A duplicate currency that works across all sets
- Generous trading (TCG Pocket's restrictive trading caused enough backlash that the developer promised changes)
- The last-opened set selected by default on the pack screen

## 4. Proposed scope

**Version 1 (offline, no accounts)**
1. One set of about 60 cards
2. Free packs on a timer, plus extra packs bought with treats from the herd, daily goals and the show (with a daily cap on herd treats)
3. Pack-opening animation with holographic and full-art cards that shift as you tilt the phone, and a build-up before special packs
4. Collection binder
5. Breeding duplicates into baby cards
6. Odds screen
7. Daily goals
8. A light Cavy Show

**Game logic built so far (2026-12-04).** It lives in `src/game/` as plain TypeScript functions with Jest tests (`npm test`). The pack screen uses it: tearing a pack uses a free pack if one is ready and otherwise spends its price in treats. The cards come from a real draw, cards the player didn't own get a NEW tag, and the screen shows free packs, treats and set progress. When the player has no free pack and can't afford one, a button leads to the herd. "Refill packs", "Add treats" and "Reset save" buttons are there for testing.

- **Pack draw** (`draw-pack.ts`): each of the 5 card slots has its own rarity odds; then a card of that rarity, each equally likely. Rarities the set has no cards of drop out and the rest scale up.
- **Lucky packs**: now and then a pack is lucky and uses richer slot odds for every card. Whether it's lucky is rolled before the cards.
- **Guarantees** (bad-luck protection): "at least one card of rarity X or better in every N packs in a row". When a run would end without one, that pack's last card is forced to that rarity or better.
- **Odds** (`odds.ts`): per-slot rarity odds, per-card odds and the chance of a rarity per pack, computed by the same function the draw uses, with lucky packs mixed in at their chance. The odds screen can show them as they are.
- **Free-pack timer** (`pack-timer.ts`): one free pack every interval, a few stored at most, worked out from saved timestamps. The same code as before the herd replaced it, brought back.
- **Treats** (`treats.ts`): what extra packs cost. Herd earnings are tallied per local calendar day and stop at the daily cap. Friendship gifts, goals and show prizes don't count toward the cap.
- **Herd** (`herd.ts`): the guinea pigs in the pen, what each one wants (a carrot, lettuce, a pepper or pets), their friendship, and zoomies. Needs and zoomies are worked out from saved timestamps when the screen looks, so nothing runs in the background. If the device clock goes back, a guinea pig's wait restarts.
- **Daily goals** (`goals.ts`): a few goals rolled each local day from a pool, only ones the player can do right now (no breeding goal without spares, for example). Each pays treats when claimed, with a bonus for claiming them all.
- **Cavy Show** (`show.ts`): one class a day (a breed or pattern group), three rivals with names and scores, judging, placing, prizes and a remark card. The day's class and rivals come from a seed made from the date, so they're the same all day.
- **Collection** (`collection.ts`): copies per card, new-card detection, set progress.
- **Saved game** (`store.ts`): a zustand store saved on the device with `expo-sqlite/kv-store`. It loads before the first render. It's at version 3. Older saves are upgraded: a version 1 save (timer only) keeps its timer, and its first six guinea pigs, in set order, form the herd. A version 2 save (herd only) gets a full timer, and its guinea pigs keep their places, with "food" needs turned into carrots.

All the numbers are in `src/game/rules.ts` and are **placeholders until decided**:
- Slot odds: slots 1–3 are 80% rarity 1 and 20% rarity 2. Slot 4 is 70/25/4/1% for rarities 2/3/4/5. Slot 5 is 50/36/10/4%.
- Lucky packs: 4% of packs (about 1 in 25). Slots 1–3 are 70% rarity 2 and 30% rarity 3. Slot 4 is 65/28/7% for rarities 3/4/5. Slot 5 is 45/40/15%. With lucky packs counted, that's about a 15% chance of a holo per pack and 6% of a full art.
- Guarantees: rarity 3+ within every 3 packs, rarity 4+ within every 15, rarity 5 within every 40.
- Free packs: one every 12 hours, two stored at most. New players start with two ready.
- Treats: an extra pack costs 10. New players start with none. Up to 20 can be earned in the herd a day (two extra packs).
- Herd: up to 6 guinea pigs. Each wants a veggie (3 treats) or pets (2 treats, 40% of the time) every 20–40 minutes. A full pen can reach the daily cap in two or three visits spread over the day.
- Friendship: 1 point for each need met, 2 for catching zoomies. Levels at 3, 10, 25 and 50 points; each level up gives a 5-treat gift.
- Zoomies: one guinea pig every 4–10 minutes while the pen is open, for 8 seconds. Catching it pays 4 treats.
- Daily goals: 3 a day, 5 treats each and a 5-treat bonus for all three. Targets: feed 3, pet 3, open 2 packs, catch zoomies once, find a new card, breed once, enter the show.
- Cavy Show: 3 rivals scoring 52–92. An entry scores 50 if it fits the class (15 if not), 4 per rarity pip, 5 per friendship level and up to 25 for luck. Prizes for 1st to 4th: 12, 8, 5 and 3 treats.
- Cards can repeat within a pack.
- The set is the 10 placeholder cards from the renderer test, plus two full-art cards (Popcorn and Zoomie).

**Collection binder (2026-12-04).** The app has native tabs: Packs, Herd, Show, Binder and Breed.
- **Binder grid:** the set in number order, three cards to a row. Owned cards are face up with their foil frozen at an angle, and duplicates show a "×2" count. Missing cards are dashed empty slots with the same plain pig silhouette for every card, so nothing is given away.
- **Header:** set progress, a progress bar and the number of spare copies (what breeding uses).
- **Card view:** tapping an owned card opens it large. It tilts with the phone or a finger, with live foil.
- **Pack and Herd tabs:** these screens only render while their tab is showing, because native tabs keep every tab mounted and they animate constantly.
- **iOS note:** on iOS, native tabs draw over the content, so the pack screen's bottom controls will need adjusting when iOS is picked up.

**Odds screen (2026-12-04).** Opened from "Pack odds ›" under the pack status on the pack screen. Everything on it comes from the same functions the draw uses:
- the chance of at least one card of each rarity per pack, and which rarity has which finish
- a table of rarity odds for each card position in the pack (cards 1–3 shown together because their odds are the same)
- lucky packs: how often they come, and their own table of rarity odds; the other chances on the screen include them
- each guarantee, and how many packs away the player's next one is
- every card's chance per pack, with cards the player hasn't found left unnamed, as in the binder
- the rarity odds of a bred baby
- "Getting packs": the free-pack timer, extra packs from herd treats and the daily cap, friendship gifts, and what goals and the show pay

**Breeding (2026-12-04).** Rules agreed with the user; the numbers are placeholders in `src/game/rules.ts`:
- **Cost:** one spare copy of each parent. A player's last copy of a card is never used. Any two cards can be paired, including a card with itself if the player has two spares of it.
- **The baby is a card from the set**, so breeding helps complete it rather than adding endless new pigs. Its rarity is rolled first (placeholder: 50% ●○○○○, 35% ●●○○○, 11% ●●●○○, 3% ●●●●○, 1% ●●●●●), the same whoever the parents are. Then it's a card of that rarity, likelier the more it takes after the parents: each trait (hair type, coat pattern) weighs 0.1 if no parent has it, 0.6 if one does and 1.1 if both do, multiplied. So choosing parents is how a player aims for the cards they're missing.
- **Odds shown before breeding:** the Breed tab shows the chance of a new card and the likeliest babies for the chosen pair, from the same function the draw uses. The odds screen has the rarity odds.
- **Screens:** the Breed tab lists the cards with spares (three to a row, like the binder, with spares left on each); tap two to choose the parents. Breeding opens the baby in its own screen: the card turns over, with a NEW tag if the player didn't have it.
- **Code:** `src/game/breeding.ts` (odds, draw, spare checks), `breed` in `game-state.ts`, and `src/features/breeding/`. A baby the player didn't have joins the herd if there's room.

**Full-art cards (2026-12-04).** Agreed with the user: full art is a new top rarity (●●●●●) above holo, rarer than holo, with its own odds and guarantee.
- **Look:** the art fills the whole card inside a thin pearl (rainbow) border, with soft bokeh spots, a translucent name plate over the art, and a gentler holo foil than holo cards.
- **Code:** the `fullArt` finish and layout in `src/features/cards/card-face.tsx`. Classic cards look exactly as before. `foilStrength` sets the foil for each finish, wherever cards are drawn.

**Herd and treats (2026-12-04).** First agreed as the only way to get packs. The user then found the game looked good but was boring, and asked to bring the timer back and keep the herd as a second way to earn packs, made more hands-on:
- **Earning:** free packs come from the timer. Extra packs cost treats, and treats come from the herd: the guinea pigs the player has collected live in a pen on the Herd tab.
- **Needs:** every so often each guinea pig wants a carrot (🥕), lettuce (🥬), a pepper (🫑) or pets (♥︎), shown in a bubble. Veggies are dragged from a tray under the pen onto the right guinea pig; the wrong veggie gets a head shake and "Wants 🥬". Pets are given by stroking the guinea pig back and forth with a finger, with a meter filling as you go. A fed guinea pig popcorns ("Yum!"); a petted one hops and wheeks ("Wheek!").
- **Friendship:** each guinea pig remembers how often it's been cared for. Friendship has levels, shown as hearts when the guinea pig is tapped, and each level up comes with a treat gift.
- **Zoomies:** every few minutes while the pen is open, one guinea pig dashes around for a few seconds with a "Zoomies! Tap!" tag. Tapping it in time pays treats and friendship.
- **Pacing:** a daily cap on treats earned from needs and zoomies, two extra packs' worth. After the cap the guinea pigs still want care and still grow friendlier, but needs pay nothing until the next day. Friendship gifts aren't capped.
- **Who's in the pen:** the first 6 guinea pigs the player collects, from packs or breeding. A new arrival wants pets straight away, to say hello. Choosing who lives in the pen isn't built yet.
- **Feel:** haptics through `expo-haptics` (a tick while stroking or dragging, a thud and a success buzz for a level up, a reject buzz for the wrong veggie). On Android they use the system haptics, which follow the phone's touch-feedback setting and need no vibrate permission.
- **Screen:** the pen fills the screen above the tray. It's drawn once in Skia. Each guinea pig is its own static drawing that wanders on the UI thread, waddling while it walks and dashing during zoomies. Pigs nearer the front draw over those behind, and bubbles and reactions sit on a layer above all of them. The header shows the goals pill, treats and today's progress toward the cap. "Open a pack", "Needs now" and "Zoomies now" buttons sit under the tray; the last two are for testing.
- **Code:** `src/game/treats.ts`, `src/game/herd.ts`, `openPack`/`careFor`/`catchZoomies`/`settle` in `game-state.ts`, `src/features/herd/` and `src/features/feel/haptics.ts`.

**Daily goals (2026-12-04).** Chosen by the user to give each day a few small things to aim for:
- Three goals a day from a pool: feed or pet guinea pigs, catch zoomies, open packs, find a new card, breed, enter the show. Only goals the player can do right now are picked.
- Each goal shows its progress and a link to where it's done ("Herd ›"). A finished goal has a Claim button that pays treats, and claiming all three unlocks a bonus. New goals come at local midnight, with a countdown.
- A "Goals 1/3" pill on the pack and herd screens opens the goals screen. It lights up with a dot when something can be claimed.
- **Code:** `src/game/goals.ts`, `claim` in `game-state.ts`, `src/features/goals/` and the `/goals` modal route.

**Cavy Show (2026-12-04).** A light version of the show idea from section 3, chosen by the user as a reason to care which cards you own:
- **Each day:** one class, such as "Spots and speckles" or "Rosettes", matching certain breeds or patterns. Three rivals from a list of made-up exhibitors bring cards, mostly in class. The class and rivals are the same for everyone on that date (no server needed: they come from a seed made from the date).
- **Entering:** the Show tab lists the player's cards with those in class first, marked "In class", with friendship hearts for guinea pigs in the herd. The player picks one entry a day.
- **Judging:** points for fitting the class, rarity and friendship, plus some luck. The results come in one line at a time: the rivals' scores, the entry's breakdown, the placing with a rosette (🥇🥈🥉🎀) and treats, then a remark card with the judge's comment on the guinea pig's coat, breed and temperament.
- **Keeping score:** the tab totals the player's 1st, 2nd and 3rd places.
- **Code:** `src/game/show.ts`, `enterShow` in `game-state.ts`, `src/features/show/` and the Show tab.

**Juicier pack opening (2026-12-04).** Chosen by the user to make opening feel bigger:
- **Build-up:** when a pack holds a holo or full art, or is a lucky pack, it shakes harder and harder with a glow behind it (gold for lucky, otherwise the color of the best card's finish) and rumbling haptics, then bursts open. Plain packs open as before, so the build-up itself is a hint.
- **Lucky packs** show a "✨ Lucky pack! ✨" banner.
- **Haptics** for tearing the pack and turning each card over.
- **Code:** `src/features/pack-opening/`.

**Version 2:** accounts and trading on Supabase. Pack openings then happen on the server so players can't edit their save to get cards.

**Version 3:** a fuller Cavy Show mode (version 1 has a light daily show).

## 5. Tech stack

Already installed in the template: expo-router, react-native-reanimated, react-native-gesture-handler, react-native-worklets.

To add (always with `npx expo install`, and check docs for SDK 58 first, as AGENTS.md says; these library names come from research, not checked against this SDK):

| Purpose | Library |
|---|---|
| Drawing cards, pigs, holo shader | `@shopify/react-native-skia` |
| Tilt input for holo effect | `expo-sensors` |
| Ready-made holo card (Skia + Reanimated + Gesture Handler + expo-sensors) | `@0610studio/expo-holographic-card` (evaluate it, or use it as a reference) |
| Game state / saving on the device | `zustand` + `expo-sqlite/kv-store` (chosen over `react-native-mmkv`: it's an Expo module, it's in Expo Go, and it has synchronous reads) |
| Local reminders | `expo-notifications` |
| In-app purchases (later) | RevenueCat (`react-native-purchases`) |
| Reward ads (later) | `react-native-google-mobile-ads` |
| Backend (version 2) | Supabase: Postgres transactions for trades, TypeScript server functions for pack openings |

Notes:
- Libraries with native code need a development build, not Expo Go.
- Calculate time-based progress (free packs, the herd's needs and zoomies, the daily treat tally, daily goals) from saved timestamps when the app opens.
- EAS Update can ship new sets and events without a store release.
- **Fallback, not taken:** Godot was the plan if Skia ran poorly on Android. After the phone test the user chose to stay with React Native (section 6).

## 6. First task: test the riskiest part

Build **one pack-opening animation with tilting holographic cards** in Skia and run it on a cheap Android phone.
- If it's smooth, commit to React Native. Nothing else in the game pushes the renderer harder.
- If it stutters, consider Godot before building anything else.

### Built so far (2026-12-04)

The home screen is the test: tear a pack, reveal five cards, then all five in a spread. Code is in `src/features/cards/` and `src/features/pack-opening/`. The cards, names and art are placeholders, not set or art-direction decisions. Packs were first rigged to hold one gold frame and one holo each; since the game logic was connected they come from real draws, so use **All holo** for the worst case and **Add treats** to keep opening.

Technical decisions made while building it:
- **Tilt input:** Reanimated's `useAnimatedSensor` (gravity sensor, accelerometer fallback for phones without a gyroscope), not `expo-sensors`, so readings never cross the JS thread.
- **`@0610studio/expo-holographic-card`:** evaluated, not used. It's at v0.1.0, reads tilt on the JS thread, gives each card its own Skia canvas, and expects bitmap art.
- **Rendering:** one Skia canvas for the whole scene. Static art (card faces, card back, pack) is rendered once into textures; animated finishes (holo, gold sheen) are runtime shaders on plain rectangles. Rounded rects and paths drawn in 3D perspective can fall off the GPU's fast path.
- **Animation:** all state lives in shared values and the gesture runs on the UI thread, so the JS thread is idle during the sequence.

How to read the test on a phone:
- The pill at the top shows the UI-thread frame rate, worst frame and jank over the last second. Green means at refresh rate with ≤2% jank.
- Toggles: **Cached art** (on = the texture approach above; off = everything redrawn from vectors each frame, for comparison), **All holo** (foil on every card, the worst case), **3× confetti**, and **Auto-sway** (a fixed tilt sweep for a repeatable load).
- Emulator frame rates are not meaningful: they stayed between 41 and 52 fps regardless of load. Judge only on a phone, with the game's code in production mode: either `npx expo start --no-dev --minify` in Expo Go, or a release build (`npx eas-cli@latest build -p android --profile preview` gives an installable APK). Expo Go's default development mode is always slower.

### Result (2026-12-04)

The user ran it in Expo Go on a Pixel 6a (60 Hz screen). It was slightly laggy in development mode, and the user decided to stay with React Native. If smoothness becomes a concern, measure in production mode first (see above), then use the toggles to find which part is slow before optimizing.

## 7. Policy and legal

- **Google Play requires apps that sell random items to show the odds before purchase.** This applies to packs bought with real money or with a currency bought with real money.
- Guinea pigs will attract kids. If the target audience includes children, **Play's Families policy** limits which ad tools you can use and what data you collect.
- Some countries, such as Belgium, restrict paid loot boxes.
- **Simplest approach:** packs are free only (from the timer, or bought with treats earned in the herd, goals and the show), and you sell cosmetics or a season pass. Selling treats would make packs paid loot boxes.

## 8. Competition (researched 2026-12-03)

**Guinea pig games:** none is a card collector or a cozy collecting game.

| Game | What it is | Size |
|---|---|---|
| Guinea Pig Bridge! | 3D puzzle game where you build bridges, 35 pigs to collect | 500K+ installs, ~4.5★, the biggest one |
| Guinea Pig Farm (LittleHand) | Raise pigs, decorate a farm | Small |
| Guinea Jump | Jump through hoops | 10K+, 3.9★ |
| Coco the Guinea Pig 1 & 2 | Paid hide-and-seek for kids | 1K+ |
| Guinea Pig Simulator / Evolution / Mini Guinea | iOS only: survival sim, merge game (stale since about 2017), maze | Small or abandoned |

**Guinea pig card games:** none found as an app. Planet Piggies TCG is a *physical* guinea pig card game.

**Pet card collectors:** Pack Hero: Pet Collector and Mini Monsters: Card Collector (neither is about guinea pigs).

**Cozy collecting games:** Neko Atsume (cats), Usagi Shima (bunnies, Godot, ~2.5M installs by a third-party estimate), Cats are Cute, Dear My Cat.

## 9. Name notes: "Cavy Cards"

- **Clear:** no app or game found with this name. Other uses are Etsy greeting cards, cavy show remark cards and 4-H flashcards, none of them software.
- **Weaknesses:**
  - Casual players may not know "cavy" means guinea pig, or how to say it ("KAY-vee").
  - The name describes the product, so it's weak as a trademark.
- **Store title options** (30-character limit): `Cavy Cards: Guinea Pig Packs` (28) or `Cavy Cards: Guinea Pig TCG` (26)
- **To do:** search Google Play directly, run a USPTO trademark search (games and software), and check the domain and social handles.
- **Avoid in names and listing:** Pocket, Poké, -dex, Hay Day, Molcar, Planet Piggies.

## 10. Open questions for the user

- Art direction: color palette, line or no line, how the card frame looks
- Size and theme of the first set
- Target audience: are kids in scope? (This decides the Families policy question.)
- Monetization model
- How far to take the Cavy Show after the light version 1 show
- iOS at launch or later?

## 11. Working preferences (carried over from the user's other project)

- **The user handles git.** Don't create branches, stage or commit. Leave changes in the working tree and finish each set of changes with a ready-to-paste commit message.

## Sources

- Guinea Pig Bridge!: https://play.google.com/store/apps/details?id=com.TBAGames.GPB&hl=en_US
- Guinea Pig Farm: https://play.google.com/store/apps/details?id=com.LittleHand.PuiPui&hl=en_US
- Guinea Jump: https://play.google.com/store/apps/details?id=io.gamma.guineajump&hl=en_US
- Planet Piggies TCG: https://thegamecrafter.com/games/planet-piggies-tcg-starter-set
- Pack Hero: Pet Collector: https://www.pocketgamer.com/pack-hero-pet-collector/
- Usagi Shima, Godot showcase: https://godotengine.org/article/godot-showcase-usagi-shima/
- Usagi Shima, AppGoblin estimates: https://appgoblin.info/apps/com.pank0.usagishima
- CaviaCloud: https://caviacloud.app/en
- TCG Pocket trading backlash: https://game8.co/articles/latest/pokemon-tcg-pocket-backlash-prompts-trading-feature-improvements
- TCG Pocket design critique: https://ixd.prattsi.org/2025/09/design-critique-pokemon-tcg-pocket-android-app/
- Why players leave TCG Pocket: https://www.retrocade.store/why-pokemon-tcg-pocket-is-losing-players/
- Google Play payments policy: https://play.google.com/about/monetization-ads/payments
- Loot box odds disclosure: https://fenwick.com/insights/publications/google-play-now-requires-disclosure-of-loot-box-odds
- expo-holographic-card: https://0610studio.github.io/expo-holographic-card/docs/intro
- React Native as a game engine in 2026: https://dev.to/grzott/the-react-native-game-engine-gap-in-2026-rnge-skia-phaser-in-webview-expo-gl-55hp
- ARBA cavy show remark cards: https://arba.net/product/cavy-show-remark-cards/
