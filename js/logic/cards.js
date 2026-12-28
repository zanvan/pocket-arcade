// Playing cards as whole numbers 0–51, shared by Solitaire, FreeCell and Hearts.
// Suits: 0 hearts, 1 diamonds, 2 spades, 3 clubs (the first two are red). Ranks: 1 (ace) to 13 (king).
export const HEARTS = 0, DIAMONDS = 1, SPADES = 2, CLUBS = 3;

export const cardOf = (suit, rank) => suit * 13 + rank - 1;
export const suitOf = (c) => Math.floor(c / 13);
export const rankOf = (c) => (c % 13) + 1;
export const isRed = (c) => c < 26;
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function newDeck() {
  return Array.from({ length: 52 }, (_, i) => i);
}

// Card b may lie on card a in a column: one lower, the other color.
export const stacks = (a, b) => rankOf(a) === rankOf(b) + 1 && isRed(a) !== isRed(b);
