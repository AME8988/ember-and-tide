// render.js — all canvas drawing for Ember & Tide.
// Logical stage is 1280x720; main.js scales it to the window.

import { ELEMENTS, cardById } from './cards.js';
import { aiIntent } from './ai.js';

export const W = 1280;
export const H = 720;

const INK = '#f4ead8';
const DIM = '#b8c4c9';

// ---------- geometry (shared with input.js) ----------
export const playButtonRect = () => ({ x: W / 2 - 130, y: 470, w: 260, h: 64 });
export const endTurnRect = () => ({ x: W - 196, y: 318, w: 164, h: 52 });
export const heroRect = (side) => side === 'enemy'
  ? { x: 70, y: 64, r: 52 }
  : { x: 70, y: H - 128, r: 52 };

export function handCardRect(i, n, hovered = false) {
  const w = 118, h = 164;
  const spread = Math.min(104, n > 1 ? 760 / (n - 1) : 0);
  const totalW = spread * (n - 1) + w;
  const x = W / 2 - totalW / 2 + i * spread;
  const lift = hovered ? 34 : 0;
  return { x, y: H - h + 4 - lift, w, h };
}

export function boardMinionRect(side, i, n) {
  const w = 118, h = 150;
  const spread = 138;
  const totalW = spread * (n - 1) + w;
  const x = W / 2 - totalW / 2 + i * spread;
  const y = side === 'enemy' ? 158 : 352;
  return { x, y, w, h };
}

export function enemyHandRect(i, n) {
  const w = 62, h = 88;
  const spread = Math.min(52, n > 1 ? 420 / (n - 1) : 0);
  const totalW = spread * (n - 1) + w;
  return { x: W / 2 - totalW / 2 + i * spread, y: -34, w, h };
}

const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
export { inRect };

// ---------- small drawing helpers ----------
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 4) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      line = word;
      lines++;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
}

// Element glyphs drawn as shapes, so suits read by shape as well as colour.
function drawGlyph(ctx, element, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  if (element === 'ember') {           // flame
    ctx.moveTo(s * 0.15, -s);
    ctx.bezierCurveTo(s * 0.25, -s * 0.35, s * 0.95, -s * 0.1, s * 0.75, s * 0.45);
    ctx.bezierCurveTo(s * 0.55, s * 0.95, -s * 0.55, s * 0.95, -s * 0.75, s * 0.45);
    ctx.bezierCurveTo(-s * 0.9, s * 0.05, -s * 0.35, -s * 0.25, -s * 0.3, -s * 0.7);
    ctx.bezierCurveTo(-s * 0.05, -s * 0.45, s * 0.05, -s * 0.75, s * 0.15, -s);
  } else if (element === 'tide') {     // drop
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.85, s * 0.25, s * 0.7, s, 0, s);
    ctx.bezierCurveTo(-s * 0.7, s, -s * 0.85, s * 0.25, 0, -s);
  } else if (element === 'thorn') {    // leaf
    ctx.moveTo(-s * 0.8, s * 0.8);
    ctx.bezierCurveTo(-s * 0.8, -s * 0.6, s * 0.2, -s, s * 0.9, -s * 0.9);
    ctx.bezierCurveTo(s * 0.9, s * 0.3, s * 0.1, s * 0.9, -s * 0.8, s * 0.8);
  } else {                             // star
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function drawCardFace(ctx, card, r, opts = {}) {
  const el = ELEMENTS[card.element];
  const { dimmed = false, selected = false, glow = false } = opts;
  ctx.save();
  if (glow) { ctx.shadowColor = '#ffd977'; ctx.shadowBlur = 22; }
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  grad.addColorStop(0, '#fdf6e3');
  grad.addColorStop(1, el.soft);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = selected ? 4 : 2;
  ctx.strokeStyle = selected ? '#ffd977' : el.color;
  ctx.stroke();

  // header band with glyph + name
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.clip();
  ctx.fillStyle = el.color;
  ctx.fillRect(r.x, r.y, r.w, 34);
  ctx.restore();
  drawGlyph(ctx, card.element, r.x + 18, r.y + 17, 10, '#fff8ea');
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.name, r.x + 34, r.y + 18, r.w - 40);

  // cost gem
  ctx.beginPath();
  ctx.arc(r.x + 16, r.y + 52, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#274b73';
  ctx.fill();
  ctx.strokeStyle = '#dbeafe';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(card.cost), r.x + 16, r.y + 53);

  // art panel: big glyph on element wash
  roundRect(ctx, r.x + 10, r.y + 42, r.w - 20, 52, 8);
  ctx.fillStyle = 'rgba(20,40,50,0.16)';
  ctx.fill();
  drawGlyph(ctx, card.element, r.x + r.w / 2 + 12, r.y + 68, 21, el.color);

  // rules text
  ctx.fillStyle = '#2b2620';
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'center';
  wrapText(ctx, card.text, r.x + r.w / 2, r.y + 106, r.w - 16, 14, 3);

  if (card.kind === 'creature') {
    badge(ctx, r.x + 17, r.y + r.h - 17, card.atk, '#b23a1d');       // attack
    badge(ctx, r.x + r.w - 17, r.y + r.h - 17, card.hp, '#2e6b34');  // health
  } else {
    ctx.fillStyle = el.color;
    ctx.font = 'italic bold 12px Georgia, serif';
    ctx.fillText('SPELL', r.x + r.w / 2, r.y + r.h - 16);
  }
  if (dimmed) {
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = 'rgba(10,18,24,0.55)';
    ctx.fill();
  }
  ctx.restore();
}

function badge(ctx, x, y, value, color) {
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#fff8ea';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(value), x, y + 1);
}

function drawCardBack(ctx, r) {
  roundRect(ctx, r.x, r.y, r.w, r.h, 9);
  const grad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
  grad.addColorStop(0, '#1d4e5f');
  grad.addColorStop(1, '#123240');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawGlyph(ctx, 'star', r.x + r.w / 2, r.y + r.h / 2, 14, '#d9a441');
}

function drawBackground(ctx, t) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 820);
  grad.addColorStop(0, '#1c4a52');
  grad.addColorStop(0.55, '#12333d');
  grad.addColorStop(1, '#081a22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // the table
  ctx.save();
  ctx.translate(W / 2, H / 2 + 6);
  ctx.scale(1, 0.52);
  ctx.beginPath();
  ctx.arc(0, 0, 560, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(233,201,140,0.10)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(217,164,65,0.55)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 500, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(217,164,65,0.28)';
  ctx.stroke();
  ctx.restore();
  // drifting lantern motes
  for (let i = 0; i < 42; i++) {
    const px = (i * 173.3 + Math.sin(t / 2600 + i) * 22) % W;
    const py = (i * 97.7 + t / 90 + Math.cos(t / 3100 + i * 2) * 14) % H;
    ctx.beginPath();
    ctx.arc(px, py, i % 3 === 0 ? 2.4 : 1.4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,205,120,${0.16 + 0.13 * Math.sin(t / 700 + i)})`;
    ctx.fill();
  }
}

function drawHero(ctx, side, s, isActive, t) {
  const { x, y, r } = heroRect(side);
  ctx.save();
  if (isActive) { ctx.shadowColor = '#ffd977'; ctx.shadowBlur = 18 + 6 * Math.sin(t / 300); }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  const grad = ctx.createLinearGradient(x, y - r, x, y + r);
  if (side === 'enemy') { grad.addColorStop(0, '#2e86e4'); grad.addColorStop(1, '#123a5e'); }
  else { grad.addColorStop(0, '#e4572e'); grad.addColorStop(1, '#7c2a12'); }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e9c98c';
  ctx.stroke();
  drawGlyph(ctx, side === 'enemy' ? 'tide' : 'ember', x, y - 8, 24, '#fff8ea');
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(side === 'enemy' ? 'Tidekeeper' : 'You', x, y + r + 20);
  // HP heart badge
  ctx.beginPath();
  ctx.arc(x + r - 6, y + r - 8, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#a61c1c';
  ctx.fill();
  ctx.strokeStyle = '#fff8ea';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(s.hp), x + r - 6, y + r - 7);
  // energy gems
  for (let i = 0; i < s.maxEnergy; i++) {
    ctx.beginPath();
    ctx.arc(x - r + 8 + i * 17, y + r + 38, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = i < s.energy ? '#57b6ff' : 'rgba(120,150,165,0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,234,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = DIM;
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Deck ${s.deck.length}`, x - r + 2, y + r + 60);
  ctx.restore();
}

function drawMinion(ctx, state, side, minion, r, view, t) {
  const card = cardById(minion.card);
  const display = { ...card, atk: minion.atk, hp: minion.hp };
  const isTargetable = view.targets?.includes(minion.uid);
  const isSelected = view.selectedMinion === minion.uid;
  ctx.save();
  if (minion.ready && side === 'player' && state.active === 'player') {
    ctx.shadowColor = '#8be28b';
    ctx.shadowBlur = 14 + 5 * Math.sin(t / 280);
  }
  drawCardFace(ctx, display, r, { selected: isSelected, glow: isTargetable });
  ctx.restore();
  if (minion.keywords.includes('guard')) {
    ctx.fillStyle = '#274b73';
    roundRect(ctx, r.x + r.w / 2 - 30, r.y - 11, 60, 20, 9);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛡 GUARD', r.x + r.w / 2, r.y - 1);
  }
  if (minion.frozen) {
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = 'rgba(140,210,255,0.45)';
    ctx.fill();
    ctx.fillStyle = '#eaf7ff';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('❄', r.x + r.w / 2, r.y + r.h / 2);
  }
  if (side === 'player' && state.active === 'player' && !minion.ready && !minion.frozen) {
    ctx.fillStyle = 'rgba(255,248,234,0.85)';
    ctx.font = 'italic 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('resting…', r.x + r.w / 2, r.y + r.h + 14);
  }
}

// ---------- screens ----------
function drawTitle(ctx, view, t) {
  drawBackground(ctx, t);
  // fan of sample cards
  const samples = ['dawn-phoenix', 'deep-leviathan', 'pyre-knight', 'elder-treant', 'comet-rider'];
  samples.forEach((id, i) => {
    const r = { x: W / 2 - 300 + i * 128, y: 238 + Math.abs(i - 2) * 14, w: 118, h: 164 };
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.rotate((i - 2) * 0.07);
    ctx.translate(-r.w / 2, -r.h / 2);
    drawCardFace(ctx, cardById(id), { x: 0, y: 0, w: r.w, h: r.h });
    ctx.restore();
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd977';
  ctx.font = 'bold 76px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 16;
  ctx.fillText('EMBER & TIDE', W / 2, 118);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('A lantern-lit card duel against the Tidekeeper', W / 2, 158);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('Play creatures, guard your hero, and burn the tide down to 0.  Ember › Thorn › Tide › Ember.', W / 2, 192);

  const b = playButtonRect();
  const hover = view.hover && inRect(view.hover, b);
  roundRect(ctx, b.x, b.y, b.w, b.h, 16);
  ctx.fillStyle = hover ? '#f07a45' : '#e4572e';
  ctx.fill();
  ctx.strokeStyle = '#ffd977';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶  PLAY', W / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('Mouse or keys 1–7 to play cards · Enter ends turn · H help · M mute', W / 2, b.y + b.h + 38);
}

function drawEnd(ctx, state, view, t) {
  drawTable(ctx, state, view, t);
  ctx.fillStyle = 'rgba(4,14,20,0.72)';
  ctx.fillRect(0, 0, W, H);
  const won = state.winner === 'player';
  ctx.textAlign = 'center';
  drawGlyph(ctx, won ? 'star' : 'tide', W / 2, 210, 52, won ? '#ffd977' : '#8fc3f2');
  ctx.fillStyle = won ? '#ffd977' : '#bcd9f5';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 18;
  ctx.fillText(won ? 'VICTORY!' : 'DEFEAT', W / 2, 330);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText(
    won ? 'The lanterns flare — the tide retreats, and the shore is yours.'
        : 'The tide closes over the lanterns. Shuffle up and try again.',
    W / 2, 376);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText(`Finished on turn ${state.turn} · Your hero ${state.player.hp} HP · Tidekeeper ${state.enemy.hp} HP`, W / 2, 412);
  const b = playButtonRect();
  const hover = view.hover && inRect(view.hover, b);
  roundRect(ctx, b.x, b.y, b.w, b.h, 16);
  ctx.fillStyle = hover ? '#f07a45' : '#e4572e';
  ctx.fill();
  ctx.strokeStyle = '#ffd977';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('↻  PLAY AGAIN', W / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawTable(ctx, state, view, t) {
  drawBackground(ctx, t);
  // enemy hand (backs)
  state.enemy.hand.forEach((_, i) => {
    drawCardBack(ctx, enemyHandRect(i, state.enemy.hand.length));
  });
  drawHero(ctx, 'enemy', state.enemy, state.active === 'enemy', t);
  drawHero(ctx, 'player', state.player, state.active === 'player', t);

  // intent banner
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6,24,32,0.66)';
  roundRect(ctx, W / 2 - 330, 66, 660, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#f2d492';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(view.banner ?? aiIntent(state), W / 2, 82);
  ctx.textBaseline = 'alphabetic';

  // boards
  for (const side of ['enemy', 'player']) {
    const board = state[side].board;
    if (board.length === 0) {
      ctx.fillStyle = 'rgba(244,234,216,0.4)';
      ctx.font = 'italic 16px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(side === 'enemy' ? '— the Tidekeeper\'s shore is empty —' : '— play a creature to hold your shore —',
        W / 2, (side === 'enemy' ? 158 : 352) + 80);
    }
    board.forEach((m, i) => drawMinion(ctx, state, side, m, boardMinionRect(side, i, board.length), view, t));
  }

  // player hand
  const n = state.player.hand.length;
  state.player.hand.forEach((id, i) => {
    const card = cardById(id);
    const hovered = view.hoverHand === i;
    const r = handCardRect(i, n, hovered);
    const playable = state.active === 'player' && !state.winner
      && card.cost <= state.player.energy
      && (card.kind !== 'creature' || state.player.board.length < 4);
    drawCardFace(ctx, card, r, {
      dimmed: !playable,
      selected: view.selectedHand === i,
      glow: playable && hovered,
    });
    ctx.fillStyle = 'rgba(244,234,216,0.75)';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), r.x + r.w / 2, H - 8);
  });

  // end turn button
  const b = endTurnRect();
  const myTurn = state.active === 'player' && !state.winner;
  roundRect(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fillStyle = myTurn ? (view.hover && inRect(view.hover, b) ? '#3d9970' : '#2e7d5b') : 'rgba(70,90,100,0.6)';
  ctx.fill();
  ctx.strokeStyle = myTurn ? '#b7e4c7' : 'rgba(200,215,220,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(myTurn ? 'END TURN ⏎' : 'Tidekeeper…', b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';

  // turn + score line
  ctx.fillStyle = INK;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Turn ${state.turn}`, W - 32, 52);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText(`You ${state.player.hp} HP  ·  Tidekeeper ${state.enemy.hp} HP`, W - 32, 76);

  // event log (last 4)
  ctx.textAlign = 'left';
  ctx.font = '14px Georgia, serif';
  (view.log ?? []).slice(-4).forEach((line, i) => {
    ctx.fillStyle = `rgba(220,232,236,${0.55 + i * 0.13})`;
    ctx.fillText(line, 168, 470 + i * 20, 300);
  });

  if (view.help) drawHelp(ctx);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(4,14,20,0.82)';
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, W / 2 - 380, 96, 760, 500, 20);
  ctx.fillStyle = '#fdf6e3';
  ctx.fill();
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#2b2620';
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('How to play Ember & Tide', W / 2 - 330, 150);
  ctx.font = '17px Georgia, serif';
  const lines = [
    '• Reduce the Tidekeeper from 30 HP to 0 before it does the same to you.',
    '• Each turn you gain an energy gem (up to 8) and draw a card.',
    '• Click a card (or press 1–7) to play it. Spells ask you to click a target.',
    '• Click a glowing creature, then an enemy creature or the Tidekeeper, to attack.',
    '• Creatures rest the turn they arrive, unless they have Swift.',
    '• Guard creatures must be attacked first. Drain heals your hero.',
    '• Elements: Ember › Thorn › Tide › Ember — favoured attacks deal +1.',
    '• Empty deck? Fatigue bites harder every draw. End it before then!',
    '',
    'Keys: 1–7 play card · Enter end turn · Esc cancel · H help · M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2 - 330, 196 + i * 34));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7c2a12';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Press H or click anywhere to close', W / 2, 566);
}

export function draw(ctx, state, view, t) {
  ctx.save();
  if (view.shake > 0) {
    const s = view.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  if (view.screen === 'title') drawTitle(ctx, view, t);
  else if (view.screen === 'end') drawEnd(ctx, state, view, t);
  else drawTable(ctx, state, view, t);

  // floating combat text
  for (const f of view.floaters ?? []) {
    const age = (t - f.t0) / 1100;
    if (age < 0 || age > 1) continue;
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = f.color;
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 4;
    const y = f.y - age * 56;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillText(f.text, f.x, y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
