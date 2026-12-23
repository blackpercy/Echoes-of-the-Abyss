// Echoes of the Abyss: an idle descent. A drill rig bores down a bottomless shaft, one row of blocks at a time.
// Blocks give grit (for the rig) and ores (for drones); resurfacing trades depth for echoes and permanent perks.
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
        lantern: { n: 'Night Lantern', d: 'offline efficiency', base: 2, g: 2, max: 5, eff: L => 0.5 + 0.1 * L, f: v => Math.round(v * 100) + '%' },
    };

    const hpAt = d => 4 * Math.pow(1.115, d);
    const gritAt = d => Math.pow(1.095, d);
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
    function fmtTime(s) {
        s = Math.floor(s);
        const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
        return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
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
            depth: 0, best: 0, bestEver: 0,
            up: { power: 0, speed: 0, crit: 0, critm: 0, yield: 0, luck: 0 },
            perk: { resonance: 0, prospector: 0, swarm: 0, oresense: 0, headstart: 0, lantern: 0 },
            echoes: 0, echoTotal: 0, resurfaced: 0,
            row: null, target: 0,
            stats: { blocks: 0, taps: 0, time: 0, runTime: 0 },
            last: Date.now(), bulk: '1',
        };
    }
    let s = fresh();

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
        s = Object.assign(f, data);
        s.up = Object.assign(fresh().up, data.up);
        s.perk = Object.assign(fresh().perk, data.perk);
        s.stats = Object.assign(fresh().stats, data.stats);
        for (const k of ['ores', 'drones']) s[k] = STRATA.map((_, i) => (data[k] && data[k][i]) || 0);
    }
    function save() {
        s.last = Date.now();
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
    }

    // ---------- Derived values ----------
    const up = k => UPS[k].eff(s.up[k]);
    const perk = k => PERKS[k].eff(s.perk[k]);
    const strikeDmg = () => up('power') * perk('resonance');
    const droneMult = i => 0.15 * Math.pow(3, i);
    function droneDps() {
        let m = 0;
        for (let i = 0; i < s.drones.length; i++) m += s.drones[i] * droneMult(i);
        return m * strikeDmg() * perk('swarm');
    }
    const avgDps = () => strikeDmg() * up('speed') * (1 + up('crit') * (up('critm') - 1)) + droneDps();
    const gritFor = d => gritAt(d) * up('yield') * perk('prospector');
    const echoGain = () => s.depth >= 50 ? Math.floor(Math.pow(s.depth / 25, 1.5)) : 0;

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
    function breakBlock(col, quiet) {
        const r = s.row;
        const mult = r.gate ? 10 : 1;
        const g = gritFor(r.d) * mult;
        s.grit += g;
        s.stats.blocks++;
        if (r.gate) addOre(r.d, 15 * perk('oresense'));
        else if (Math.random() < up('luck')) {
            addOre(r.d, perk('oresense'));
            if (!quiet) spark(col, stratumOf(r.d).o, '+' + stratumOf(r.d).ore);
        }
        if (resonant && resonant.col === col) { bonus(col, 0.5); }
        if (!quiet) { burst(col, stratumOf(r.d).c); if (r.gate) spark(col, '#f2b84b', 'GATE BROKEN'); }
        if (r.hp.every(h => h <= 0)) nextRow();
        else pickTarget();
    }
    function nextRow() {
        s.depth++;
        if (s.depth > s.best) s.best = s.depth;
        if (s.depth > s.bestEver) s.bestEver = s.depth;
        s.row = makeRow(s.depth);
        s.target = 0;
        resonant = null;
        scroll = 1;
    }
    // Deals damage to the target, carrying what is left over into the next blocks. Returns rows cleared.
    function hit(amount, quiet) {
        let guard = 400;
        while (amount > 0 && guard-- > 0) {
            const r = s.row;
            pickTarget();
            const col = s.target;
            const take = Math.min(amount, r.hp[col]);
            r.hp[col] -= take;
            amount -= take;
            if (r.hp[col] <= 1e-9) { r.hp[col] = 0; breakBlock(col, quiet); }
        }
    }
    function strike(fromTap) {
        const critical = Math.random() < up('crit');
        const dmg = strikeDmg() * (critical ? up('critm') : 1);
        pickTarget();
        const col = s.target;
        if (fx.length < 40) fx.push({ t: 0, col, text: fmt(dmg), crit: critical, y: 0 });
        strikeAnim = 1;
        hit(dmg, false);
        if (fromTap) s.stats.taps++;
    }
    function bonus(col, share) {
        const g = gritFor(s.row.d) * 60 * share;
        s.grit += g;
        addOre(s.row.d, 3 * perk('oresense'));
        fx = fx.filter(f => !f.big);
        fx.push({ t: 0, col, text: 'RESONANCE +' + fmt(g), crit: true, y: 0, big: true });
        resonant = null;
    }

    // ---------- Offline and long frames: no animation, expected values ----------
    function simulate(seconds, eff) {
        const dps = avgDps() * eff;
        const start = s.depth, grit0 = s.grit;
        let left = seconds, rows = 0;
        // Finish the current row first.
        while (left > 0 && rows < 20000) {
            const need = s.row.hp.reduce((a, h) => a + h, 0);
            const t = need / dps;
            if (t > left) {
                let dmg = left * dps;
                for (let i = 0; i < s.row.hp.length && dmg > 0; i++) {
                    const take = Math.min(dmg, s.row.hp[i]);
                    s.row.hp[i] -= take; dmg -= take;
                    if (s.row.hp[i] <= 0 && take > 0) { s.grit += gritFor(s.row.d) * (s.row.gate ? 10 : 1); s.stats.blocks++; }
                }
                break;
            }
            left -= t;
            const r = s.row, alive = r.hp.filter(h => h > 0).length;
            s.grit += gritFor(r.d) * (r.gate ? 10 : alive);
            s.stats.blocks += alive;
            const ore = r.gate ? 15 : alive * up('luck');
            const i = oreIdx(r.d), n = ore * perk('oresense');
            s.ores[i] += n;
            if (i > 0) s.ores[Math.floor(Math.random() * i)] += n;
            nextRow();
            rows++;
        }
        scroll = 0;
        for (let i = 0; i < s.ores.length; i++) s.ores[i] = Math.floor(s.ores[i]);
        return { rows: s.depth - start, grit: s.grit - grit0 };
    }

    // ---------- Buying ----------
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
    function buyPerk(k) {
        const def = PERKS[k], L = s.perk[k];
        if (L >= def.max) return;
        const n = bulkCount(def, L, s.echoes), c = Math.ceil(costOf(def, L, n));
        if (c > s.echoes) return;
        s.echoes -= c; s.perk[k] += n;
    }
    function resurface() {
        const gain = echoGain();
        if (!gain) return;
        s.echoes += gain; s.echoTotal += gain; s.resurfaced++;
        s.grit = 0;
        s.ores = STRATA.map(() => 0); s.drones = STRATA.map(() => 0);
        for (const k in s.up) s.up[k] = 0;
        s.depth = Math.min(perk('headstart'), Math.floor(s.bestEver / 2));
        s.best = s.depth; s.stats.runTime = 0;
        s.row = makeRow(s.depth); s.target = 0; resonant = null; fx = [];
        save(); buildPanel();
        modal(`<h2>Back in the light</h2><p>The shaft collapses behind you. You carry <b>${fmt(gain)} echoes</b> to the surface.</p><p>Spend them on perks in the Echoes tab. They last through every descent.</p>`);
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
        // Ore specks.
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
    function colX(col, row) { return row.gate ? left + cell * COLS / 2 : left + cell * (col + .5); }
    function draw(dt) {
        cx.clearRect(0, 0, W, H);
        const off = scroll * cell;
        // Shaft walls, tinted by the stratum at each depth.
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
        // Rows: the current one and what waits below.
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
        // The rig: a cable, a body with a lamp, and the bit.
        const tx = colX(Math.max(0, s.target), s.row);
        rigX = rigX === null ? tx : rigX + (tx - rigX) * Math.min(1, dt * 14);
        const poke = strikeAnim * 7, ry = rowY - 30 + poke + off * 0.2;
        cx.strokeStyle = '#59617a'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(rigX, 0); cx.lineTo(rigX, ry - 12); cx.stroke();
        cx.fillStyle = '#c9ced9'; cx.beginPath(); cx.roundRect(rigX - 13, ry - 14, 26, 20, 4); cx.fill();
        cx.fillStyle = '#f2b84b'; cx.beginPath(); cx.arc(rigX, ry - 4, 4, 0, 7); cx.fill();
        cx.fillStyle = '#8d94a6'; cx.beginPath(); cx.moveTo(rigX - 9, ry + 6); cx.lineTo(rigX + 9, ry + 6); cx.lineTo(rigX, ry + 26); cx.fill();
        // Lamp light, and the dark below.
        const lamp = cx.createRadialGradient(rigX, ry, 10, rigX, ry, cell * 2.6);
        lamp.addColorStop(0, 'rgba(242,184,75,.20)'); lamp.addColorStop(1, 'rgba(242,184,75,0)');
        cx.fillStyle = lamp; cx.fillRect(0, 0, W, H);
        const dark = cx.createLinearGradient(0, rowY + cell, 0, H);
        dark.addColorStop(0, 'rgba(11,13,18,0)'); dark.addColorStop(1, 'rgba(11,13,18,.92)');
        cx.fillStyle = dark; cx.fillRect(0, rowY + cell, W, H);
        // Drones hover beside the rig.
        const owned = s.drones.reduce((a, n) => a + (n > 0 ? 1 : 0), 0);
        for (let i = 0, k = 0; i < s.drones.length; i++) {
            if (!s.drones[i]) continue;
            const a = performance.now() / 600 + k * 6.28 / owned;
            cx.fillStyle = STRATA[i].o; cx.globalAlpha = .9;
            cx.beginPath(); cx.arc(rigX + Math.cos(a) * 30, ry - 2 + Math.sin(a * 1.3) * 12, 3, 0, 7); cx.fill();
            k++;
        }
        cx.globalAlpha = 1;
        // Floating numbers and sparks.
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
                cx.font = `${f.big ? 700 : f.crit ? 700 : 500} ${f.big ? 15 : f.crit ? 15 : 12}px system-ui`;
                cx.fillText(f.text, Math.max(60, Math.min(W - 60, f.x !== undefined ? f.x : colX(f.col, s.row))), rowY - 62 - life * 34 - (f.big ? 16 : 0));
            }
        }
        cx.globalAlpha = 1;
    }
    function burst(col, color) {
        if (fx.length > 60) return;
        const parts = Array.from({ length: 7 }, () => ({ vx: (Math.random() - .5) * 160, vy: -Math.random() * 120 }));
        fx.push({ t: 0, parts, color: shade(color, 1.5), x: colX(col, s.row) });
    }
    function spark(col, color, text) {
        // One label at a time, so fast digging does not pile them on top of each other.
        if (fx.some(f => f.big && f.t < 0.5)) return;
        fx.push({ t: 0, x: colX(col, s.row), text, color, big: true });
    }

    cv.addEventListener('pointerdown', e => {
        const b = cv.getBoundingClientRect(), x = e.clientX - b.left;
        const r = s.row;
        if (!r.gate) {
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
    let refs = [];   // { el, update } for the rows on screen

    function row(name, desc, btnClass) {
        const el = document.createElement('div');
        el.className = 'row';
        el.innerHTML = `<div class="info"><div class="name"></div><div class="desc"></div></div><button class="buy ${btnClass || ''}"></button>`;
        panel.appendChild(el);
        return { el, name: el.querySelector('.name'), desc: el.querySelector('.desc'), btn: el.querySelector('.buy') };
    }
    function levelRow(def, getL, budget, unit, buy, cls) {
        const r = row('', '', cls);
        r.btn.addEventListener('click', () => { buy(); update(); });
        refs.push(() => {
            const L = getL(), maxed = L >= def.max;
            const n = maxed ? 0 : bulkCount(def, L, budget());
            const c = maxed ? 0 : Math.ceil(costOf(def, L, n) - 1e-9);
            r.name.innerHTML = `${def.n}<small>Lv ${L}${def.max !== Infinity ? ' / ' + def.max : ''}</small>`;
            r.desc.innerHTML = maxed ? `<b>${def.f(def.eff(L))}</b> ${def.d}` : `<b>${def.f(def.eff(L))}</b> → <b>${def.f(def.eff(L + n))}</b> ${def.d}`;
            r.btn.innerHTML = maxed ? 'Maxed' : `${fmt(c)} ${unit}<small>+${n} level${n > 1 ? 's' : ''}</small>`;
            r.btn.disabled = maxed || c > budget();
        });
    }
    function buildPanel() {
        panel.innerHTML = ''; refs = [];
        $('bulk').hidden = tab === 'more';
        if (tab === 'rig') {
            for (const k in UPS) levelRow(UPS[k], () => s.up[k], () => s.grit, 'grit', () => buyUp(k));
        } else if (tab === 'drones') {
            const note = document.createElement('p'); note.className = 'note';
            note.textContent = 'Drones chew at the block you are drilling. Each kind is paid for with the ore of its own stratum, so deeper ores buy stronger drones.';
            panel.appendChild(note);
            STRATA.forEach((st, i) => {
                const r = row();
                r.btn.addEventListener('click', () => { buyDrone(i); update(); });
                refs.push(() => {
                    const seen = s.bestEver >= i * GATE_EVERY || s.ores[i] > 0 || s.drones[i] > 0;
                    r.el.classList.toggle('locked', !seen);
                    const n = bulkCount(droneDef, s.drones[i], s.ores[i]), c = Math.ceil(costOf(droneDef, s.drones[i], n));
                    r.name.innerHTML = seen ? `${DRONES[i]}<small>${s.drones[i]} owned</small>` : `Unknown drone<small>found at ${i * GATE_EVERY} m</small>`;
                    r.desc.innerHTML = seen ? `each deals <b>${fmt(droneMult(i) * strikeDmg() * perk('swarm'))}</b> damage per second` : `needs ${st.ore}`;
                    r.btn.innerHTML = `${fmt(c)} ${st.ore}<small>+${n}</small>`;
                    r.btn.disabled = !seen || c > s.ores[i];
                });
            });
        } else if (tab === 'echoes') {
            const b = document.createElement('button'); b.className = 'big';
            b.addEventListener('click', () => {
                if (b.dataset.arm) { delete b.dataset.arm; resurface(); }
                else { b.dataset.arm = '1'; update(); setTimeout(() => { delete b.dataset.arm; update(); }, 3000); }
            });
            panel.appendChild(b);
            const note = document.createElement('p'); note.className = 'note'; panel.appendChild(note);
            refs.push(() => {
                const g = echoGain();
                b.disabled = !g;
                b.textContent = b.dataset.arm ? `Tap again to resurface for ${fmt(g)} echoes` : g ? `Resurface for ${fmt(g)} echoes` : 'Resurface (reach 50 m)';
                note.textContent = 'Resurfacing ends this descent: grit, ores, drones and rig upgrades are lost. Echoes and perks stay. The deeper you are, the more echoes you carry up.';
            });
            const h = document.createElement('h3'); h.textContent = 'Perks'; panel.appendChild(h);
            for (const k in PERKS) levelRow(PERKS[k], () => s.perk[k], () => s.echoes, 'echoes', () => buyPerk(k), 'echo');
        } else {
            panel.insertAdjacentHTML('beforeend', `<h3>This descent</h3><div class="stats" id="stats"></div>
                <h3>Save</h3>
                <textarea id="saveBox" placeholder="Export puts your save here. To import, paste a save and press Import."></textarea>
                <button class="big plain" id="exp">Export save</button>
                <button class="big plain" id="imp">Import save</button>
                <button class="big danger" id="wipe">Erase everything</button>
                <p class="note">The game saves by itself in this browser. Tap a block to strike it yourself; a glowing block pays a bonus when you tap it.</p>
                <p class="note">Looking for the previous game? <a href="evolve-classic/">Evolve is still here</a>, with your save.</p>`);
            $('exp').onclick = () => { save(); $('saveBox').value = btoa(unescape(encodeURIComponent(JSON.stringify(s)))); $('saveBox').select(); };
            $('imp').onclick = () => {
                try {
                    apply(JSON.parse(decodeURIComponent(escape(atob($('saveBox').value.trim())))));
                    s.row = makeRow(s.depth); save(); buildPanel();
                    modal('<h2>Save imported</h2><p>Your descent continues.</p>');
                } catch (e) { modal('<h2>That did not work</h2><p>The text is not a save from this game.</p>'); }
            };
            $('wipe').onclick = e => {
                const b = e.currentTarget;
                if (b.dataset.arm) { s = fresh(); s.row = makeRow(0); save(); buildPanel(); }
                else { b.dataset.arm = '1'; b.textContent = 'Tap again to erase everything'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Erase everything'; }, 3000); }
            };
            refs.push(() => {
                $('stats').innerHTML = [
                    ['Depth', s.depth + ' m'], ['Deepest ever', s.bestEver + ' m'],
                    ['Damage per second', fmt(avgDps())], ['Strike damage', fmt(strikeDmg())],
                    ['Blocks broken', fmt(s.stats.blocks)], ['Taps', fmt(s.stats.taps)],
                    ['Times resurfaced', s.resurfaced], ['Echoes earned', fmt(s.echoTotal)],
                    ['Time in this descent', fmtTime(s.stats.runTime)], ['Time played', fmtTime(s.stats.time)],
                ].map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
            });
        }
        update();
    }
    let oreSig = '';
    function update() {
        $('depth').textContent = s.depth + ' m';
        $('stratum').textContent = stratumName(s.depth);
        $('grit').textContent = fmt(s.grit);
        $('echoWrap').hidden = !(s.echoTotal > 0);
        $('echoes').textContent = fmt(s.echoes);
        const sig = s.ores.map(n => n > 0 ? fmt(n) : '').join('|');
        if (sig !== oreSig) {
            oreSig = sig;
            $('ores').innerHTML = s.ores.map((n, i) => n > 0 ? `<span class="ore"><i style="background:${STRATA[i].o}"></i>${fmt(n)} ${STRATA[i].ore}</span>` : '').join('');
        }
        document.querySelector('#tabs [data-tab="echoes"]').classList.toggle('ping', echoGain() > 0 && tab !== 'echoes');
        for (const f of refs) f();
    }
    $('tabs').addEventListener('click', e => {
        const b = e.target.closest('[data-tab]');
        if (!b) return;
        tab = b.dataset.tab;
        for (const x of $('tabs').children) x.classList.toggle('on', x === b);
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
    function step(dt) {
        s.stats.time += dt; s.stats.runTime += dt;
        strikeAcc += dt * up('speed');
        let n = Math.floor(strikeAcc);
        strikeAcc -= n;
        if (n > 6) { hit(strikeDmg() * (1 + up('crit') * (up('critm') - 1)) * (n - 6), true); n = 6; }
        while (n-- > 0) strike(false);
        const dd = droneDps() * dt;
        if (dd > 0) hit(dd, false);
        // A glowing block now and then.
        nextResonant -= dt;
        if (resonant && (performance.now() > resonant.until || s.row.hp[resonant.col] <= 0)) resonant = null;
        if (nextResonant <= 0 && !s.row.gate) {
            const alive = s.row.hp.map((h, i) => h > 0 ? i : -1).filter(i => i >= 0);
            if (alive.length > 1) resonant = { col: alive[Math.floor(Math.random() * alive.length)], until: performance.now() + 10000 };
            nextResonant = 40 + Math.random() * 30;
        }
        scroll = Math.max(0, scroll - dt * Math.max(6, up('speed') * 2));
        strikeAnim = Math.max(0, strikeAnim - dt * 9);
    }
    function away(seconds, announce) {
        const capped = Math.min(seconds, 8 * 3600);
        const res = simulate(capped, perk('lantern'));
        s.stats.time += capped; s.stats.runTime += capped;
        if (announce && (res.rows > 0 || res.grit > 0)) {
            modal(`<h2>The rig kept working</h2><p>You were away for <b>${fmtTime(seconds)}</b>${seconds > capped ? ' (the rig works for up to 8 hours)' : ''}.</p><p>It bored <b>${res.rows} m</b> deeper and gathered <b>${fmt(res.grit)} grit</b>, at ${Math.round(perk('lantern') * 100)}% of its usual pace.</p>`);
        }
    }
    let lastT = performance.now(), uiT = 0, saveT = 0;
    function frame(now) {
        let dt = (now - lastT) / 1000;
        lastT = now;
        if (dt > 3) { away(dt, dt > 60); dt = 0; }
        else if (dt > 0) step(Math.min(dt, 0.25));
        draw(Math.min(dt, 0.25));
        if ((uiT += dt) > 0.2) { uiT = 0; update(); }
        if ((saveT += dt) > 10) { saveT = 0; save(); }
        requestAnimationFrame(frame);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    window.addEventListener('pagehide', save);
    window.addEventListener('resize', resize);

    load();
    resize();
    const gone = (Date.now() - s.last) / 1000;
    if (s.stats.time > 0 && gone > 60) away(gone, true);
    for (const x of $('bulk').querySelectorAll('button')) x.classList.toggle('on', x.dataset.bulk === s.bulk);
    buildPanel();
    requestAnimationFrame(frame);

    // For tests and the curious.
    window.abyss = { get s() { return s; }, step, simulate, avgDps, buyUp, buyDrone, buyPerk, resurface, save, UPS, PERKS, costOf, echoGain, fmt };
})();
