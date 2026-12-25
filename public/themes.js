// Furniture sets for a floor, and how a project that nobody has set up gets its look. Used by the page and by rooms.mjs.
// `match` is tried against the project's name, in this order. Names come from public/art/atlas.json, without the "t.".
export const THEMES = {
  hangar: { name: 'Hangar', floor: ['cessna', 'toolcart', 'windsock'], wall: ['planesign'], match: 'plane|planes|airplane|aircraft|flight|flights|airline|aviation|pilot|pilots|drone|travel|trip|trips|airport' },
  restaurant: { name: 'Restaurant', floor: ['oven', 'boxes', 'cafe'], wall: ['pizzasign'], match: 'pizza|food|restaurant|menu|recipe|recipes|cook|cooking|bakery|cafe|coffee|kitchen|meal|meals|tomato' },
  property: { name: 'Property', floor: ['house', 'salesign'], wall: ['blueprint', 'keys'], match: 'house|houses|home|homes|property|properties|realty|estate|rent|rental|rentals|mortgage|landlord|construction|architect' },
  trading: { name: 'Trading floor', floor: ['bull', 'bell', 'riser'], wall: ['screens'], match: 'stock|stocks|trade|trader|trading|invest|investing|investment|portfolio|quant|hedge|forex|options' },
  bank: { name: 'Bank', floor: ['vault', 'piggy', 'coins'], wall: ['moneytree'], match: 'wallet|bank|banking|finance|financial|budget|money|pay|payment|payments|billing|invoice|invoices|tax|taxes|accounting|crypto|coin|ledger|payroll' },
  arcade: { name: 'Arcade', floor: ['arcade', 'servers', 'beanbag'], wall: ['neon'], match: 'game|games|gaming|arcade|unity|godot|unreal|quest|rpg|player|minecraft|roblox|gui' },
  newsroom: { name: 'Newsroom', floor: ['press', 'papers'], wall: ['map'], match: 'news|newsletter|blog|press|media|magazine|article|articles|journal|content|cms|seo|marketing|social|ads|publisher' },
  lab: { name: 'Lab', floor: ['labbench', 'cabinet', 'microscope'], wall: ['atom'], match: 'lab|labs|experiment|experiments|experimentation|research|science|test|tests|testing|bio|chem|data|analytics|ml' },
  servers: { name: 'Server room', floor: ['servers', 'robot'], wall: ['screens'], match: 'server|servers|api|backend|infra|infrastructure|devops|cloud|database|db|relay|proxy|bot|bots|agent|agents|ai|llm|robot|automation|cli|sdk|deploy|monitor' },
  studio: { name: 'Studio', floor: ['records', 'monstera', 'beanbag'], wall: ['painting'], match: 'music|audio|sound|podcast|photo|photos|studio|art|design|gallery|animation|voice' },
  library: { name: 'Library', floor: ['bookcase', 'globe', 'armchair'], wall: ['painting'], match: 'book|books|library|learn|learning|study|wiki|knowledge|language|docs|documentation' },
  office: { name: 'Office', floor: ['cabinet', 'papers'], wall: ['clocks'], match: 'policy|admin|hr|crm|client|clients|erp|ops|office' },
  clinic: { name: 'Clinic', floor: ['exambed', 'medcart', 'skeleton'], wall: ['heartbeat'], match: 'clinic|medical|medicine|health|healthcare|doctor|doctors|patient|patients|hospital|pharmacy|dental|therapy|wellness' },
  classroom: { name: 'Classroom', floor: ['schooldesk', 'lockers', 'easel'], wall: ['chalkboard'], match: 'school|schools|class|classes|classroom|course|courses|education|teach|teacher|teachers|student|students|quiz|homework|tutor|academy|university' },
  greenhouse: { name: 'Greenhouse', floor: ['seedlings', 'tomatoes', 'sunflower'], wall: ['potshelf'], match: 'garden|gardens|gardening|plant|plants|farm|farms|farming|greenhouse|flower|flowers|nature|climate|eco|agriculture' },
  garage: { name: 'Garage', floor: ['car', 'workbench', 'tires'], wall: ['pegboard'], match: 'car|cars|auto|automotive|garage|vehicle|vehicles|motor|mechanic|repair|repairs|parts|tool|tools|toolkit|workshop' },
  shop: { name: 'Shop', floor: ['register', 'goods', 'clothesrack'], wall: ['shopsign'], match: 'shop|shops|shopping|store|stores|ecommerce|commerce|cart|checkout|retail|sales|product|products|market|marketplace|merch|fashion|pos' },
  gym: { name: 'Gym', floor: ['dumbbells', 'punchbag', 'bike'], wall: ['stopwatch'], match: 'gym|fitness|workout|workouts|training|exercise|sport|sports|coach|yoga|golf|football|soccer|tennis|cycling|running' },
  filmset: { name: 'Film set', floor: ['moviecamera', 'directorchair', 'spotlight'], wall: ['clapper'], match: 'film|films|movie|movies|cinema|video|videos|youtube|streaming|camera|vlog|tv|trailer' },
  law: { name: 'Law office', floor: ['scales', 'gavel', 'filing'], wall: ['diploma'], match: 'law|legal|lawyer|lawyers|attorney|court|justice|contract|contracts|compliance|privacy' },
  warehouse: { name: 'Warehouse', floor: ['forklift', 'pallet', 'conveyor'], wall: ['trucksign'], match: 'warehouse|inventory|logistics|shipping|shipment|delivery|deliveries|supply|freight|parcel|parcels|fulfillment|truck|trucks|dispatch' },
  space: { name: 'Space mission', floor: ['rocket', 'hologram', 'spacesuit'], wall: ['porthole'], match: 'space|rocket|rockets|star|stars|planet|planets|orbit|astro|astronomy|galaxy|moon|mars|satellite|nasa|mission|launch' },
  castle: { name: 'Castle', floor: ['throne', 'chest', 'armor'], wall: ['shield'], match: 'castle|dungeon|dragon|dragons|knight|knights|medieval|fantasy|kingdom|wizard|magic|chess|quest' },
  beach: { name: 'Beach', floor: ['beachchair', 'palm', 'surfboards'], wall: ['lifebuoy'], match: 'beach|holiday|holidays|vacation|vacations|summer|surf|island|ocean|sea|hotel|hotels|resort|booking|bookings|tourism' },
  ideas: { name: 'Ideas room', floor: ['bulb', 'beanbag', 'telescope'], wall: ['corkboard'], match: 'idea|ideas|ideation|brainstorm|concept|concepts|prototype|prototypes|sketch|playground|sandbox|personal' },
};
const PLAIN = ['office', 'library', 'studio', 'servers', 'ideas']; // for a name that says nothing about the work
// Far enough apart to tell shirts and floors from each other, and dark enough for white signs.
export const COLORS = ['#8b5cf6', '#2f7fd6', '#2f9e63', '#c2413b', '#1f9fb5', '#dd5a2b', '#b98a2e', '#d0528f', '#64748b', '#5b6ee1', '#7a9a2e', '#a35fc4', '#a0653c', '#2f8f86', '#b4476b', '#4d7c4a'];
export const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const words = (repo) => repo.replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2').replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const title = (repo) => words(repo).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ').slice(0, 40).trim() || repo;
export function themeFor(repo) { const w = words(repo).map((x) => x.toLowerCase()); for (const [id, t] of Object.entries(THEMES)) { const m = t.match.split('|'); if (w.some((x) => m.includes(x))) return id; } return PLAIN[hash(repo) % PLAIN.length]; }
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), far = (a, b) => { const [x, y] = [rgb(a), rgb(b)]; return Math.hypot((x[0] - y[0]) * .8, (x[1] - y[1]) * 1.2, x[2] - y[2]); };
// The colour that is least like the ones in use. Once every colour is taken, they repeat.
export function colorFor(repo, taken) { const t = taken.filter((c) => /^#[0-9a-f]{6}$/i.test(c)), start = hash(repo) % COLORS.length; let best = null; for (let i = 0; i < COLORS.length; i++) { const c = COLORS[(start + i) % COLORS.length], d = t.length ? Math.min(...t.map((o) => far(c, o))) : 1; if (!best || d > best.d + 1) best = { c, d }; } return best.d < 12 ? COLORS[start] : best.c; }
export const design = (repo, taken = []) => ({ label: title(repo), color: colorFor(repo, taken), theme: themeFor(repo) });
