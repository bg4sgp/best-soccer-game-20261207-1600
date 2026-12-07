// The match itself: players, ball, clock, goals and the simple AI that runs
// both teams. The human steers one Fox at a time (the outfield Fox nearest
// the ball); everyone else, including the Foxes off the ball, is AI. The
// simulation is deterministic for a fixed seed: only the human's input and
// the seeded random generator move it.

import { BALL, GOAL_PAUSE, KICKOFF_PAUSE, MATCH_SECONDS, PITCH, PLAYER, TEAM_AWAY, TEAM_HOME } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_POST = 8;

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const HOME = 0;
const AWAY = 1;

const left = PITCH.marginX;
const right = PITCH.width - PITCH.marginX;
const top = PITCH.marginY;
const bottom = PITCH.height - PITCH.marginY;
const midX = (left + right) / 2;
const midY = (top + bottom) / 2;
const mouthTop = midY - PITCH.goalMouth / 2;
const mouthBottom = midY + PITCH.goalMouth / 2;

/** Formation spots: Foxes defend the left goal and attack right. */
function formation(team) {
  const attackRight = team === HOME;
  const gx = attackRight ? left : right;
  const dir = attackRight ? 1 : -1;
  return [
    { role: 'gk', num: 1, x: gx + dir * 34, y: midY },
    { role: 'df', num: 2, x: gx + dir * 225, y: midY - 140 },
    { role: 'df', num: 3, x: gx + dir * 225, y: midY + 140 },
    { role: 'fw', num: 4, x: midX - dir * 90, y: midY - 115 },
    { role: 'fw', num: 5, x: midX - dir * 90, y: midY + 115 },
  ];
}

/** The kickoff team's forwards start a step closer, so the kickoff is theirs. */
function formationFor(kickoffTeam, team) {
  const spots = formation(team);
  if (team === kickoffTeam) {
    for (const spot of spots) {
      if (spot.role === 'fw') spot.x += team === HOME ? 22 : -22;
    }
  }
  return spots;
}

function makePlayer(team, spot) {
  return {
    team,
    role: spot.role,
    num: spot.num,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    homeX: spot.x,
    homeY: spot.y,
    kickCd: 0,
    faceX: team === HOME ? 1 : -1,
    faceY: 0,
  };
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: midX, y: midY, vx: 0, vy: 0, lastKick: HOME, possessor: -1 },
    scoreHome: 0,
    scoreAway: 0,
    clock: 0,
    phase: PHASE_KICKOFF,
    phaseTimer: KICKOFF_PAUSE,
    goalTeam: HOME,
    controlled: 3,
    switchTimer: 0,
    // Seconds during which a new possessor cannot be robbed.
    possessTimer: 0,
  };

  function resetPositions(kickoffTeam) {
    state.players = [
      ...formationFor(kickoffTeam, HOME),
      ...formationFor(kickoffTeam, AWAY),
    ].map((spot, i) => makePlayer(i < 5 ? HOME : AWAY, spot));
    state.ball.x = midX;
    state.ball.y = midY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.lastKick = kickoffTeam;
    state.ball.possessor = -1;
    state.possessTimer = 0;
    state.controlled = kickoffTeam === HOME ? 3 : 8;
    state.switchTimer = 0;
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = 0;
    state.phase = PHASE_KICKOFF;
    state.phaseTimer = KICKOFF_PAUSE;
    state.goalTeam = HOME;
    resetPositions(HOME);
  }

  reset();

  /** The Fox outfield player nearest the ball takes control. */
  function pickControlled() {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < 5; i += 1) {
      const p = state.players[i];
      if (p.role === 'gk') continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    state.controlled = best;
  }

  function goalX(team) {
    return team === HOME ? right : left;
  }

  function moveToward(p, tx, ty, dt, topSpeed, arrive) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      p.vx *= Math.max(0, 1 - 8 * dt);
      p.vy *= Math.max(0, 1 - 8 * dt);
      return;
    }
    // A pursuer runs flat out at the target; a player holding a spot eases in
    // as it arrives, so it does not overshoot and jitter.
    const want = arrive ? Math.min(topSpeed, dist * 6) : topSpeed;
    const ax = (dx / dist) * PLAYER.accel;
    const ay = (dy / dist) * PLAYER.accel;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > want) {
      p.vx = (p.vx / speed) * want;
      p.vy = (p.vy / speed) * want;
    }
    if (speed > 1) {
      p.faceX = p.vx / speed;
      p.faceY = p.vy / speed;
    }
  }

  /** Where an AI player wants to be: chase the ball, mind the goal, or hold shape. */
  function aiTarget(p, chaser) {
    const ball = state.ball;
    if (p.role === 'gk') {
      const gx = p.team === HOME ? left : right;
      // Only charge a ball that is close and loose; otherwise hold the line
      // between the ball and the goal and track its height.
      const danger = Math.abs(ball.x - gx) < 200;
      if (danger) return { x: ball.x, y: ball.y, speed: PLAYER.keeperSpeed, arrive: false };
      const y = Math.max(mouthTop + 20, Math.min(mouthBottom - 20, ball.y));
      return { x: gx + (p.team === HOME ? 30 : -30), y, speed: PLAYER.keeperSpeed * 0.9, arrive: true };
    }
    if (p === chaser) {
      // With the ball at their feet, run at the goal, veering away from the
      // nearest opponent in the path; without it, chase the ball itself.
      if (state.ball.possessor === state.players.indexOf(p)) {
        const gx = goalX(p.team);
        let aimY = midY + (p.num % 2 === 0 ? 40 : -40);
        let nearest = null;
        let nearestDist = Infinity;
        for (const q of state.players) {
          if (q.team === p.team) continue;
          const d = Math.hypot(q.x - p.x, q.y - p.y);
          if (d < nearestDist) {
            nearestDist = d;
            nearest = q;
          }
        }
        // Only veer for an opponent actually in the way ahead, between the
        // carrier and the goal — never for the chaser on their heels.
        if (nearest && nearestDist < 90) {
          const goalDirX = gx > p.x ? 1 : -1;
          const ahead = (nearest.x - p.x) * goalDirX > 0;
          const lateral = Math.abs(nearest.y - p.y);
          if (ahead && lateral < 70) {
            aimY = nearest.y > p.y ? p.y - 130 : p.y + 130;
          }
        }
        return { x: gx, y: aimY, speed: PLAYER.speed, arrive: false };
      }
      // Without the ball, chase it — but when an opponent carries it, run at
      // a point beside it, not straight into the carrier's back: the carrier's
      // body blocks a straight chase, while a tackle from the side reaches.
      const carrier = ball.possessor !== -1 ? state.players[ball.possessor] : null;
      if (carrier && carrier.team !== p.team) {
        const perpX = -carrier.faceY;
        const perpY = carrier.faceX;
        const side = (p.x - ball.x) * perpX + (p.y - ball.y) * perpY >= 0 ? 1 : -1;
        return {
          x: ball.x + ball.vx * 0.12 + perpX * side * 30,
          y: ball.y + ball.vy * 0.12 + perpY * side * 30,
          speed: PLAYER.speed * 1.08,
          arrive: false,
        };
      }
      return {
        x: ball.x + ball.vx * 0.12,
        y: ball.y + ball.vy * 0.12,
        speed: PLAYER.speed * 1.15,
        arrive: false,
      };
    }
    // Hold a shifted home spot: the shape leans toward the ball. But when the
    // other team has the ball, drop goal-side of it instead, between the ball
    // and the goal being defended, so an attack meets a wall, not open grass.
    const shift = 0.28;
    let tx = p.homeX + (ball.x - p.homeX) * shift;
    let ty = p.homeY + (ball.y - p.homeY) * shift;
    let speed = PLAYER.speed * 0.85;
    let arrive = true;
    const carrierTeam = ball.possessor !== -1 ? state.players[ball.possessor].team : -1;
    if (carrierTeam !== -1 && carrierTeam !== p.team) {
      const goalSide = p.team === HOME ? -1 : 1;
      tx = ball.x + goalSide * 160;
      ty = p.num % 2 === 0 ? ball.y - 70 : ball.y + 70;
      ty = Math.max(top + 30, Math.min(bottom - 30, ty));
      speed = PLAYER.speed;
      arrive = false;
    }
    return { x: tx, y: ty, speed, arrive };
  }

  /** The closest outfield player of a team to the ball. */
  function chaserOf(team) {
    let best = null;
    let bestDist = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p.role === 'gk') continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function kickBall(p, dirX, dirY, power) {
    const len = Math.hypot(dirX, dirY) || 1;
    state.ball.vx = (dirX / len) * power + p.vx * 0.35;
    state.ball.vy = (dirY / len) * power + p.vy * 0.35;
    const speed = Math.hypot(state.ball.vx, state.ball.vy);
    if (speed > BALL.maxSpeed) {
      state.ball.vx = (state.ball.vx / speed) * BALL.maxSpeed;
      state.ball.vy = (state.ball.vy / speed) * BALL.maxSpeed;
    }
    state.ball.lastKick = p.team;
    state.ball.possessor = -1;
    state.possessTimer = 0;
    p.kickCd = PLAYER.kickCooldown;
  }

  /** The ball rides at its possessor's feet, just ahead of them. */
  function glueBall(p) {
    const ball = state.ball;
    const ahead = PLAYER.radius + BALL.radius - 3;
    ball.x = p.x + p.faceX * ahead;
    ball.y = p.y + p.faceY * ahead;
    ball.vx = p.vx;
    ball.vy = p.vy;
  }

  /** A shot at the opponent's goal from where `p` stands. */
  function shoot(p, randomAim) {
    const gx = goalX(p.team);
    const aimY = midY + randomAim * (PITCH.goalMouth / 2 - 14);
    kickBall(p, gx - p.x, aimY - p.y, PLAYER.shotPower);
  }

  /** One contact between a player and the ball: trap and dribble, intercept, clear or shoot. */
  function touchBall(p, control) {
    const ball = state.ball;
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const dist = Math.hypot(dx, dy);
    // A tackle reaches a little further than a trap: a defender can poke a
    // possessed ball loose from the side, where the carrier's body does not
    // block them.
    const reach = PLAYER.radius + BALL.radius + 2;
    const tackleReach = 48;
    if (dist > tackleReach || p.kickCd > 0) return 0;
    const nx = dist === 0 ? p.faceX : dx / dist;
    const ny = dist === 0 ? p.faceY : dy / dist;
    const idx = state.players.indexOf(p);
    const isControlled = idx === state.controlled;

    // The human's own actions, only when they have the ball at their feet.
    if (isControlled && ball.possessor === idx) {
      if (control && control.shoot) {
        shoot(p, random.range(-0.7, 0.7));
        return EVENT_KICK;
      }
      if (control && control.pass) {
        const target = control.pass;
        kickBall(p, target.x - p.x, target.y - p.y, PLAYER.passPower);
        return EVENT_KICK;
      }
    }
    // Dribbling: the ball rides at its possessor's feet.
    if (ball.possessor === idx) {
      glueBall(p);
      return 0;
    }
    // A new possessor cannot be robbed in their first half-second.
    if (ball.possessor !== -1 && state.possessTimer > 0) return 0;
    // A goalkeeper claims anything that reaches them and clears it upfield.
    if (p.role === 'gk') {
      const upX = p.team === HOME ? 1 : -1;
      kickBall(p, upX, random.range(-0.5, 0.5), 680);
      return EVENT_KICK;
    }
    // A tackle: close to a possessed ball, poke it loose.
    if (ball.possessor !== -1 && ball.possessor !== idx) {
      ball.possessor = -1;
      state.possessTimer = 0;
      ball.vx = p.vx * 0.6 + random.range(-120, 120);
      ball.vy = p.vy * 0.6 + random.range(-120, 120);
      p.kickCd = PLAYER.kickCooldown;
      return EVENT_KICK;
    }
    if (dist > reach) return 0;
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const fromTeammate = ball.lastKick === p.team;
    if (ballSpeed < 420 || (fromTeammate && ballSpeed < 720)) {
      // A loose or passed ball at a catchable speed: trap it and take it.
      ball.possessor = idx;
      state.possessTimer = 0.55;
      ball.vx *= 0.25;
      ball.vy *= 0.25;
      glueBall(p);
      return 0;
    }
    // A fast ball from the other team: meet it and send it on.
    kickBall(p, nx + p.faceX * 0.6, ny + p.faceY * 0.6, PLAYER.kickPower * 0.6);
    return EVENT_KICK;
  }

  function bounceBall() {
    const ball = state.ball;
    let events = 0;
    if (ball.y < top + BALL.radius) {
      ball.y = top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.72;
    }
    if (ball.y > bottom - BALL.radius) {
      ball.y = bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.72;
    }
    // Each goal line is a wall everywhere except the mouth; inside the mouth
    // the ball enters the net, whose back and sides hold it.
    const netBack = (gx) => (gx === left ? left - PITCH.goalDepth : right + PITCH.goalDepth);
    if (ball.x < left + BALL.radius) {
      if (ball.y > mouthTop && ball.y < mouthBottom) {
        if (ball.x < netBack(left) + BALL.radius) {
          ball.x = netBack(left) + BALL.radius;
          ball.vx = Math.abs(ball.vx) * 0.5;
        }
      } else {
        ball.x = left + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.72;
      }
    }
    if (ball.x > right - BALL.radius) {
      if (ball.y > mouthTop && ball.y < mouthBottom) {
        if (ball.x > netBack(right) - BALL.radius) {
          ball.x = netBack(right) - BALL.radius;
          ball.vx = -Math.abs(ball.vx) * 0.5;
        }
      } else {
        ball.x = right - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.72;
      }
    }
    if ((ball.x < left || ball.x > right) && ball.y > mouthTop && ball.y < mouthBottom) {
      if (ball.y < mouthTop + BALL.radius) {
        ball.y = mouthTop + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.5;
      }
      if (ball.y > mouthBottom - BALL.radius) {
        ball.y = mouthBottom - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.5;
      }
    }
    // The posts at each mouth's corners are small and hard.
    for (const gx of [left, right]) {
      for (const py of [mouthTop, mouthBottom]) {
        const dx = ball.x - gx;
        const dy = ball.y - py;
        const d = Math.hypot(dx, dy);
        if (d < BALL.radius + 5 && d > 0) {
          const nx = dx / d;
          const ny = dy / d;
          const into = ball.vx * nx + ball.vy * ny;
          if (into < 0) {
            ball.vx -= 2 * into * nx;
            ball.vy -= 2 * into * ny;
            ball.vx *= 0.8;
            ball.vy *= 0.8;
            events |= EVENT_POST;
          }
        }
      }
    }
    return events;
  }

  function checkGoal() {
    const ball = state.ball;
    // The left goal belongs to the Foxes: a ball over that line is a Herons goal, and vice versa.
    if (ball.x < left - 4 && ball.y > mouthTop && ball.y < mouthBottom) return AWAY;
    if (ball.x > right + 4 && ball.y > mouthTop && ball.y < mouthBottom) return HOME;
    return -1;
  }

  function step(dt, control) {
    let events = 0;
    if (state.phase === PHASE_FULLTIME) return events;

    if (state.phase === PHASE_GOAL) {
      state.phaseTimer -= dt;
      // The ball rests in the net while the crowd cheers.
      state.ball.vx *= 0.9;
      state.ball.vy *= 0.9;
      state.ball.x += state.ball.vx * dt;
      state.ball.y += state.ball.vy * dt;
      bounceBall();
      if (state.phaseTimer <= 0) {
        if (state.clock >= MATCH_SECONDS) {
          state.phase = PHASE_FULLTIME;
          return EVENT_OVER;
        }
        resetPositions(state.goalTeam === HOME ? AWAY : HOME);
        state.phase = PHASE_KICKOFF;
        state.phaseTimer = KICKOFF_PAUSE;
      }
      return events;
    }

    if (state.phase === PHASE_KICKOFF) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = PHASE_PLAY;
      return events;
    }

    // PHASE_PLAY
    state.clock += dt;
    state.possessTimer = Math.max(0, state.possessTimer - dt);
    if (state.clock >= MATCH_SECONDS) {
      state.clock = MATCH_SECONDS;
      state.phase = PHASE_FULLTIME;
      return EVENT_OVER;
    }

    const auto = !control || control.auto;
    const homeChaser = chaserOf(HOME);
    const awayChaser = chaserOf(AWAY);

    // The human's Fox switches to whoever is nearest the ball, twice a second.
    state.switchTimer -= dt;
    if (state.switchTimer <= 0) {
      pickControlled();
      state.switchTimer = 0.5;
    }

    for (const p of state.players) {
      p.kickCd = Math.max(0, p.kickCd - dt);
      const isControlled = state.players.indexOf(p) === state.controlled;
      if (isControlled && !auto) {
        const move = control && control.move ? control.move : { x: 0, y: 0 };
        const topSpeed = PLAYER.speed;
        p.vx += move.x * PLAYER.accel * dt;
        p.vy += move.y * PLAYER.accel * dt;
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > topSpeed) {
          p.vx = (p.vx / speed) * topSpeed;
          p.vy = (p.vy / speed) * topSpeed;
        }
        if (speed > 1) {
          p.faceX = p.vx / speed;
          p.faceY = p.vy / speed;
        }
        if (move.x === 0 && move.y === 0) {
          p.vx *= Math.max(0, 1 - 6 * dt);
          p.vy *= Math.max(0, 1 - 6 * dt);
        }
      } else {
        const chaser = p.team === HOME ? homeChaser : awayChaser;
        const target = aiTarget(p, chaser);
        moveToward(p, target.x, target.y, dt, target.speed, target.arrive);
        // The AI shoots when it has the ball at its feet and a sight of goal:
        // close in, and somewhere near the mouth's line, not from a sharp angle.
        if (p === chaser && p.role !== 'gk') {
          const idx = state.players.indexOf(p);
          // Pressured with the ball: pass to the most open teammate upfield.
          if (state.ball.possessor === idx) {
            let nearestOpp = Infinity;
            for (const q of state.players) {
              if (q.team === p.team) continue;
              nearestOpp = Math.min(nearestOpp, Math.hypot(q.x - p.x, q.y - p.y));
            }
            if (nearestOpp < 70) {
              const goalDir = goalX(p.team) > p.x ? 1 : -1;
              let bestMate = null;
              let bestScore = -1;
              for (const mate of state.players) {
                if (mate.team !== p.team || mate === p || mate.role === 'gk') continue;
                const ahead = (mate.x - p.x) * goalDir;
                if (ahead < 40) continue;
                let oppDist = Infinity;
                for (const q of state.players) {
                  if (q.team === p.team) continue;
                  oppDist = Math.min(oppDist, Math.hypot(q.x - mate.x, q.y - mate.y));
                }
                const score = oppDist + ahead * 0.3;
                if (score > bestScore) {
                  bestScore = score;
                  bestMate = mate;
                }
              }
              if (bestMate && random.next() < dt * 2.5) {
                kickBall(
                  p,
                  bestMate.x + bestMate.vx * 0.15 - p.x,
                  bestMate.y + bestMate.vy * 0.15 - p.y,
                  PLAYER.passPower,
                );
                events |= EVENT_KICK;
              }
            }
          }
          const gx = goalX(p.team);
          const goalDist = Math.hypot(gx - p.x, midY - p.y);
          if (
            goalDist < 300 &&
            Math.abs(p.y - midY) < 180 &&
            state.ball.possessor === idx &&
            p.kickCd <= 0 &&
            random.next() < dt * 1.0
          ) {
            shoot(p, random.range(-0.8, 0.8));
            events |= EVENT_KICK;
          }
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = Math.max(left + PLAYER.radius, Math.min(right - PLAYER.radius, p.x));
      p.y = Math.max(top + PLAYER.radius, Math.min(bottom - PLAYER.radius, p.y));
    }

    // Players are solid: push overlapping players apart, so a defender cannot
    // run straight through the ball carrier to reach the ball.
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2;
        if (dist > 0 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
    for (const p of state.players) {
      p.x = Math.max(left + PLAYER.radius, Math.min(right - PLAYER.radius, p.x));
      p.y = Math.max(top + PLAYER.radius, Math.min(bottom - PLAYER.radius, p.y));
    }

    // The ball rolls, bounces and meets boots.
    const ball = state.ball;
    const drag = Math.exp(-BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    events |= bounceBall();
    for (const p of state.players) {
      events |= touchBall(p, control);
    }

    const scorer = checkGoal();
    if (scorer !== -1) {
      if (scorer === HOME) state.scoreHome += 1;
      else state.scoreAway += 1;
      state.goalTeam = scorer;
      state.phase = PHASE_GOAL;
      state.phaseTimer = GOAL_PAUSE;
      return events | EVENT_GOAL;
    }
    return events;
  }

  return { state, step, reset, pickControlled, TEAM_HOME, TEAM_AWAY };
}
