# Cavy Cards — Game Design Brief

Handoff notes from the planning session on 2026-12-03/04. Covers what was decided, what was only proposed, what the research found, and what to do first.

**Status:**
- The pack-opening renderer test (section 6) is done. The user tried it on a Pixel 6a and decided to stay with React Native and Skia (2026-12-04).
- The v1 game logic (pack draw, lucky packs, guarantees, odds, the free-pack timer, coins, item cards, combining, the idle herd and evolving, daily goals, collection, breeding, saving) is built and tested (section 4). The pack screen, the Herd tab, the goals screen, the collection binder, the odds screen and the Breed tab use it. The set and the pen's areas are decided; the other numbers are still placeholders.
- Free packs come from a timer again, and herd treats buy extra packs on top (decided 2026-12-04, after earned-only packs). Full art is a fifth rarity above holo (decided 2026-12-04). Section 4 has both.
- To make the game more fun, the user picked four additions, all built (2026-12-04): daily goals, a hands-on herd, a juicier pack opening and a light Cavy Show (section 4). The show was later removed.
- The herd then became an idle game (decided and built 2026-12-04). It earns treats on its own, item cards decorate its pen, the player chooses who lives there, and guinea pigs that stay long enough evolve into rarer cards (section 4, "Idle herd").
- The pen then grew into three areas side by side, swiped between, and can go fullscreen (decided and built 2026-12-04). Each area adds room for 6 guinea pigs and 6 items and opens as the player finds more different guinea pigs. The user picked both: more pigs and items rather than only more space, and unlocking by collection rather than by treats (section 4, "Idle herd").
- **Set 1 and launch decisions (2026-12-04).** The user answered the open questions and left several calls to Claude:
  - **Set 1, "Meet the Herd":** 100 cards, 80 guinea pigs and 20 items, with its own pack art, and each future set gets its own. Built. [set-1-meet-the-herd.md](set-1-meet-the-herd.md) has every card and the reasons for the rarity split, breeds, items, full-art poses and the pen's thresholds.
  - **Cavy Show:** removed. The user found it confusing and not much fun, and left the call to Claude (section 3 says why).
  - **Kids are in scope.** Section 7 covers what that means on Google Play.
  - **Fully free:** no ads and nothing to buy.
  - **Android only.**
- Art: the user is happy with the current art for now and may revisit it later (2026-12-04). The temporary style board was removed.
- **Play-test round (2026-12-07).** The user's play-test feedback is all addressed; section 4, "Play-test round", has the details. Treats are now **coins**, zoomies are now **popcorn**, packs open on their own locked screen, breeding has a short animation, spare items **combine** into rarer ones, and an area with all four **pen basics** earns double comfort. Decided without building: veggies stay free, there's no cap on copies of a card, and cosmetics wait for version 2.
- **Release prep (2026-12-07).** A v1 readiness review found the game complete for v1 but not yet shippable. [v1-release-checklist.md](v1-release-checklist.md) keeps the review and what's left. Built the same day (section 4, "Release prep"): the app's own icons and splash, test tools hidden from store builds, the template leftovers removed, EAS production builds and updates, a first-run guide, reminders, Settings (with a hidden cheat menu), a crash screen and save backups. Sound effects were built too, then taken out (section 2). Left: the Play Console paperwork and testing on phones.

---

## 1. Concept

A free collectible card game for Android, on Google Play, where every card is a guinea pig. Players get free packs on a timer, earn extra ones by caring for the guinea pigs they've collected, fill a collection binder, and chase rare cards. The art is simple and minimalist. The tone is cozy, with no combat. There are no ads and nothing to buy.

The loop is inspired by the genre that Pokémon TCG Pocket popularized: daily packs, rarity tiers and an exciting pack-opening moment. **Use the genre's mechanics, but not that game's specific features, currency names, UI layout or card styles, and keep "Pokémon" out of all marketing.**

## 2. Decisions

| Decision | Choice |
|---|---|
| Genre | Collectible card game (pack opening + collection) |
| Name | **Cavy Cards** |
| Platform | Android only, on Google Play (2026-12-04) |
| Stack | React Native + Expo (the user knows it well and has already shipped Doggopedia on it), with Skia for the cards and effects. Confirmed after the phone test (2026-12-04). |
| Money | Fully free: no ads, no in-app purchases (2026-12-04) |
| Audience | Kids are in scope (2026-12-04); see section 7 |
| First set | "Meet the Herd": 100 cards, 80 guinea pigs and 20 items, with its own pack art ([set-1-meet-the-herd.md](set-1-meet-the-herd.md)) |
| Cavy Show | Removed (2026-12-04); see section 3 |
| Currency | **Coins**, shown as a gold coin, never a food (2026-12-07). They were called treats, and the carrot icon was confused with the veggies the guinea pigs eat. |
| Veggies | Free, always (Claude's call, 2026-12-07). Charging for them would punish caring for the guinea pigs, and care pays nothing back directly, so a bought veggie could never earn its cost. |
| Copies of a card | No cap (2026-12-07). Spares are what breeding and combining use. |
| Cosmetics | Version 2 (2026-12-07), maybe paid for with duplicate cards. Not built. |
| Sound | None in version 1 (2026-12-07). Sound effects were built and then taken out as not needed; haptics carry the feel. |
| Cheats | A hidden cheat menu in Settings, in every build including the store one (2026-12-07). Harmless while the game has nothing to buy. |

## 3. Proposals, not yet confirmed

Check these with the user before building them.

### Cards and collecting
- **Each card is a guinea pig, drawn as layered vector shapes**: body, coat-pattern mask, hair-type overlay, face. Every variant is just parameters, so there's no hand-drawn sprite per card. The minimalist style is also the production strategy.
- **Fixed, curated sets** chosen from breed × pattern combinations, so "complete the set" stays a goal. Infinite procedural variety would break that. Set 1 has 100 cards (decided 2026-12-04), and each set has its own pack art.
- **Rarity comes from card finishes**, not costlier art: foil/holo, gold frame, full art, alternate pose or background. Built: plain, gold frame, holo and full art (section 4). Set 1's full-art cards are also drawn in a pose.
- **Item cards** (built 2026-12-04): things for the herd's pen, such as hay, pellets, carrots, peaflakes and a hidey house. They have the same rarities, finishes and pack odds as guinea pigs, and fill the binder like any card.
- Real variety to draw from:
  - **Breeds:** Abyssinian (rosettes), Peruvian (long hair), Teddy, Texel (curls), Silkie/Sheltie, Coronet, American, Rex, Skinny pig, Baldwin
  - **Patterns:** Dutch, Himalayan, tortoiseshell, tort-and-white, roan, Dalmatian, brindle, agouti, self (solid)
  - Set 1 uses 8 breeds and all 9 patterns. Rex and Baldwin are left out, because in this style they'd look like Teddy and Skinny.

### Breeding as the use for duplicates
Built (2026-12-04), with the rules in section 4. The ideas behind it:
- Pair two duplicate cards to get a baby card that inherits a mix of the parents' traits (simplified genetics), sometimes a rare one.
- This addresses TCG Pocket's most common complaint: duplicates pile up, and its duplicate currency only works within one set.
- Write the genetics engine as pure TypeScript with Jest tests.
- No existing *game* does guinea pig breeding genetics. Only breeding record-keeping apps exist (CaviaCloud, Pigree).

### Daily loop
- Two ways to get packs (decided 2026-12-04): a free pack every 12 hours, and coins (called treats until 2026-12-07) that buy extra packs. The herd earns coins on its own, with no daily cap since it became idle. Daily goals pay coins too. All built; see section 4. Still proposed: limited-time event sets.
- Use real guinea pig behavior as rewards and in notification text: popcorning (happy jumps), wheeking (squealing for food), zoomies, rumblestrutting.
- "Wheek" (an earlier name candidate) is what a guinea pig in the herd says when petted. It could still name a feature.
- An encyclopedia of real breed facts, like Doggopedia.
- Keep it cozy: no energy limits that block play. The game has no ads at all (decided 2026-12-04).

### Cavy Show: removed (2026-12-04)
A light daily show was built for version 1: one class a day, one entry, three rivals and a remark card. The user found it confusing and not much fun, and left the decision to Claude, who removed it:
- **It didn't feed the collection.** Everything else does: packs, breeding, the herd and evolving. The show only paid treats, which the herd and daily goals already pay.
- **Its result was mostly luck.** Luck was worth up to 25 points against rivals with random scores, so picking an entry felt like a guess. And with 80 guinea pigs, each day's class would leave most of a player's cards "out of class".
- **One tab fewer.** The game now has four: Packs, Herd, Binder and Breed.

The idea behind it (judging guinea pigs against breed standards, with "remark cards", a real detail of cavy shows) could come back later as a mode designed on its own.

### Lessons from TCG Pocket complaints
- Better odds, with a guarantee after a streak of bad packs
- A duplicate currency that works across all sets
- Generous trading (TCG Pocket's restrictive trading caused enough backlash that the developer promised changes)
- The last-opened set selected by default on the pack screen

## 4. Proposed scope

**Version 1 (offline, no accounts)**
1. One set of 100 cards: 80 guinea pigs and 20 items
2. Free packs on a timer, plus extra packs bought with coins that the herd earns on its own and daily goals pay
3. Pack-opening animation with holographic and full-art cards that shift as you tilt the phone, and a build-up before special packs
4. Collection binder
5. Breeding duplicates into baby cards
6. Odds screen
7. Daily goals
8. An idle herd: choose who lives in the pen, decorate it with item cards, and evolve guinea pigs into rarer cards

**Game logic built so far (2026-12-04).** It lives in `src/game/` as plain TypeScript functions with Jest tests (`npm test`). The Packs tab uses it: a pack uses a free pack if one is ready and otherwise spends its price in coins, and the button says which before it's pressed. The cards come from a real draw, cards the player didn't own get a NEW tag, and the tab shows free packs, coins and set progress. When the player has no free pack and can't afford one, it says how many more coins a pack needs, with a button to the herd. "Refill packs", "Add coins" and "Reset save" buttons are there for testing, in development and preview builds only.

- **Cards** (`src/features/cards/types.ts`, `card-set.ts`): a card is a guinea pig or an item. Breeding and the herd use only guinea pigs, and items decorate the pen; packs and the binder use both.
- **Pack draw** (`draw-pack.ts`): each of the 5 card slots has its own rarity odds; then a card of that rarity, each equally likely, guinea pig or item. Rarities the set has no cards of drop out and the rest scale up.
- **Lucky packs**: now and then a pack is lucky and uses richer slot odds for every card. Whether it's lucky is rolled before the cards.
- **Guarantees** (bad-luck protection): "at least one card of rarity X or better in every N packs in a row". When a run would end without one, that pack's last card is forced to that rarity or better.
- **Odds** (`odds.ts`): per-slot rarity odds, per-card odds and the chance of a rarity per pack, computed by the same function the draw uses, with lucky packs mixed in at their chance. The odds screen can show them as they are.
- **Free-pack timer** (`pack-timer.ts`): one free pack every interval, a few stored at most, worked out from saved timestamps. The same code as before the herd replaced it, brought back.
- **Coins** (`coins.ts`): what an extra pack costs. There's no daily cap: what the pen holds limits the herd instead.
- **Combining** (`combine.ts`): which spare items can combine, what they make and the odds, and which spares go in.
- **Herd** (`herd.ts`): the guinea pigs in the pen and the items in its spots, and how many of the pen's areas are open, which sets how many guinea pigs and items fit. What the herd has earned, and how far each guinea pig has grown toward evolving, are worked out from saved timestamps (`accrue`), so the herd earns while the app is closed and nothing runs in the background. The screen shows the same sums ticking without saving them. Needs (a carrot, lettuce, a pepper or pets), happiness and popcorn are worked out the same way. Each area's comfort doubles when it has all four pen basics. If the device clock goes back, earning carries on from the new time, and a guinea pig's wait for its next need restarts.
- **Evolving** (`evolve.ts`): the odds of what a guinea pig can become, and the draw.
- **Daily goals** (`goals.ts`): a few goals rolled each local day from a pool, only ones the player can do right now (no breeding goal without spares, for example). Each pays coins when claimed, with a bonus for claiming them all.
- **Collection** (`collection.ts`): copies per card, new-card detection, set progress.
- **Saved game** (`store.ts`): a zustand store saved on the device with `expo-sqlite/kv-store`. It loads before the first render. It's at version 7. Older saves are upgraded (`migrateSave` in `game-state.ts`, tested through zustand's own loading in `save.test.ts`): a version 1 save (timer only) keeps its timer, and its first six guinea pigs, in set order, form the herd. A version 2 save (herd only) gets a full timer, and its guinea pigs keep their places, with "food" needs turned into carrots. A version 3 save (the hands-on herd) keeps its herd and goals; friendship is dropped, and the pen starts empty, with no treats waiting and no growth toward evolving. A version 4 save (one area) keeps everything, and its pen grows to hold the new areas' spots. A version 5 save (the placeholder set) moves to set 1: Oreo's copies become Cookie's, any card not in the set is dropped, the herd is trimmed to the room its open areas give (their thresholds rose with the set), zoomies stop if that guinea pig left, and the show's results and goal are dropped. A version 6 save keeps everything under the new names: treats become coins, zoomies become popcorn (the goal too), and a herd bigger than its open areas hold is trimmed to fit.

All the numbers are in `src/game/rules.ts`. The set and the pen's areas are decided (2026-12-04); the rest are **placeholders until play-testing**:
- Slot odds: slots 1–3 are 80% rarity 1 and 20% rarity 2. Slot 4 is 70/25/4/1% for rarities 2/3/4/5. Slot 5 is 50/36/10/4%.
- Lucky packs: 4% of packs (about 1 in 25). Slots 1–3 are 70% rarity 2 and 30% rarity 3. Slot 4 is 65/28/7% for rarities 3/4/5. Slot 5 is 45/40/15%. With lucky packs counted, that's about a 15% chance of a holo per pack and 6% of a full art.
- Guarantees: rarity 3+ within every 3 packs, rarity 4+ within every 15, rarity 5 within every 40.
- Free packs: one every 12 hours, two stored at most. New players start with two ready.
- Coins: an extra pack costs 10. New players start with none. No daily cap.
- Herd earnings: per guinea pig an hour, 0.15 coins for ●○○○○, 0.2, 0.3, 0.4, and 0.6 for ●●●●●. Coins wait in the pen for up to 8 hours' worth. Six commons in a bare pen hold about 7, about two extra packs a day if collected three times; a rare herd in a comfy pen holds over 20.
- Pen: three areas, each with room for 6 guinea pigs and 6 spots for items, so 18 of each at most. The first is open from the start, the second opens at 25 different guinea pigs found and the third at 50. That's about day 2 and day 5 at 4 packs a day ([set-1-meet-the-herd.md](set-1-meet-the-herd.md) has the simulation). An item adds 1, 2, 4, 7 or 10 comfort by rarity, and each point of comfort makes the herd earn, and hold, 4% more. An area with all four pen basics (hay, water, food and a hideout) counts its comfort twice.
- Combining: 3 spare items of one rarity make 1 random item one rarity up, each item of that rarity equally likely.
- Needs: each guinea pig wants a veggie or pets (40% of the time) every 20–40 minutes. Meeting one makes it happy for 2 more hours, and catching it popcorning for 3, up to 8 hours ahead. A happy guinea pig earns and grows 50% faster.
- Evolving: 1, 2, 4 or 7 days in the herd for ●○○○○ to ●●●●○, a third less if it's kept happy all the time. ●●●●● cards don't evolve.
- Popcorn: one guinea pig every 4–10 minutes while the pen is open, for 8 seconds.
- Daily goals: 3 a day, 5 coins each and a 5-coin bonus for all three. Targets: feed 3, pet 3, catch a guinea pig popcorning once, collect from the herd twice, open 2 packs, find a new card, breed once.
- Cards can repeat within a pack.
- The set is set 1, "Meet the Herd" (decided 2026-12-04): 100 cards, of which 38 are ●○○○○, 28 ●●○○○, 17 ●●●○○, 11 ●●●●○ and 6 ●●●●●, and 20 are items. Items take their share of each rarity's pulls, about one per pack. The 22 placeholder cards stay as a test fixture (`src/game/sets/placeholder-set.ts`), so logic tests don't depend on the real set.

**Collection binder (2026-12-04).** The app has native tabs: Packs, Herd, Binder and Breed.
- **Binder grid:** the set in number order, three cards to a row. Owned cards are face up with their foil frozen at an angle, and duplicates show a "×2" count. Missing cards are dashed empty slots with the same plain pig silhouette for every guinea pig, and a bowl for every item, so nothing is given away.
- **Header:** set progress, a progress bar and the number of spare guinea pigs (what breeding uses).
- **Filters (2026-12-07):** a switch under the header shows all, found, missing or spare cards (spares being what breeding or combining can use, so an item's copies in the pen don't count). A Filters button opens a panel of chips: type (guinea pigs or items), rarity, hair and coat for guinea pigs, and pen basic for items. Within a group any chosen value matches; across groups a card must match them all. Choosing a hair or coat narrows the type to guinea pigs, and a basic to items. Hair, coat and basic only match cards the player has found, and are off while showing missing cards, because a card not found yet keeps its looks a surprise; type and rarity aren't secret (the slot's silhouette shows the type, and the odds screen lists rarities). The bar shows how many filters are set, "12 of 100 cards" and Clear; with the panel closed, a line sums up what's set. When nothing matches, the list says so with a Clear filters button. Filters last while the app runs, not between launches. Code: `src/game/card-filter.ts` (tested) and `src/features/binder/binder-filters.tsx`.
- **Card view:** tapping an owned card opens it large. It tilts with the phone or a finger, with live foil.
- **Pack and Herd tabs:** these screens only render while their tab is showing, because native tabs keep every tab mounted and they animate constantly. The Herd tab stays rendered under its own modals (decorating, choosing pigs, evolving), so they don't reset it.

**Odds screen (2026-12-04).** Opened from "Pack odds ›" under the pack status on the pack screen. Everything on it comes from the same functions the draw uses:
- the chance of at least one card of each rarity per pack, and which rarity has which finish
- a table of rarity odds for each card position in the pack (cards 1–3 shown together because their odds are the same)
- lucky packs: how often they come, and their own table of rarity odds; the other chances on the screen include them
- each guarantee, and how many packs away the player's next one is
- every card's chance per pack, with cards the player hasn't found left unnamed, as in the binder
- the rarity odds of a bred baby
- "Getting packs": the free-pack timer, what the herd earns and holds, comfort, happiness and evolving, and what goals pay

**Breeding (2026-12-04).** Rules agreed with the user; the numbers are placeholders in `src/game/rules.ts`:
- **Cost:** one spare copy of each parent. A player's last copy of a card is never used. Any two cards can be paired, including a card with itself if the player has two spares of it.
- **The baby is a card from the set**, so breeding helps complete it rather than adding endless new pigs. Its rarity is rolled first (placeholder: 50% ●○○○○, 35% ●●○○○, 11% ●●●○○, 3% ●●●●○, 1% ●●●●●), the same whoever the parents are. Then it's a card of that rarity, likelier the more it takes after the parents: each trait (hair type, coat pattern) weighs 0.1 if no parent has it, 0.6 if one does and 1.1 if both do, multiplied. So choosing parents is how a player aims for the cards they're missing.
- **Odds shown before breeding:** the Breed tab shows the chance of a new card and the likeliest babies for the chosen pair, from the same function the draw uses. The odds screen has the rarity odds.
- **Screens:** the Breed tab lists the cards with spares (three to a row, like the binder, with spares left on each); tap two to choose the parents. Breeding opens the baby in its own screen: the card turns over, with a NEW tag if the player didn't have it.
- **Code:** `src/game/breeding.ts` (odds, draw, spare checks), `breed` in `game-state.ts`, and `src/features/breeding/`. A baby the player didn't have joins the herd if there's room. Only guinea pigs can be bred.

**Full-art cards (2026-12-04).** Agreed with the user: full art is a new top rarity (●●●●●) above holo, rarer than holo, with its own odds and guarantee.
- **Look:** the art fills the whole card inside a thin pearl (rainbow) border, with soft bokeh spots, a translucent name plate over the art, and a gentler holo foil than holo cards.
- **Code:** the `fullArt` finish and layout in `src/features/cards/card-face.tsx`. Classic cards look exactly as before. `foilStrength` sets the foil for each finish, wherever cards are drawn.

**Idle herd (2026-12-04).** The herd started as the only way to get packs, then became hands-on: needs paid treats up to a daily cap, and friendship grew with care. The user then asked for an idle game instead, and picked how it works: evolving into a rarer guinea pig like it, items pulled like any card, optional needs and fixed decoration spots.
- **Earning:** the guinea pigs in the pen earn coins on their own, even while the app is closed, toward extra packs. Rarer guinea pigs earn more. Coins wait in the pen until the player collects them, up to a limit shown filling on a bar above the pen. A full pen stops earning.
- **Items:** a new kind of card for decorating the pen. Set 1 has 20, from Hay Pile and Carrots to the Hammock and the Cardboard Castle ([set-1-meet-the-herd.md](set-1-meet-the-herd.md)). They come in packs like guinea pigs, each as likely as a guinea pig of its rarity, and their card says how much comfort they add.
- **Decorating:** each open area of the pen has 6 fixed spots. "Decorate" outlines them; tapping one lists the player's items with the comfort each adds, and each copy of an item fills one spot. Rarer items add more comfort, and a comfier pen earns and holds more.
- **Choosing the herd:** "Choose pigs" lists the player's guinea pigs; tap one to move it in or out, up to the room the open areas have, 6 per area. It says how many more different guinea pigs open the next area. Taking out one that has grown asks first, because its growth starts over. New guinea pigs from packs or breeding still join while there's room.
- **Care is optional:** needs and popcorn work as in the hands-on herd but pay no coins. Meeting a need or catching a guinea pig popcorning makes the guinea pig happy for a while (a small ♥), and a happy guinea pig earns more and grows toward evolving faster. Veggies are dragged from a tray under the pen onto the right guinea pig; the wrong veggie gets a head shake and "Wants 🥬". Pets are given by stroking the guinea pig back and forth, with a meter filling as you go. A fed guinea pig wheeks ("Wheek wheek!") and popcorns; a petted one hops with hearts, and one meeting the player for the first time wheeks.
- **Evolving:** each guinea pig grows while it's in the herd, longer for rarer cards. When it's grown enough it shows a ✨ and can be evolved from its panel. It becomes a card one rarity up, likelier the more it takes after it (hair type, coat pattern, weighed as in breeding), preferring cards not already in the herd. The player keeps the original; the new card takes its place in the herd and starts growing again, and the reveal says "<name> evolved!". Full-art cards don't evolve.
- **Pig panel:** tapping a guinea pig shows its mood, what it earns, how close it is to evolving, the likeliest cards it could become (unnamed if not found yet), Evolve and "Take out of herd". When one is ready, the line under the tray says so, and tapping that line opens it, since a guinea pig among a wandering herd can be hard to catch.
- **Areas:** the pen is a row of areas, each as wide as the screen, with a slightly different wall. Swiping the floor moves one area at a time, however hard the swipe; stroking a guinea pig pets it instead. Dots under the pen show which area is showing, which are locked (outlined) and which have a guinea pig that wants something. A locked area is veiled, with a sign saying how many different guinea pigs open it. Guinea pigs fill the areas in the order they joined the herd, so when one leaves, the next one along moves up into its area. When a guinea pig in another area is popcorning or is ready to evolve, the line under the tray says which area, and tapping it slides there.
- **Fullscreen:** a button on the pen hides the header, the tab bar and the buttons, leaving the pen, a small earnings pill with Collect, and the veggie tray. The same button or Android's back button leaves it. The status bar stays, because hiding it left Android's tab bar sitting too high, with a gap under it, after fullscreen ended.
- **Feel:** haptics through `expo-haptics` (a tick while stroking or dragging, a thud for evolving, a success buzz for collecting, a reject buzz for the wrong veggie). On Android they use the system haptics, which follow the phone's touch-feedback setting and need no vibrate permission.
- **Screen:** the earnings bar sits above the pen, and the pen fills the screen above the tray. The whole pen (floor, walls, items and every guinea pig) is one Skia canvas, redrawn every frame on the UI thread as a single picture. Each guinea pig and item is drawn from an image rendered once from its vector art and kept while the app runs. Guinea pigs wander on the UI thread, waddling while they walk. While one popcorns it has the zoomies too: a few dashes at full speed with a bigger waddle and a puff of dust behind it, then a hop or two with a twist in the air, sometimes turning around, and off again. Things nearer the front draw over those behind, and bubbles, reactions and invisible touch targets that follow each guinea pig sit in a layer above. This replaced a canvas per guinea pig, which made guinea pigs flash white as they passed each other and sometimes left the pen blank when the tab opened. "Choose pigs", "Decorate" and "Open a pack" (which goes to the opening screen) sit under the tray; "Needs now", "Popcorn now" and "+12 hours" are for testing.
- **Code:** `src/game/herd.ts`, `src/game/evolve.ts`, `collect`/`addToHerd`/`removeFromHerd`/`decorate`/`evolve`/`careFor`/`catchPopcorn` in `game-state.ts`, `src/features/herd/` (the scene in `pen-scene.tsx`, area geometry in `pen.tsx`, sprites in `sprites.tsx`), `src/features/cards/item-art.tsx`, `src/features/feel/haptics.ts`, and the `/choose-herd`, `/decorate/[spot]` and `/evolved/[id]` modal routes.

**Daily goals (2026-12-04).** Chosen by the user to give each day a few small things to aim for:
- Three goals a day from a pool: feed or pet guinea pigs, catch a guinea pig popcorning, collect from the herd, open packs, find a new card, breed. Only goals the player can do right now are picked.
- Each goal shows its progress and a link to where it's done ("Herd ›"). A finished goal has a Claim button that pays coins, and claiming all three unlocks a bonus. New goals come at local midnight, with a countdown.
- A "Goals 1/3" pill on the pack and herd screens opens the goals screen. It lights up with a dot when something can be claimed.
- **Code:** `src/game/goals.ts`, `claim` in `game-state.ts`, `src/features/goals/` and the `/goals` modal route.

**Cavy Show (built, then removed 2026-12-04).** A light daily show was built, then removed (section 3 says why). Its code (`show.ts`, `src/features/show/`, the Show tab) is deleted, and saves drop its results.

**Juicier pack opening (2026-12-04).** Chosen by the user to make opening feel bigger:
- **Build-up:** when a pack holds a holo or full art, or is a lucky pack, it shakes harder and harder with a glow behind it (gold for lucky, otherwise the color of the best card's finish) and rumbling haptics, then bursts open. Plain packs open as before, so the build-up itself is a hint.
- **Lucky packs** show a "✨ Lucky pack! ✨" banner in the bottom bar while the cards are revealed, and "✨ Lucky pack!" in the headline over the final spread. It used to sit near the top, over the tray of revealed cards and the spread (moved 2026-12-07).
- **Haptics** for tearing the pack and turning each card over.
- **Code:** `src/features/pack-opening/`.

**Set 1 and pack art (2026-12-04).** The game plays set 1, "Meet the Herd". [set-1-meet-the-herd.md](set-1-meet-the-herd.md) lists every card and explains the choices.
- **Set data:** `src/game/sets/meet-the-herd.ts`. A set (`CardSet` in `card-set.ts`) now carries its pack design too, and `rules.ts` picks the set the game plays.
- **Pack art:** the pack screen draws the set's own wrapper colors, title and illustration (`src/features/pack-opening/pack-art.tsx`). A new set adds a `PackDesign` and an illustration.
- **New art:** three hair types (Silkie, Texel, Coronet), the Brindle pattern, six poses for the full-art cards (`pose` on a card, drawn by `PigArt`) and ten new items.
- **Tests:** `set.test.ts` checks the set's shape. The other logic tests use the placeholder set as a fixture.

**Play-test round (2026-12-07).** The user play-tested and sent a list of fixes. All are built, apart from the three decided without building (section 2: free veggies, no copy cap, cosmetics later).
- **Coins.** Treats are renamed coins everywhere, with a drawn gold coin instead of the carrot. The coins pill no longer drops its number: it keeps a fixed width with even-width digits, and whenever the amount changes it bumps and floats "−10" in red or "+13" in green, so spending is obvious.
- **Packs tab.** The tab shows the set's pack as a still picture, with free packs ("2 ready" or a countdown) under it. The button says what it uses: "Open a free pack", with a note that free packs always go first, or "Buy a pack for 10 coins". With nothing to open, the pack greys out and a box says how many more coins a pack needs, with a button to the herd. Each thing is shown once: the coins only in the pill at the top, the countdown only on the free packs line.
- **Opening screen.** A pack opens on its own full-screen route (`/open-pack`), with no tab bar, and the back gesture is blocked from the tear until the last card, so a pack can't be left half-opened. Its top bar says what paid for it ("Free pack" or "Bought for 10"). Paying with coins is hard to miss: as the pack tears, coins fly from the coins pill into it and a big red "−10" pops up over it and floats away. Every card waits face down for a tap to turn it over (special finishes glow), and none turns over on its own, so a tap meant to flip a card can't send it away instead. The top card follows the finger and flies off when swiped past a third of its width or flicked, and springs back otherwise; a tap also works. Any card already revealed can be tapped, in the tray while revealing or in the spread at the end, to bring it up large with its details on a light panel; drag tilts it and a tap puts it back. The end says how many cards were new and offers "Open another" with what it will use, or, after the last pack, when the next free one comes.
- **Breeding.** Pressing Breed slides the two parents together with a heart pop and a haptic, about half a second, then the baby turns over quickly. "Breed again · N more" breeds the same pair right there, as long as spares last, so breeding many times in a row is quick.
- **Combining.** The Breed tab has a switch, "Breed guinea pigs | Combine items". 3 spare items of one rarity combine into a random item one rarity up (for set 1: ●→●●, ●●→●●●, ●●●→●●●●). A spare is a copy beyond the first that isn't in the pen. Each rarity's panel shows the spares, what it can make with each chance (unfound items unnamed), the chance of a new item, and "Combine 3" or how many more spares it needs. The game picks which spares go in, from the items the player has most of. "Combine again" works like "Breed again".
- **Pen basics.** So the best pen isn't just the rarest items: each item counts as one of four basics, hay, water, food or a hideout (`basicOf` in `herd.ts`), and an area with all four counts its comfort twice. A common Hay Pile can be worth more than a second rare toy. Decorating shows each area's basics and what it still needs, tags each item with its basic, and sorts items by the comfort they'd add in that spot, bonus included. Item cards name their basic.
- **Popcorn.** Zoomies are now popcorn, the real word for a guinea pig's happy jump: the guinea pig hops on the spot over and over, darting a little way and twisting in the air, until it's tapped ("Popcorn! Tap!") or time's up.
- **Sounds.** "Chut chut" and "Yum!" are gone. Guinea pigs wheek (a loud whistle) when they expect food, purr when petted or content, and chut while exploring. The game keeps wheeks for food and greetings, and shows hearts for pets. Purring could be added for pets later.
- **Pen swiping.** A swipe moves exactly one area, however hard: a flick, or a drag past a quarter of the way, moves to the next area, and anything less springs back. It used to carry on by the flick's speed, which skipped from area 1 to 3.
- **Herd screen.** The status line under the tray is shorter and shrinks to fit, so "Happy pigs earn more" is no longer cut off.
- **Tab icon.** The Herd tab's paw print, which says dog, is now a drawn guinea pig silhouette (`assets/images/tabIcons/guinea-pig*.png`).
- **Tab glitches.** Quick tab switching flashed half-drawn frames. The fixes: the Packs tab has no Skia canvas at all; the opening screen's canvas isn't opaque (on Android an opaque canvas is a SurfaceView, which lags behind screen changes); the herd stays mounted for 8 seconds after its tab is left, so flicking back doesn't rebuild the pen; and the tab bar's ripple is the app's beige, not Android's default blue.
- **Code:** `src/game/coins.ts`, `src/game/combine.ts`, `src/features/coins/`, `src/features/pack-opening/packs-home.tsx` and `pack-opening-screen.tsx`, `src/features/breeding/combine-screen.tsx`, `src/features/herd/basics.ts`, `src/hooks/use-lingering.ts`, and the `/open-pack`, `/baby/[id]` and `/combined/[id]` routes.

**Release prep (2026-12-07).** After a v1 readiness review ([v1-release-checklist.md](v1-release-checklist.md)), the user asked for the cleanup and for everything the review called worth adding before launch:
- **Icons and splash:** drawn from the game's own art (Cookie in front of a gold card) by `npm run make-art`, which renders `PigArt` with Skia's CanvasKit build under Jest (`scripts/art/`). It writes the launcher icon, the adaptive icon's layers (the foreground inside Android's safe circle), a monochrome icon for themed icons, the splash image, the notification icon and the 512 px store icon (`docs/store/`). The app is named "Cavy Cards", and it's light-only (`userInterfaceStyle: light`), so system dialogs match its cream screens.
- **Test tools:** the pack-opening screen's rendering aids (frame rate, cached art, all holo and so on), shown only in development and in `preview` builds (`EXPO_PUBLIC_TEST_TOOLS` in eas.json); a store build has none. Game cheats moved to Settings' hidden menu.
- **Builds and updates:** eas.json has `preview` (an APK, with test tools) and `production` (an app bundle, version code raised by EAS) profiles, each on its own update channel. expo-updates is in the app, with the `fingerprint` runtime policy, so new sets can ship as updates. Its update checks send a random per-install ID to Expo's servers (section 7).
- **First-run guide** (`src/features/guide/`): one short tip at a time, where it's useful. The Packs tab welcomes a new player, then points to the herd until they've been there, then asks about reminders once the free packs are used up, then mentions daily goals. The Herd tab explains how the herd earns, then suggests decorating when there's an item and the pen is bare, then explains evolving when someone is first ready. The Binder has one tip. Which tip shows is a tested pure function (`tips.ts`); "Got it" dismisses a tip for good, saved apart from the game.
- **Reminders** (`src/game/reminders.ts`, tested; `src/features/reminders/`): local notifications when the next free pack is ready (or, with one waiting, when they're full) and when the herd's coins are full, found by searching `accrue` itself. None between 8 pm and 9 am: a reminder due then waits for 9. Off until the player says yes, and the game asks once. The schedule is redone whenever the free packs, herd, pen or earnings change, and as the app goes to the background; reminders that come due while the game is open aren't shown.
- **Settings** (`/settings`, from a gear on the Packs tab): vibration and reminders switches, Show tips again, Pack odds, the privacy policy (`/privacy`, also in [privacy-policy.md](privacy-policy.md)), the version, and Start over, which asks twice. Settings are saved apart from the game, so starting over keeps them.
- **Cheat menu** (`src/features/settings/cheats.ts`): seven quick taps on the version line in Settings show a Cheats section (tap counting in `secret-taps.ts`, tested): fill free packs, add 500 coins, the herd wants something now, popcorn within 20 seconds, and skip 12 hours. Every build has it, the store one included. It's hidden again when the app reopens. If the game ever sells anything, store builds must lose it.
- **Safety:** a crash shows a "Try again" screen (`ErrorBoundary` in the root layout). Before a save is upgraded, or if it can't be read, the raw save is copied to `cavy-cards/game-backup-v<version>` (or `-unreadable`) first (`src/game/save-backup.ts`, tested); Start over copies it to `cavy-cards/game-backup-reset`. Nothing restores them yet.

**Version 2:** accounts and trading on Supabase. Pack openings then happen on the server so players can't edit their save to get cards. With kids in scope, accounts and trading need care (section 7). Cosmetics for each guinea pig could come then too, maybe paid for with duplicate cards (asked 2026-12-07).

**Later:** more sets, each with its own theme and pack art, shipped through EAS Update. A show mode could return as a design of its own (section 3).

## 5. Tech stack

Already installed in the template: expo-router, react-native-reanimated, react-native-gesture-handler, react-native-worklets.

To add (always with `npx expo install`, and check docs for SDK 58 first, as AGENTS.md says; these library names come from research, not checked against this SDK):

| Purpose | Library |
|---|---|
| Drawing cards, pigs, holo shader | `@shopify/react-native-skia` |
| Tilt input for holo effect | `expo-sensors` |
| Ready-made holo card (Skia + Reanimated + Gesture Handler + expo-sensors) | `@0610studio/expo-holographic-card` (evaluate it, or use it as a reference) |
| Game state / saving on the device | `zustand` + `expo-sqlite/kv-store` (chosen over `react-native-mmkv`: it's an Expo module, it's in Expo Go, and it has synchronous reads) |
| Local reminders | `expo-notifications` (added 2026-12-07) |
| Shipping new sets without a store release | `expo-updates` (added 2026-12-07) |
| Backend (version 2) | Supabase: Postgres transactions for trades, TypeScript server functions for pack openings |

Notes:
- Libraries with native code need a development build, not Expo Go.
- No ad or purchase libraries: the game is fully free (decided 2026-12-04).
- Calculate time-based progress (free packs, the herd's earnings, growth, needs and popcorn, daily goals) from saved timestamps when the app opens.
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

Decided 2026-12-04: the game is fully free (no ads, nothing to buy), kids are in scope, and it's Android only.
- **Loot boxes:** packs can't be bought with money, or with anything bought with money. So the rules for paid random items don't apply: Google Play's odds disclosure for paid random items, and countries such as Belgium that restrict paid loot boxes. The odds screen stays anyway, because players like to see the odds.
- **Families policy:** with kids in scope, the target audience in the Play Console will include children, so the app must meet Google Play's Families policy. Version 1 has no ads, no accounts and no analytics, so the main points are:
  - collect no data from players, and publish a privacy policy that says so;
  - keep the content suitable for children;
  - check any SDK added later is allowed in apps for children.

  Check the current policy when preparing the store listing.
- **What leaves the phone (2026-12-07):** only expo-updates' update checks, which send the platform, the runtime version, the channel and a random per-install ID (`EAS-Client-ID`) to Expo's servers, along with the IP address any request shows. Reminders are local notifications. The privacy policy says this, and the Data safety form will most likely need "Device or other IDs" declared. To say "no data collected" instead, remove expo-updates and ship sets as store releases. [v1-release-checklist.md](v1-release-checklist.md) has the rest of the Play Console list.
- **Version 2 (accounts and trading):** with children playing, this needs care: what data accounts collect, parental consent where the law requires it, and no free chat between players. Decide how before building it.
- **Don't add later:** selling coins or packs would make packs paid loot boxes and bring back the rules above.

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

Answered on 2026-12-04: the first set's size and theme, kids (in scope), money (fully free), the Cavy Show (removed) and iOS (Android only). Still open:
- Art direction: the user is happy with the current art for now and may revisit the palette, outlines and card frame later.
- The placeholder numbers (odds, prices, earnings, growth times), after play-testing.
- How accounts and trading in version 2 should work with kids in scope.
- A third kind of card, such as food (asked 2026-12-07). Claude recommended against it for v1: a food card used up when fed clashes with free veggies and with cards being for collecting, and adding a kind of card later doesn't wipe saves. [v1-release-checklist.md](v1-release-checklist.md) has the reasoning.
- Whether to keep expo-updates, which means declaring a random per-install ID in the Data safety form (section 7).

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
