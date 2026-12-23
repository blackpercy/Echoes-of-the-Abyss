# Echoes of the Abyss

An idle mining game for the phone. A drill rig bores down a bottomless shaft, one row of blocks at a time.

- **Shaft**: every 25 m is a new stratum with its own ore, and its last row is a gate, one large block.
  Tap a block to strike it yourself; a glowing block pays a bonus when tapped.
- **Rig**: six upgrades bought with grit, which every broken block gives.
- **Drones**: twelve kinds, each paid for with the ore of its own stratum; deeper ores buy stronger drones.
- **Echoes**: from 50 m you can resurface. The descent starts over, and the depth you reached becomes echoes
  for permanent perks.
- **Away**: the rig keeps working for up to 8 hours while the game is closed, at half pace (more with a perk).

No build step: `index.html`, `style.css` and `game.js`. The save lives in the browser (`localStorage`), and the
More tab exports and imports it as text.

The previous game on this site, a modified copy of Evolve (MPL-2.0), is kept in `evolve-classic/` and linked
from the More tab. Its save is untouched.
