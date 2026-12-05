# Set 1 draft: "Meet the Herd"

**Status:** a draft for the user to edit (2026-12-04). Nothing in the game uses it yet; the game still plays the 10 placeholder cards, two full-art test cards and 10 placeholder items. Names, combinations and rarities are all open to change.

## Theme

A first set that introduces every breed and coat pattern in the game, working title **"Meet the Herd"**. Later sets can follow a theme (seasons, a cavy show, farm life) and bring breeds back in new poses and backgrounds.

## Shape

- **64 cards:** 001–060 grouped by breed, then 4 full-art cards, 061–064.
- **Rarity:** 24 ●○○○○ and 18 ●●○○○ (plain), 10 ●●●○○ (gold frame), 8 ●●●●○ (holo), 4 ●●●●● (full art).
- **9 breeds and 9 coat patterns.** Every breed and every pattern appears among the ●○○○○ and ●●○○○ cards, so players have spare parents for every trait and breeding can aim for any rare. For example, to aim for Opal (Silkie · Dalmatian, holo), breed a Silkie (Honey, Fern or Satin, all common) with a Dalmatian (Dot or Marble).
- **The rares are the showiest combinations:** long or curly coats with Himalayan, Dalmatian or roan, and the hairless Skinny pigs.
- **Full-art cards are named for guinea pig behaviors:** Popcorn (popcorning), Zoomie (zoomies), Wheekers (wheeking) and Rumble (rumblestrutting). Each is a combination no other card uses, and breeding can aim for them like any rare. For example, for Wheekers (Silkie · Tort & White), breed a Silkie with a Tort & White.
- **Each card is a different breed and pattern,** except Lavender, a gold-frame lilac American Self: a color variant of Biscuit. Breeding can't aim between those two, because color isn't a trait.

## Items

Item cards (hay, food, toys and hideouts for the herd's pen) were added to the game on 2026-12-04, after this draft, and the draft has none yet. In the game, items are in the same pool as guinea pigs, each as likely as a guinea pig of its rarity. Adding them to this set would:
- make it bigger: 10 items, like the placeholders, would make it 74 cards;
- give fewer guinea pigs per pack, since each item takes its share of its rarity's pulls;
- make it take longer to finish than the times below, which are for the 64 guinea pigs alone.

Evolving, also added on 2026-12-04, works the other way: a guinea pig in the herd becomes a card one rarity up after 1 to 7 days. That should shorten the slow end of the set, but it isn't in the simulation yet. Simulate again once the items are chosen.

The herd's pen, also added on 2026-12-04, opens two more areas as the player finds more different guinea pigs: today at 8 and 12 found, set for the 12 placeholder guinea pigs (`HERD_RULES.areas.openAt` in `src/game/rules.ts`). With this set's 64 guinea pigs those numbers need raising, still low enough that the areas open well before the set is finished.

## How long the set takes

Simulated with today's placeholder odds, guarantees and lucky packs (`src/game/rules.ts`). Days count the 2 packs a new player starts with, then either 4 packs a day (the 2 free packs plus 2 bought with herd treats) or 6 (adding daily goals and the show).

| | Median | Luckiest 10% | Unluckiest 10% |
|---|---|---|---|
| Packs only | 149 packs (37 days at 4 a day, 24 at 6) | 95 (23 / 16 days) | 244 (60 / 40 days) |
| Breeding whenever a pair has a 5%+ chance of a new card | 137 packs (34 / 22 days), about 65 breedings | 77 (19 / 12 days) | 229 (57 / 38 days) |

The end of the set is slow because of the 4 full-art cards (about 1.25% per pack each) and the 8 holos (about 1.75% each). A bred baby is full art only 1% of the time and holo 3%, so breeding helps little there. If breeding should matter more for finishing the set, raise those odds or let rare parents raise them.

## New art needed

- **4 hair types:** Rex (short, wiry curls), Silkie (long and smooth, swept back), Texel (long curls) and Coronet (long, with a crest on the head). The game draws American, Abyssinian, Peruvian, Teddy and Skinny today.
- **1 pattern:** Brindle (red and black hairs mixed).
- **Baldwin is left out.** Drawn in this style it would look the same as a Skinny pig; a later set could give it a reason to be there.
- Colors (lilac, buff, cream, chocolate, golden) are only palette choices per card.

## Names

Food and garden names, keeping the placeholder cards' names where possible. **Oreo became Cookie**, because Oreo is a trademark. The list avoids brands and well-known characters, but check it again before launch, along with the game's name.

## Breed × pattern

Card numbers and rarity for each combination. Empty cells are combinations this set leaves for later.

| | Self | Dutch | Agouti | Tortoiseshell | Tort & White | Roan | Brindle | Himalayan | Dalmatian |
|---|---|---|---|---|---|---|---|---|---|
| **American** | 001 ●○○○○<br>010 ●●●○○ | 002 ●○○○○ | 003 ●○○○○ | 004 ●○○○○ | 005 ●○○○○ | 006 ●○○○○ | 007 ●●○○○ | 008 ●●○○○ | 009 ●●○○○ |
| **Abyssinian** | 011 ●○○○○ | 013 ●○○○○ | 012 ●○○○○ | 015 ●●○○○ | 014 ●○○○○ | 016 ●●○○○ | 017 ●●○○○ | 018 ●●●○○ | 019 ●●●●○ |
| **Teddy** | 020 ●○○○○ | 021 ●○○○○ | 022 ●○○○○ | 025 ●○○○○ | 023 ●○○○○ |  | 024 ●○○○○ | 027 ●●●●○ | 026 ●●○○○ |
| **Rex** (new art) | 028 ●○○○○ |  | 029 ●○○○○ |  |  | 030 ●○○○○ |  |  | 031 ●●●○○ |
| **Peruvian** | 032 ●○○○○ | 036 ●●●○○ | 035 ●●●○○ | 033 ●○○○○ | 038 ●●●●○ | 037 ●●○○○ | 034 ●●○○○ | 061 ●●●●● |  |
| **Silkie** (new art) | 041 ●○○○○ | 040 ●○○○○ | 039 ●○○○○ | 043 ●●●○○ | 063 ●●●●● | 042 ●●○○○ |  |  | 044 ●●●●○ |
| **Texel** (new art) | 045 ●●○○○ | 046 ●●○○○ | 047 ●●○○○ |  | 048 ●●●○○ | 049 ●●●●○ | 062 ●●●●● | 050 ●●●●○ |  |
| **Coronet** (new art) | 051 ●●○○○ |  |  | 055 ●●●●○ | 052 ●●○○○ | 054 ●●○○○ | 053 ●●●○○ |  | 064 ●●●●● |
| **Skinny** | 060 ●●●●○ | 056 ●●○○○ |  | 057 ●●○○○ |  |  |  | 058 ●●●○○ | 059 ●●●○○ |

## Every card

| No. | Name | Breed | Pattern | Colors | Rarity | Finish |
|---|---|---|---|---|---|---|
| 001 | Biscuit | American | Self | Red | ●○○○○ | Plain |
| 002 | Cookie | American | Dutch | Black and white | ●○○○○ | Plain |
| 003 | Peanut | American | Agouti | Golden agouti | ●○○○○ | Plain |
| 004 | Ginger | American | Tortoiseshell | Red and black | ●○○○○ | Plain |
| 005 | Clover | American | Tort & White | Red, black and white | ●○○○○ | Plain |
| 006 | Smudge | American | Roan | Blue roan | ●○○○○ | Plain |
| 007 | Truffle | American | Brindle | Red and black brindle | ●●○○○ | Plain |
| 008 | Snowdrop | American | Himalayan | White, chocolate points | ●●○○○ | Plain |
| 009 | Dot | American | Dalmatian | White, black spots | ●●○○○ | Plain |
| 010 | Lavender | American | Self | Lilac | ●●●○○ | Gold frame |
| 011 | Rusty | Abyssinian | Self | Red | ●○○○○ | Plain |
| 012 | Bramble | Abyssinian | Agouti | Silver agouti | ●○○○○ | Plain |
| 013 | Domino | Abyssinian | Dutch | Black and white | ●○○○○ | Plain |
| 014 | Patches | Abyssinian | Tort & White | Red, black and white | ●○○○○ | Plain |
| 015 | Nutmeg | Abyssinian | Tortoiseshell | Red and black | ●●○○○ | Plain |
| 016 | Pepper | Abyssinian | Roan | Blue roan | ●●○○○ | Plain |
| 017 | Bracken | Abyssinian | Brindle | Red and black brindle | ●●○○○ | Plain |
| 018 | Frost | Abyssinian | Himalayan | White, black points | ●●●○○ | Gold frame |
| 019 | Speckle | Abyssinian | Dalmatian | White, black spots | ●●●●○ | Holo |
| 020 | Fudge | Teddy | Self | Chocolate | ●○○○○ | Plain |
| 021 | Teacake | Teddy | Dutch | Red and white | ●○○○○ | Plain |
| 022 | Crumble | Teddy | Agouti | Golden agouti | ●○○○○ | Plain |
| 023 | Sprout | Teddy | Tort & White | Red, black and white | ●○○○○ | Plain |
| 024 | Bean | Teddy | Brindle | Red and black brindle | ●○○○○ | Plain |
| 025 | Toffee | Teddy | Tortoiseshell | Red and black | ●○○○○ | Plain |
| 026 | Marble | Teddy | Dalmatian | White, black spots | ●●○○○ | Plain |
| 027 | Mochi | Teddy | Himalayan | White, black points | ●●●●○ | Holo |
| 028 | Cocoa | Rex | Self | Chocolate | ●○○○○ | Plain |
| 029 | Scruff | Rex | Agouti | Cinnamon agouti | ●○○○○ | Plain |
| 030 | Pickle | Rex | Roan | Strawberry roan | ●○○○○ | Plain |
| 031 | Freckles | Rex | Dalmatian | White, black spots | ●●●○○ | Gold frame |
| 032 | Maple | Peruvian | Self | Red | ●○○○○ | Plain |
| 033 | Cinnamon | Peruvian | Tortoiseshell | Red and black | ●○○○○ | Plain |
| 034 | Willow | Peruvian | Brindle | Red and black brindle | ●●○○○ | Plain |
| 035 | Hazel | Peruvian | Agouti | Golden agouti | ●●●○○ | Gold frame |
| 036 | Waffles | Peruvian | Dutch | Red and white | ●●●○○ | Gold frame |
| 037 | Velvet | Peruvian | Roan | Strawberry roan | ●●○○○ | Plain |
| 038 | Primrose | Peruvian | Tort & White | Red, black and white | ●●●●○ | Holo |
| 039 | Honey | Silkie | Agouti | Golden agouti | ●○○○○ | Plain |
| 040 | Fern | Silkie | Dutch | Chocolate and white | ●○○○○ | Plain |
| 041 | Satin | Silkie | Self | Buff | ●○○○○ | Plain |
| 042 | Pebble | Silkie | Roan | Blue roan | ●●○○○ | Plain |
| 043 | Juniper | Silkie | Tortoiseshell | Red and black | ●●●○○ | Gold frame |
| 044 | Opal | Silkie | Dalmatian | White, black spots | ●●●●○ | Holo |
| 045 | Ringlet | Texel | Self | Cream | ●●○○○ | Plain |
| 046 | Shortbread | Texel | Dutch | Red and white | ●●○○○ | Plain |
| 047 | Moss | Texel | Agouti | Silver agouti | ●●○○○ | Plain |
| 048 | Poppy | Texel | Tort & White | Red, black and white | ●●●○○ | Gold frame |
| 049 | Wisp | Texel | Roan | Blue roan | ●●●●○ | Holo |
| 050 | Sugarplum | Texel | Himalayan | White, chocolate points | ●●●●○ | Holo |
| 051 | Marigold | Coronet | Self | Golden | ●●○○○ | Plain |
| 052 | Saffron | Coronet | Tort & White | Red, black and white | ●●○○○ | Plain |
| 053 | Thistle | Coronet | Brindle | Red and black brindle | ●●●○○ | Gold frame |
| 054 | Bluebell | Coronet | Roan | Blue roan | ●●○○○ | Plain |
| 055 | Tiara | Coronet | Tortoiseshell | Red and black | ●●●●○ | Holo |
| 056 | Sesame | Skinny | Dutch | Pink and chocolate skin | ●●○○○ | Plain |
| 057 | Raisin | Skinny | Tortoiseshell | Pink, red and black skin | ●●○○○ | Plain |
| 058 | Tofu | Skinny | Himalayan | Pale skin, dark points | ●●●○○ | Gold frame |
| 059 | Bonbon | Skinny | Dalmatian | Pink skin, dark spots | ●●●○○ | Gold frame |
| 060 | Pip | Skinny | Self | Pink skin | ●●●●○ | Holo |
| 061 | Popcorn | Peruvian | Himalayan | White, chocolate points | ●●●●● | Full art |
| 062 | Zoomie | Texel | Brindle | Red and black brindle | ●●●●● | Full art |
| 063 | Wheekers | Silkie | Tort & White | Red, black and white | ●●●●● | Full art |
| 064 | Rumble | Coronet | Dalmatian | White, black spots | ●●●●● | Full art |

## Questions for the user

- Is "Meet the Herd" right for the first set, or should it have a theme from the start?
- 64 cards (60 plus 4 full art), and this rarity split?
- Any names, breeds or combinations to change?
- Should full-art cards show the behavior they're named for (a popcorn jump, zoomies)? That needs new poses.
- How many items should the set have, which ones and at what rarities?
- How many different guinea pigs should open the pen's second and third areas?
