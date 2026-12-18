// main.js — Ember & Tide entry point: screens, turn flow, AI pacing,
// combat floaters and the staged states used for screenshots (?shot=...).

import { cardById } from './cards.js';
import {
  attack, canPlay, endTurn, legalTargets, needsTarget, newGame, playCard,
} from './state.js';
import { aiStep } from './ai.js';
import {
  W, H, boardMinionRect, draw, endTurnRect, handCardRect, heroRect, inRect, playButtonRect,
} from './render.js';
import { attachInput } from './input.js';
import { sfx, toggleMute } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let state = newGame(20261218);
const view = {
  screen: 'title', hover: null, hoverHand: -1,
  selectedHand: -1, selectedMinion: null, targets: null,
  floaters: [], log: [], banner: null, help: false, shake: 0,
};
let aiTimer = null;

function say(text) {
  if (statusEl) statusEl.textContent = text;
}

function log(line) {
  view.log.push(line);
  if (view.log.length > 30) view.log.shift();
}

function floaterAt(x, y, text, color) {
  view.floaters.push({ x, y, text, color, t0: performance.now() });
}

function minionCenter(uid) {
  for (const side of ['player', 'enemy']) {
    const i = state[side].board.findIndex((m) => m.uid === uid);
    if (i >= 0) {
      const r = boardMinionRect(side, i, state[side].board.length);
      return { x: r.x + r.w / 2, y: r.y + 40 };
    }
  }
  return { x: W / 2, y: H / 2 };
}

// Turn rule events into sound, floating numbers and log lines.
function present(events, actorSide) {
  if (!events) return;
  for (const e of events) {
    switch (e.type) {
      case 'play': {
        const card = cardById(e.card);
        log(`${actorSide === 'player' ? 'You play' : 'Tidekeeper plays'} ${card.name}.`);
        sfx.play();
        break;
      }
      case 'summon': sfx.summon(); break;
      case 'attack': sfx.attack(); view.shake = 5; break;
      case 'heroDamage': {
        const h = heroRect(e.side);
        floaterAt(h.x, h.y - 40, `-${e.amount}`, '#ff7a5c');
        sfx.hit();
        break;
      }
      case 'minionDamage': {
        const c = minionCenter(e.uid);
        floaterAt(c.x, c.y, `-${e.amount}`, '#ffd977');
        break;
      }
      case 'heroHeal': {
        const h = heroRect(e.side);
        floaterAt(h.x, h.y - 40, `+${e.amount}`, '#8be28b');
        sfx.heal();
        break;
      }
      case 'freeze': sfx.freeze(); break;
      case 'death': {
        log(`${cardById(e.card).name} falls.`);
        sfx.death();
        break;
      }
      case 'fatigue': log(`Fatigue bites for ${e.amount}!`); break;
      case 'draw': if (e.side === 'player') sfx.draw(); break;
      default: break;
    }
  }
  if (state.winner && view.screen === 'play') {
    view.screen = 'end';
    if (state.winner === 'player') { sfx.win(); say('Victory! You beat the Tidekeeper.'); }
    else { sfx.lose(); say('Defeat. The Tidekeeper wins.'); }
  }
}

function clearSelection() {
  view.selectedHand = -1;
  view.selectedMinion = null;
  view.targets = null;
  view.banner = null;
}

function startMatch(seed = (Math.random() * 1e9) | 0) {
  state = newGame(seed);
  view.screen = 'play';
  view.log = ['The lanterns are lit. Your move.'];
  view.floaters = [];
  clearSelection();
  say('Match started. Play a card or end your turn.');
}

function tryPlayHand(index) {
  if (state.active !== 'player' || view.screen !== 'play') return;
  if (!canPlay(state, 'player', index)) { say('That card cannot be played now.'); return; }
  const card = cardById(state.player.hand[index]);
  if (needsTarget(card)) {
    view.selectedHand = index;
    view.selectedMinion = null;
    view.targets = card.effect.target === 'friendlyCreature'
      ? state.player.board.map((m) => m.uid)
      : [...state.player.board, ...state.enemy.board].map((m) => m.uid);
    view.banner = `Choose a target for ${card.name} (Esc to cancel).`;
    return;
  }
  clearSelection();
  present(playCard(state, 'player', index), 'player');
}

function clickMinion(side, minion) {
  // A targeted spell is waiting for its victim.
  if (view.selectedHand >= 0 && view.targets?.includes(minion.uid)) {
    const index = view.selectedHand;
    clearSelection();
    present(playCard(state, 'player', index, minion.uid), 'player');
    return;
  }
  // Attacking: a friendly ready minion is selected, this is the target.
  if (view.selectedMinion != null && side === 'enemy') {
    const attacker = view.selectedMinion;
    clearSelection();
    const events = attack(state, 'player', attacker, minion.uid);
    if (events) present(events, 'player');
    else say('That attack is not legal — a Guard may be in the way.');
    return;
  }
  // Select one of your ready minions to attack with.
  if (side === 'player' && state.active === 'player' && minion.ready) {
    view.selectedMinion = minion.uid;
    view.selectedHand = -1;
    view.targets = legalTargets(state, 'player').filter((t) => t !== 'hero');
    view.banner = 'Choose what to attack — or click the Tidekeeper.';
    sfx.click();
  }
}

function playerEndTurn() {
  if (state.active !== 'player' || view.screen !== 'play' || state.winner) return;
  clearSelection();
  sfx.turn();
  present(endTurn(state), 'enemy');
  log('— Tidekeeper\'s turn —');
  scheduleAi();
}

function scheduleAi() {
  clearTimeout(aiTimer);
  aiTimer = setTimeout(aiAct, 750);
}

function aiAct() {
  if (view.screen !== 'play' || state.winner) return;
  const events = aiStep(state, 'enemy');
  if (events) {
    present(events, 'enemy');
    aiTimer = setTimeout(aiAct, 850);
    return;
  }
  present(endTurn(state), 'player');
  log('— Your turn —');
  say('Your turn.');
}

function onClick(p) {
  if (view.help) { view.help = false; return; }
  if (view.screen === 'title' || view.screen === 'end') {
    if (inRect(p, playButtonRect())) { sfx.click(); startMatch(); }
    return;
  }
  if (state.active !== 'player' || state.winner) return;

  if (inRect(p, endTurnRect())) { playerEndTurn(); return; }

  // Enemy hero as an attack target.
  const eh = heroRect('enemy');
  if (view.selectedMinion != null && Math.hypot(p.x - eh.x, p.y - eh.y) <= eh.r + 8) {
    const attacker = view.selectedMinion;
    clearSelection();
    const events = attack(state, 'player', attacker, 'hero');
    if (events) present(events, 'player');
    else say('A Guard blocks the way — attack it first.');
    return;
  }

  for (const side of ['enemy', 'player']) {
    const board = state[side].board;
    for (let i = 0; i < board.length; i++) {
      if (inRect(p, boardMinionRect(side, i, board.length))) {
        clickMinion(side, board[i]);
        return;
      }
    }
  }

  const n = state.player.hand.length;
  for (let i = n - 1; i >= 0; i--) {
    if (inRect(p, handCardRect(i, n, view.hoverHand === i))) {
      tryPlayHand(i);
      return;
    }
  }
  clearSelection();
}

function onMove(p) {
  view.hover = p;
  view.hoverHand = -1;
  if (view.screen !== 'play') return;
  const n = state.player.hand.length;
  for (let i = n - 1; i >= 0; i--) {
    if (inRect(p, handCardRect(i, n, false))) { view.hoverHand = i; break; }
  }
}

function onKey(key) {
  if (key === 'h' || key === 'H') { view.help = !view.help; return; }
  if (key === 'm' || key === 'M') { say(toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (view.screen === 'title' || view.screen === 'end') {
    if (key === 'Enter' || key === ' ' || key === 'r' || key === 'R') startMatch();
    return;
  }
  if (key === 'Escape') { clearSelection(); return; }
  if (key === 'Enter') { playerEndTurn(); return; }
  const num = Number.parseInt(key, 10);
  if (num >= 1 && num <= state.player.hand.length) tryPlayHand(num - 1);
}

attachInput(canvas, { onClick, onMove, onKey });

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = Math.round(W * scale * devicePixelRatio);
  canvas.height = Math.round(H * scale * devicePixelRatio);
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

function frame(t) {
  const scaleX = canvas.width / W;
  ctx.setTransform(scaleX, 0, 0, scaleX, 0, 0);
  view.shake = Math.max(0, view.shake - 0.35);
  view.floaters = view.floaters.filter((f) => t - f.t0 < 1200);
  draw(ctx, state, view, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- staged states for screenshots: ?shot=title|play|win|lose&seed=n ----
function stage(shot, seed) {
  state = newGame(seed);
  const P = state.player;
  const E = state.enemy;
  const put = (side, id, ready = true) => {
    const card = cardById(id);
    side.board.push({
      uid: 9000 + side.board.length * 7 + (side === E ? 500 : 0),
      card: id, element: card.element, atk: card.atk, hp: card.hp, maxHp: card.hp,
      keywords: [...(card.keywords ?? [])], ready, frozen: false,
    });
  };
  if (shot === 'title') { view.screen = 'title'; return; }
  state.turn = 6;
  P.hp = 24; E.hp = 19;
  P.maxEnergy = 6; P.energy = 4;
  E.maxEnergy = 6; E.energy = 0;
  P.hand = ['spark-bolt', 'comet-rider', 'wild-growth', 'dawn-phoenix', 'brook-sprite'];
  E.hand = ['ash-archer', 'frost-snap', 'moss-golem', 'starfall'];
  P.board = []; E.board = [];
  put(P, 'pyre-knight'); put(P, 'tide-warden'); put(P, 'bramble-boar', false);
  put(E, 'moss-golem'); put(E, 'ash-archer'); put(E, 'brook-sprite');
  view.log = ['You play Pyre Knight.', 'Tidekeeper plays Moss Golem.', 'Ash Archer singes your hero for 1.', '— Your turn —'];
  view.banner = 'Tidekeeper threatens 8 damage — your Guard holds the line.';
  view.screen = 'play';
  if (shot === 'win' || shot === 'lose') {
    state.winner = shot === 'win' ? 'player' : 'enemy';
    if (shot === 'win') E.hp = 0; else P.hp = 0;
    view.screen = 'end';
  }
}

const params = new URLSearchParams(location.search);
if (params.has('shot')) stage(params.get('shot'), Number(params.get('seed') ?? 1));
