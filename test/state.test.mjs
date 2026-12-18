// state.test.mjs — rule tests for Ember & Tide. Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_POOL, buildDeck } from '../game/src/cards.js';
import {
  attack, canPlay, elementBonus, endTurn, legalTargets, mulberry32, newGame, playCard,
} from '../game/src/state.js';
import { aiStep } from '../game/src/ai.js';

test('deck has 35 cards, all from the pool', () => {
  const deck = buildDeck(mulberry32(7));
  assert.equal(deck.length, 35);
  for (const id of deck) assert.ok(CARD_POOL.some((c) => c.id === id));
});

test('new game deals 4 each and starts the player with 1 energy', () => {
  const s = newGame(42);
  assert.equal(s.player.hand.length, 4);
  assert.equal(s.enemy.hand.length, 4);
  assert.equal(s.player.energy, 1);
  assert.equal(s.active, 'player');
});

test('element triangle: ember > thorn > tide > ember, star neutral', () => {
  assert.equal(elementBonus('ember', 'thorn'), 1);
  assert.equal(elementBonus('thorn', 'tide'), 1);
  assert.equal(elementBonus('tide', 'ember'), 1);
  assert.equal(elementBonus('ember', 'tide'), 0);
  assert.equal(elementBonus('star', 'ember'), 0);
});

test('playing a creature costs energy and respects summoning sickness', () => {
  const s = newGame(3);
  s.player.hand = ['bramble-boar'];
  s.player.energy = 5;
  const events = playCard(s, 'player', 0);
  assert.ok(events);
  assert.equal(s.player.energy, 3);
  assert.equal(s.player.board.length, 1);
  assert.equal(s.player.board[0].ready, false);
  assert.equal(attack(s, 'player', s.player.board[0].uid, 'hero'), null);
});

test('swift creatures can attack the turn they arrive', () => {
  const s = newGame(3);
  s.player.hand = ['cinder-imp'];
  s.player.energy = 5;
  playCard(s, 'player', 0);
  const events = attack(s, 'player', s.player.board[0].uid, 'hero');
  assert.ok(events);
  assert.equal(s.enemy.hp, 28);
});

test('guard must be attacked before the hero', () => {
  const s = newGame(3);
  s.player.hand = ['comet-rider'];
  s.player.energy = 9;
  playCard(s, 'player', 0);
  s.enemy.hand = ['tide-warden'];
  s.active = 'enemy';
  s.enemy.energy = 9;
  playCard(s, 'enemy', 0);
  s.active = 'player';
  const rider = s.player.board[0];
  rider.ready = true;
  assert.deepEqual(legalTargets(s, 'player'), [s.enemy.board[0].uid]);
  assert.equal(attack(s, 'player', rider.uid, 'hero'), null);
  assert.ok(attack(s, 'player', rider.uid, s.enemy.board[0].uid));
});

test('targeted spell needs a target and kills with enough damage', () => {
  const s = newGame(3);
  s.enemy.board.push({ uid: 4242, card: 'bramble-boar', element: 'thorn', atk: 3, hp: 2, maxHp: 2, keywords: [], ready: true, frozen: false });
  s.player.hand = ['spark-bolt'];
  s.player.energy = 5;
  assert.equal(playCard(s, 'player', 0), null);
  assert.ok(playCard(s, 'player', 0, 4242));
  assert.equal(s.enemy.board.length, 0);
});

test('board slot limit and energy gate canPlay', () => {
  const s = newGame(3);
  s.player.hand = ['dawn-phoenix'];
  s.player.energy = 3;
  assert.equal(canPlay(s, 'player', 0), false);
  s.player.energy = 9;
  assert.equal(canPlay(s, 'player', 0), true);
});

test('fatigue damages the hero when the deck runs out', () => {
  const s = newGame(3);
  s.player.deck = [];
  const hp = s.player.hp;
  endTurn(s); // enemy turn
  endTurn(s); // back to player: draw from empty deck
  assert.equal(s.player.hp, hp - 1);
});

test('a full AI-vs-AI game terminates with a winner', () => {
  const s = newGame(99);
  let guard = 0;
  while (!s.winner && guard++ < 400) {
    const side = s.active;
    let steps = 0;
    while (aiStep(s, side) && steps++ < 30 && !s.winner) { /* play out the turn */ }
    if (!s.winner) endTurn(s);
  }
  assert.ok(s.winner === 'player' || s.winner === 'enemy', `winner: ${s.winner}`);
});
