// Echoes of the Abyss: an idle descent. A drill rig bores down a bottomless shaft, one row of blocks at a time.
// Blocks give grit (for the rig) and ores (for drones and charges). Around that loop: the Warden (a boss with
// levels), charges and spells, a skill tree, cards, pets, fishing, gifts, and two kinds of reset: resurfacing for
// echoes (perks and artifacts) and descending to a new realm.
'use strict';
(() => {
    // ---------- Data ----------
    const COLS = 4;            // blocks per row
    const GATE_EVERY = 25;     // every 25th row is a single gate block, the last row of its stratum
    const SAVE_KEY = 'abyss-save-v1';

    // One stratum per 25 m. c: rock colour, o: ore colour.
    const STRATA = [
        { n: 'Topsoil', ore: 'Flint', c: '#6f5e46', o: '#d9d2c0' },
        { n: 'Chalk Beds', ore: 'Chalk', c: '#8c8a80', o: '#f4f1e6' },
        { n: 'Copper Seam', ore: 'Copper', c: '#5c4a3f', o: '#e08a4f' },
        { n: 'Ironreach', ore: 'Iron', c: '#4a4d55', o: '#b9c0cc' },
        { n: 'Silver Hollows', ore: 'Silver', c: '#3f4a57', o: '#e6eef7' },
        { n: 'Gilded Vein', ore: 'Gold', c: '#4f4430', o: '#f6cf57' },
        { n: 'Amethyst Grotto', ore: 'Amethyst', c: '#3d3152', o: '#b98cf2' },
        { n: 'Obsidian Throat', ore: 'Obsidian', c: '#22232b', o: '#7f86a3' },
        { n: 'Emberdeep', ore: 'Emberstone', c: '#4a2a22', o: '#ff8a4a' },
        { n: 'Frost Vault', ore: 'Rimeglass', c: '#2c4450', o: '#9fe6f7' },
        { n: 'Starfall Layer', ore: 'Starmetal', c: '#2a2f4a', o: '#c9d4ff' },
        { n: 'The Abyss', ore: 'Voidglass', c: '#17131f', o: '#6fe3d1' },
    ];
    const DRONES = ['Pick Mite', 'Chalk Beetle', 'Copper Wasp', 'Iron Mole', 'Silver Moth', 'Gilded Hornet',
        'Geode Crab', 'Glass Scarab', 'Ember Wyrmling', 'Frost Lurker', 'Star Borer', 'Void Leech'];

    // Rig upgrades, bought with grit. eff(level) is the value the level gives.
    const UPS = {
        power: { n: 'Drill Bit', d: 'damage per strike', base: 5, g: 1.13, max: Infinity, eff: L => (L + 1) * Math.pow(2, Math.floor(L / 25)), f: v => fmt(v) },
        speed: { n: 'Motor', d: 'strikes per second', base: 25, g: 1.35, max: 40, eff: L => 1 + 0.1 * L, f: v => v.toFixed(1) },
        crit: { n: 'Keen Edge', d: 'critical chance', base: 50, g: 1.5, max: 25, eff: L => 0.02 * L, f: v => Math.round(v * 100) + '%' },
        critm: { n: 'Shatterpoint', d: 'critical damage', base: 100, g: 1.4, max: Infinity, eff: L => 3 + 0.5 * L, f: v => '×' + v.toFixed(1) },
        yield: { n: 'Sifter', d: 'grit from blocks', base: 40, g: 1.3, max: Infinity, eff: L => 1 + 0.15 * L, f: v => '×' + v.toFixed(2) },
        luck: { n: 'Prospecting', d: 'ore chance per block', base: 60, g: 1.45, max: 30, eff: L => 0.10 + 0.02 * L, f: v => Math.round(v * 100) + '%' },
    };
    // Permanent perks, bought with echoes.
    const PERKS = {
        resonance: { n: 'Resonance', d: 'all damage', base: 1, g: 1.6, max: Infinity, eff: L => 1 + 0.5 * L, f: v => '×' + v.toFixed(1) },
        prospector: { n: 'Deep Pockets', d: 'grit from blocks', base: 1, g: 1.6, max: Infinity, eff: L => 1 + 0.5 * L, f: v => '×' + v.toFixed(1) },
        swarm: { n: 'Hive Mind', d: 'drone damage', base: 1, g: 1.6, max: Infinity, eff: L => 1 + 0.5 * L, f: v => '×' + v.toFixed(1) },
        oresense: { n: 'Ore Sense', d: 'ore per drop', base: 2, g: 2, max: 20, eff: L => 1 + L, f: v => '' + v },
        headstart: { n: 'Old Tunnels', d: 'starting depth', base: 3, g: 1.8, max: 12, eff: L => 25 * L, f: v => v + ' m' },
        lantern: { n: 'Night Lantern', d: 'offline pace', base: 2, g: 2, max: 5, eff: L => 0.5 + 0.1 * L, f: v => Math.round(v * 100) + '%' },
    };
    // Charges: thrown by hand (or by the Autoloader skill). Unlocked and levelled in the Workshop with one ore each.
    const CHARGES = {
        blast: { n: 'Blast', ore: 1, cd: 20, d: L => `hits every block in the row for ${20 + 10 * L}× a strike` },
        bore: { n: 'Bore', ore: 2, cd: 45, d: L => `drives ${150 + 75 * L}× a strike straight down, through rows` },
        flare: { n: 'Flare', ore: 3, cd: 90, d: L => `×${(2 + 0.2 * L).toFixed(1)} grit for 15 seconds` },
        lure: { n: 'Lure', ore: 4, cd: 120, d: L => `every block drops ore for 20 seconds, +${L} ore each` },
    };
    // Spells: cost mana, unlocked by Warden levels.
    const SPELLS = {
        quake: { n: 'Quake', mana: 40, warden: 3, d: '×3 damage for 12 seconds' },
        midas: { n: 'Gilding', mana: 50, warden: 5, d: '×4 grit for 15 seconds' },
        skip: { n: 'Time Slip', mana: 80, warden: 7, d: 'three minutes of digging, at once' },
    };
    // Artifacts: unearthed with echoes, one at random each time; a repeat adds a level.
    const ARTS = {
        compass: { n: 'Cracked Compass', d: L => `+${15 * L}% damage` },
        scale: { n: 'Brass Scale', d: L => `+${15 * L}% grit` },
        husk: { n: "Queen's Husk", d: L => `+${15 * L}% drone damage` },
        canary: { n: "Miner's Canary", d: L => `+${10 * L}% ore` },
        hourglass: { n: 'Cave Hourglass', d: L => `charges recharge ${Math.min(60, 4 * L)}% faster` },
        fork: { n: 'Tuning Fork', d: L => `+${10 * L}% echoes` },
        gatebreaker: { n: 'Gatebreaker', d: L => `+${25 * L}% damage to gates and the Warden` },
        coin: { n: 'Lucky Coin', d: L => `+${20 * L}% critical damage` },
        fossil: { n: 'Fossil Lure', d: L => `+${15 * L}% fish scales` },
        dream: { n: 'Dream Lantern', d: L => `+${5 * L}% offline pace` },
        anvil: { n: 'Singing Anvil', d: L => `+${10 * L}% strikes per second` },
        prism: { n: 'Card Prism', d: L => `+${15 * L}% card chance` },
        whistle: { n: 'Bone Whistle', d: L => `+${25 * L}% pet xp` },
        battery: { n: 'Storm Jar', d: L => `+${10 * L} mana and +${10 * L}% mana regeneration` },
        banner: { n: 'Tattered Banner', d: L => `+${L}s to fight the Warden` },
        sieve: { n: 'Token Sieve', d: L => `+${15 * L}% event tokens` },
        geode: { n: 'Split Geode', d: L => `+${15 * L}% excavation shards` },
        lens: { n: 'Smoked Lens', d: L => `+${15 * L}% stardust` },
        keystone: { n: 'Keystone', d: L => `gates give +${50 * L}% grit` },
        feather: { n: 'Grey Feather', d: L => `the rig works ${L} more hour${L > 1 ? 's' : ''} while you are away` },
    };
    // Skill tree: three branches, each a chain. lock: [kind, amount] must also be met.
    const SKILLS = [
        ['Force', [
            ['f1', 'Heavy Hands', '+25% damage', 1],
            ['f2', 'Tap Mastery', 'your own taps hit 3 times as hard', 1],
            ['f3', 'Overclock', '+50% drone damage', 2, ['best', 75]],
            ['f4', 'Demolitions', 'charges recharge 30% faster', 2, ['warden', 2]],
            ['f5', 'Executioner', 'double damage to gates and the Warden', 3, ['best', 150]],
            ['f6', 'Titan Bit', 'double damage', 4, ['warden', 6]],
        ]],
        ['Fortune', [
            ['o1', 'Keen Eyes', '+25% grit', 1],
            ['o2', 'Card Shark', 'cards drop twice as often', 1, ['best', 50]],
            ['o3', 'Rich Veins', '+1 ore per drop', 2],
            ['o4', 'Open Hands', 'a gift every 5 minutes instead of 10', 2, ['warden', 1]],
            ['o5', 'Angler', 'fish bite 40% sooner', 2, ['warden', 2]],
            ['o6', 'Echo Chamber', '+25% echoes', 4, ['best', 200]],
        ]],
        ['Automation', [
            ['a1', 'Autoloader', 'charges fire by themselves', 2, ['warden', 1]],
            ['a2', 'Familiar', 'your pet is petted by itself', 1, ['warden', 1]],
            ['a3', 'Spellweaver', 'spells cast by themselves', 2, ['warden', 4]],
            ['a4', 'Auto-reel', 'the line casts and reels by itself', 2, ['warden', 2]],
            ['a5', 'Long Shift', 'the rig works 16 hours while you are away, not 8', 2, ['best', 100]],
            ['a6', 'Auto-ascent', 'resurfaces by itself when stuck for 2 minutes (switch in Echoes)', 3, ['resurfaced', 3]],
        ]],
    ];
    const SKILL_LIST = SKILLS.flatMap(([, nodes]) => nodes.map((n, i) => ({ id: n[0], n: n[1], d: n[2], cost: n[3], lock: n[4], prev: i ? nodes[i - 1][0] : null })));
    // Pets: one walks with you. unlock: [kind, amount].
    // gives: what the pet raises, pw: by how much at level 0 (it grows 10% per level).
    const PETS = {
        mole: { n: 'Burrow', kind: 'mole', gives: ['dmg'], pw: 0.2, d: 'damage', unlock: ['warden', 1], c: '#8a6b52' },
        bat: { n: 'Echo', kind: 'bat', gives: ['grit'], pw: 0.2, d: 'grit', unlock: ['warden', 2], c: '#6d6a8c' },
        worm: { n: 'Wick', kind: 'glowworm', gives: ['drone'], pw: 0.2, d: 'drone damage', unlock: ['fish', 25], c: '#b6f27a' },
        crab: { n: 'Pinch', kind: 'crab', gives: ['ore'], pw: 0.25, d: 'ore', unlock: ['warden', 5], c: '#e0705f' },
        wyrm: { n: 'Cinder', kind: 'wyrm', gives: ['dmg', 'grit'], pw: 0.15, d: 'damage and grit', unlock: ['warden', 8], c: '#ff8a4a' },
        otter: { n: 'Ripple', kind: 'cave otter', gives: ['scales'], pw: 0.4, d: 'fish scales', unlock: ['fish', 100], c: '#7fb7d9' },
        magpie: { n: 'Trinket', kind: 'magpie', gives: ['tokens'], pw: 0.3, d: 'event tokens', unlock: ['trophies', 1], c: '#d9d2c0' },
        beetle: { n: 'Scarab', kind: 'dig beetle', gives: ['shards'], pw: 0.3, d: 'excavation shards', unlock: ['dig', 10], c: '#c9a24f' },
        moth: { n: 'Vesper', kind: 'star moth', gives: ['stardust'], pw: 0.3, d: 'stardust', unlock: ['stars', 4], c: '#c9d4ff' },
        newt: { n: 'Spark', kind: 'storm newt', gives: ['mana'], pw: 0.4, d: 'mana regeneration', unlock: ['warden', 12], c: '#b98cf2' },
        fox: { n: 'Ember', kind: 'ash fox', gives: ['echo'], pw: 0.15, d: 'echoes', unlock: ['resurfaced', 10], c: '#e08a4f' },
        toad: { n: 'Bramble', kind: 'stone toad', gives: ['grit', 'ore'], pw: 0.2, d: 'grit and ore', unlock: ['cards', 20], c: '#7fa36a' },
        hound: { n: 'Flint', kind: 'tunnel hound', gives: ['dmg', 'drone'], pw: 0.2, d: 'damage and drone damage', unlock: ['statues', 10], c: '#b9c0cc' },
        ray: { n: 'Glide', kind: 'lake ray', gives: ['scales', 'mana'], pw: 0.3, d: 'fish scales and mana regeneration', unlock: ['fish', 300], c: '#6fe3d1' },
        golem: { n: 'Pebble', kind: 'little golem', gives: ['dmg', 'grit', 'ore'], pw: 0.15, d: 'damage, grit and ore', unlock: ['warden', 15], c: '#9aa0ad' },
        wisp: { n: 'Nowhere', kind: 'void wisp', gives: ['dmg', 'grit', 'drone', 'echo'], pw: 0.15, d: 'damage, grit, drone damage and echoes', unlock: ['realm', 2], c: '#f4f1e6' },
    };
    // Excavation idols: carved from shards. site: the dig site that reveals them.
    const IDOLS = {
        owl: { n: 'Owl Idol', site: 1, d: L => `+${10 * L}% damage` },
        toad: { n: 'Toad Idol', site: 1, d: L => `+${10 * L}% grit` },
        moth: { n: 'Moth Idol', site: 1, d: L => `+${10 * L}% drone damage` },
        hound: { n: 'Hound Idol', site: 1, d: L => `+${10 * L}% ore` },
        serpent: { n: 'Serpent Idol', site: 1, d: L => `+${5 * L}% echoes` },
        hare: { n: 'Hare Idol', site: 1, d: L => `+${5 * L}% strikes per second` },
        titan: { n: 'Titan Idol', site: 2, d: L => `+${20 * L}% damage to gates and the Warden` },
        oracle: { n: 'Oracle Idol', site: 2, d: L => `+${10 * L}% event tokens` },
        twin: { n: 'Twin Idol', site: 3, d: L => `+${10 * L}% damage and grit` },
        dreamer: { n: 'Dreamer Idol', site: 3, d: L => `+${10 * L}% offline pace` },
    };
    const idolDef = { base: 20, g: 1.5, max: 50 };
    // Statues: permanent, paid for with two ores each.
    const STATUES = {
        colossus: { n: 'The Colossus', ores: [0, 1], d: L => `+${20 * L}% damage` },
        merchant: { n: 'The Merchant', ores: [2, 3], d: L => `+${20 * L}% grit` },
        sage: { n: 'The Sage', ores: [4, 5], d: L => `+${20 * L} mana and +${25 * L}% mana regeneration` },
        herald: { n: 'The Herald', ores: [6, 7], d: L => `+${10 * L}% echoes` },
        sentinel: { n: 'The Sentinel', ores: [8, 9], d: L => `+${2 * L}s to fight the Warden` },
    };
    const statueDef = { base: 200, g: 2, max: 10 };
    const veinDef = { base: 20, g: 1.8, max: 25 };
    // Stars: named in order, each a permanent bonus.
    const STARS = [
        ['The Lamp', '+30% damage'], ['The Pan', '+30% grit'], ['The Hive', '+30% drone damage'], ['The Pick', '+20% ore'],
        ['The Bell', '+20% echoes'], ['The Well', '+50% mana regeneration'], ['The Anvil', '+30% damage'], ['The Scale', '+30% grit'],
        ['The Spade', '+25% excavation shards'], ['The Wheel', '+25% event tokens'], ['The Hook', '+50% fish scales'], ['The Eye', 'double damage and grit'],
    ];
    const starDef = { base: 5, g: 1.8, max: STARS.length };
    const QUESTS = [
        { k: 'blocks', n: 'Break 400 blocks', goal: 400 },
        { k: 'rows', n: 'Descend 15 m', goal: 15 },
        { k: 'fish', n: 'Catch 4 fish', goal: 4 },
        { k: 'charges', n: 'Use 6 charges', goal: 6 },
    ];
    const FISH = [['Mudskipper', 0.70, 1], ['Lantern Eel', 0.22, 4], ['Glass Pike', 0.07, 15], ['Abyssal King', 0.01, 100]];
    const CARD_TIERS = [1, 5, 20, 60];
    // The Store: what such games usually sell for money. Here every price is zero.
    const PASSES = {
        dmg: { n: 'Double Damage', d: 'all damage ×2, for good' },
        grit: { n: 'Double Grit', d: 'all grit ×2, for good' },
        echo: { n: 'Double Echoes', d: 'resurfacing gives twice the echoes' },
        offline: { n: 'Night Shift', d: 'the rig works twice as fast while you are away, for up to 24 hours' },
        tapper: { n: 'Auto-tapper', d: 'taps the shaft for you, 10 times a second' },
        speed: { n: 'Overdrive', d: 'a switch that runs the whole game at double speed' },
        skin: { n: 'Golden Rig', d: 'a gold finish for the rig. It does nothing else.' },
        starter: { n: 'Starter Pack', d: 'now and after every reset: all four charges built and 3 of each known drone' },
    };
    const GEM_PACKS = [['A handful of gems', 100], ['A chest of gems', 1000], ['A vault of gems', 10000]];
    const GEM_ITEMS = {
        skip1: { n: 'Time skip: 1 hour', c: 50, d: 'an hour of digging at full pace, at once' },
        skip8: { n: 'Time skip: 8 hours', c: 300, d: 'eight hours of digging at full pace, at once' },
        ore: { n: 'Ore crate', c: 40, d: 'a hundred drops of ore from this stratum' },
        cards: { n: 'Card pack', c: 100, d: 'five cards' },
        petxp: { n: 'Pet treats', c: 50, d: '+100 xp for the pet with you' },
        echoes: { n: 'Echo jar', c: 150, d: 'the echoes a resurface would give now, at least 10, without resurfacing' },
        art: { n: 'Artifact crate', c: 200, d: 'one artifact, at random' },
        sp: { n: 'Skill tome', c: 250, d: '+1 skill point (up to 20 tomes)' },
    };
    // Events: one runs at a time. The calendar features one for three days at a time, and the player may run any
    // other instead. Each changes one rule and pays tokens for one activity; tokens fill a track of five rewards.
    // Every event keeps its own tokens and track, and a finished track can be run again.
    const EVENT_DAYS = 3;
    const EVENTS = [
        { id: 'meteor', n: 'Meteor Shower', rule: 'glowing blocks appear five times as often', earn: '3 tokens for every glowing block you tap or break' },
        { id: 'rush', n: 'Gold Rush', rule: 'all grit ×3', earn: '1 token for every 20 blocks broken' },
        { id: 'wrath', n: "Warden's Wrath", rule: 'the Warden pays double echoes', earn: '25 tokens for each Warden level beaten, 1 for each charge thrown' },
        { id: 'thaw', n: 'Spring Thaw', rule: 'fish bite twice as fast', earn: '3 tokens for every fish caught' },
        { id: 'swarm', n: 'Swarm Season', rule: 'drone damage ×2', earn: '1 token for every metre descended' },
    ];
    const EVENT_TRACK = [[10, '300 gems'], [30, 'five cards'], [75, 'an artifact'], [150, 'echoes'], [300, 'a trophy: +5% damage and grit, for good']];
    const CODES = { LANTERN: 'echoes', DEEPER: 'ore', FISHFRIEND: 'scales' };

    const isGate = d => d % GATE_EVERY === GATE_EVERY - 1;
    const stratumIdx = d => Math.floor(d / GATE_EVERY);
    const stratumOf = d => STRATA[Math.min(stratumIdx(d), STRATA.length - 1)];
    const stratumName = d => {
        const i = stratumIdx(d);
        return i < STRATA.length ? STRATA[i].n : 'The Abyss · Fathom ' + (i - STRATA.length + 2);
    };
    const oreIdx = d => Math.min(stratumIdx(d), STRATA.length - 1);

    // ---------- Numbers ----------
    const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
    function fmt(n) {
        if (!isFinite(n)) return '∞';
        if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : '' + Math.floor(n);
        const e = Math.floor(Math.log10(n) / 3);
        if (e >= SUFFIX.length) return n.toExponential(2).replace('+', '');
        const v = n / Math.pow(1000, e);
        return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + SUFFIX[e];
    }
    function fmtTime(sec) {
        sec = Math.max(0, Math.floor(sec));
        const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60);
        return h ? `${h}h ${m}m` : m ? `${m}m ${sec % 60}s` : `${sec}s`;
    }
    // Cost of n levels starting at level L, and how many levels a budget buys.
    const costOf = (def, L, n) => def.base * Math.pow(def.g, L) * (Math.pow(def.g, n) - 1) / (def.g - 1);
    function affordable(def, L, budget) {
        const n = Math.floor(Math.log(budget * (def.g - 1) / (def.base * Math.pow(def.g, L)) + 1) / Math.log(def.g) + 1e-9);
        return Math.max(0, Math.min(n, def.max - L));
    }

    // ---------- State ----------
    function fresh() {
        return {
            grit: 0, ores: STRATA.map(() => 0), drones: STRATA.map(() => 0),
            depth: 0, best: 0, bestEver: 0, realm: 1,
            up: { power: 0, speed: 0, crit: 0, critm: 0, yield: 0, luck: 0 },
            perk: { resonance: 0, prospector: 0, swarm: 0, oresense: 0, headstart: 0, lantern: 0 },
            echoes: 0, echoTotal: 0, resurfaced: 0, autoAscent: false, lastDeeper: 0,
            charges: { blast: 0, bore: 0, flare: 0, lure: 0 }, cd: { blast: 0, bore: 0, flare: 0, lure: 0 },
            buff: { flare: 0, lure: 0, quake: 0, midas: 0 }, mana: 0,
            warden: 0, skills: {}, arts: {}, artRolls: 0,
            cards: STRATA.map(() => 0).concat(0),
            pets: {}, pet: null, petCd: 0, quest: null,
            scales: 0, rod: 0, fishCaught: 0, fishing: null,
            gift: 600, codes: [],
            gems: 0, shop: {}, fast: false, tomes: 0,
            ev: { pick: null, prog: {} }, trophies: 0,
            dig: { xp: 0, shards: 0, site: 1 }, idols: {}, statues: {}, veins: STRATA.map(() => 0), stardust: 0, stars: 0,
            row: null, target: 0,
            stats: { blocks: 0, taps: 0, time: 0, runTime: 0, chargesUsed: 0 },
            last: Date.now(), bulk: '1',
        };
    }
    let s = fresh();
    let fight = null;   // { hp, max, t } while the Warden is being fought; never saved

    const realmHp = () => Math.pow(5000, s.realm - 1);
    const realmGrit = () => Math.pow(2000, s.realm - 1);
    const hpAt = d => 4 * Math.pow(1.115, d) * realmHp();
    const gritAt = d => Math.pow(1.095, d) * realmGrit();

    function makeRow(d) {
        const gate = isGate(d);
        const hp = gate ? hpAt(d) * 30 : hpAt(d);
        return { d, gate, max: hp, hp: gate ? [hp] : Array.from({ length: COLS }, () => hp) };
    }
    function load() {
        try {
            const raw = localStorage.getItem(SAVE_KEY);
            if (raw) apply(JSON.parse(raw));
        } catch (e) { /* a broken save starts a new game */ }
        if (!s.row || s.row.d !== s.depth) s.row = makeRow(s.depth);
    }
    function apply(data) {
        const f = fresh();
        s = Object.assign(fresh(), data);
        for (const k of ['up', 'perk', 'stats', 'charges', 'cd', 'buff', 'ev', 'dig']) s[k] = Object.assign(f[k], data[k]);
        for (const k of ['ores', 'drones', 'veins']) s[k] = STRATA.map((_, i) => (data[k] && data[k][i]) || 0);
        s.cards = f.cards.map((_, i) => (data.cards && data.cards[i]) || 0);
        for (const k of ['skills', 'arts', 'pets', 'shop', 'idols', 'statues']) s[k] = data[k] || {};
        s.codes = data.codes || [];
    }
    function save() {
        s.last = Date.now();
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
    }

    // ---------- Derived values ----------
    const up = k => UPS[k].eff(s.up[k]);
    const perk = k => PERKS[k].eff(s.perk[k]);
    const sk = id => !!s.skills[id];
    const pass = id => !!s.shop[id];
    const featured = () => EVENTS[Math.floor(Date.now() / (EVENT_DAYS * 86400000)) % EVENTS.length];
    const event = () => EVENTS.find(e => e.id === s.ev.pick) || featured();
    const evOn = id => event().id === id;
    const eventLeft = () => (Math.floor(Date.now() / (EVENT_DAYS * 86400000)) + 1) * EVENT_DAYS * 86400 - Date.now() / 1000;
    // Tokens and claimed rewards of one event (the running one by default).
    function evProg(id) {
        id = id || event().id;
        if (!s.ev.prog) s.ev.prog = {};
        return s.ev.prog[id] || (s.ev.prog[id] = { tokens: 0, claimed: 0, part: 0 });
    }
    // Pays tokens for an activity, if it is the running event's activity. per: how many of it make one token.
    function evTok(id, n, per) {
        if (!evOn(id)) return;
        const p = evProg(id);
        p.part += n / (per || 1) * tokMult();
        const whole = Math.floor(p.part);
        p.part -= whole; p.tokens += whole;
    }
    const trophyMult = () => 1 + 0.05 * s.trophies;
    const art = id => s.arts[id] || 0;
    const cardTier = i => { let t = 0; for (const n of CARD_TIERS) if (s.cards[i] >= n) t++; return t; };
    // Even cards raise damage, odd cards raise grit, the last one (the Wanderer) raises both.
    function cardMult(kind) {
        let m = 1;
        for (let i = 0; i < s.cards.length; i++) {
            const t = cardTier(i);
            if (i === STRATA.length) m *= 1 + 0.05 * t;
            else if ((i % 2 === 0) === (kind === 'dmg')) m *= 1 + 0.1 * t;
        }
        return m;
    }
    const petLevel = id => s.pets[id] ? Math.floor(Math.sqrt(s.pets[id].xp / 10)) : 0;
    function petBonus(what) {
        const id = s.pet;
        if (!id || !s.pets[id]) return 1;
        return PETS[id].gives.includes(what) ? 1 + PETS[id].pw * (1 + 0.1 * petLevel(id)) : 1;
    }
    const idol = id => s.idols[id] || 0;
    const statue = id => s.statues[id] || 0;
    const star = n => s.stars >= n;
    const digLevel = () => Math.floor(Math.sqrt(s.dig.xp / 20));
    // What the works add to damage and to grit.
    const worksDmg = () => (1 + 0.1 * idol('owl')) * (1 + 0.1 * idol('twin')) * (1 + 0.2 * statue('colossus')) * (star(1) ? 1.3 : 1) * (star(7) ? 1.3 : 1) * (star(12) ? 2 : 1);
    const worksGrit = () => (1 + 0.1 * idol('toad')) * (1 + 0.1 * idol('twin')) * (1 + 0.2 * statue('merchant')) * (star(2) ? 1.3 : 1) * (star(8) ? 1.3 : 1) * (star(12) ? 2 : 1);
    const rate = () => up('speed') * (1 + 0.05 * idol('hare')) * (1 + 0.1 * art('anvil'));
    const oreMult = () => (1 + 0.1 * art('canary')) * petBonus('ore') * (1 + 0.1 * idol('hound')) * (star(4) ? 1.2 : 1);
    const tokMult = () => (1 + 0.15 * art('sieve')) * (1 + 0.1 * idol('oracle')) * (star(10) ? 1.25 : 1) * petBonus('tokens');
    const manaMax = () => 100 + 10 * art('battery') + 20 * statue('sage');
    const manaRegen = () => (1 + 0.1 * art('battery')) * (1 + 0.25 * statue('sage')) * (star(6) ? 1.5 : 1) * petBonus('mana');
    const wardenTime = () => 30 + art('banner') + 2 * statue('sentinel');
    const cardChance = () => (sk('o2') ? 0.012 : 0.006) * (1 + 0.15 * art('prism'));
    const gateGrit = () => 10 * (1 + 0.5 * art('keystone'));
    const shardRate = () => 0.05 * (1 + 0.1 * digLevel()) * Math.pow(3, s.dig.site - 1) * (1 + 0.15 * art('geode')) * (star(9) ? 1.25 : 1) * petBonus('shards');
    const dustRate = () => (1 + s.bestEver / 50 + (s.realm - 1) * 6) / 60 * (1 + 0.15 * art('lens')) * petBonus('stardust');
    const veinRate = i => 0.2 * s.veins[i];
    const dmgMult = () => perk('resonance') * (1 + 0.15 * art('compass')) * cardMult('dmg') * (sk('f1') ? 1.25 : 1) * (sk('f6') ? 2 : 1)
        * (1 + 0.1 * s.warden) * petBonus('dmg') * (s.buff.quake > 0 ? 3 : 1) * (pass('dmg') ? 2 : 1) * trophyMult() * worksDmg();
    const strikeDmg = () => up('power') * dmgMult();
    const critMult = () => up('critm') * (1 + 0.2 * art('coin'));
    const gateMult = () => (1 + 0.25 * art('gatebreaker')) * (sk('f5') ? 2 : 1) * (1 + 0.2 * idol('titan'));
    const droneMult = i => 0.15 * Math.pow(3, i);
    function droneDps() {
        let m = 0;
        for (let i = 0; i < s.drones.length; i++) m += s.drones[i] * droneMult(i);
        return m * strikeDmg() * perk('swarm') * (1 + 0.15 * art('husk')) * (sk('f3') ? 1.5 : 1) * petBonus('drone') * (evOn('swarm') ? 2 : 1) * (1 + 0.1 * idol('moth')) * (star(3) ? 1.3 : 1);
    }
    const avgDps = () => strikeDmg() * rate() * (1 + up('crit') * (critMult() - 1)) + droneDps();
    const gritMult = () => up('yield') * perk('prospector') * (1 + 0.15 * art('scale')) * cardMult('grit') * (sk('o1') ? 1.25 : 1) * petBonus('grit')
        * (s.buff.flare > 0 ? 2 + 0.2 * s.charges.flare : 1) * (s.buff.midas > 0 ? 4 : 1) * (pass('grit') ? 2 : 1) * trophyMult() * (evOn('rush') ? 3 : 1) * worksGrit();
    const gritFor = d => gritAt(d) * gritMult();
    function oreAmount() {
        const n = (perk('oresense') + (sk('o3') ? 1 : 0) + (s.buff.lure > 0 ? s.charges.lure : 0)) * oreMult();
        return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    }
    const echoGain = () => s.depth >= 50 ? Math.floor(Math.pow(s.depth / 25, 1.5) * (1 + 0.1 * art('fork')) * (sk('o6') ? 1.25 : 1) * Math.pow(4, s.realm - 1) * (pass('echo') ? 2 : 1)
        * (1 + 0.05 * idol('serpent')) * (1 + 0.1 * statue('herald')) * (star(5) ? 1.2 : 1) * petBonus('echo')) : 0;
    const chargeCd = k => CHARGES[k].cd * (sk('f4') ? 0.7 : 1) * (1 - Math.min(0.6, 0.04 * art('hourglass')));
    const offlinePace = () => (perk('lantern') + 0.05 * art('dream')) * (pass('offline') ? 2 : 1) * (1 + 0.1 * idol('dreamer'));
    const offlineCap = () => ((pass('offline') ? 24 : sk('a5') ? 16 : 8) + art('feather')) * 3600;
    const giftEvery = () => sk('o4') ? 300 : 600;
    const wardenHp = L => 4 * Math.pow(1.115, 25 * (L + 1)) * 250;
    const skillPoints = () => Math.floor(s.bestEver / 10) + s.warden * 2 + (s.realm - 1) * 10 + s.tomes;
    const skillSpent = () => SKILL_LIST.reduce((a, n) => a + (sk(n.id) ? n.cost : 0), 0);
    function met(lock) {
        if (!lock) return true;
        const have = { best: s.bestEver, warden: s.warden, resurfaced: s.resurfaced, fish: s.fishCaught, trophies: s.trophies, dig: digLevel(), stars: s.stars, realm: s.realm,
            cards: s.cards.reduce((a, n) => a + n, 0), statues: Object.values(s.statues).reduce((a, n) => a + n, 0) }[lock[0]];
        return have >= lock[1];
    }
    const lockText = lock => ({ best: `reach ${lock[1]} m`, warden: `beat Warden level ${lock[1]}`, resurfaced: `resurface ${lock[1]} times`, fish: `catch ${lock[1]} fish`,
        trophies: 'win an event trophy', dig: `reach excavation level ${lock[1]}`, stars: `name ${lock[1]} stars`, realm: `reach realm ${lock[1]}`, cards: `find ${lock[1]} cards`, statues: `raise statues ${lock[1]} levels in all` }[lock[0]]);
    const gritRate = () => avgDps() / hpAt(s.depth) * gritFor(s.depth);

    // ---------- Mining ----------
    let fx = [];          // floating texts and sparks, for the canvas only
    let resonant = null;  // { col, until } a glowing block worth a bonus
    let nextResonant = 45;
    let scroll = 0;       // 1 → 0 while the shaft slides up after a row is cleared
    let strikeAnim = 0;
    let strikeAcc = 0;

    function addOre(d, n) {
        const i = oreIdx(d);
        s.ores[i] += n;
        if (i > 0) s.ores[Math.floor(Math.random() * i)] += n;
    }
    function pickTarget() {
        const r = s.row;
        if (r.hp[s.target] > 0) return;
        s.target = r.hp.findIndex(h => h > 0);
    }
    function quest(kind, n) {
        if (s.quest && s.quest.k === kind && s.quest.prog < s.quest.goal) s.quest.prog = Math.min(s.quest.goal, s.quest.prog + n);
    }
    function dropCard(d, quiet) {
        const i = Math.random() < 0.1 ? STRATA.length : oreIdx(d);
        s.cards[i]++;
        if (!quiet) note(`Card found: ${cardName(i)}`, '#6fe3d1');
    }
    const cardName = i => i === STRATA.length ? 'The Wanderer' : STRATA[i].n;
    function breakBlock(col, quiet) {
        const r = s.row;
        s.grit += gritFor(r.d) * (r.gate ? gateGrit() : 1);
        s.stats.blocks++;
        quest('blocks', 1);
        evTok('rush', 1, 20);
        if (r.gate) addOre(r.d, 15 * oreAmount());
        else if (s.buff.lure > 0 || Math.random() < up('luck')) {
            addOre(r.d, oreAmount());
            if (!quiet) spark(col, stratumOf(r.d).o, '+' + stratumOf(r.d).ore);
        }
        if (Math.random() < cardChance() * (r.gate ? 10 : 1)) dropCard(r.d, quiet);
        if (resonant && resonant.col === col) bonus(col, 0.5);
        if (!quiet) { burst(col, stratumOf(r.d).c); if (r.gate) spark(col, '#f2b84b', 'GATE BROKEN'); }
        if (r.hp.every(h => h <= 0)) nextRow();
        else pickTarget();
    }
    function nextRow() {
        s.depth++;
        quest('rows', 1);
        evTok('swarm', 1);
        if (s.depth > s.best) { s.best = s.depth; s.lastDeeper = s.stats.runTime; }
        if (s.depth > s.bestEver) s.bestEver = s.depth;
        s.row = makeRow(s.depth);
        s.target = 0;
        resonant = null;
        scroll = 1;
    }
    // Deals damage to the Warden when one is being fought, otherwise to the target block, carrying what is left
    // over into the next blocks.
    function hit(amount, quiet) {
        if (fight) { fight.hp -= amount * gateMult(); return; }
        let guard = 400;
        while (amount > 0 && guard-- > 0) {
            const r = s.row;
            pickTarget();
            const col = s.target, gm = r.gate ? gateMult() : 1;
            const take = Math.min(amount * gm, r.hp[col]);
            r.hp[col] -= take;
            amount -= take / gm;
            if (r.hp[col] <= 1e-9) { r.hp[col] = 0; breakBlock(col, quiet); }
        }
    }
    function strike(fromTap) {
        const critical = Math.random() < up('crit');
        const dmg = strikeDmg() * (critical ? critMult() : 1) * (fromTap && sk('f2') ? 3 : 1);
        if (!fight) pickTarget();
        if (fx.length < 40) fx.push({ t: 0, col: fight ? 1.5 : s.target, text: fmt(dmg), crit: critical });
        strikeAnim = 1;
        hit(dmg, false);
        if (fromTap) s.stats.taps++;
    }
    function bonus(col, share) {
        const g = gritFor(s.row.d) * 60 * share;
        s.grit += g;
        addOre(s.row.d, 3 * oreAmount());
        evTok('meteor', 3);
        note('RESONANCE +' + fmt(g), '#f2b84b');
        resonant = null;
    }

    // ---------- Charges, spells, gifts ----------
    function useCharge(k) {
        const L = s.charges[k];
        if (!L || s.cd[k] > 0) return;
        s.cd[k] = chargeCd(k);
        s.stats.chargesUsed++;
        quest('charges', 1);
        evTok('wrath', 1);
        if (k === 'blast') {
            const dmg = strikeDmg() * (20 + 10 * L);
            if (fight) hit(dmg * COLS, true);
            else {
                const r = s.row, cols = r.hp.map((h, i) => h > 0 ? i : -1).filter(i => i >= 0);
                for (const c of cols) {
                    if (s.row !== r) break;
                    const take = Math.min(dmg * (r.gate ? gateMult() * COLS : 1), r.hp[c]);
                    r.hp[c] -= take;
                    if (r.hp[c] <= 1e-9) { r.hp[c] = 0; s.target = c; breakBlock(c, false); }
                }
            }
            note('BLAST', '#ff8a4a');
        } else if (k === 'bore') {
            hit(strikeDmg() * (150 + 75 * L), false);
            note('BORE', '#ff8a4a');
        } else if (k === 'flare') { s.buff.flare = 15; note('FLARE', '#f6cf57'); }
        else { s.buff.lure = 20; note('LURE', '#9fe6f7'); }
    }
    function castSpell(k) {
        const sp = SPELLS[k];
        if (s.warden < sp.warden || s.mana < sp.mana || (k === 'skip' && fight)) return;
        s.mana -= sp.mana;
        if (k === 'quake') s.buff.quake = 12;
        else if (k === 'midas') s.buff.midas = 15;
        else { const res = simulate(180, 1); note(`TIME SLIP +${res.rows} m`, '#b98cf2'); return; }
        note(sp.n.toUpperCase(), '#b98cf2');
    }
    function openGift() {
        if (s.gift > 0) return;
        s.gift = giftEvery();
        const roll = Math.random();
        let text;
        if (roll < 0.1) { const before = s.cards.slice(); dropCard(s.depth, true); text = 'a card: ' + cardName(s.cards.findIndex((n, i) => n !== before[i])); }
        else if (roll < 0.35 && s.warden >= 2) { const n = 5 + Math.floor(Math.random() * 10); s.scales += n; text = n + ' fish scales'; }
        else if (roll < 0.65) { const n = 10 * oreAmount(); addOre(s.depth, n); text = `${n} ${stratumOf(s.depth).ore}`; }
        else { const g = Math.max(gritFor(s.depth) * 40, gritRate() * 300); s.grit += g; text = fmt(g) + ' grit'; }
        note('Gift: ' + text, '#6fe3d1');
    }

    // ---------- The Warden ----------
    function challenge() {
        if (fight) return;
        const max = wardenHp(s.warden);
        fight = { hp: max, max, t: wardenTime() };
    }
    function endFight(won) {
        const L = s.warden;
        fight = null;
        if (!won) { modal(`<h2>The Warden holds</h2><p>The time was not enough. Dig deeper, grow stronger, and come back.</p>`); return; }
        s.warden++;
        evTok('wrath', 25);
        const e = 2 * s.warden * (evOn('wrath') ? 2 : 1);
        s.echoes += e; s.echoTotal += e;
        const unlocked = [];
        for (const id in PETS) if (PETS[id].unlock[0] === 'warden' && PETS[id].unlock[1] === s.warden) { givePet(id); unlocked.push(`the pet ${PETS[id].n}`); }
        for (const k in SPELLS) if (SPELLS[k].warden === s.warden) unlocked.push(`the spell ${SPELLS[k].n}`);
        if (s.warden === 2) unlocked.push('fishing, in the Camp');
        if (s.warden === 10 * s.realm) unlocked.push('the way down to the next realm, in Echoes');
        buildPanel();
        modal(`<h2>The Warden yields</h2><p>Level ${L + 1} is beaten. You take <b>${e} echoes</b>, <b>2 skill points</b> and <b>+10% damage</b> for good.</p>${unlocked.length ? `<p>Unlocked: <b>${unlocked.join(', ')}</b>.</p>` : ''}`);
    }

    // ---------- Pets and fishing ----------
    function givePet(id) {
        if (s.pets[id]) return;
        s.pets[id] = { xp: 0, name: PETS[id].n };
        if (!s.pet) s.pet = id;
        if (!s.quest) newQuest();
    }
    function newQuest() {
        const pool = QUESTS.filter(q => q.k !== 'fish' || s.warden >= 2).filter(q => q.k !== 'charges' || Object.values(s.charges).some(Boolean));
        const q = pool[Math.floor(Math.random() * pool.length)];
        s.quest = { k: q.k, n: q.n, goal: q.goal, prog: 0 };
    }
    function petXp(n) { if (s.pet && s.pets[s.pet]) s.pets[s.pet].xp += n * (1 + 0.25 * art('whistle')); }
    function petThePet() {
        if (!s.pet || s.petCd > 0) return;
        s.petCd = 60;
        petXp(5);
    }
    function claimQuest() {
        if (!s.quest || s.quest.prog < s.quest.goal) return;
        petXp(25);
        s.gift = 0;
        newQuest();
    }
    function feedPet() {
        if (!s.pet || s.scales < 10) return;
        s.scales -= 10;
        petXp(10);
    }
    const biteTime = () => (4 + Math.random() * 6) * (sk('o5') ? 0.6 : 1) * (evOn('thaw') ? 0.5 : 1);
    function cast() { if (s.warden >= 2 && !s.fishing) s.fishing = { state: 'wait', t: biteTime() }; }
    function reel() {
        const f = s.fishing;
        if (!f || f.state !== 'bite') return;
        let roll = Math.random() / (1 + 0.1 * s.rod), pick = FISH[0];
        for (let i = FISH.length - 1; i >= 0; i--) { if (roll < FISH[i][1]) { pick = FISH[i]; break; } roll -= FISH[i][1]; }
        const n = Math.ceil(pick[2] * (1 + 0.2 * s.rod) * (1 + 0.15 * art('fossil')) * (star(11) ? 1.5 : 1) * petBonus('scales'));
        s.scales += n; s.fishCaught++;
        quest('fish', 1);
        evTok('thaw', 3);
        if (pick === FISH[3]) dropCard(s.depth, true);
        if (s.fishCaught === PETS.worm.unlock[1]) givePet('worm');
        s.fishing = { state: 'caught', t: 2, text: `${pick[0]}: +${n} scales${pick === FISH[3] ? ' and a card' : ''}` };
    }
    const rodDef = { base: 10, g: 1.6, max: 30 };
    function buyRod() {
        const c = Math.ceil(costOf(rodDef, s.rod, 1));
        if (s.rod < rodDef.max && s.scales >= c) { s.scales -= c; s.rod++; }
    }

    // ---------- Offline and long frames: no animation, expected values ----------
    function simulate(seconds, eff) {
        const dps = avgDps() * eff;
        const start = s.depth, grit0 = s.grit;
        let left = seconds, rows = 0;
        while (left > 0 && rows < 20000) {
            const r = s.row, gm = r.gate ? gateMult() : 1;
            const need = r.hp.reduce((a, h) => a + h, 0) / gm;
            const t = need / dps;
            if (t > left) {
                let dmg = left * dps * gm;
                for (let i = 0; i < r.hp.length && dmg > 0; i++) {
                    const take = Math.min(dmg, r.hp[i]);
                    r.hp[i] -= take; dmg -= take;
                    if (r.hp[i] <= 0 && take > 0) { s.grit += gritFor(r.d) * (r.gate ? gateGrit() : 1); s.stats.blocks++; }
                }
                break;
            }
            left -= t;
            const alive = r.hp.filter(h => h > 0).length;
            s.grit += gritFor(r.d) * (r.gate ? gateGrit() : alive);
            s.stats.blocks += alive;
            quest('blocks', alive);
            evTok('rush', alive, 20);
            const n = (r.gate ? 15 : alive * up('luck')) * (perk('oresense') + (sk('o3') ? 1 : 0)) * oreMult();
            const i = oreIdx(r.d);
            s.ores[i] += n;
            if (i > 0) s.ores[Math.floor(Math.random() * i)] += n;
            if (Math.random() < cardChance() * (r.gate ? 10 : alive)) dropCard(r.d, true);
            nextRow();
            rows++;
        }
        scroll = 0;
        for (let i = 0; i < s.ores.length; i++) s.ores[i] = Math.floor(s.ores[i]);
        return { rows: s.depth - start, grit: s.grit - grit0 };
    }

    // ---------- Buying and resets ----------
    function bulkCount(def, L, budget) {
        const can = affordable(def, L, budget);
        if (s.bulk === 'max') return Math.max(1, can);
        return Math.min(+s.bulk, Math.max(1, def.max - L));
    }
    function buyUp(k) {
        const def = UPS[k], L = s.up[k];
        if (L >= def.max) return;
        const n = bulkCount(def, L, s.grit), c = costOf(def, L, n);
        if (c > s.grit) return;
        s.grit -= c; s.up[k] += n;
    }
    const droneDef = { base: 5, g: 1.2, max: Infinity };
    function buyDrone(i) {
        const n = bulkCount(droneDef, s.drones[i], s.ores[i]), c = Math.ceil(costOf(droneDef, s.drones[i], n));
        if (c > s.ores[i]) return;
        s.ores[i] -= c; s.drones[i] += n;
    }
    const chargeDef = { base: 10, g: 1.5, max: 20 };
    function buyCharge(k) {
        const i = CHARGES[k].ore, c = Math.ceil(costOf(chargeDef, s.charges[k], 1));
        if (s.charges[k] >= chargeDef.max || c > s.ores[i]) return;
        s.ores[i] -= c; s.charges[k]++;
    }
    function buyPerk(k) {
        const def = PERKS[k], L = s.perk[k];
        if (L >= def.max) return;
        const n = bulkCount(def, L, s.echoes), c = Math.ceil(costOf(def, L, n));
        if (c > s.echoes) return;
        s.echoes -= c; s.perk[k] += n;
    }
    function buyIdol(id) {
        const L = idol(id), c = Math.ceil(costOf(idolDef, L, 1));
        if (IDOLS[id].site > s.dig.site || L >= idolDef.max || s.dig.shards < c) return;
        s.dig.shards -= c; s.idols[id] = L + 1;
    }
    const siteNeed = () => 15 * s.dig.site;
    function newSite() {
        if (s.dig.site >= 3 || digLevel() < siteNeed()) return;
        s.dig.site++; s.dig.xp = 0; s.dig.shards = 0;
        buildPanel();
        modal(`<h2>Dig site ${s.dig.site}</h2><p>The crew moves to older ground. Shards come three times as fast here, and new idols lie in it. Your idols came with you.</p>`);
    }
    const statueCost = id => Math.ceil(costOf(statueDef, statue(id), 1));
    function buyStatue(id) {
        const c = statueCost(id), [a, b] = STATUES[id].ores;
        if (statue(id) >= statueDef.max || s.ores[a] < c || s.ores[b] < c) return;
        s.ores[a] -= c; s.ores[b] -= c; s.statues[id] = statue(id) + 1;
    }
    function buyVein(i) {
        const c = Math.ceil(costOf(veinDef, s.veins[i], 1));
        if (s.veins[i] >= veinDef.max || s.ores[i] < c) return;
        s.ores[i] -= c; s.veins[i]++;
    }
    function buyStar() {
        const c = Math.ceil(costOf(starDef, s.stars, 1));
        if (s.stars >= STARS.length || s.stardust < c) return;
        s.stardust -= c; s.stars++;
    }
    const artCost = () => Math.ceil(3 * Math.pow(1.35, s.artRolls));
    function unearth() {
        const c = artCost();
        if (s.echoes < c) return;
        s.echoes -= c; s.artRolls++;
        const ids = Object.keys(ARTS), id = ids[Math.floor(Math.random() * ids.length)];
        s.arts[id] = art(id) + 1;
        modal(`<h2>${ARTS[id].n}</h2><p>${art(id) > 1 ? 'Another one. It grows to level ' + art(id) + '.' : 'Something old comes loose from the rock.'}</p><p><b>${ARTS[id].d(art(id))}</b></p>`);
    }
    function buySkill(id) {
        const n = SKILL_LIST.find(x => x.id === id);
        if (sk(id) || (n.prev && !sk(n.prev)) || !met(n.lock) || skillPoints() - skillSpent() < n.cost) return;
        s.skills[id] = 1;
    }
    // What both resets clear: this descent's grit, ores, drones, rig upgrades and charges.
    function clearRun(depth) {
        s.grit = 0;
        s.ores = STRATA.map(() => 0); s.drones = STRATA.map(() => 0);
        for (const k in s.up) s.up[k] = 0;
        for (const k in s.charges) { s.charges[k] = 0; s.cd[k] = 0; }
        for (const k in s.buff) s.buff[k] = 0;
        s.depth = depth; s.best = depth; s.stats.runTime = 0; s.lastDeeper = 0;
        s.row = makeRow(depth); s.target = 0; resonant = null; fx = []; fight = null;
        if (pass('starter')) starterPack();
    }
    function resurface(quiet) {
        const gain = echoGain();
        if (!gain) return;
        s.echoes += gain; s.echoTotal += gain; s.resurfaced++;
        clearRun(Math.min(perk('headstart'), Math.floor(s.bestEver / 2)));
        save(); buildPanel();
        if (quiet) note(`Resurfaced: +${fmt(gain)} echoes`, '#6fe3d1');
        else modal(`<h2>Back in the light</h2><p>The shaft collapses behind you. You carry <b>${fmt(gain)} echoes</b> to the surface.</p><p>Spend them on perks and artifacts in the Echoes tab. They last through every descent.</p>`);
    }
    const monumentCost = () => 2000 * s.realm;
    const realmReady = () => s.warden >= 10 * s.realm && s.bestEver >= 300 && s.gems >= monumentCost();
    function nextRealm() {
        if (!realmReady()) return;
        s.gems -= monumentCost();
        s.realm++;
        s.bestEver = 0;
        clearRun(0);
        applyRealm();
        save(); buildPanel();
        modal(`<h2>Realm ${s.realm}</h2><p>Below the Abyss there is another sky. The rock here is far harder and far richer, and echoes are worth <b>${Math.pow(4, s.realm - 1)}×</b>.</p><p>Echoes, perks, artifacts, skills, cards and pets came with you. You also gain 10 skill points.</p>`);
    }
    function starterPack() {
        for (const k in s.charges) if (!s.charges[k]) s.charges[k] = 1;
        for (let i = 0; i < s.drones.length; i++) if (s.bestEver >= i * GATE_EVERY && s.drones[i] < 3) s.drones[i] = 3;
    }
    function getPass(id) {
        if (pass(id)) return;
        s.shop[id] = 1;
        if (id === 'starter') starterPack();
        if (id === 'speed') s.fast = true;
        buildPanel();
    }
    function buyGemItem(id) {
        const it = GEM_ITEMS[id];
        if (s.gems < it.c || (id === 'sp' && s.tomes >= 20) || (id === 'petxp' && !s.pet) || (id.startsWith('skip') && fight)) return;
        s.gems -= it.c;
        if (id === 'skip1' || id === 'skip8') { const r = simulate(id === 'skip1' ? 3600 : 8 * 3600, 1); note(`+${r.rows} m, +${fmt(r.grit)} grit`, '#6fe3d1'); }
        else if (id === 'ore') { addOre(s.depth, 100 * oreAmount()); note('Ore crate opened', '#6fe3d1'); }
        else if (id === 'cards') { for (let i = 0; i < 5; i++) dropCard(s.depth, true); note('Five cards', '#6fe3d1'); }
        else if (id === 'petxp') petXp(100);
        else if (id === 'echoes') { const e = Math.max(10, echoGain()); s.echoes += e; s.echoTotal += e; note(`+${fmt(e)} echoes`, '#6fe3d1'); }
        else if (id === 'art') { const ids = Object.keys(ARTS), a = ids[Math.floor(Math.random() * ids.length)]; s.arts[a] = art(a) + 1; modal(`<h2>${ARTS[a].n}</h2><p>Level ${art(a)}</p><p><b>${ARTS[a].d(art(a))}</b></p>`); }
        else s.tomes++;
    }
    function claimEvent() {
        const p = evProg(), i = p.claimed;
        if (i >= EVENT_TRACK.length || p.tokens < EVENT_TRACK[i][0]) return;
        p.claimed++;
        let text;
        if (i === 0) { s.gems += 300; text = '300 gems'; }
        else if (i === 1) { for (let k = 0; k < 5; k++) dropCard(s.depth, true); text = 'five cards'; }
        else if (i === 2) { const ids = Object.keys(ARTS), a = ids[Math.floor(Math.random() * ids.length)]; s.arts[a] = art(a) + 1; text = `${ARTS[a].n}, now level ${art(a)}`; }
        else if (i === 3) { const e = Math.max(25, echoGain()); s.echoes += e; s.echoTotal += e; text = fmt(e) + ' echoes'; }
        else { s.trophies++; text = `a trophy. You have ${s.trophies}: +${5 * s.trophies}% damage and grit, for good`; }
        modal(`<h2>${event().n}</h2><p>Reward ${i + 1} of ${EVENT_TRACK.length}: <b>${text}</b>.</p>`);
    }
    // Runs an event of the player's choice; null follows the calendar again.
    function pickEvent(id) { s.ev.pick = id && id !== featured().id ? id : null; }
    // Starts a finished track over, for its rewards again.
    function rerunEvent() {
        const p = evProg();
        if (p.claimed >= EVENT_TRACK.length) { p.tokens = 0; p.claimed = 0; p.part = 0; }
    }
    function redeem(code) {
        code = code.trim().toUpperCase();
        if (!CODES[code]) return 'That code is not known.';
        if (s.codes.includes(code)) return 'That code is already used.';
        s.codes.push(code);
        if (CODES[code] === 'echoes') { s.echoes += 5; s.echoTotal += 5; return 'You receive 5 echoes.'; }
        if (CODES[code] === 'scales') { s.scales += 50; return 'You receive 50 fish scales.'; }
        addOre(s.depth, 50); return `You receive 50 ${stratumOf(s.depth).ore}.`;
    }
    function completion() {
        const parts = [
            [Math.min(s.bestEver, 300), 300], [s.drones.filter(n => n > 0).length, 12],
            [s.cards.reduce((a, _, i) => a + cardTier(i), 0), s.cards.length * 4],
            [Object.keys(s.pets).length, Object.keys(PETS).length], [Object.keys(s.arts).length, Object.keys(ARTS).length],
            [Object.keys(s.idols).length, Object.keys(IDOLS).length], [s.stars, STARS.length], [Object.values(s.statues).reduce((a, n) => a + n, 0), 50],
            [SKILL_LIST.filter(n => sk(n.id)).length, SKILL_LIST.length],
            [Object.values(s.charges).filter(Boolean).length, 4],
            [Object.keys(SPELLS).filter(k => s.warden >= SPELLS[k].warden).length, 3],
            [Math.min(s.warden, 20), 20], [Math.min(s.realm - 1, 2), 2],
        ];
        return parts.reduce((a, [h, t]) => a + h / t, 0) / parts.length;
    }

    // ---------- Canvas ----------
    const cv = document.getElementById('shaft');
    const cx = cv.getContext('2d');
    let W = 0, H = 0, cell = 0, left = 0, rowY = 0, rigX = null;
    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = cv.clientWidth; H = cv.clientHeight;
        cv.width = W * dpr; cv.height = H * dpr;
        cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cell = Math.min((W - 48) / COLS, H / 4.2);
        left = (W - cell * COLS) / 2;
        rowY = H * 0.44;
    }
    function applyRealm() { cv.style.filter = s.realm > 1 ? `hue-rotate(${(s.realm - 1) * 70}deg)` : ''; }
    function hash(a, b) {
        let h = (a * 374761393 + b * 668265263) | 0;
        h = (h ^ (h >>> 13)) * 1274126177 | 0;
        return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    }
    function shade(hex, f) {
        const n = parseInt(hex.slice(1), 16);
        const c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f))));
        return `rgb(${c[0]},${c[1]},${c[2]})`;
    }
    function drawBlock(x, y, w, h, d, col, ratio, gate, glow) {
        const st = stratumOf(d), pad = 2;
        cx.fillStyle = shade(st.c, 0.85 + hash(d, col) * 0.4);
        cx.beginPath(); cx.roundRect(x + pad, y + pad, w - pad * 2, h - pad * 2, 5); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.07)';
        cx.fillRect(x + pad + 3, y + pad + 3, w - pad * 2 - 6, 3);
        cx.fillStyle = st.o;
        for (let i = 0; i < (gate ? 9 : 3); i++) {
            const px = x + 8 + hash(d * 7 + i, col + 3) * (w - 16), py = y + 10 + hash(d * 13 + i, col + 5) * (h - 20);
            cx.globalAlpha = 0.55; cx.fillRect(px, py, 3, 3);
        }
        cx.globalAlpha = 1;
        if (gate) {
            cx.strokeStyle = 'rgba(242,184,75,.7)'; cx.lineWidth = 2;
            for (let i = 0; i < 5; i++) {
                const gx = x + w * (i + 1) / 6;
                cx.beginPath(); cx.moveTo(gx - 8, y + h * .35); cx.lineTo(gx, y + h * .65); cx.lineTo(gx + 8, y + h * .35); cx.stroke();
            }
        }
        // Cracks grow as the block weakens.
        if (ratio < 1) {
            cx.save();
            cx.beginPath(); cx.roundRect(x + pad, y + pad, w - pad * 2, h - pad * 2, 5); cx.clip();
            cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.lineWidth = 1.5;
            const n = Math.ceil((1 - ratio) * (gate ? 12 : 5));
            for (let i = 0; i < n; i++) {
                const ax = x + hash(d + i, col + 11) * w, ay = y + hash(d + i, col + 17) * h;
                cx.beginPath(); cx.moveTo(ax, ay);
                cx.lineTo(ax + (hash(d + i, col + 23) - .5) * w * .5, ay + (hash(d + i, col + 29) - .5) * h * .6);
                cx.lineTo(ax + (hash(d + i, col + 31) - .5) * w * .7, ay + (hash(d + i, col + 37) - .5) * h * .8);
                cx.stroke();
            }
            cx.restore();
            cx.fillStyle = 'rgba(0,0,0,.5)'; cx.fillRect(x + 6, y + h - 9, w - 12, 4);
            cx.fillStyle = '#f2b84b'; cx.fillRect(x + 6, y + h - 9, (w - 12) * ratio, 4);
        }
        if (glow) {
            cx.strokeStyle = `rgba(111,227,209,${0.6 + Math.sin(performance.now() / 120) * 0.4})`;
            cx.lineWidth = 3; cx.beginPath(); cx.roundRect(x + 3, y + 3, w - 6, h - 6, 5); cx.stroke();
        }
    }
    const colX = (col, row) => fight || row.gate ? left + cell * COLS / 2 : left + cell * (col + .5);
    function drawWarden() {
        // A great eye in the rock, closing as it weakens.
        const x = W / 2, y = rowY + cell * 0.9, r = Math.min(cell * 1.5, H * 0.3), ratio = Math.max(0, fight.hp / fight.max);
        cx.fillStyle = 'rgba(8,9,13,.82)'; cx.fillRect(0, 0, W, H);
        const pulse = 1 + Math.sin(performance.now() / 300) * 0.03;
        cx.fillStyle = '#1b1524'; cx.beginPath(); cx.arc(x, y, r * pulse, 0, 7); cx.fill();
        cx.strokeStyle = '#6fe3d1'; cx.lineWidth = 3; cx.beginPath(); cx.arc(x, y, r * pulse, 0, 7); cx.stroke();
        cx.fillStyle = '#e8e6df'; cx.beginPath(); cx.ellipse(x, y, r * 0.72, r * (0.12 + 0.36 * ratio), 0, 0, 7); cx.fill();
        cx.fillStyle = '#b3402e'; cx.beginPath(); cx.arc(x, y, r * 0.2, 0, 7); cx.fill();
        cx.fillStyle = '#0b0d12'; cx.beginPath(); cx.arc(x, y, r * 0.09, 0, 7); cx.fill();
        cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(left, 14, cell * COLS, 10);
        cx.fillStyle = '#b3402e'; cx.fillRect(left, 14, cell * COLS * ratio, 10);
        cx.fillStyle = '#e8e6df'; cx.font = '600 12px system-ui'; cx.textAlign = 'center';
        cx.fillText(`Warden level ${s.warden + 1} · ${fmt(Math.max(0, fight.hp))} · ${fight.t.toFixed(1)}s`, W / 2, 40);
    }
    function draw(dt) {
        cx.clearRect(0, 0, W, H);
        const off = scroll * cell;
        for (let i = -4; i <= 5; i++) {
            const d = s.depth + i, y = rowY + i * cell + off;
            if (d < 0) { cx.fillStyle = '#1d2a3a'; cx.fillRect(0, y, W, cell + 1); continue; }
            const st = stratumOf(d);
            cx.fillStyle = shade(st.c, 0.42); cx.fillRect(0, y, left - 4, cell + 1); cx.fillRect(left + cell * COLS + 4, y, W, cell + 1);
            cx.fillStyle = shade(st.c, 0.22); cx.fillRect(left - 4, y, cell * COLS + 8, cell + 1);
            if (d % 5 === 0) {
                cx.fillStyle = 'rgba(232,230,223,.45)'; cx.font = '10px system-ui'; cx.textAlign = 'left';
                cx.fillText(d + ' m', 4, y + 12);
            }
        }
        for (let i = 0; i <= 5; i++) {
            const d = s.depth + i, y = rowY + i * cell + off;
            const r = i === 0 ? s.row : null, gate = isGate(d);
            if (gate) {
                if (!r || r.hp[0] > 0) drawBlock(left, y, cell * COLS, cell, d, 0, r ? r.hp[0] / r.max : 1, true, false);
            } else for (let c = 0; c < COLS; c++) {
                if (r && r.hp[c] <= 0) continue;
                drawBlock(left + c * cell, y, cell, cell, d, c, r ? r.hp[c] / r.max : 1, false, !!(r && resonant && resonant.col === c));
            }
        }
        if (fight) drawWarden();
        // The rig: a cable, a body with a lamp, and the bit.
        const tx = colX(Math.max(0, s.target), s.row);
        rigX = rigX === null ? tx : rigX + (tx - rigX) * Math.min(1, dt * 14);
        const poke = strikeAnim * 7, ry = rowY - 30 + poke + off * 0.2;
        cx.strokeStyle = '#59617a'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(rigX, fight ? 46 : 0); cx.lineTo(rigX, ry - 12); cx.stroke();
        cx.fillStyle = pass('skin') ? '#e9c14f' : '#c9ced9'; cx.beginPath(); cx.roundRect(rigX - 13, ry - 14, 26, 20, 4); cx.fill();
        cx.fillStyle = s.buff.quake > 0 ? '#b98cf2' : '#f2b84b'; cx.beginPath(); cx.arc(rigX, ry - 4, 4, 0, 7); cx.fill();
        cx.fillStyle = pass('skin') ? '#b8902c' : '#8d94a6'; cx.beginPath(); cx.moveTo(rigX - 9, ry + 6); cx.lineTo(rigX + 9, ry + 6); cx.lineTo(rigX, ry + 26); cx.fill();
        if (!fight) {
            const lamp = cx.createRadialGradient(rigX, ry, 10, rigX, ry, cell * 2.6);
            lamp.addColorStop(0, 'rgba(242,184,75,.20)'); lamp.addColorStop(1, 'rgba(242,184,75,0)');
            cx.fillStyle = lamp; cx.fillRect(0, 0, W, H);
            const dark = cx.createLinearGradient(0, rowY + cell, 0, H);
            dark.addColorStop(0, 'rgba(11,13,18,0)'); dark.addColorStop(1, 'rgba(11,13,18,.92)');
            cx.fillStyle = dark; cx.fillRect(0, rowY + cell, W, H);
        }
        // Drones and the pet hover beside the rig.
        const owned = s.drones.reduce((a, n) => a + (n > 0 ? 1 : 0), 0);
        for (let i = 0, k = 0; i < s.drones.length; i++) {
            if (!s.drones[i]) continue;
            const a = performance.now() / 600 + k * 6.28 / owned;
            cx.fillStyle = STRATA[i].o; cx.globalAlpha = .9;
            cx.beginPath(); cx.arc(rigX + Math.cos(a) * 30, ry - 2 + Math.sin(a * 1.3) * 12, 3, 0, 7); cx.fill();
            k++;
        }
        cx.globalAlpha = 1;
        if (s.pet) {
            const bob = Math.sin(performance.now() / 400) * 3, px = Math.min(W - 16, rigX + 44), py = ry - 20 + bob;
            cx.fillStyle = PETS[s.pet] ? PETS[s.pet].c : '#8a6b52';
            cx.beginPath(); cx.ellipse(px, py, 8, 6, 0, 0, 7); cx.fill();
            cx.fillStyle = '#0b0d12'; cx.fillRect(px - 4, py - 2, 2, 2); cx.fillRect(px + 2, py - 2, 2, 2);
        }
        // Floating numbers, labels and sparks.
        cx.textAlign = 'center';
        fx = fx.filter(f => (f.t += dt) < (f.big ? 1.4 : 0.8));
        for (const f of fx) {
            const life = f.t / (f.big ? 1.4 : 0.8);
            cx.globalAlpha = 1 - life;
            if (f.parts) {
                cx.fillStyle = f.color;
                for (const p of f.parts) cx.fillRect(f.x + p.vx * f.t, rowY + cell / 2 + p.vy * f.t + 220 * f.t * f.t, 3, 3);
            } else {
                cx.fillStyle = f.color || (f.crit ? '#f2b84b' : '#e8e6df');
                cx.font = `${f.big || f.crit ? 700 : 500} ${f.big || f.crit ? 15 : 12}px system-ui`;
                const x = f.x !== undefined ? f.x : colX(f.col, s.row);
                cx.fillText(f.text, Math.max(70, Math.min(W - 70, x)), Math.max(12, (fight ? H - 8 : rowY - 62) - life * 34 - (f.big ? 16 : 0)));
            }
        }
        cx.globalAlpha = 1;
    }
    function burst(col, color) {
        if (fx.length > 60) return;
        const parts = Array.from({ length: 7 }, () => ({ vx: (Math.random() - .5) * 160, vy: -Math.random() * 120 }));
        fx.push({ t: 0, parts, color: shade(color, 1.5), x: colX(col, s.row) });
    }
    // One label at a time, so fast digging does not pile them on top of each other.
    function spark(col, color, text) {
        if (fx.some(f => f.big && f.t < 0.5)) return;
        fx.push({ t: 0, x: colX(col, s.row), text, color, big: true });
    }
    // An important label: replaces whatever label is showing.
    function note(text, color) {
        fx = fx.filter(f => !f.big);
        fx.push({ t: 0, x: W / 2, text, color, big: true });
    }

    cv.addEventListener('pointerdown', e => {
        const b = cv.getBoundingClientRect(), x = e.clientX - b.left;
        const r = s.row;
        if (!fight && !r.gate) {
            const col = Math.floor((x - left) / cell);
            if (col >= 0 && col < COLS && r.hp[col] > 0) {
                s.target = col;
                if (resonant && resonant.col === col) bonus(col, 1);
            }
        }
        strike(true);
    });

    // ---------- Panel ----------
    const $ = id => document.getElementById(id);
    const panel = $('panel');
    let tab = 'rig';
    let refs = [];      // functions that refresh what is on screen
    let selSkill = 'f1';

    function el(tag, cls, html) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        panel.appendChild(e);
        return e;
    }
    const h3 = text => el('h3', '', text);
    const para = text => el('p', 'note', text);
    // A row with a name, a description and one button. fn() returns { name, desc, btn, off, cls } each refresh.
    function row(fn, onClick, btnClass) {
        const e = el('div', 'row', `<div class="info"><div class="name"></div><div class="desc"></div></div><button class="buy ${btnClass || ''}"></button>`);
        const name = e.querySelector('.name'), desc = e.querySelector('.desc'), btn = e.querySelector('.buy');
        btn.addEventListener('click', () => { onClick(); update(); });
        refs.push(() => {
            const v = fn();
            name.innerHTML = v.name; desc.innerHTML = v.desc; btn.innerHTML = v.btn; btn.disabled = !!v.off;
            btn.hidden = v.btn === null;
            e.className = 'row ' + (v.cls || '');
        });
        return e;
    }
    function levelRow(def, getL, budget, unit, buy, cls) {
        row(() => {
            const L = getL(), maxed = L >= def.max;
            const n = maxed ? 0 : bulkCount(def, L, budget());
            const c = maxed ? 0 : Math.ceil(costOf(def, L, n) - 1e-9);
            return {
                name: `${def.n}<small>Lv ${L}${def.max !== Infinity ? ' / ' + def.max : ''}</small>`,
                desc: maxed ? `<b>${def.f(def.eff(L))}</b> ${def.d}` : `<b>${def.f(def.eff(L))}</b> → <b>${def.f(def.eff(L + n))}</b> ${def.d}`,
                btn: maxed ? 'Maxed' : `${fmt(c)} ${unit}<small>+${n} level${n > 1 ? 's' : ''}</small>`,
                off: maxed || c > budget(),
            };
        }, buy, cls);
    }
    // A wide button that must be tapped twice.
    function armed(label, ready, action, cls) {
        const b = el('button', 'big ' + (cls || ''));
        b.addEventListener('click', () => {
            if (b.dataset.arm) { delete b.dataset.arm; action(); }
            else { b.dataset.arm = '1'; update(); setTimeout(() => { delete b.dataset.arm; update(); }, 3000); }
        });
        refs.push(() => { b.disabled = !ready(); b.textContent = (b.dataset.arm ? 'Tap again: ' : '') + label(); });
        return b;
    }

    const TABS = {
        rig() {
            for (const k in UPS) levelRow(UPS[k], () => s.up[k], () => s.grit, 'grit', () => buyUp(k));
        },
        workshop() {
            h3('Charges');
            para('Charges are thrown from the buttons under the shaft. Each is built and improved with one kind of ore, and is lost when you resurface.');
            for (const k in CHARGES) {
                const c = CHARGES[k], st = STRATA[c.ore];
                row(() => {
                    const L = s.charges[k], cost = Math.ceil(costOf(chargeDef, L, 1)), maxed = L >= chargeDef.max;
                    return {
                        name: `${c.n}<small>${L ? 'Lv ' + L : 'not built'} · ${Math.round(chargeCd(k))}s</small>`,
                        desc: c.d(Math.max(1, L)),
                        btn: maxed ? 'Maxed' : `${fmt(cost)} ${st.ore}<small>${L ? '+1 level' : 'build'}</small>`,
                        off: maxed || cost > s.ores[c.ore],
                    };
                }, () => buyCharge(k));
            }
            h3('Drones');
            para('Drones chew at the block you are drilling. Each kind is paid for with the ore of its own stratum, so deeper ores buy stronger drones.');
            STRATA.forEach((st, i) => row(() => {
                const seen = s.bestEver >= i * GATE_EVERY || s.ores[i] > 0 || s.drones[i] > 0;
                const n = bulkCount(droneDef, s.drones[i], s.ores[i]), c = Math.ceil(costOf(droneDef, s.drones[i], n));
                return {
                    name: seen ? `${DRONES[i]}<small>${s.drones[i]} owned</small>` : `Unknown drone<small>found at ${i * GATE_EVERY} m</small>`,
                    desc: seen ? `each deals <b>${fmt(droneDps() && s.drones[i] ? droneDps() * droneMult(i) / s.drones.reduce((a, n2, j) => a + n2 * droneMult(j), 0) : droneMult(i) * strikeDmg() * perk('swarm'))}</b> damage per second` : `needs ${st.ore}`,
                    btn: `${fmt(c)} ${st.ore}<small>+${n}</small>`,
                    off: !seen || c > s.ores[i], cls: seen ? '' : 'locked',
                };
            }, () => buyDrone(i)));
        },
        warden() {
            para('The Warden sleeps in the rock beside the shaft. Wake it and you have half a minute to break it; digging stops while you fight. Every level beaten gives echoes, 2 skill points and +10% damage for good, and some levels open something new.');
            const b = el('button', 'big');
            b.addEventListener('click', () => { challenge(); update(); });
            const info = el('div', 'stats');
            refs.push(() => {
                b.disabled = !!fight;
                b.textContent = fight ? 'The fight is on: tap the shaft!' : `Wake the Warden (level ${s.warden + 1})`;
                const need = wardenHp(s.warden) / gateMult() / wardenTime();
                info.innerHTML = [
                    ['Levels beaten', s.warden], ['Its strength', fmt(wardenHp(s.warden))],
                    ['Damage per second needed', fmt(need)], ['Your damage per second', fmt(avgDps())],
                    ['Outlook', avgDps() >= need ? 'you can win' : avgDps() * 3 >= need ? 'close, with charges and taps' : 'not yet'],
                ].map(([a, c]) => `<span>${a}</span><span>${c}</span>`).join('');
            });
            h3('What the levels open');
            const list = el('div', 'stats');
            refs.push(() => {
                const rowsOpen = [[1, 'the pet Burrow, gifts every 5 min (skill), Autoloader (skill)'], [2, 'fishing and the pet Echo'], [3, 'the spell Quake'],
                    [4, 'the excavation, in Works'], [5, 'the spell Gilding, the pet Pinch and the observatory, in Works'], [7, 'the spell Time Slip'], [8, 'the pet Cinder'], [10 * s.realm, `the way down to realm ${s.realm + 1}`]];
                list.innerHTML = rowsOpen.map(([l, t]) => `<span>${s.warden >= l ? '✓' : 'Level ' + l}</span><span style="text-align:left">${t}</span>`).join('');
                list.style.gridTemplateColumns = 'auto 1fr';
            });
        },
        skills() {
            const head = el('p', 'note');
            const tree = el('div', 'tree');
            const buttons = {};
            for (const [branch, nodes] of SKILLS) {
                const col = document.createElement('div');
                col.innerHTML = `<h4>${branch}</h4>`;
                for (const n of nodes) {
                    const b = document.createElement('button');
                    b.textContent = n[1];
                    b.addEventListener('click', () => { selSkill = n[0]; update(); });
                    col.appendChild(b); buttons[n[0]] = b;
                }
                tree.appendChild(col);
            }
            row(() => {
                const n = SKILL_LIST.find(x => x.id === selSkill), free = skillPoints() - skillSpent();
                const why = sk(n.id) ? null : n.prev && !sk(n.prev) ? 'learn ' + SKILL_LIST.find(x => x.id === n.prev).n + ' first' : !met(n.lock) ? lockText(n.lock) : null;
                return {
                    name: `${n.n}<small>${n.cost} point${n.cost > 1 ? 's' : ''}</small>`,
                    desc: n.d + (why ? ` <b>· ${why}</b>` : ''),
                    btn: sk(n.id) ? 'Learned' : 'Learn', off: sk(n.id) || !!why || free < n.cost,
                };
            }, () => buySkill(selSkill));
            refs.push(() => {
                head.innerHTML = `<b style="color:var(--text)">${skillPoints() - skillSpent()}</b> skill points to spend. You earn 1 for every 10 m of your deepest descent, 2 for each Warden level and 10 for each new realm. Skills are never lost.`;
                for (const n of SKILL_LIST) {
                    const open = !sk(n.id) && (!n.prev || sk(n.prev)) && met(n.lock);
                    buttons[n.id].className = 'node' + (sk(n.id) ? ' own' : open ? ' open' : '') + (selSkill === n.id ? ' sel' : '');
                }
            });
        },
        echoes() {
            armed(() => { const g = echoGain(); return g ? `Resurface for ${fmt(g)} echoes` : 'Resurface (reach 50 m)'; }, () => echoGain() > 0, () => resurface(false));
            para('Resurfacing ends this descent: grit, ores, drones, charges and rig upgrades are lost. Everything else stays. The deeper you are, the more echoes you carry up.');
            if (sk('a6')) {
                const t = el('button', 'big plain');
                t.addEventListener('click', () => { s.autoAscent = !s.autoAscent; update(); });
                refs.push(() => { t.textContent = 'Auto-ascent: ' + (s.autoAscent ? 'on' : 'off'); });
            }
            h3('Perks');
            for (const k in PERKS) levelRow(PERKS[k], () => s.perk[k], () => s.echoes, 'echoes', () => buyPerk(k), 'echo');
            h3('Artifacts');
            row(() => ({
                name: `Unearth an artifact<small>${Object.keys(s.arts).length} / ${Object.keys(ARTS).length} found</small>`,
                desc: 'one of twenty, at random; finding one again raises its level',
                btn: `${fmt(artCost())} echoes`, off: s.echoes < artCost(),
            }), unearth, 'echo');
            const list = el('div', 'stats');
            refs.push(() => {
                list.innerHTML = Object.keys(ARTS).filter(id => art(id)).map(id => `<span>${ARTS[id].n} · Lv ${art(id)}</span><span>${ARTS[id].d(art(id))}</span>`).join('') || '<span>No artifacts yet.</span><span></span>';
            });
            h3('Realms');
            armed(() => realmReady() ? `Raise the monument and descend to realm ${s.realm + 1} (${fmt(monumentCost())} gems)` : `Realm ${s.realm + 1}: beat Warden level ${10 * s.realm}, reach 300 m and bring ${fmt(monumentCost())} gems`, realmReady, nextRealm);
            para('The way down is opened by a monument, raised with gems from the Store. A new realm starts the descent over like resurfacing does, and also resets your deepest depth. Its rock is far harder and richer, and echoes there are worth 4 times as much.');
        },
        camp() {
            h3('Gift');
            row(() => ({
                name: 'A gift from above', desc: s.gift > 0 ? `the next basket is lowered in <b>${fmtTime(s.gift)}</b>` : 'a basket is waiting',
                btn: 'Open', off: s.gift > 0,
            }), openGift, 'echo');
            h3('Pets');
            if (!Object.keys(s.pets).length) para('No pet has found you yet. The first one comes when you beat the Warden.');
            for (const id in PETS) {
                const p = PETS[id];
                const r = row(() => {
                    const have = s.pets[id], L = petLevel(id);
                    const power = Math.round(p.pw * 100 * (1 + 0.1 * L));
                    return {
                        name: have ? `${have.name}<small>${p.kind} · Lv ${L}</small>` : `A ${p.kind}<small>${lockText(p.unlock)}</small>`,
                        desc: `+${power}% ${p.d}` + (have ? ` · ${Math.floor(have.xp)} xp` : ''),
                        btn: !have ? 'Locked' : s.pet === id ? 'With you' : 'Take along', off: !have || s.pet === id,
                        cls: !have ? 'locked' : s.pet === id ? 'active' : '',
                    };
                }, () => { s.pet = id; });
                r.querySelector('.name').addEventListener('click', () => {
                    if (!s.pets[id]) return;
                    const name = window.prompt('Name your pet', s.pets[id].name);
                    if (name && name.trim()) { s.pets[id].name = name.trim().slice(0, 16).replace(/[<>&]/g, ''); update(); }
                });
            }
            row(() => ({
                name: 'Pet your pet', desc: s.petCd > 0 ? `it wants another in <b>${fmtTime(s.petCd)}</b>` : '+5 xp. Tap a pet\'s name to rename it.',
                btn: 'Pet', off: !s.pet || s.petCd > 0,
            }), petThePet);
            row(() => ({ name: 'Feed it fish', desc: `+10 xp · you have <b>${fmt(s.scales)}</b> scales`, btn: '10 scales', off: !s.pet || s.scales < 10 }), feedPet);
            row(() => {
                const q = s.quest;
                return q ? {
                    name: `Errand: ${q.n}`, desc: `<b>${fmt(q.prog)}</b> / ${q.goal} · pays 25 pet xp and a gift`,
                    btn: 'Claim', off: q.prog < q.goal,
                } : { name: 'Errands', desc: 'a pet brings errands with it', btn: 'Claim', off: true, cls: 'locked' };
            }, claimQuest, 'echo');
            h3('The underground lake');
            if (s.warden < 2) para('There is water somewhere below. Beat Warden level 2 to find the way to it.');
            else {
                row(() => {
                    const f = s.fishing;
                    return {
                        name: 'Fishing line<small>' + s.fishCaught + ' caught</small>',
                        desc: !f ? 'cast and wait for a bite' : f.state === 'wait' ? 'the float is still…' : f.state === 'bite' ? '<b>A bite! Reel it in!</b>' : f.text,
                        btn: !f ? 'Cast' : f.state === 'bite' ? 'Reel!' : '…', off: !!f && f.state !== 'bite',
                        cls: f && f.state === 'bite' ? 'active' : '',
                    };
                }, () => { s.fishing ? reel() : cast(); });
                row(() => {
                    const c = Math.ceil(costOf(rodDef, s.rod, 1)), maxed = s.rod >= rodDef.max;
                    return {
                        name: `Rod<small>Lv ${s.rod} / ${rodDef.max}</small>`, desc: `+${20 * s.rod}% scales, better fish`,
                        btn: maxed ? 'Maxed' : `${fmt(c)} scales`, off: maxed || s.scales < c,
                    };
                }, buyRod);
                para('Fish give scales, for the rod and for feeding pets. The rarest fish also carries a card.');
            }
            h3('Cards');
            para('Blocks sometimes hide a card of their stratum. More copies raise its tier: 1, 5, 20 and 60. Every tier of a card gives +10% damage or +10% grit; the Wanderer gives +5% of both.');
            const grid = el('div', 'cards');
            refs.push(() => {
                grid.innerHTML = s.cards.map((n, i) => {
                    const t = cardTier(i), next = CARD_TIERS[t];
                    const color = i === STRATA.length ? '#6fe3d1' : STRATA[i].o;
                    return `<div class="card t${t}"><i style="background:${n ? color : '#2a3142'}"></i>${n ? cardName(i) : '???'}<br>${n ? `T${t} · ${n}${next ? '/' + next : ''}` : (i === STRATA.length ? 'anywhere' : i * GATE_EVERY + ' m')}</div>`;
                }).join('');
            });
        },
        works() {
            h3('Ore veins');
            para('A vein keeps giving the ore of its stratum, wherever you are digging, and is never lost. Open one with that ore.');
            STRATA.forEach((st, i) => row(() => {
                const seen = s.bestEver >= i * GATE_EVERY || s.veins[i] > 0 || s.ores[i] > 0, L = s.veins[i], c = Math.ceil(costOf(veinDef, L, 1)), maxed = L >= veinDef.max;
                return {
                    name: seen ? `${st.ore} vein<small>Lv ${L} / ${veinDef.max}</small>` : `Unknown vein<small>found at ${i * GATE_EVERY} m</small>`,
                    desc: `<b>${(veinRate(i) * 60).toFixed(0)}</b> ${st.ore} a minute` + (maxed ? '' : ` → <b>${((L + 1) * 12).toFixed(0)}</b>`),
                    btn: maxed ? 'Maxed' : `${fmt(c)} ${st.ore}`, off: !seen || maxed || s.ores[i] < c, cls: seen ? '' : 'locked',
                };
            }, () => buyVein(i)));
            h3('Statues');
            para('Statues stand for good. Each level is paid for with two ores.');
            for (const id in STATUES) row(() => {
                const st = STATUES[id], L = statue(id), c = statueCost(id), [a, b] = st.ores, maxed = L >= statueDef.max;
                return {
                    name: `${st.n}<small>Lv ${L} / ${statueDef.max}</small>`, desc: st.d(Math.max(1, L)) + (L ? '' : ' at level 1'),
                    btn: maxed ? 'Maxed' : `${fmt(c)} ${STRATA[a].ore}<small>and ${fmt(c)} ${STRATA[b].ore}</small>`, off: maxed || s.ores[a] < c || s.ores[b] < c,
                };
            }, () => buyStatue(id));
            h3('Excavation');
            if (s.warden < 4) para('Something is buried beside the shaft. Beat Warden level 4 to start digging it out.');
            else {
                const info = el('div', 'stats');
                refs.push(() => {
                    info.innerHTML = [['Dig site', s.dig.site + ' of 3'], ['Crew level', digLevel()], ['Shards', fmt(s.dig.shards)], ['Shards a minute', (shardRate() * 60).toFixed(1)]]
                        .map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
                });
                para('The crew digs by itself, also while you are away, and learns as it goes. Shards are carved into idols.');
                for (const id in IDOLS) row(() => {
                    const d = IDOLS[id], L = idol(id), c = Math.ceil(costOf(idolDef, L, 1)), found = d.site <= s.dig.site;
                    return {
                        name: found ? `${d.n}<small>Lv ${L}</small>` : `Buried idol<small>dig site ${d.site}</small>`,
                        desc: found ? d.d(Math.max(1, L)) + (L ? '' : ' at level 1') : 'not found yet',
                        btn: `${fmt(c)} shards`, off: !found || s.dig.shards < c, cls: found ? '' : 'locked',
                    };
                }, () => buyIdol(id));
                armed(() => s.dig.site >= 3 ? 'This is the oldest ground there is' : digLevel() >= siteNeed() ? `Move to dig site ${s.dig.site + 1}` : `Dig site ${s.dig.site + 1}: reach crew level ${siteNeed()}`,
                    () => s.dig.site < 3 && digLevel() >= siteNeed(), newSite);
                para('Moving to a new site starts the crew level and the shards over. Idols stay, shards come three times as fast, and new idols are found.');
            }
            h3('Observatory');
            if (s.warden < 5) para('A crack in the roof shows a strip of night sky. Beat Warden level 5 to set up a telescope under it.');
            else {
                row(() => {
                    const c = Math.ceil(costOf(starDef, s.stars, 1)), done = s.stars >= STARS.length;
                    return {
                        name: done ? 'Every star is named' : `Name a star: ${STARS[s.stars][0]}<small>${s.stars} / ${STARS.length}</small>`,
                        desc: (done ? '' : `<b>${STARS[s.stars][1]}</b>, for good · `) + `you have <b>${fmt(s.stardust)}</b> stardust, +${(dustRate() * 60).toFixed(1)} a minute`,
                        btn: done ? 'Done' : `${fmt(c)} stardust`, off: done || s.stardust < c,
                    };
                }, buyStar, 'echo');
                const sky = el('div', 'stats');
                refs.push(() => { sky.innerHTML = STARS.map(([n, d], i) => `<span>${i < s.stars ? '★' : '☆'} ${n}</span><span>${d}</span>`).join(''); });
                para('Stardust gathers by itself, faster the deeper you have been.');
            }
        },
        event() {
            const head = el('div', 'row active', '<div class="info"><div class="name"></div><div class="desc"></div></div>');
            const bar = el('div', 'bar', '<i></i>');
            const info = el('p', 'note');
            row(() => {
                const p = evProg(), i = p.claimed, done = i >= EVENT_TRACK.length;
                return {
                    name: done ? 'Every reward claimed' : `Reward ${i + 1}: ${EVENT_TRACK[i][1]}`,
                    desc: done ? 'run the event again for a new track' : `at <b>${EVENT_TRACK[i][0]}</b> tokens`,
                    btn: done ? 'Run again' : 'Claim', off: !done && p.tokens < EVENT_TRACK[i][0],
                };
            }, () => { evProg().claimed >= EVENT_TRACK.length ? rerunEvent() : claimEvent(); }, 'echo');
            const track = el('div', 'stats');
            h3('All events');
            para('The calendar features one event for three days at a time, but you may run whichever you like. Each event keeps its own tokens and rewards.');
            for (const e of EVENTS) row(() => {
                const p = evProg(e.id), on = evOn(e.id), feat = featured().id === e.id;
                return {
                    name: `${e.n}<small>${feat ? 'featured · ' + fmtTime(eventLeft()) + ' left' : ''}</small>`,
                    desc: `${e.rule} · <b>${fmt(p.tokens)}</b> tokens, ${Math.min(p.claimed, EVENT_TRACK.length)} / ${EVENT_TRACK.length} rewards`,
                    btn: on ? 'Running' : 'Run this', off: on, cls: on ? 'active' : '',
                };
            }, () => pickEvent(e.id));
            refs.push(() => {
                const e = event(), p = evProg(), i = p.claimed, goal = EVENT_TRACK[Math.min(i, EVENT_TRACK.length - 1)][0];
                head.querySelector('.name').innerHTML = `${e.n}<small>${featured().id === e.id ? 'featured' : 'your choice'}</small>`;
                head.querySelector('.desc').innerHTML = `<b>${e.rule}</b>`;
                bar.firstChild.style.width = Math.min(100, p.tokens / goal * 100) + '%';
                info.innerHTML = `<b style="color:var(--text)">${fmt(p.tokens)}</b> tokens. You earn ${e.earn}.`;
                track.innerHTML = EVENT_TRACK.map(([t, r], k) => `<span>${k < i ? '✓' : t + ' tokens'}</span><span style="text-align:left">${r}</span>`).join('');
                track.style.gridTemplateColumns = 'auto 1fr';
            });
        },
        store() {
            para('Everything other games sell, at the price it should have. Nothing here costs money, and nothing ever will.');
            h3('Passes');
            for (const id in PASSES) row(() => ({
                name: PASSES[id].n, desc: PASSES[id].d,
                btn: pass(id) ? 'Yours' : 'Free<small>get it</small>', off: pass(id), cls: pass(id) ? 'active' : '',
            }), () => getPass(id), 'echo');
            if (pass('speed')) {
                const t = el('button', 'big plain');
                t.addEventListener('click', () => { s.fast = !s.fast; update(); });
                refs.push(() => { t.textContent = 'Overdrive: ' + (s.fast ? 'on (double speed)' : 'off'); });
            }
            h3('Gems');
            const have = el('p', 'note');
            refs.push(() => { have.innerHTML = `You have <b style="color:var(--echo)">${fmt(s.gems)}</b> gems.`; });
            for (const [n, amount] of GEM_PACKS) row(() => ({ name: n, desc: `+${fmt(amount)} gems`, btn: 'Free<small>take it</small>' }), () => { s.gems += amount; }, 'echo');
            h3('Spend gems');
            for (const id in GEM_ITEMS) row(() => {
                const it = GEM_ITEMS[id], full = id === 'sp' && s.tomes >= 20;
                return { name: it.n + (id === 'sp' ? `<small>${s.tomes} / 20</small>` : ''), desc: it.d, btn: full ? 'Maxed' : `${it.c} gems`, off: full || s.gems < it.c || (id === 'petxp' && !s.pet) };
            }, () => buyGemItem(id));
        },
        more() {
            h3('Progress');
            const bar = el('div', 'bar', '<i></i>');
            const stats = el('div', 'stats');
            h3('Code');
            const code = el('input'); code.type = 'text'; code.placeholder = 'Enter a code';
            const go = el('button', 'big plain', 'Redeem');
            go.addEventListener('click', () => { modal(`<h2>Code</h2><p>${redeem(code.value)}</p>`); code.value = ''; update(); });
            h3('Save');
            const box = el('textarea'); box.placeholder = 'Export puts your save here. To import, paste a save and press Import.';
            el('button', 'big plain', 'Export save').addEventListener('click', () => { save(); box.value = btoa(unescape(encodeURIComponent(JSON.stringify(s)))); box.select(); });
            el('button', 'big plain', 'Import save').addEventListener('click', () => {
                try {
                    apply(JSON.parse(decodeURIComponent(escape(atob(box.value.trim())))));
                    s.row = makeRow(s.depth); fight = null; applyRealm(); save(); buildPanel();
                    modal('<h2>Save imported</h2><p>Your descent continues.</p>');
                } catch (e) { modal('<h2>That did not work</h2><p>The text is not a save from this game.</p>'); }
            });
            armed(() => 'Erase everything', () => true, () => { s = fresh(); s.row = makeRow(0); fight = null; applyRealm(); save(); buildPanel(); }, 'danger');
            para('The game saves by itself in this browser. Tap a block to strike it yourself; a glowing block pays a bonus when you tap it.');
            el('p', 'note', 'Looking for the previous game? <a href="evolve-classic/">Evolve is still here</a>, with your save.');
            refs.push(() => {
                const pct = completion();
                bar.firstChild.style.width = (pct * 100).toFixed(1) + '%';
                stats.innerHTML = [
                    ['Completion', (pct * 100).toFixed(1) + '%'], ['Realm', s.realm],
                    ['Depth', s.depth + ' m'], ['Deepest in this realm', s.bestEver + ' m'],
                    ['Damage per second', fmt(avgDps())], ['Strike damage', fmt(strikeDmg())],
                    ['Blocks broken', fmt(s.stats.blocks)], ['Taps', fmt(s.stats.taps)],
                    ['Warden levels', s.warden], ['Fish caught', s.fishCaught],
                    ['Times resurfaced', s.resurfaced], ['Echoes earned', fmt(s.echoTotal)],
                    ['Time in this descent', fmtTime(s.stats.runTime)], ['Time played', fmtTime(s.stats.time)],
                ].map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
            });
        },
    };
    function buildPanel() {
        panel.innerHTML = ''; refs = [];
        $('bulk').hidden = !['rig', 'workshop', 'echoes'].includes(tab);
        TABS[tab]();
        update();
    }

    // The buttons under the shaft: charges, spells, the gift.
    const actions = $('actions');
    let actSig = '';
    function buildActions() {
        const list = [];
        for (const k in CHARGES) if (s.charges[k]) list.push(['c', k]);
        for (const k in SPELLS) if (s.warden >= SPELLS[k].warden) list.push(['s', k]);
        if (s.gift <= 0) list.push(['g', 'gift']);
        const sig = list.map(x => x.join('')).join('|');
        if (sig !== actSig) {
            actSig = sig;
            actions.innerHTML = list.map(([t, k]) => `<button class="act ${t === 's' ? 'spell' : t === 'g' ? 'gift' : ''}" data-t="${t}" data-k="${k}"><span></span><i></i></button>`).join('');
        }
        for (const b of actions.children) {
            const t = b.dataset.t, k = b.dataset.k, label = b.firstChild, fill = b.lastChild;
            if (t === 'c') {
                const cd = s.cd[k], lit = s.buff[k] > 0;
                label.textContent = lit ? `${CHARGES[k].n} ${Math.ceil(s.buff[k])}s` : cd > 0 ? `${CHARGES[k].n} ${Math.ceil(cd)}s` : CHARGES[k].n;
                b.disabled = cd > 0; b.classList.toggle('lit', lit);
                fill.style.width = (cd > 0 ? (1 - cd / chargeCd(k)) * 100 : 100) + '%';
            } else if (t === 's') {
                const lit = s.buff[k] > 0;
                label.textContent = lit ? `${SPELLS[k].n} ${Math.ceil(s.buff[k])}s` : `${SPELLS[k].n} ${SPELLS[k].mana}`;
                b.disabled = s.mana < SPELLS[k].mana || (k === 'skip' && !!fight); b.classList.toggle('lit', lit);
                fill.style.width = Math.min(100, s.mana / SPELLS[k].mana * 100) + '%';
            } else label.textContent = 'Gift!';
        }
    }
    actions.addEventListener('click', e => {
        const b = e.target.closest('.act');
        if (!b) return;
        if (b.dataset.t === 'c') useCharge(b.dataset.k);
        else if (b.dataset.t === 's') castSpell(b.dataset.k);
        else openGift();
        update();
    });

    let oreSig = '';
    function update() {
        $('depth').textContent = s.depth + ' m';
        $('stratum').textContent = (s.realm > 1 ? `Realm ${s.realm} · ` : '') + stratumName(s.depth);
        $('grit').textContent = fmt(s.grit);
        $('echoWrap').hidden = !(s.echoTotal > 0);
        $('echoes').textContent = fmt(s.echoes);
        const sig = s.ores.map(n => n >= 1 ? fmt(Math.floor(n)) : '').join('|') + '|' + fmt(s.scales);
        if (sig !== oreSig) {
            oreSig = sig;
            $('ores').innerHTML = s.ores.map((n, i) => n >= 1 ? `<span class="ore"><i style="background:${STRATA[i].o}"></i>${fmt(Math.floor(n))} ${STRATA[i].ore}</span>` : '').join('')
                + (s.scales > 0 ? `<span class="ore"><i style="background:#7fb7d9"></i>${fmt(s.scales)} scales</span>` : '');
        }
        const ping = {
            echoes: echoGain() > 0 || realmReady(),
            skills: SKILL_LIST.some(n => !sk(n.id) && (!n.prev || sk(n.prev)) && met(n.lock) && skillPoints() - skillSpent() >= n.cost),
            event: evProg().claimed < EVENT_TRACK.length && evProg().tokens >= EVENT_TRACK[evProg().claimed][0],
            camp: s.gift <= 0 || (s.fishing && s.fishing.state === 'bite') || (s.quest && s.quest.prog >= s.quest.goal),
        };
        for (const b of $('tabs').children) b.classList.toggle('ping', !!ping[b.dataset.tab] && tab !== b.dataset.tab);
        buildActions();
        for (const f of refs) f();
    }
    $('tabs').addEventListener('click', e => {
        const b = e.target.closest('[data-tab]');
        if (!b) return;
        tab = b.dataset.tab;
        for (const x of $('tabs').children) x.classList.toggle('on', x === b);
        b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
        buildPanel();
    });
    $('bulk').addEventListener('click', e => {
        const b = e.target.closest('[data-bulk]');
        if (!b) return;
        s.bulk = b.dataset.bulk;
        for (const x of $('bulk').querySelectorAll('button')) x.classList.toggle('on', x === b);
        update();
    });
    function modal(html) { $('modalBody').innerHTML = html; $('modal').hidden = false; }
    $('modalOk').onclick = () => { $('modal').hidden = true; };

    // ---------- Loop ----------
    // Timers that run whether you watch or not.
    function timers(dt) {
        for (const k in s.cd) s.cd[k] = Math.max(0, s.cd[k] - dt);
        for (const k in s.buff) s.buff[k] = Math.max(0, s.buff[k] - dt);
        s.mana = Math.min(manaMax(), s.mana + dt * manaRegen());
        // The works: excavation from Warden level 4, veins always, stardust from Warden level 5.
        if (s.warden >= 4) { s.dig.xp += dt; s.dig.shards += shardRate() * dt; }
        for (let i = 0; i < s.veins.length; i++) if (s.veins[i]) s.ores[i] += veinRate(i) * dt;
        if (s.warden >= 5) s.stardust += dustRate() * dt;
        // A pet joins as soon as its condition is met.
        for (const id in PETS) if (!s.pets[id] && met(PETS[id].unlock)) givePet(id);
        s.gift = Math.max(0, s.gift - dt);
        s.petCd = Math.max(0, s.petCd - dt);
        if (s.pet && sk('a2') && s.petCd <= 0) petThePet();
        const f = s.fishing;
        if (f) {
            f.t -= dt;
            if (f.state === 'wait' && f.t <= 0) { f.state = 'bite'; f.t = 4; if (sk('a4')) reel(); }
            else if (f.state === 'bite' && f.t <= 0) s.fishing = { state: 'caught', t: 2, text: 'It got away.' };
            else if (f.state === 'caught' && f.t <= 0) s.fishing = null;
        } else if (sk('a4') && s.warden >= 2) cast();
    }
    function step(dt) {
        s.stats.time += dt; s.stats.runTime += dt;
        timers(dt);
        if (sk('a1')) for (const k in CHARGES) if (s.charges[k] && s.cd[k] <= 0) useCharge(k);
        if (sk('a3')) { if (s.buff.quake <= 0) castSpell('quake'); if (s.buff.midas <= 0 && s.mana >= manaMax() * 0.9) castSpell('midas'); }
        strikeAcc += dt * rate();
        let n = Math.floor(strikeAcc);
        strikeAcc -= n;
        if (n > 6) { hit(strikeDmg() * (1 + up('crit') * (critMult() - 1)) * (n - 6), true); n = 6; }
        while (n-- > 0) strike(false);
        const dd = droneDps() * dt;
        if (dd > 0) hit(dd, false);
        if (pass('tapper')) hit(strikeDmg() * (1 + up('crit') * (critMult() - 1)) * (sk('f2') ? 3 : 1) * 10 * dt, false);
        if (fight) {
            fight.t -= dt;
            if (fight.hp <= 0) endFight(true);
            else if (fight.t <= 0) endFight(false);
        }
        // A glowing block now and then.
        nextResonant -= dt;
        if (resonant && (performance.now() > resonant.until || s.row.hp[resonant.col] <= 0)) resonant = null;
        if (nextResonant <= 0 && !s.row.gate && !fight) {
            const alive = s.row.hp.map((h, i) => h > 0 ? i : -1).filter(i => i >= 0);
            if (alive.length > 1) resonant = { col: alive[Math.floor(Math.random() * alive.length)], until: performance.now() + 10000 };
            nextResonant = (40 + Math.random() * 30) / (evOn('meteor') ? 5 : 1);
        }
        if (s.autoAscent && sk('a6') && !fight && echoGain() > 0 && s.stats.runTime - s.lastDeeper > 120) resurface(true);
        scroll = Math.max(0, scroll - dt * Math.max(6, rate() * 2));
        strikeAnim = Math.max(0, strikeAnim - dt * 9);
    }
    function away(seconds, announce) {
        const capped = Math.min(seconds, offlineCap());
        if (fight) fight = null;
        const res = simulate(capped, offlinePace());
        s.stats.time += capped; s.stats.runTime += capped;
        timers(capped);
        if (announce && (res.rows > 0 || res.grit > 0)) {
            modal(`<h2>The rig kept working</h2><p>You were away for <b>${fmtTime(seconds)}</b>${seconds > capped ? ` (the rig works for up to ${offlineCap() / 3600} hours)` : ''}.</p><p>It bored <b>${res.rows} m</b> deeper and gathered <b>${fmt(res.grit)} grit</b>, at ${Math.round(offlinePace() * 100)}% of its usual pace.</p>`);
        }
    }
    let lastT = performance.now(), uiT = 0, saveT = 0;
    function frame(now) {
        let dt = (now - lastT) / 1000;
        lastT = now;
        if (dt > 3) { away(dt, dt > 60); dt = 0; }
        else if (dt > 0) { step(Math.min(dt, 0.25)); if (s.fast && pass('speed')) step(Math.min(dt, 0.25)); }
        draw(Math.min(dt, 0.25));
        if ((uiT += dt) > 0.2) { uiT = 0; update(); }
        if ((saveT += dt) > 10) { saveT = 0; save(); }
        requestAnimationFrame(frame);
    }
    // Belt and braces against double-tap zoom, for browsers that ignore the stylesheet rule.
    document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    window.addEventListener('pagehide', save);
    window.addEventListener('resize', resize);

    load();
    resize();
    applyRealm();
    const gone = (Date.now() - s.last) / 1000;
    if (s.stats.time > 0 && gone > 60) away(gone, true);
    for (const x of $('bulk').querySelectorAll('button')) x.classList.toggle('on', x.dataset.bulk === s.bulk);
    buildPanel();
    requestAnimationFrame(frame);

    // For tests and the curious.
    window.abyss = {
        get s() { return s; }, get fight() { return fight; }, step, simulate, avgDps, buyUp, buyDrone, buyPerk, buyCharge, buySkill, useCharge, castSpell,
        challenge, resurface, nextRealm, unearth, getPass, buyGemItem, buyIdol, buyStatue, buyVein, buyStar, newSite, claimEvent, event, pickEvent, rerunEvent, evProg, openGift, cast, reel, redeem, completion, skillPoints, wardenHp, save, UPS, PERKS, costOf, echoGain, fmt, buildPanel,
    };
})();
