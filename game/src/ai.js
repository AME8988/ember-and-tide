// ai.js — the opponent, "the Tidekeeper". Readable on purpose:
// it plays its most expensive affordable card first, removes threats it can
// kill, and otherwise goes for the hero — so a player can read and counter it.

import { cardById } from './cards.js';
import { attack, canPlay, legalTargets, needsTarget, other, playCard } from './state.js';

function bestTarget(state, side, card) {
  const foe = state[other(side)];
  const own = state[side];
  if (card.effect?.target === 'friendlyCreature') {
    // Buff the biggest friendly creature.
    return [...own.board].sort((a, b) => b.atk - a.atk)[0]?.uid ?? null;
  }
  if (card.effect?.type === 'freeze') {
    // Freeze the scariest ready enemy.
    const ready = foe.board.filter((m) => m.ready);
    return [...(ready.length ? ready : foe.board)].sort((a, b) => b.atk - a.atk)[0]?.uid ?? null;
  }
  // Damage: kill the largest creature the spell can finish, else chip the largest.
  const killable = foe.board.filter((m) => m.hp <= card.effect.amount);
  const pool = killable.length ? killable : foe.board;
  return [...pool].sort((a, b) => b.atk - a.atk)[0]?.uid ?? null;
}

// One AI decision at a time, so the UI can animate each step.
// Returns the events of the action, or null when the AI is done.
export function aiStep(state, side = 'enemy') {
  if (state.winner || state.active !== side) return null;
  const s = state[side];

  // 1) Play cards: most expensive playable first (spells need a target).
  const playable = s.hand
    .map((id, i) => ({ card: cardById(id), i }))
    .filter(({ i }) => canPlay(state, side, i))
    .sort((a, b) => b.card.cost - a.card.cost);
  for (const { card, i } of playable) {
    if (card.kind === 'spell' && card.effect?.target === 'damageAll'
        && state[other(side)].board.length === 0) continue;
    const target = needsTarget(card) ? bestTarget(state, side, card) : null;
    if (needsTarget(card) && target == null) continue;
    const events = playCard(state, side, i, target);
    if (events) return events;
  }

  // 2) Attack with each ready minion.
  const ready = s.board.find((m) => m.ready);
  if (ready) {
    const targets = legalTargets(state, side);
    const foe = state[other(side)];
    let target = 'hero';
    if (!targets.includes('hero')) {
      // A guard blocks the way: hit the weakest guard.
      target = targets
        .map((uid) => foe.board.find((m) => m.uid === uid))
        .sort((a, b) => a.hp - b.hp)[0].uid;
    } else {
      // Trade up: kill a bigger enemy if this minion survives or is small.
      const trade = foe.board.find((m) => m.hp <= ready.atk && m.atk > ready.atk);
      if (trade && ready.atk <= 3) target = trade.uid;
      // Lethal check: everything goes face when it ends the game.
      const totalAtk = s.board.filter((m) => m.ready).reduce((n, m) => n + m.atk, 0);
      if (totalAtk >= foe.hp) target = 'hero';
    }
    return attack(state, side, ready.uid, target);
  }

  return null;
}

// A one-line summary of what the Tidekeeper is threatening, shown to the player.
export function aiIntent(state) {
  const s = state.enemy;
  const readyAtk = s.board.filter((m) => m.ready).reduce((n, m) => n + m.atk, 0);
  const guards = state.player.board.some((m) => m.keywords.includes('guard'));
  if (state.active !== 'enemy' && readyAtk > 0) {
    return guards
      ? `Tidekeeper threatens ${readyAtk} damage — your Guard holds the line.`
      : `Tidekeeper threatens ${readyAtk} damage to your hero next turn.`;
  }
  return 'The Tidekeeper watches the water.';
}
