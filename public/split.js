// How the conversation and the terminal share a thread's window: one of them, or both with a divider you can drag.
export const NARROW = 720; // narrower than this, they go above each other instead of side by side. A small laptop is wide but low, so it stays side by side
const LEAST = { side: [300, 360], stack: [90, 90] }; // the fewest pixels the conversation and the terminal are still readable in

// What a thread opens on. The window and full screen each keep what you last chose there. An agent that stopped asks its question in the terminal.
export const opens = ({ full, saved, blocked }) => { const v = saved ?? (full ? 'both' : 'talk'); return blocked && v === 'talk' ? 'term' : v; };
export const stacked = (width) => width < NARROW;
export const usual = (stack) => stack ? 1 / 2 : 5 / 12; // the conversation's part of the space
const within = (px, size, stack) => { const [a, b] = LEAST[stack ? 'stack' : 'side']; return size < a + b ? a / (a + b) : Math.max(a, Math.min(size - b, px)) / size; };
export const keep = (part, size, stack) => { const p = Number(part); return within((p > 0 && p < 1 ? p : usual(stack)) * size, size, stack); };
// Dragged to `at` pixels of `size`. Past half of what a side needs, that side is hidden.
export function drag(at, size, stack) { const [a, b] = LEAST[stack ? 'stack' : 'side']; return { hide: at < a / 2 ? 'talk' : size - at < b / 2 ? 'term' : null, part: within(at, size, stack) }; }
