# Set 1: "Meet the Herd"

**Status:** decided and built (2026-12-04). This is the set the game plays. The cards are in `src/game/sets/meet-the-herd.ts`, and `src/game/__tests__/set.test.ts` checks the shape described below. The tables at the end come straight from that file.

Card ids are the names in lower case (`biscuit`, `hay-pile`). Saves store them, so **an id never changes once the set is released**. Names, colors, backgrounds and art can still change before then.

## Theme and pack

A first set that introduces every breed and coat pattern in the game. Later sets can follow a theme (seasons, farm life) and bring breeds back in new colors, poses and backgrounds.

Each set has its own pack, described by a `PackDesign` in the set (`src/game/card-set.ts`): the wrapper's colors, the ink, the label's colors and which illustration it uses. The illustrations are drawn in `src/features/pack-opening/pack-art.tsx`. A new set adds a design and an illustration there.

This set's pack is peach, cream and mint. Its label reads "CAVY CARDS" and "MEET THE HERD", with a scene of three guinea pigs of different breeds meeting in the hay under a warm sky (an Abyssinian, a Peruvian and an American), and "Set 1 · 5 cards" at the bottom.

## Shape

**100 cards:** 80 guinea pigs and 20 items.
- 001–074: guinea pigs, grouped by breed.
- 075–080: the six full-art cards.
- 081–100: items for the herd's pen.

| Rarity | Finish | Guinea pigs | Items | All | Share |
|---|---|---|---|---|---|
| ●○○○○ | Plain | 30 | 8 | 38 | 38% |
| ●●○○○ | Plain | 22 | 6 | 28 | 28% |
| ●●●○○ | Gold frame | 13 | 4 | 17 | 17% |
| ●●●●○ | Holo | 9 | 2 | 11 | 11% |
| ●●●●● | Full art | 6 | 0 | 6 | 6% |

**Why this split:** collectible card games use a pyramid. Magic: The Gathering sets run about 41–45% commons, 28–30% uncommons, 20–24% rares and 6–7% mythic rares. For example, a 2012 Wizards design column describes a 145-card set as 60 commons, 40 uncommons, 35 rares and 10 mythics. Cavy Cards has five tiers rather than four, so the "rare" share is split between gold frame and holo: 17% + 11% = 28%, close to Magic's rares and mythics together. Full art is the 6% top tier, like mythics.

**Breeds and patterns:**
- **8 breeds:** American 12, Abyssinian 11, Teddy 11, Peruvian 10, Silkie 10, Texel 10, Coronet 9, Skinny pig 7 (each count includes that breed's full-art cards).
- **9 coat patterns:** Self, Dutch, Agouti, Tortoiseshell, Tort & White, Roan, Brindle, Himalayan, Dalmatian.
- **Hair types:** the five the game could already draw (American, Abyssinian, Teddy, Peruvian, Skinny) plus the three long-haired show breeds, each easy to tell apart: Silkie (long and smooth, swept back), Texel (long curls) and Coronet (long, with a crest on the head). **Brindle** (red and black hairs mixed) is the one new pattern.
- **Left out:**
  - **Rex** was in the draft, but drawn in this style its short, wiry coat would look the same as Teddy's. The two breeds look alike in life too. Its four cards' names went to other cards: Pickle (Teddy, Roan), Freckles (Peruvian, Dalmatian), Cocoa (Skinny pig, Self) and Scruff (Abyssinian, Agouti).
  - **Baldwin** would look the same as a Skinny pig.
  - A later set can bring either back with art that sets it apart.

**Built for breeding:**
- Every breed and every pattern appears among the ●○○○○ and ●●○○○ cards (tested), so players get spare parents for every trait, and breeding can aim for any rare card.
- For example, to aim for Opal (Silkie, Dalmatian, holo), breed a Silkie (Honey, Fern, Satin or Caramel, all common) with a Dalmatian (Dot or Marble).
- The rares are the showiest combinations: long or curly coats with Himalayan, Dalmatian or roan, and the hairless Skinny pigs.

**Repeated combinations:** 69 of the 72 breed and pattern pairs are used. Ten pairs have a second card in another color, mostly commons, such as Biscuit (golden) and Custard (cream), both American Self. Breeding can't aim between those, because color isn't a trait. Lavender, a gold-frame lilac American Self, is the rare color variant.

## Full-art cards: guinea pig behaviors

Each full-art card is named for a real guinea pig behavior and drawn doing it, with small effects around it. These are the moments players also see in the herd (popcorning and wheeking).

| No. | Card | Behavior | How it's drawn |
|---|---|---|---|
| 075 | Popcorn | Popcorning, a happy jump | In the air, tilted, with motion arcs and sparkles |
| 076 | Zoomie | Zoomies, a burst of running | Leaning forward, with speed lines and dust |
| 077 | Wheekers | Wheeking, calling for food | Head up, mouth open, with sound arcs and a note |
| 078 | Rumble | Rumblestrutting, a swaying strut | Raised up, with a wavy rumble line |
| 079 | Pancake | Flopping, stretched out relaxed | Flat, eyes closed, back feet out behind |
| 080 | Purrcy | Purring, content | Happy eyes, hum marks and a heart |

- **Unique combinations:** each full-art card is a breed and pattern no other card has (tested), so breeding can aim for it like any rare. For example, for Wheekers (Silkie, Tort & White), breed a Silkie with a Tort & White.
- **Poses only on full art:** only full-art cards have poses (tested). The pose is part of the card (`pose` in `src/features/cards/types.ts`), drawn by `PigArt` in `src/features/cards/pig-art.tsx`. In the herd, every guinea pig uses the standard pose.

## Items

**20 items, one card in five.** Items share each rarity's pulls with the guinea pigs, so a pack holds about one item on average. With 18 spots in the full pen, there are enough items to fill every spot with something different. The best ones are rare, so decorating stays something to work toward.

**Picking the items:**
- They're the things real guinea pigs need and love: hay, food and fresh veg, water, hideouts, beds, things to chew and the odd treat.
- Everyday basics are common. Cozy hideouts and beds are rare.
- The top item is a cardboard castle, a classic thing owners build.
- No item is full art: the top rarity is for guinea pigs in action.

**Comfort:** an item's rarity sets how much comfort it adds to the pen (+1, +2, +4 or +7 for these rarities). Each point makes the herd earn, and hold, 4% more.

**Pen basics (2026-12-07):** so filling the pen isn't only about the rarest items, 13 items count as one of four basics: hay, water, food or a hideout. An area with all four counts its comfort twice. The cheapest full set is four commons (Hay Pile, Water Bottle, Carrots, Cardboard Box), and Water Bottle is the only water, so even a pen of rare items wants one. The table below lists each item's basic.

**Combining (2026-12-07):** 3 spare items of one rarity combine into a random item one rarity up, so spare commons still lead somewhere. In this set that's ●→●● (6 items), ●●→●●● (4) and ●●●→●●●● (2).

## The pen's areas

The pen has three areas, each with room for 6 guinea pigs and 6 items:
- the first is open from the start;
- the second opens at **25** different guinea pigs found, and the third at **50**, of the set's 80. Items don't count.

**Why these numbers:** a simulation of pack openings found players reach 25 different guinea pigs around day 2 and 50 around day 5 (median, at 4 packs a day). So:
- every area opens within the first week;
- players always have more guinea pigs than room, and choosing who lives in the pen matters.

## How long the set takes

Simulated with the game's own draw code and today's placeholder odds, guarantees and lucky packs (`src/game/rules.ts`): 300 runs for packs only, 40 for each breeding variant. Days count the 2 packs a new player starts with.

The two pack rates:
- **4 a day:** the 2 free packs plus 2 bought with herd coins.
- **6 a day:** a keen player, adding daily goals and more herd coins.

**Days to finish all 100 cards, at 4 packs a day:**

| | Median | Luckiest 10% | Unluckiest 10% |
|---|---|---|---|
| Packs only | 60 | 40 | 92 |
| Plus breeding | 54 | 34 | 89 |
| Plus breeding and evolving | 24 | 13 | 55 |

**At 6 packs a day:** median 40 days for packs only, 32 with breeding and 15 with both.

**What the simulated player does:**
- **Breeding:** whenever spares allow a pair likely to give a missing card.
- **Evolving:** keeps the herd full with their rarest guinea pigs, mostly happy, and evolves each one as soon as it's ready.

**What this shows:**
- Evolving matters most. It turns commons into rarer cards one step at a time, so a player who uses the herd finishes in about a month.
- Breeding alone helps little at the slow end: the last cards are holos and full arts, and a bred baby is holo only 3% of the time and full art 1%.
- These numbers will move when the odds are tuned after play-testing.

## Art

All of it is drawn in code from layered vector shapes, in the existing style. It's a first pass the user can revisit.
- **Hair:** Silkie (a long swept coat with a scalloped hem and strands), Texel (long ringlets with a rough outline) and Coronet (a long coat with a pale crest).
- **Pattern:** Brindle, short strokes of the accent color.
- **Poses:** six, for the full-art cards.
- **Items:** ten new pictures, from a cardboard box to a castle.
- **Pack:** the pack illustration.

## Names

Food and garden names, keeping the placeholder cards' names and ids so players' copies carry over. **Oreo became Cookie**, because Oreo is a trademark; saves are upgraded to match. The list avoids brands and well-known characters, but check it again before launch, along with the game's name.

## Sources

- Making Magic, "Nuts & Bolts: Higher Rarities" (Wizards of the Coast, 2012), the 145-card example: https://magic.wizards.com/en/news/making-magic/nuts-bolts-higher-rarities-2012-02-27
- Set sizes by rarity, from Magic set lists: https://tappedout.net/mtg-articles/2020/apr/30/pattern-recognition-150-set-sizes
- Magic rarities overview: https://draftsim.com/mtg-rarity/

## Breed × pattern

Card numbers and rarity for each combination. Empty cells are combinations this set leaves for later.

| | Self | Dutch | Agouti | Tortoiseshell | Tort & White | Roan | Brindle | Himalayan | Dalmatian |
|---|---|---|---|---|---|---|---|---|---|
| **American** | 001 ●○○○○<br>007 ●○○○○<br>012 ●●●○○ | 002 ●○○○○<br>008 ●○○○○ | 003 ●○○○○ | 004 ●○○○○ | 005 ●○○○○ | 006 ●○○○○ | 009 ●●○○○ | 010 ●●○○○ | 011 ●●○○○ |
| **Abyssinian** | 013 ●○○○○<br>018 ●○○○○ | 015 ●○○○○ | 014 ●○○○○<br>017 ●○○○○ | 019 ●●○○○ | 016 ●○○○○ | 020 ●●○○○ | 021 ●●○○○ | 022 ●●●○○ | 023 ●●●●○ |
| **Teddy** | 024 ●○○○○<br>031 ●○○○○ | 025 ●○○○○<br>032 ●○○○○ | 026 ●○○○○ | 029 ●○○○○ | 027 ●○○○○ | 030 ●○○○○ | 028 ●○○○○ | 034 ●●●●○ | 033 ●●○○○ |
| **Peruvian** | 035 ●○○○○<br>037 ●○○○○ | 041 ●●●○○ | 040 ●●●○○ | 036 ●○○○○ | 043 ●●●●○ | 039 ●●○○○ | 038 ●●○○○ | 075 ●●●●● | 042 ●●●○○ |
| **Silkie** | 046 ●○○○○<br>047 ●○○○○ | 045 ●○○○○ | 044 ●○○○○ | 049 ●●●○○ | 077 ●●●●● | 048 ●●○○○ | 050 ●●●○○ | 052 ●●●●○ | 051 ●●●●○ |
| **Texel** | 053 ●●○○○<br>056 ●●○○○ | 054 ●●○○○ | 055 ●●○○○ | 057 ●●○○○ | 058 ●●●○○ | 059 ●●●●○ | 076 ●●●●● | 060 ●●●●○ | 079 ●●●●● |
| **Coronet** | 061 ●●○○○ | 064 ●●○○○ | 080 ●●●●● | 067 ●●●●○ | 062 ●●○○○ | 063 ●●○○○ | 065 ●●●○○ | 066 ●●●○○ | 078 ●●●●● |
| **Skinny pig** | 070 ●●○○○<br>074 ●●●●○ | 068 ●●○○○ |  | 069 ●●○○○ | 073 ●●●○○ |  |  | 071 ●●●○○ | 072 ●●●○○ |

## Every guinea pig

| No. | Name | Breed | Pattern | Colors | Rarity | Finish |
|---|---|---|---|---|---|---|
| 001 | Biscuit | American | Self | Golden | ●○○○○ | Plain |
| 002 | Cookie | American | Dutch | Black and white | ●○○○○ | Plain |
| 003 | Peanut | American | Agouti | Golden agouti | ●○○○○ | Plain |
| 004 | Ginger | American | Tortoiseshell | Red and black | ●○○○○ | Plain |
| 005 | Clover | American | Tort & White | Red, black and white | ●○○○○ | Plain |
| 006 | Smudge | American | Roan | Blue roan | ●○○○○ | Plain |
| 007 | Custard | American | Self | Cream | ●○○○○ | Plain |
| 008 | Mango | American | Dutch | Ginger and white | ●○○○○ | Plain |
| 009 | Truffle | American | Brindle | Red and black brindle | ●●○○○ | Plain |
| 010 | Snowdrop | American | Himalayan | White, chocolate points | ●●○○○ | Plain |
| 011 | Dot | American | Dalmatian | White, black spots | ●●○○○ | Plain |
| 012 | Lavender | American | Self | Lilac | ●●●○○ | Gold frame |
| 013 | Rusty | Abyssinian | Self | Red | ●○○○○ | Plain |
| 014 | Bramble | Abyssinian | Agouti | Silver agouti | ●○○○○ | Plain |
| 015 | Domino | Abyssinian | Dutch | Black and white | ●○○○○ | Plain |
| 016 | Patches | Abyssinian | Tort & White | Red, black and white | ●○○○○ | Plain |
| 017 | Scruff | Abyssinian | Agouti | Cinnamon agouti | ●○○○○ | Plain |
| 018 | Blackberry | Abyssinian | Self | Black | ●○○○○ | Plain |
| 019 | Nutmeg | Abyssinian | Tortoiseshell | Red and black | ●●○○○ | Plain |
| 020 | Pepper | Abyssinian | Roan | Blue roan | ●●○○○ | Plain |
| 021 | Bracken | Abyssinian | Brindle | Red and black brindle | ●●○○○ | Plain |
| 022 | Frost | Abyssinian | Himalayan | White, black points | ●●●○○ | Gold frame |
| 023 | Speckle | Abyssinian | Dalmatian | White, black spots | ●●●●○ | Holo |
| 024 | Fudge | Teddy | Self | Chocolate | ●○○○○ | Plain |
| 025 | Teacake | Teddy | Dutch | Red and white | ●○○○○ | Plain |
| 026 | Crumble | Teddy | Agouti | Golden agouti | ●○○○○ | Plain |
| 027 | Sprout | Teddy | Tort & White | Red, black and white | ●○○○○ | Plain |
| 028 | Bean | Teddy | Brindle | Red and black brindle | ●○○○○ | Plain |
| 029 | Toffee | Teddy | Tortoiseshell | Red and black | ●○○○○ | Plain |
| 030 | Pickle | Teddy | Roan | Strawberry roan | ●○○○○ | Plain |
| 031 | Nugget | Teddy | Self | Golden | ●○○○○ | Plain |
| 032 | Humbug | Teddy | Dutch | Black and white | ●○○○○ | Plain |
| 033 | Marble | Teddy | Dalmatian | White, black spots | ●●○○○ | Plain |
| 034 | Mochi | Teddy | Himalayan | White, black points | ●●●●○ | Holo |
| 035 | Maple | Peruvian | Self | Red | ●○○○○ | Plain |
| 036 | Cinnamon | Peruvian | Tortoiseshell | Red and black | ●○○○○ | Plain |
| 037 | Coconut | Peruvian | Self | White | ●○○○○ | Plain |
| 038 | Willow | Peruvian | Brindle | Red and black brindle | ●●○○○ | Plain |
| 039 | Velvet | Peruvian | Roan | Strawberry roan | ●●○○○ | Plain |
| 040 | Hazel | Peruvian | Agouti | Golden agouti | ●●●○○ | Gold frame |
| 041 | Waffles | Peruvian | Dutch | Red and white | ●●●○○ | Gold frame |
| 042 | Freckles | Peruvian | Dalmatian | White, black spots | ●●●○○ | Gold frame |
| 043 | Primrose | Peruvian | Tort & White | Red, black and white | ●●●●○ | Holo |
| 044 | Honey | Silkie | Agouti | Golden agouti | ●○○○○ | Plain |
| 045 | Fern | Silkie | Dutch | Chocolate and white | ●○○○○ | Plain |
| 046 | Satin | Silkie | Self | Buff | ●○○○○ | Plain |
| 047 | Caramel | Silkie | Self | Golden | ●○○○○ | Plain |
| 048 | Pebble | Silkie | Roan | Blue roan | ●●○○○ | Plain |
| 049 | Juniper | Silkie | Tortoiseshell | Red and black | ●●●○○ | Gold frame |
| 050 | Treacle | Silkie | Brindle | Red and black brindle | ●●●○○ | Gold frame |
| 051 | Opal | Silkie | Dalmatian | White, black spots | ●●●●○ | Holo |
| 052 | Meringue | Silkie | Himalayan | White, chocolate points | ●●●●○ | Holo |
| 053 | Ringlet | Texel | Self | Cream | ●●○○○ | Plain |
| 054 | Shortbread | Texel | Dutch | Red and white | ●●○○○ | Plain |
| 055 | Moss | Texel | Agouti | Silver agouti | ●●○○○ | Plain |
| 056 | Brownie | Texel | Self | Chocolate | ●●○○○ | Plain |
| 057 | Pretzel | Texel | Tortoiseshell | Red and black | ●●○○○ | Plain |
| 058 | Poppy | Texel | Tort & White | Red, black and white | ●●●○○ | Gold frame |
| 059 | Wisp | Texel | Roan | Blue roan | ●●●●○ | Holo |
| 060 | Sugarplum | Texel | Himalayan | White, chocolate points | ●●●●○ | Holo |
| 061 | Marigold | Coronet | Self | Golden | ●●○○○ | Plain |
| 062 | Saffron | Coronet | Tort & White | Red, black and white | ●●○○○ | Plain |
| 063 | Bluebell | Coronet | Roan | Blue roan | ●●○○○ | Plain |
| 064 | Buttercup | Coronet | Dutch | Golden and white | ●●○○○ | Plain |
| 065 | Thistle | Coronet | Brindle | Red and black brindle | ●●●○○ | Gold frame |
| 066 | Blossom | Coronet | Himalayan | White, black points | ●●●○○ | Gold frame |
| 067 | Tiara | Coronet | Tortoiseshell | Red and black | ●●●●○ | Holo |
| 068 | Sesame | Skinny pig | Dutch | Pink and chocolate skin | ●●○○○ | Plain |
| 069 | Raisin | Skinny pig | Tortoiseshell | Pink, red and black skin | ●●○○○ | Plain |
| 070 | Cocoa | Skinny pig | Self | Chocolate skin | ●●○○○ | Plain |
| 071 | Tofu | Skinny pig | Himalayan | Pale skin, dark points | ●●●○○ | Gold frame |
| 072 | Bonbon | Skinny pig | Dalmatian | Pink skin, dark spots | ●●●○○ | Gold frame |
| 073 | Jellybean | Skinny pig | Tort & White | Pale, ginger and dark skin | ●●●○○ | Gold frame |
| 074 | Pip | Skinny pig | Self | Pink skin | ●●●●○ | Holo |
| 075 | Popcorn | Peruvian | Himalayan | White, black points | ●●●●● | Full art |
| 076 | Zoomie | Texel | Brindle | Red and black brindle | ●●●●● | Full art |
| 077 | Wheekers | Silkie | Tort & White | Red, black and white | ●●●●● | Full art |
| 078 | Rumble | Coronet | Dalmatian | White, black spots | ●●●●● | Full art |
| 079 | Pancake | Texel | Dalmatian | White, black spots | ●●●●● | Full art |
| 080 | Purrcy | Coronet | Agouti | Golden agouti | ●●●●● | Full art |

## Every item

| No. | Name | Use | Rarity | Finish | Comfort | Basic |
|---|---|---|---|---|---|---|
| 081 | Hay Pile | Bedding | ●○○○○ | Plain | +1 | Hay |
| 082 | Pellet Bowl | Food | ●○○○○ | Plain | +1 | Food |
| 083 | Carrots | Food | ●○○○○ | Plain | +1 | Food |
| 084 | Water Bottle | Drink | ●○○○○ | Plain | +1 | Water |
| 085 | Cardboard Box | Hideout | ●○○○○ | Plain | +1 | Hideout |
| 086 | Paper Balls | Toy | ●○○○○ | Plain | +1 | – |
| 087 | Chew Sticks | Toy | ●○○○○ | Plain | +1 | – |
| 088 | Cucumber | Food | ●○○○○ | Plain | +1 | Food |
| 089 | Peaflakes | Treat | ●●○○○ | Plain | +2 | Food |
| 090 | Dandelions | Treat | ●●○○○ | Plain | +2 | Food |
| 091 | Willow Ball | Toy | ●●○○○ | Plain | +2 | – |
| 092 | Hay Rack | Feeder | ●●○○○ | Plain | +2 | Hay |
| 093 | Wooden Bridge | Furniture | ●●○○○ | Plain | +2 | – |
| 094 | Fleece Blanket | Bedding | ●●○○○ | Plain | +2 | – |
| 095 | Hidey House | Hideout | ●●●○○ | Gold frame | +4 | Hideout |
| 096 | Fleece Tunnel | Hideout | ●●●○○ | Gold frame | +4 | Hideout |
| 097 | Cuddle Cup | Bed | ●●●○○ | Gold frame | +4 | – |
| 098 | Herb Garden | Food | ●●●○○ | Gold frame | +4 | Food |
| 099 | Hammock | Bed | ●●●●○ | Holo | +7 | – |
| 100 | Cardboard Castle | Hideout | ●●●●○ | Holo | +7 | Hideout |
