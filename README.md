# Echoes of the Abyss

An idle mining game for the phone. A drill rig bores down a bottomless shaft, one row of blocks at a time.

- **Shaft**: every 25 m is a new stratum with its own ore, and its last row is a gate, one large block.
  Tap a block to strike it yourself; a glowing block pays a bonus when tapped.
- **Rig**: six upgrades bought with grit, which every broken block gives.
- **Workshop**: four charges (Blast, Bore, Flare, Lure) built and improved with ore, thrown from buttons under
  the shaft; and twelve kinds of drones, each paid for with the ore of its own stratum.
- **Warden**: a boss with levels. You have 30 seconds; each level beaten gives echoes, skill points and damage,
  and opens pets, fishing, spells and the next realm.
- **Skills**: a tree of three branches (Force, Fortune, Automation). Points come from depth, Warden levels and
  realms, and are never lost. Automation fires charges, casts spells, fishes and resurfaces by itself.
- **Spells**: Quake, Gilding and Time Slip, paid for with mana.
- **Echoes**: from 50 m you can resurface. The descent starts over, and the depth you reached becomes echoes
  for permanent perks and for unearthing twenty artifacts.
- **Realms**: beyond Warden level 10 and 300 m, a monument raised with gems opens a harder, richer realm where echoes are worth more.
- **Camp**: a gift every 10 minutes, sixteen pets (one walks with you; pet it, feed it, name it, run its errands),
  fishing in the underground lake, and thirteen cards with four tiers each.
- **Away**: the rig keeps working for up to 8 hours while the game is closed, at half pace (more with perks).
- **Works**: ore veins that keep giving the ore of a stratum; five statues with permanent bonuses; an
  excavation that digs by itself for shards, carved into ten idols across three dig sites; and an observatory
  where stardust names twelve stars, each a permanent bonus.
- **Event**: the calendar features one of five events for three days at a time, and you may run any other
  instead. Each keeps its own tokens and rewards, and a finished track can be run again. Each changes one rule (more glowing blocks, triple grit,
  double Warden echoes, faster fishing, double drone damage) and pays tokens for one activity; tokens fill a
  track of five rewards, ending in a trophy that gives +5% damage and grit for good.
- **Store**: what such games sell for money, all free: permanent passes (double damage, grit and echoes, a
  faster and longer night shift, an auto-tapper, double game speed, a starter pack, a golden rig) and gems,
  free in any amount, for time skips, ore, cards, pet treats, echoes, artifacts and skill points.
- **More**: completion percentage, codes (LANTERN, DEEPER, FISHFRIEND), statistics, save export and import.

No build step: `index.html`, `style.css` and `game.js`. The save lives in the browser (`localStorage`), and the
More tab exports and imports it as text.

The previous game on this site, a modified copy of Evolve (MPL-2.0), is kept in `evolve-classic/` and linked
from the More tab. Its save is untouched.
