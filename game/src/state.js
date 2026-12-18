// state.js — pure game rules for Ember & Tide. No DOM, no timers:
// every function takes a state and returns events the renderer can animate.

import { ELEMENTS, buildDeck, cardById } from './cards.js';

export const BOARD_SLOTS = 4;
export const HERO_HP = 30;
export const MAX_ENERGY = 8;
export const HAND_LIMIT = 7;

let nextUid = 1;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSide(rng) {
  return {
    hp: HERO_HP, maxHp: HERO_HP, energy: 0, maxEnergy: 0,
    deck: buildDeck(rng), hand: [], board: [], fatigue: 0,
  };
}

export function newGame(seed = 1) {
  const rng = mulberry32(seed);
  const state = {
    turn: 0, active: 'player', winner: null, log: [],
    player: makeSide(rng), enemy: makeSide(rng),
  };
  for (let i = 0; i < 4; i++) drawCard(state, 'player');
  for (let i = 0; i < 4; i++) drawCard(state, 'enemy');
  startTurn(state, 'player');
  return state;
}

export const other = (side) => (side === 'player' ? 'enemy' : 'player');

export function drawCard(state, side) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    damageHero(state, side, s.fatigue);
    return { type: 'fatigue', side, amount: s.fatigue };
  }
  const id = s.deck.pop();
  if (s.hand.length < HAND_LIMIT) s.hand.push(id);
  return { type: 'draw', side, card: id };
}

export function startTurn(state, side) {
  const s = state[side];
  state.active = side;
  if (side === 'player') state.turn += 1;
  s.maxEnergy = Math.min(MAX_ENERGY, s.maxEnergy + 1);
  s.energy = s.maxEnergy;
  for (const m of s.board) {
    m.ready = !m.frozen;
    m.frozen = false;
  }
  const events = [{ type: 'turnStart', side, turn: state.turn }];
  if (state.turn > 1 || side === 'enemy') events.push(drawCard(state, side));
  return events;
}

function damageHero(state, side, amount) {
  const s = state[side];
  s.hp = Math.max(0, s.hp - amount);
  if (s.hp === 0) state.winner = other(side);
}

function healHero(state, side, amount) {
  const s = state[side];
  s.hp = Math.min(s.maxHp, s.hp + amount);
}

// Element advantage: +1 damage when the attacker's element beats the defender's.
export function elementBonus(attackerElement, defenderElement) {
  return ELEMENTS[attackerElement]?.beats === defenderElement ? 1 : 0;
}

function applyEffect(state, side, effect, targetUid) {
  const events = [];
  const foe = other(side);
  if (!effect) return events;
  switch (effect.type) {
    case 'damage':
      if (effect.target === 'enemyHero') {
        damageHero(state, foe, effect.amount);
        events.push({ type: 'heroDamage', side: foe, amount: effect.amount });
      } else {
        const m = findMinion(state, targetUid);
        if (m) { m.hp -= effect.amount; events.push({ type: 'minionDamage', uid: m.uid, amount: effect.amount }); }
      }
      break;
    case 'damageAll':
      for (const m of state[foe].board) {
        m.hp -= effect.amount;
        events.push({ type: 'minionDamage', uid: m.uid, amount: effect.amount });
      }
      break;
    case 'heal':
      healHero(state, side, effect.amount);
      events.push({ type: 'heroHeal', side, amount: effect.amount });
      break;
    case 'draw':
      for (let i = 0; i < effect.amount; i++) events.push(drawCard(state, side));
      break;
    case 'buff': {
      const m = findMinion(state, targetUid);
      if (m) { m.atk += effect.amount; m.hp += effect.amount; m.maxHp += effect.amount; events.push({ type: 'buff', uid: m.uid, amount: effect.amount }); }
      break;
    }
    case 'freeze': {
      const m = findMinion(state, targetUid);
      if (m) { m.frozen = true; m.ready = false; events.push({ type: 'freeze', uid: m.uid }); }
      break;
    }
  }
  events.push(...sweepDead(state));
  return events;
}

export function findMinion(state, uid) {
  return state.player.board.find((m) => m.uid === uid)
      ?? state.enemy.board.find((m) => m.uid === uid)
      ?? null;
}

export function sweepDead(state) {
  const events = [];
  for (const side of ['player', 'enemy']) {
    const dead = state[side].board.filter((m) => m.hp <= 0);
    for (const m of dead) events.push({ type: 'death', side, uid: m.uid, card: m.card });
    state[side].board = state[side].board.filter((m) => m.hp > 0);
  }
  return events;
}

// Can this hand card be played right now (ignoring target choice)?
export function canPlay(state, side, handIndex) {
  const s = state[side];
  const card = cardById(s.hand[handIndex]);
  if (!card || state.winner || state.active !== side) return false;
  if (card.cost > s.energy) return false;
  if (card.kind === 'creature' && s.board.length >= BOARD_SLOTS) return false;
  if (card.kind === 'spell' && card.effect?.target === 'creature'
      && state.player.board.length + state.enemy.board.length === 0) return false;
  if (card.kind === 'spell' && card.effect?.target === 'friendlyCreature'
      && s.board.length === 0) return false;
  return true;
}

export function needsTarget(card) {
  return card.kind === 'spell'
    && (card.effect?.target === 'creature' || card.effect?.target === 'friendlyCreature');
}

// Play a card from hand. targetUid is required for targeted spells.
export function playCard(state, side, handIndex, targetUid = null) {
  if (!canPlay(state, side, handIndex)) return null;
  const s = state[side];
  const card = cardById(s.hand[handIndex]);
  if (needsTarget(card) && targetUid == null) return null;
  s.hand.splice(handIndex, 1);
  s.energy -= card.cost;
  const events = [{ type: 'play', side, card: card.id }];
  if (card.kind === 'creature') {
    const minion = {
      uid: nextUid++, card: card.id, element: card.element,
      atk: card.atk, hp: card.hp, maxHp: card.hp,
      keywords: [...(card.keywords ?? [])],
      ready: (card.keywords ?? []).includes('swift'), frozen: false,
    };
    s.board.push(minion);
    events.push({ type: 'summon', side, uid: minion.uid, card: card.id });
    events.push(...applyEffect(state, side, card.battlecry, null));
  } else {
    events.push(...applyEffect(state, side, card.effect, targetUid));
    events.push(...applyEffect(state, side, card.then, null));
  }
  return events;
}

// Legal attack targets for a ready minion: guard minions first, else anything.
export function legalTargets(state, side) {
  const foe = state[other(side)];
  const guards = foe.board.filter((m) => m.keywords.includes('guard'));
  const minions = (guards.length ? guards : foe.board).map((m) => m.uid);
  return guards.length ? minions : [...minions, 'hero'];
}

// Attack with a board minion. target is a uid or 'hero'.
export function attack(state, side, attackerUid, target) {
  const atk = findMinion(state, attackerUid);
  if (!atk || !atk.ready || state.winner || state.active !== side) return null;
  if (!state[side].board.includes(atk)) return null;
  if (!legalTargets(state, side).includes(target)) return null;
  atk.ready = false;
  const foe = other(side);
  const events = [{ type: 'attack', side, uid: attackerUid, target }];
  if (target === 'hero') {
    damageHero(state, foe, atk.atk);
    events.push({ type: 'heroDamage', side: foe, amount: atk.atk });
    if (atk.keywords.includes('drain')) {
      healHero(state, side, atk.atk);
      events.push({ type: 'heroHeal', side, amount: atk.atk });
    }
  } else {
    const def = findMinion(state, target);
    const dealt = atk.atk + elementBonus(atk.element, def.element);
    const taken = def.atk + elementBonus(def.element, atk.element);
    def.hp -= dealt;
    atk.hp -= taken;
    events.push({ type: 'minionDamage', uid: def.uid, amount: dealt });
    events.push({ type: 'minionDamage', uid: atk.uid, amount: taken });
    if (atk.keywords.includes('drain') && dealt > 0) {
      healHero(state, side, dealt);
      events.push({ type: 'heroHeal', side, amount: dealt });
    }
    events.push(...sweepDead(state));
  }
  return events;
}

export function endTurn(state) {
  if (state.winner) return [];
  return startTurn(state, other(state.active));
}
