// Everything the eye sees: the striped pitch, the goals, the two teams, the
// ball, the scoreboard and clock, and the title, pause, goal and full-time
// screens. The renderer only paints the state it is handed.

import { BALL, FONT, PALETTE, PITCH, PLAYER, TEAM_AWAY, TEAM_HOME } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const left = PITCH.marginX;
const right = PITCH.width - PITCH.marginX;
const top = PITCH.marginY;
const bottom = PITCH.height - PITCH.marginY;
const midX = (left + right) / 2;
const midY = (top + bottom) / 2;
const mouthTop = midY - PITCH.goalMouth / 2;
const mouthBottom = midY + PITCH.goalMouth / 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / PITCH.width, window.innerHeight / PITCH.height);
    canvas.width = Math.round(PITCH.width * scale);
    canvas.height = Math.round(PITCH.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  window.addEventListener('resize', fit);
  fit();

  function drawPitch() {
    // Mown stripes across the grass.
    const stripes = 10;
    const stripeW = (right - left) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(left + i * stripeW, top, stripeW + 1, bottom - top);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(left, top, right - left, bottom - top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(midX, top);
    ctx.lineTo(midX, bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, midY, 84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(midX, midY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const gx of [left, right]) {
      const dir = gx === left ? 1 : -1;
      ctx.strokeRect(
        dir === 1 ? gx : gx - PITCH.boxDepth,
        midY - PITCH.boxWidth / 2,
        PITCH.boxDepth,
        PITCH.boxWidth,
      );
      ctx.strokeRect(
        dir === 1 ? gx : gx - 62,
        midY - 110,
        62,
        220,
      );
      ctx.beginPath();
      ctx.arc(gx + dir * 108, midY, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs: only the quarter inside the pitch.
    const corners = [
      [left, top, 0, Math.PI / 2],
      [right, top, Math.PI / 2, Math.PI],
      [left, bottom, -Math.PI / 2, 0],
      [right, bottom, Math.PI, Math.PI * 1.5],
    ];
    for (const [cx, cy, a0, a1] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 22, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const gx of [left, right]) {
      const outer = gx === left ? gx - PITCH.goalDepth : gx;
      // Netting: a pale mesh inside the frame.
      ctx.fillStyle = 'rgba(232, 238, 242, 0.16)';
      ctx.fillRect(outer, mouthTop, PITCH.goalDepth, PITCH.goalMouth);
      ctx.strokeStyle = 'rgba(232, 238, 242, 0.55)';
      ctx.lineWidth = 1;
      for (let y = mouthTop; y <= mouthBottom; y += 14) {
        ctx.beginPath();
        ctx.moveTo(outer, y);
        ctx.lineTo(outer + PITCH.goalDepth, y);
        ctx.stroke();
      }
      for (let x = outer; x <= outer + PITCH.goalDepth; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, mouthTop);
        ctx.lineTo(x, mouthBottom);
        ctx.stroke();
      }
      // The frame: posts and crossbar.
      ctx.strokeStyle = PALETTE.post;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(gx, mouthTop);
      ctx.lineTo(outer + (gx === left ? 0 : PITCH.goalDepth), mouthTop);
      ctx.lineTo(outer + (gx === left ? 0 : PITCH.goalDepth), mouthBottom);
      ctx.lineTo(gx, mouthBottom);
      ctx.stroke();
    }
  }

  function drawShadow(x, y, r) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x + 3, y + r * 0.75, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, isControlled) {
    drawShadow(p.x, p.y, PLAYER.radius);
    const team = p.team === 0 ? TEAM_HOME : TEAM_AWAY;
    const shirt = p.role === 'gk' ? team.keeper : team.shirt;
    if (isControlled) {
      ctx.strokeStyle = PALETTE.highlight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      // A small arrow above the player you steer.
      ctx.fillStyle = PALETTE.highlight;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 22);
      ctx.lineTo(p.x - 8, p.y - PLAYER.radius - 34);
      ctx.lineTo(p.x + 8, p.y - PLAYER.radius - 34);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 1);
  }

  function drawBall(ball) {
    drawShadow(ball.x, ball.y, BALL.radius);
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9cdc9';
    ctx.lineWidth = 1;
    ctx.stroke();
    // The classic pentagon dot, spinning with the ball's roll.
    const spin = (ball.x + ball.y) * 0.02;
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 4, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 8, ball.y + Math.sin(a) * 8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function clockText(clock) {
    const total = Math.floor(clock);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 470;
    const h = 46;
    const x = (PITCH.width - w) / 2;
    const y = 6;
    ctx.fillStyle = PALETTE.hud;
    ctx.globalAlpha = 0.92;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = TEAM_HOME.shirt;
    ctx.fillRect(x + 12, y + 10, 16, 16);
    ctx.fillStyle = TEAM_AWAY.shirt;
    ctx.fillRect(x + w - 28, y + 10, 16, 16);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEAM_HOME.short, x + 36, y + h / 2 + 1);
    ctx.textAlign = 'right';
    ctx.fillText(TEAM_AWAY.short, x + w - 36, y + h / 2 + 1);
    ctx.textAlign = 'center';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(`${state.scoreHome}  :  ${state.scoreAway}`, PITCH.width / 2, y + h / 2 + 1);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = PALETTE.highlight;
    ctx.fillText(clockText(state.clock), PITCH.width / 2, y + h + 16);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBanner(text, sub) {
    const w = 560;
    const h = sub ? 96 : 72;
    const x = (PITCH.width - w) / 2;
    const y = 240;
    ctx.fillStyle = PALETTE.banner;
    ctx.globalAlpha = 0.94;
    roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.highlight;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, PITCH.width / 2, sub ? y + 34 : y + h / 2 + 2);
    if (sub) {
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `20px ${FONT}`;
      ctx.fillText(sub, PITCH.width / 2, y + 70);
    }
  }

  function drawHints() {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('WASD / arrows to run  ·  SPACE to shoot  ·  X or click to pass  ·  P to pause', PITCH.width / 2, PITCH.height - 12);
  }

  function drawTitle(state, best) {
    drawPitch();
    drawGoals();
    for (const p of state.players) drawPlayer(p, false);
    drawBall(state.ball);
    ctx.fillStyle = 'rgba(10, 18, 12, 0.55)';
    ctx.fillRect(0, 0, PITCH.width, PITCH.height);
    ctx.fillStyle = PALETTE.title;
    ctx.textAlign = 'center';
    ctx.font = `bold 76px ${FONT}`;
    ctx.fillText('SUNSET MEADOW CUP', PITCH.width / 2, 218);
    ctx.fillStyle = PALETTE.highlight;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(`${TEAM_HOME.name}  vs  ${TEAM_AWAY.name}`, PITCH.width / 2, 272);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `21px ${FONT}`;
    ctx.fillText('Three minutes. Five a side. One meadow. Beat the Herons.', PITCH.width / 2, 322);
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = PALETTE.highlight;
    ctx.fillText('Press SPACE or click to kick off', PITCH.width / 2, 392);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText('You steer the Fox with the gold ring — WASD or arrows to run, SPACE to shoot, X or click to pass.', PITCH.width / 2, 436);
    if (best > 0) {
      ctx.fillText(`Best Foxes result so far: ${best}`, PITCH.width / 2, 468);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 18, 12, 0.55)';
    ctx.fillRect(0, 0, PITCH.width, PITCH.height);
    drawBanner('PAUSED', 'Press P or SPACE to play on');
  }

  function drawOver(state) {
    const home = state.scoreHome;
    const away = state.scoreAway;
    const result =
      home > away ? 'FOXES WIN!' : away > home ? 'HERONS WIN' : 'A DRAW';
    const sub =
      home > away
        ? 'The meadow belongs to the Foxes tonight.'
        : away > home
          ? 'The Herons fly home with the cup.'
          : 'Honours even after three minutes.';
    ctx.fillStyle = 'rgba(10, 18, 12, 0.6)';
    ctx.fillRect(0, 0, PITCH.width, PITCH.height);
    ctx.fillStyle = PALETTE.title;
    ctx.textAlign = 'center';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('FULL TIME', PITCH.width / 2, 210);
    ctx.fillStyle = PALETTE.highlight;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(result, PITCH.width / 2, 272);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${TEAM_HOME.name} ${home} — ${away} ${TEAM_AWAY.name}`, PITCH.width / 2, 336);
    ctx.font = `20px ${FONT}`;
    ctx.fillText(sub, PITCH.width / 2, 384);
    ctx.fillStyle = PALETTE.highlight;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('Press SPACE or click to play again', PITCH.width / 2, 448);
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, PITCH.width, PITCH.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawPitch();
    drawGoals();
    // The ball goes under the players, as it should.
    drawBall(state.ball);
    for (let i = 0; i < state.players.length; i += 1) {
      drawPlayer(state.players[i], screen === SCREEN_PLAY && i === state.controlled);
    }
    drawScoreboard(state);
    if (state.phase === PHASE_KICKOFF && screen === SCREEN_PLAY) {
      drawBanner('KICK OFF', `${state.goalTeam === 0 ? TEAM_HOME.name : TEAM_AWAY.name} to start`);
    } else if (state.phase === PHASE_GOAL && screen === SCREEN_PLAY) {
      const team = state.goalTeam === 0 ? TEAM_HOME : TEAM_AWAY;
      drawBanner('GOAL!', `${team.name} — ${state.scoreHome} : ${state.scoreAway}`);
    }
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_PLAY) drawHints();
  }

  return { draw, clockText };
}
