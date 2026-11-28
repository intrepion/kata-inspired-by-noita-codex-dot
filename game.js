export const W = 200, H = 120, AIR = 0, ROCK = 1, SAND = 2, WATER = 3, WOOD = 4, FIRE = 5, OIL = 6, ICE = 7, ACID = 8, LAVA = 9, GAS = 10, STEAM = 11;
const colors = ['#19141f', '#584743', '#bb9465', '#467da5', '#80533c', '#ffad4a', '#6a6343', '#a4dbe7', '#8fc95b', '#f26332', '#9baf63', '#bbc9c9'];
export class World {
    constructor(seed = Date.now()) { this.seed = Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0; this.cells = new Uint8Array(W * H); this.generate(); }
    rand() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
    get(x, y) { x = Math.floor(x); y = Math.floor(y); return x < 0 || x >= W || y >= H ? ROCK : y < 0 ? AIR : this.cells[y * W + x]; }
    set(x, y, v) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && x < W && y >= 0 && y < H)
        this.cells[y * W + x] = v; }
    generate() {
        // A descending switchback spine joins rooms; each leg ends at a new shaft.
        // Side pockets branch from the spine and may be opened further by spells.
        this.cells.fill(ROCK);
        const jitter = () => Math.floor(this.rand() * 17) - 8;
        this.rooms = [{ x: 18, y: 20 }, { x: 142 + jitter(), y: 37 }, { x: 48 + jitter(), y: 55 }, { x: 145 + jitter(), y: 73 }, { x: 48 + jitter(), y: 91 }, { x: 181, y: 103 }];
        const carve = (x1, y1, x2, y2, material = AIR) => { for (let y = Math.max(2, y1); y <= Math.min(H - 3, y2); y++)
            for (let x = Math.max(3, x1); x <= Math.min(W - 4, x2); x++)
                this.set(x, y, material); };
        for (const room of this.rooms)
            carve(room.x - 13, room.y - 6, room.x + 13, room.y + 6);
        for (let i = 1; i < this.rooms.length; i++) {
            const a = this.rooms[i - 1], b = this.rooms[i];
            carve(Math.min(a.x, b.x), a.y - 5, Math.max(a.x, b.x), a.y + 6);
            carve(b.x - 5, a.y - 5, b.x + 5, b.y + 5);
            // Irregular roof pockets give each corridor an uneven cave profile.
            for (let x = Math.min(a.x, b.x) + 10; x < Math.max(a.x, b.x) - 5; x += 18 + Math.floor(this.rand() * 12)) {
                let rise = 2 + Math.floor(this.rand() * 4);
                carve(x - 4, a.y - 5 - rise, x + 4, a.y - 5);
            }
        }
        // Two distinct side shafts join middle tiers, offering alternatives without a direct exit drop.
        let shaft1 = 98 + Math.floor(this.rand() * 13), shaft2 = 64 + Math.floor(this.rand() * 12);
        carve(shaft1 - 4, this.rooms[1].y, shaft1 + 4, this.rooms[3].y);
        carve(shaft2 - 4, this.rooms[2].y, shaft2 + 4, this.rooms[4].y);
        // Three small side chambers contain liquids, outside the safe main route.
        for (let i = 1; i <= 3; i++) {
            let room = this.rooms[i], side = i % 2 ? 1 : -1, x = Math.max(13, Math.min(186, room.x + side * 23)), y = room.y + 8;
            carve(x - 7, y - 4, x + 7, y + 4);
            carve(Math.min(x, room.x), room.y - 2, Math.max(x, room.x), room.y + 2);
            let material = [WATER, OIL, ACID][i - 1];
            carve(x - 5, y + 2, x + 5, y + 4, material);
        }
        // A sealed lava pocket can be opened by explosives or a digging spell.
        carve(91, 102, 108, 112, AIR);
        carve(93, 109, 106, 112, LAVA);
        carve(10, 82, 20, 86, SAND);
        carve(84, 106, 90, 109, WOOD);
    }
    blast(cx, cy, r) { for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++)
            if ((x - cx) ** 2 + (y - cy) ** 2 < r * r && this.get(x, y) !== WATER)
                this.set(x, y, AIR); }
    step() {
        for (let y = H - 2; y >= 1; y--)
            for (let x = this.rand() < .5 ? 1 : W - 2, dir = x === 1 ? 1 : -1; x > 0 && x < W - 1; x += dir) {
                let v = this.get(x, y), neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
                if (v === LAVA) {
                    for (const [dx, dy] of neighbors) {
                        let n = this.get(x + dx, y + dy);
                        if (n === WATER) {
                            this.set(x, y, ROCK);
                            this.set(x + dx, y + dy, STEAM);
                            break;
                        }
                        if (n === ICE)
                            this.set(x + dx, y + dy, WATER);
                        if (n === WOOD || n === OIL || n === GAS)
                            this.set(x + dx, y + dy, FIRE);
                    }
                    v = this.get(x, y);
                }
                if (v === ACID) {
                    for (const [dx, dy] of neighbors) {
                        let n = this.get(x + dx, y + dy);
                        if ((n === ROCK || n === WOOD || n === SAND) && this.rand() < .08) {
                            this.set(x + dx, y + dy, AIR);
                            this.set(x, y, GAS);
                            break;
                        }
                    }
                    v = this.get(x, y);
                }
                if (v === SAND || v === WATER || v === OIL || v === ACID || v === LAVA) {
                    let below = this.get(x, y + 1), dx = this.rand() < .5 ? -1 : 1;
                    if (below === AIR || (v === SAND && (below === WATER || below === OIL))) {
                        this.set(x, y, below);
                        this.set(x, y + 1, v);
                    }
                    else if (this.get(x + dx, y + 1) === AIR) {
                        this.set(x, y, AIR);
                        this.set(x + dx, y + 1, v);
                    }
                    else if (v !== SAND && this.get(x + dx, y) === AIR) {
                        this.set(x, y, AIR);
                        this.set(x + dx, y, v);
                    }
                }
                else if (v === FIRE) {
                    if (this.rand() < .08)
                        this.set(x, y, AIR);
                    for (const [dx, dy] of neighbors) {
                        let n = this.get(x + dx, y + dy);
                        if (n === WATER) {
                            this.set(x, y, AIR);
                            break;
                        }
                        if (n === ICE) {
                            this.set(x + dx, y + dy, WATER);
                        }
                        if ((n === WOOD || n === OIL || n === GAS) && this.rand() < .15)
                            this.set(x + dx, y + dy, FIRE);
                    }
                    if (this.get(x, y) === FIRE && this.get(x, y - 1) === AIR && this.rand() < .4) {
                        this.set(x, y, AIR);
                        this.set(x, y - 1, FIRE);
                    }
                }
                else if (v === GAS || v === STEAM) {
                    if (this.rand() < .015)
                        this.set(x, y, AIR);
                    else if (this.get(x, y - 1) === AIR) {
                        this.set(x, y, AIR);
                        this.set(x, y - 1, v);
                    }
                }
            }
    }
}
// Modifiers affect the next projectile in the wand's ordered cycle.
export const SPELLS = { spark: { cost: 8, damage: 12, speed: 2.2, delay: 8 }, bomb: { cost: 35, damage: 40, speed: 1.4, delay: 35 }, frost: { cost: 15, damage: 9, speed: 2, delay: 14 }, power: { cost: 8 }, double: { cost: 12 }, bounce: { cost: 8 }, drill: { cost: 18, damage: 8, speed: 1.8, delay: 16 } };
export class Game {
    constructor(seed = Date.now()) { this.seed = seed; this.level = 1; this.player = { x: 18, y: 20, vx: 0, vy: 0, hp: 100, lev: 100 }; this.wands = [['spark', 'power', 'spark', 'frost'], ['bomb', 'double', 'spark', 'spark']]; this.wandStates = [this.makeWandState(100, .32, 50, false), this.makeWandState(80, .5, 70, false)]; this.wand = 0; this.gold = 0; this.dead = false; this.won = false; this.editing = false; this.sanctuary = false; this.inventory = []; this.potion = 100; this.perks = []; this.perkChosen = false; this.enemyShots = []; this.time = 0; this.enterLevel(); }
    enterLevel() {
        this.world = new World(this.seed + this.level - 1);
        this.player.x = 18;
        this.player.y = 20;
        this.player.vx = this.player.vy = 0;
        this.shots = [];
        this.enemyShots = [];
        let rooms = this.world.rooms;
        this.enemies = rooms.slice(1, 5).map((r, i) => ({ x: r.x + (i % 2 ? -7 : 7), y: r.y + 3, hp: 25 + this.level * 3, maxHp: 25 + this.level * 3, kind: i % 2 ? 'shooter' : 'crawler', cool: 70 + i * 15 }));
        this.pickups = [{ x: rooms[1].x - 7, y: rooms[1].y + 3, type: 'spell', spell: this.level === 1 ? 'bounce' : 'drill' }, { x: rooms[2].x + 7, y: rooms[2].y + 3, type: 'wand', spells: ['double', 'spark', 'drill', 'frost'] }, { x: rooms[3].x - 7, y: rooms[3].y + 3, type: 'potion' }];
        if (this.level === 3)
            this.enemies.push({ x: 181, y: 103, hp: 120, maxHp: 120, boss: true });
        this.portal = { x: 181, y: 103 };
    }
    makeWandState(maxMana, regen, recharge, shuffle) { return { mana: maxMana, maxMana, regen, recharge, shuffle, deck: [0, 1, 2, 3], cool: 0 }; }
    resetDeck(i) { let state = this.wandStates[i]; state.deck = [0, 1, 2, 3]; if (state.shuffle)
        for (let n = state.deck.length - 1; n > 0; n--) {
            let j = Math.floor(this.world.rand() * (n + 1));
            [state.deck[n], state.deck[j]] = [state.deck[j], state.deck[n]];
        } }
    solid(x, y) { let c = this.world.get(x, y); return c === ROCK || c === SAND || c === WOOD || c === ICE; }
    setSpell(wand, slot, spell) { if (!this.editing || !this.sanctuary || !this.wands[wand] || slot < 0 || slot >= 4 || !(spell in SPELLS))
        return false; let old = this.wands[wand][slot]; if (old === spell)
        return true; let i = this.inventory.indexOf(spell); if (i < 0)
        return false; this.inventory.splice(i, 1); this.inventory.push(old); this.wands[wand][slot] = spell; this.resetDeck(wand); this.wandStates[wand].cool = 0; return true; }
    collect() { if (this.dead || this.won || this.editing)
        return false; let p = this.player, i = this.pickups.findIndex(item => Math.hypot(item.x - p.x, item.y - p.y) < 7); if (i < 0)
        return false; let item = this.pickups[i]; if (item.type === 'spell')
        this.inventory.push(item.spell);
    else if (item.type === 'wand') {
        this.inventory.push(...this.wands[this.wand]);
        this.wands[this.wand] = [...item.spells];
        this.wandStates[this.wand] = this.makeWandState(120, .42, 60, true);
        this.resetDeck(this.wand);
    }
    else if (item.type === 'potion')
        this.potion = 100;
    else if (item.type === 'gold')
        this.gold += item.amount; this.pickups.splice(i, 1); return true; }
    spray(tx, ty) { if (this.potion <= 0 || this.dead || this.won || this.editing)
        return false; let p = this.player, a = Math.atan2(ty - p.y, tx - p.x); for (let i = 2; i < 8; i++) {
        let x = Math.floor(p.x + Math.cos(a) * i), y = Math.floor(p.y + Math.sin(a) * i);
        if (this.world.get(x, y) === FIRE)
            this.world.set(x, y, AIR);
        else if (this.world.get(x, y) === AIR)
            this.world.set(x, y, WATER);
    } this.potion = Math.max(0, this.potion - 10); return true; }
    buy(spell) { if (!this.editing || !this.sanctuary || !['frost', 'power', 'double', 'bomb', 'bounce', 'drill'].includes(spell) || this.gold < 20)
        return false; this.gold -= 20; this.inventory.push(spell); return true; }
    choosePerk(perk) { if (!this.editing || !this.sanctuary || this.perkChosen || !['vitality', 'flight', 'fireproof'].includes(perk))
        return false; this.perkChosen = true; this.perks.push(perk); if (perk === 'vitality') {
        this.player.maxHp = (this.player.maxHp || 100) + 25;
        this.player.hp += 25;
    } return true; }
    leaveSanctuary() { if (!this.sanctuary)
        return false; this.editing = false; this.sanctuary = false; return true; }
    fire(tx, ty) {
        if (this.dead || this.won || this.editing)
            return false;
        const state = this.wandStates[this.wand];
        if (state.cool > 0)
            return false;
        let remaining = 1, power = 0, bounces = 0, cost = 0, delay = 0, drawn = 0, projectiles = [];
        while (remaining > 0 && drawn < state.deck.length) {
            let name = this.wands[this.wand][state.deck[drawn++]], spec = SPELLS[name];
            cost += spec.cost;
            if (name === 'power')
                power += 10;
            else if (name === 'bounce')
                bounces += 2;
            else if (name === 'double')
                remaining++;
            else {
                projectiles.push({ type: name, damage: spec.damage + power, speed: spec.speed, bounces });
                delay = Math.max(delay, spec.delay);
                power = 0;
                bounces = 0;
                remaining--;
            }
        }
        if (state.mana < cost)
            return false;
        state.mana -= cost;
        state.deck.splice(0, drawn);
        state.cool = state.deck.length ? Math.max(8, delay) : state.recharge;
        const angle = Math.atan2(ty - this.player.y, tx - this.player.x);
        projectiles.forEach((p, i) => { let a = angle + (i - (projectiles.length - 1) / 2) * .17; this.shots.push({ x: this.player.x, y: this.player.y, vx: Math.cos(a) * p.speed, vy: Math.sin(a) * p.speed, life: 65, type: p.type, damage: p.damage, bounces: p.bounces }); });
        return true;
    }
    explode(x, y) { this.world.blast(x, y, 7); let d = Math.hypot(this.player.x - x, this.player.y - y); if (d < 9)
        this.player.hp -= Math.ceil((9 - d) * 3); }
    advance() { if (this.dead || this.won || Math.hypot(this.player.x - this.portal.x, this.player.y - this.portal.y) > 9)
        return false; if (this.enemies.some(e => e.boss && e.hp > 0))
        return false; if (this.level === 3) {
        this.won = true;
        return true;
    } this.level++; this.player.hp = Math.min(this.player.maxHp || 100, this.player.hp + 35); this.player.lev = 100; for (let i = 0; i < this.wandStates.length; i++) {
        this.wandStates[i].mana = this.wandStates[i].maxMana;
        this.wandStates[i].cool = 0;
        this.resetDeck(i);
    } this.enterLevel(); this.editing = true; this.sanctuary = true; this.perkChosen = false; return true; }
    update(keys = {}) { if (this.dead || this.won || this.editing)
        return; this.time++; this.world.step(); let p = this.player; for (let i = 0; i < this.wandStates.length; i++) {
        let w = this.wandStates[i];
        w.mana = Math.min(w.maxMana, w.mana + w.regen);
        if (w.cool > 0 && --w.cool === 0 && !w.deck.length)
            this.resetDeck(i);
    } p.vx = ((keys.left ? -1 : 0) + (keys.right ? 1 : 0)) * .55; let grounded = this.solid(p.x, p.y + 3); if (keys.up && p.lev > 0) {
        p.vy = Math.max(-.9, p.vy - .12);
        p.lev = Math.max(0, p.lev - (this.perks.includes('flight') ? .3 : .55));
    }
    else {
        p.vy = Math.min(1.1, p.vy + .08);
        if (grounded)
            p.lev = Math.min(100, p.lev + 1);
    } if (!this.solid(p.x + p.vx, p.y) && !this.solid(p.x + p.vx, p.y + 2))
        p.x += p.vx; if (!this.solid(p.x, p.y + p.vy + 2) && !this.solid(p.x, p.y + p.vy - 2))
        p.y += p.vy;
    else
        p.vy = 0; let exposure = this.world.get(p.x, p.y); if ((exposure === FIRE || exposure === LAVA) && !this.perks.includes('fireproof'))
        p.hp -= exposure === LAVA ? .5 : .12; if (exposure === ACID)
        p.hp -= .35; for (const s of this.shots) {
        for (let i = 0; i < 3; i++) {
            s.x += s.vx / 3;
            s.y += s.vy / 3;
            let material = this.world.get(s.x, s.y);
            if (s.type === 'frost' && material === WATER) {
                this.world.set(s.x, s.y, ICE);
                s.life = 0;
                break;
            }
            if (this.solid(s.x, s.y)) {
                if (s.type === 'bomb') {
                    this.explode(s.x, s.y);
                    s.life = 0;
                }
                else if (s.type === 'drill') {
                    this.world.set(s.x, s.y, AIR);
                }
                else if (s.bounces > 0) {
                    s.x -= s.vx / 3;
                    s.y -= s.vy / 3;
                    s.vx = -s.vx;
                    s.vy = -s.vy;
                    s.bounces--;
                    break;
                }
                else {
                    if (s.type === 'spark' && material === WOOD)
                        this.world.set(s.x, s.y, FIRE);
                    s.life = 0;
                }
                if (!s.life)
                    break;
            }
            for (const e of this.enemies)
                if (e.hp > 0 && Math.hypot(e.x - s.x, e.y - s.y) < (e.boss ? 6 : 4)) {
                    e.hp -= s.damage;
                    if (s.type === 'bomb')
                        this.explode(s.x, s.y);
                    s.life = 0;
                    if (e.hp <= 0)
                        this.pickups.push({ x: e.x, y: e.y, type: 'gold', amount: e.boss ? 100 : 10 });
                    break;
                }
            if (!s.life)
                break;
        }
        if (--s.life === 0 && s.type === 'bomb')
            this.explode(s.x, s.y);
    } this.shots = this.shots.filter(s => s.life > 0); for (const e of this.enemies) {
        if (e.hp <= 0)
            continue;
        let d = Math.hypot(e.x - p.x, e.y - p.y);
        if (e.kind === 'crawler' && d < 40 && d > 3 && !this.solid(e.x + Math.sign(p.x - e.x) * .12, e.y))
            e.x += Math.sign(p.x - e.x) * .12;
        if (e.kind === 'shooter' && d < 55 && e.cool !== undefined && --e.cool <= 0) {
            let a = Math.atan2(p.y - e.y, p.x - e.x);
            this.enemyShots.push({ x: e.x, y: e.y, vx: Math.cos(a) * .8, vy: Math.sin(a) * .8, life: 100 });
            e.cool = 100;
        }
        if (d < (e.boss ? 8 : 5) && this.time % 40 === 0)
            p.hp -= e.boss ? 15 : 9;
    } for (const shot of this.enemyShots) {
        shot.x += shot.vx;
        shot.y += shot.vy;
        shot.life--;
        if (this.solid(shot.x, shot.y))
            shot.life = 0;
        if (Math.hypot(shot.x - p.x, shot.y - p.y) < 3) {
            p.hp -= 7;
            shot.life = 0;
        }
    } this.enemyShots = this.enemyShots.filter(s => s.life > 0); if (p.hp <= 0)
        this.dead = true; }
}
if (typeof document !== 'undefined') {
    function required(selector) {
        const el = document.querySelector(selector);
        if (!el)
            throw new Error('Missing cavern element ' + selector);
        return el;
    }
    function isSpell(value) { return value !== undefined && Object.hasOwn(SPELLS, value); }
    function isPerk(value) { return value === 'vitality' || value === 'flight' || value === 'fireproof'; }
    const canvas = required('#game'), context = canvas.getContext('2d');
    if (!context)
        throw new Error('2D canvas unavailable');
    const ctx = context, overlay = required('#overlay'), start = required('#start'), editor = required('#editor'), slots = required('#slots'), editorTitle = required('#editor-title');
    let game = new Game(), playing = false, keys = {}, mouse = { x: 100, y: 50, down: false }, last = 0;
    function syncEditor() { editor.hidden = !game.editing; editorTitle.textContent = 'WAND ' + (game.wand + 1) + ' / SPELL ORDER'; slots.replaceChildren(); game.wands[game.wand].forEach((spell, i) => { let label = document.createElement('label'); label.textContent = 'SLOT ' + (i + 1); let select = document.createElement('select'); for (const name of [...new Set([spell, ...game.inventory])]) {
        let option = document.createElement('option');
        option.value = name;
        option.textContent = name.toUpperCase();
        select.append(option);
    } select.value = spell; select.addEventListener('change', () => { if (isSpell(select.value))
        game.setSpell(game.wand, i, select.value); syncEditor(); }); label.append(select); slots.append(label); }); let state = game.wandStates[game.wand]; required('#wand-stats').textContent = (state.shuffle ? 'SHUFFLE' : 'ORDERED') + ' · MANA ' + state.maxMana + ' · RECHARGE ' + (state.recharge / 60).toFixed(1) + 's'; required('#inventory').textContent = 'SPELL RESERVE: ' + (game.inventory.join(', ') || 'empty') + '  •  GOLD: ' + game.gold; required('#perk-status').textContent = game.perkChosen ? 'Perk chosen for this sanctuary' : 'Choose one perk'; }
    function begin() { game = new Game(); playing = true; overlay.hidden = true; syncEditor(); }
    start.onclick = begin;
    required('#close-editor').onclick = () => { game.leaveSanctuary(); syncEditor(); };
    document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { if (isSpell(b.dataset.buy))
        game.buy(b.dataset.buy); syncEditor(); });
    document.querySelectorAll('[data-perk]').forEach(b => b.onclick = () => { if (isPerk(b.dataset.perk))
        game.choosePerk(b.dataset.perk); syncEditor(); });
    required('#edit-wand').onclick = () => { game.wand = 1 - game.wand; syncEditor(); };
    window.addEventListener('keydown', e => { if (e.target instanceof Element && e.target.tagName === 'SELECT')
        return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key))
        e.preventDefault(); let k = e.key.toLowerCase(); if (k === 'a' || k === 'arrowleft')
        keys.left = true; if (k === 'd' || k === 'arrowright')
        keys.right = true; if (k === 'w' || k === 'arrowup' || k === ' ')
        keys.up = true; if (k === '1')
        game.wand = 0; if (k === '2')
        game.wand = 1; if (k === 'q' && playing)
        game.spray(mouse.x, mouse.y); if (k === 'f' && playing && !game.editing && !game.collect() && game.advance())
        syncEditor(); if (k === 'r' && (game.dead || game.won))
        begin(); });
    window.addEventListener('keyup', e => { let k = e.key.toLowerCase(); if (k === 'a' || k === 'arrowleft')
        keys.left = false; if (k === 'd' || k === 'arrowright')
        keys.right = false; if (k === 'w' || k === 'arrowup' || k === ' ')
        keys.up = false; });
    window.addEventListener('blur', () => { keys = {}; mouse.down = false; });
    function aim(e) { let r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width * W; mouse.y = (e.clientY - r.top) / r.height * H; }
    canvas.addEventListener('pointermove', aim);
    canvas.addEventListener('pointerdown', e => { aim(e); mouse.down = true; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointerup', () => mouse.down = false);
    canvas.addEventListener('pointercancel', () => mouse.down = false);
    function draw() { ctx.fillStyle = colors[0]; ctx.fillRect(0, 0, 800, 480); for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            let v = game.world.get(x, y);
            if (v) {
                ctx.fillStyle = colors[v];
                ctx.fillRect(x * 4, y * 4, 4, 4);
            }
        } ctx.strokeStyle = game.level === 3 && game.enemies.some(e => e.boss && e.hp > 0) ? '#735052' : '#9ce4e4'; ctx.lineWidth = 3; ctx.strokeRect(game.portal.x * 4 - 14, game.portal.y * 4 - 20, 28, 40); for (const item of game.pickups) {
        ctx.fillStyle = item.type === 'gold' ? '#f4d16d' : item.type === 'potion' ? '#79cce9' : item.type === 'wand' ? '#dd9ce1' : '#b8efae';
        ctx.fillRect(item.x * 4 - 4, item.y * 4 - 4, 8, 8);
    } for (const shot of game.enemyShots) {
        ctx.fillStyle = '#ff786d';
        ctx.fillRect(shot.x * 4 - 3, shot.y * 4 - 3, 6, 6);
    } for (const e of game.enemies) {
        if (e.hp <= 0)
            continue;
        ctx.fillStyle = e.boss ? '#d9a05d' : '#e07473';
        let size = e.boss ? 28 : 16;
        ctx.fillRect(e.x * 4 - size / 2, e.y * 4 - size / 2, size, size);
        ctx.fillStyle = '#21151c';
        ctx.fillRect(e.x * 4 - 4, e.y * 4 - 3, 3, 3);
        ctx.fillRect(e.x * 4 + 3, e.y * 4 - 3, 3, 3);
        if (e.boss) {
            ctx.fillStyle = '#ebc595';
            ctx.fillRect(e.x * 4 - 15, e.y * 4 - 23, 30 * e.hp / e.maxHp, 3);
        }
    } for (const s of game.shots) {
        ctx.fillStyle = s.type === 'bomb' ? '#ffb34d' : s.type === 'frost' ? '#94e9ff' : s.type === 'drill' ? '#f7e684' : '#e7c9ff';
        ctx.fillRect(s.x * 4 - 3, s.y * 4 - 3, 6, 6);
    } let p = game.player; ctx.fillStyle = '#c6a3dc'; ctx.fillRect(p.x * 4 - 5, p.y * 4 - 8, 10, 16); ctx.fillStyle = '#e1b591'; ctx.fillRect(p.x * 4 - 4, p.y * 4 - 10, 8, 5); ctx.fillStyle = '#422c58'; ctx.fillRect(p.x * 4 - 7, p.y * 4 - 12, 14, 3); ctx.fillStyle = '#eee4d4'; ctx.font = 'bold 13px system-ui'; ctx.fillText('♥ ' + Math.ceil(p.hp) + '   ◆ ' + game.gold + '   WAND ' + (game.wand + 1) + '   DEPTH ' + game.level + '/3', 14, 22); ctx.fillStyle = '#6a4d7c'; ctx.fillRect(14, 32, 100, 5); ctx.fillStyle = '#c9a4e3'; ctx.fillRect(14, 32, 100 * game.wandStates[game.wand].mana / game.wandStates[game.wand].maxMana, 5); ctx.fillStyle = '#4f6970'; ctx.fillRect(14, 41, 100, 5); ctx.fillStyle = '#9ce4e4'; ctx.fillRect(14, 41, p.lev, 5); ctx.fillStyle = '#ead3ae'; ctx.font = '11px system-ui'; ctx.fillText('F collect / portal  •  Q water ' + game.potion + '%  •  ' + (game.wandStates[game.wand].shuffle ? 'SHUFFLE' : 'ORDERED') + '  •  CARDS ' + game.wandStates[game.wand].deck.length + (game.wandStates[game.wand].cool ? '  •  WAIT' : ''), 14, 60); let nearby = game.pickups.find(item => Math.hypot(item.x - p.x, item.y - p.y) < 7); if (nearby) {
        ctx.fillText('F: collect ' + (nearby.type === 'spell' ? nearby.spell : nearby.type), 300, 30);
    } if (Math.hypot(p.x - game.portal.x, p.y - game.portal.y) < 9) {
        ctx.fillText(game.level === 3 && game.enemies.some(e => e.boss && e.hp > 0) ? 'Defeat the guardian to open the portal' : 'Press F to ' + (game.level === 3 ? 'escape' : 'descend'), 540, 30);
    } if (game.dead || game.won) {
        ctx.fillStyle = '#0c0911df';
        ctx.fillRect(0, 0, 800, 480);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#efc793';
        ctx.font = '36px Georgia';
        ctx.fillText(game.won ? 'The ember returns to the sky' : 'The cavern takes another soul', 400, 210);
        ctx.font = '15px system-ui';
        ctx.fillText('Press R to begin a new descent', 400, 245);
        ctx.textAlign = 'left';
    } }
    function loop(t) { if (t - last > 1000 / 60) {
        last = t;
        if (playing && !game.dead && !game.won && !game.editing) {
            if (mouse.down)
                game.fire(mouse.x, mouse.y);
            game.update(keys);
        }
        draw();
    } requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
}
