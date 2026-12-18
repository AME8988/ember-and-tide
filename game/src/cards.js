// cards.js — the card pool for Ember & Tide.
// Four elements, told apart by colour AND shape: Ember (flame), Tide (drop),
// Thorn (leaf) and Star (star). Ember beats Thorn, Thorn beats Tide,
// Tide beats Ember; a favoured attacker deals +1 damage. Star is neutral.

export const ELEMENTS = {
  ember: { name: 'Ember', color: '#e4572e', soft: '#f6a17c', beats: 'thorn' },
  tide:  { name: 'Tide',  color: '#2e86e4', soft: '#8fc3f2', beats: 'ember' },
  thorn: { name: 'Thorn', color: '#3d9970', soft: '#93d3b4', beats: 'tide' },
  star:  { name: 'Star',  color: '#d9a441', soft: '#f2d492', beats: null },
};

// kind: 'creature' (atk/hp, takes a board slot) or 'spell' (one-shot effect).
// keywords: guard (enemies must attack it first), swift (can attack at once),
// drain (damage it deals heals its hero).
// battlecry / spell effect: { type: 'damage'|'heal'|'draw'|'buff'|'freeze', amount, target }
export const CARD_POOL = [
  { id: 'cinder-imp',    name: 'Cinder Imp',    element: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, text: 'Swift.', keywords: ['swift'] },
  { id: 'lantern-moth',  name: 'Lantern Moth',  element: 'star',  kind: 'creature', cost: 1, atk: 1, hp: 2, text: 'Battlecry: draw a card.', battlecry: { type: 'draw', amount: 1 } },
  { id: 'brook-sprite',  name: 'Brook Sprite',  element: 'tide',  kind: 'creature', cost: 2, atk: 2, hp: 3, text: 'Drain.', keywords: ['drain'] },
  { id: 'bramble-boar',  name: 'Bramble Boar',  element: 'thorn', kind: 'creature', cost: 2, atk: 3, hp: 2, text: 'A wall of thorns with opinions.' },
  { id: 'ash-archer',    name: 'Ash Archer',    element: 'ember', kind: 'creature', cost: 3, atk: 3, hp: 3, text: 'Battlecry: deal 1 damage to the enemy hero.', battlecry: { type: 'damage', amount: 1, target: 'enemyHero' } },
  { id: 'tide-warden',   name: 'Tide Warden',   element: 'tide',  kind: 'creature', cost: 3, atk: 2, hp: 5, text: 'Guard.', keywords: ['guard'] },
  { id: 'moss-golem',    name: 'Moss Golem',    element: 'thorn', kind: 'creature', cost: 4, atk: 3, hp: 6, text: 'Guard.', keywords: ['guard'] },
  { id: 'comet-rider',   name: 'Comet Rider',   element: 'star',  kind: 'creature', cost: 4, atk: 4, hp: 4, text: 'Swift.', keywords: ['swift'] },
  { id: 'pyre-knight',   name: 'Pyre Knight',   element: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 5, text: 'Drain.', keywords: ['drain'] },
  { id: 'deep-leviathan',name: 'Deep Leviathan',element: 'tide',  kind: 'creature', cost: 6, atk: 7, hp: 8, text: 'The tide remembers every debt.' },
  { id: 'elder-treant',  name: 'Elder Treant',  element: 'thorn', kind: 'creature', cost: 6, atk: 5, hp: 9, text: 'Guard. Battlecry: heal your hero for 3.', keywords: ['guard'], battlecry: { type: 'heal', amount: 3, target: 'ownHero' } },
  { id: 'dawn-phoenix',  name: 'Dawn Phoenix',  element: 'star',  kind: 'creature', cost: 7, atk: 8, hp: 7, text: 'Swift. Drain.', keywords: ['swift', 'drain'] },
  { id: 'spark-bolt',    name: 'Spark Bolt',    element: 'ember', kind: 'spell', cost: 2, text: 'Deal 3 damage to a creature.', effect: { type: 'damage', amount: 3, target: 'creature' } },
  { id: 'frost-snap',    name: 'Frost Snap',    element: 'tide',  kind: 'spell', cost: 2, text: 'Freeze a creature: it skips its next attack. Draw a card.', effect: { type: 'freeze', amount: 1, target: 'creature' }, then: { type: 'draw', amount: 1 } },
  { id: 'wild-growth',   name: 'Wild Growth',   element: 'thorn', kind: 'spell', cost: 2, text: 'Give a friendly creature +2/+2.', effect: { type: 'buff', amount: 2, target: 'friendlyCreature' } },
  { id: 'starfall',      name: 'Starfall',      element: 'star',  kind: 'spell', cost: 4, text: 'Deal 2 damage to every enemy creature.', effect: { type: 'damageAll', amount: 2, target: 'enemyBoard' } },
  { id: 'second-wind',   name: 'Second Wind',   element: 'tide',  kind: 'spell', cost: 3, text: 'Heal your hero for 5. Draw a card.', effect: { type: 'heal', amount: 5, target: 'ownHero' }, then: { type: 'draw', amount: 1 } },
  { id: 'ember-surge',   name: 'Ember Surge',   element: 'ember', kind: 'spell', cost: 5, text: 'Deal 5 damage to the enemy hero.', effect: { type: 'damage', amount: 5, target: 'enemyHero' } },
];

export const cardById = (id) => CARD_POOL.find((c) => c.id === id);

// A 35-card deck: two copies of most cards, one copy of the two giants.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) {
    const copies = card.cost >= 7 ? 1 : 2;
    for (let i = 0; i < copies; i++) deck.push(card.id);
  }
  // Fisher-Yates with the injected rng so tests and screenshots are deterministic.
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
