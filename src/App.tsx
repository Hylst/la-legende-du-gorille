import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { Volume2, VolumeX, Play, RotateCcw, Trophy, User, ArrowLeft, ArrowRight, ArrowUp, ArrowDown } from 'lucide-react';
import {
  Player,
  Barrel,
  Hammer,
  Princess,
  BossGorille,
  ScorePopup,
  Particle,
  Fireball,
  DifficultyConfig,
} from './types';
import { GameRenderer } from './utils/renderer';
import { getStageLayout, getThemeForLevel, getDifficultyForLevel } from './data/levels';
import { audioEngine } from './utils/audio';

const CW = 800;
const CH = 600;
const PS = 32;
const BS = 28;
const HS = 36;

type GamePhase = 'start' | 'briefing' | 'playing' | 'won' | 'lost';

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GamePhase>('start');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState<number>(() => parseInt(localStorage.getItem('gorille_high_score') || '0', 10));
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [timeBonus, setTimeBonus] = useState(5000);
  const [barrelsSmashed, setBarrelsSmashed] = useState(0);
  const [jumpsDodged, setJumpsDodged] = useState(0);
  const [maxLevelReached, setMaxLevelReached] = useState<number>(() => parseInt(localStorage.getItem('gorille_max_level') || '1', 10));

  const gameRef = useRef({
    player: null as Player | null,
    barrels: [] as Barrel[],
    fireballs: [] as Fireball[],
    platforms: [] as { x: number; y: number; width: number; height: number; slope: number }[],
    ladders: [] as { x: number; y: number; width: number; height: number }[],
    hammers: [] as Hammer[],
    princess: null as Princess | null,
    boss: null as BossGorille | null,
    particles: [] as Particle[],
    scorePopups: [] as ScorePopup[],
    keys: {} as Record<string, boolean>,
    barrelSpawnTimer: 0,
    fireballSpawnTimer: 0,
    time: 0,
    animationId: 0,
    difficulty: null as DifficultyConfig | null,
    timeBonusRef: 5000,
    timeBonusDecayTimer: 0,
  });

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('gorille_high_score', score.toString());
    }
  }, [score, highScore]);

  useEffect(() => {
    if (level > maxLevelReached) {
      setMaxLevelReached(level);
      localStorage.setItem('gorille_max_level', level.toString());
    }
  }, [level, maxLevelReached]);

  useEffect(() => { audioEngine.setMusicMuted(isMusicMuted); }, [isMusicMuted]);
  useEffect(() => { audioEngine.setSfxMuted(isSfxMuted); }, [isSfxMuted]);

  const addPopup = (x: number, y: number, text: string, color = '#ffd700') => {
    gameRef.current.scorePopups.push({ x, y, text, color, alpha: 1, vy: -2 });
  };

  const boom = (x: number, y: number, color = '#ffae00', count = 25) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 / count) * i + (Math.random() - 0.5) * 0.5;
      const s = Math.random() * 6 + 2;
      gameRef.current.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1,
        color, size: Math.random() * 4 + 2, alpha: 1,
        life: 0, maxLife: Math.random() * 30 + 20
      });
    }
  };

  const initLevel = useCallback((lvl: number) => {
    const layout = getStageLayout(lvl);
    const diff = getDifficultyForLevel(lvl);
    const theme = getThemeForLevel(lvl);

    const player: Player = {
      x: layout.playerStart.x, y: layout.playerStart.y,
      vx: 0, vy: 0, width: PS, height: PS,
      onLadder: false, climbing: false, hasHammer: false, hammerTimer: 0,
      facingRight: true, isJumping: false,
      walkFrame: 0, distanceWalked: 0, climbFrame: 0, distanceClimbed: 0,
      invincibleTimer: 90,
    };

    const princess: Princess = { ...layout.princessPos, width: 32, height: 45, waveTimer: 0 };
    const boss: BossGorille = { ...layout.bossPos, width: 90, height: 90, state: 'idle', animTimer: 0, anger: diff.bossAnger };

    const hammers: Hammer[] = [{ ...layout.hammerPos, width: HS, height: HS, collected: false }];
    if (layout.hammerPos2) {
      hammers.push({ ...layout.hammerPos2, width: HS, height: HS, collected: false });
    }

    gameRef.current = {
      player, barrels: [], fireballs: [],
      platforms: [...layout.platforms],
      ladders: [...layout.ladders],
      hammers, princess, boss,
      particles: [], scorePopups: [],
      keys: gameRef.current.keys || {},
      barrelSpawnTimer: 0, fireballSpawnTimer: 0,
      time: 0, animationId: 0,
      difficulty: diff,
      timeBonusRef: diff.timeBonus,
      timeBonusDecayTimer: 0,
    };

    setTimeBonus(diff.timeBonus);
    audioEngine.startBgm(theme.bgmTempo, (diff.barrelBaseSpeed - 2.4) / 3);
  }, []);

  const spawnBarrel = useCallback(() => {
    const g = gameRef.current;
    if (!g.boss || !g.difficulty || g.barrels.length >= g.difficulty.barrelMaxOnScreen) return;

    g.boss.state = 'throw';
    g.boss.animTimer = 30;
    audioEngine.playBarrelSpawn();

    const d = g.difficulty;
    const r = Math.random();
    let type: 'normal' | 'blue' | 'golden' | 'fire' | 'steel' = 'normal';
    let bounce = 0;
    let hp = 1;

    if (r < d.steelBarrelChance) { type = 'steel'; hp = 2; }
    else if (r < d.steelBarrelChance + d.fireBarrelChance) { type = 'fire'; }
    else if (r < d.steelBarrelChance + d.fireBarrelChance + d.blueBarrelChance) { type = 'blue'; bounce = -5; }
    else if (r > 1 - d.goldenBarrelChance) { type = 'golden'; }

    const barrel: Barrel = {
      x: g.boss.x + g.boss.width / 2 + 40,
      y: g.boss.y + 20,
      vx: d.barrelBaseSpeed + (Math.random() - 0.5) * 0.6,
      vy: 0, width: BS, height: BS, rolling: true,
      type, rotation: 0, bounceHeight: bounce, hp,
    };
    g.barrels.push(barrel);
  }, []);

  const spawnFireball = useCallback(() => {
    const g = gameRef.current;
    if (!g.difficulty || g.fireballs.length >= g.difficulty.fireballMaxOnScreen) return;

    const fb: Fireball = {
      x: 40, y: g.platforms[0].y - 28,
      vx: g.difficulty.fireballSpeed + Math.random() * 0.5,
      vy: 0, width: 26, height: 28,
      facingRight: true, animFrame: 0,
      speed: g.difficulty.fireballSpeed,
      canClimbLadders: g.difficulty.fireballCanClimb,
    };
    g.fireballs.push(fb);
  }, []);

  const hitTest = (a: any, b: any) => {
    const buf = 4;
    return a.x + buf < b.x + b.width && a.x + a.width - buf > b.x && a.y + buf < b.y + b.height && a.y + a.height - buf > b.y;
  };

  const findLadder = (p: Player) => {
    const g = gameRef.current;
    const cx = p.x + p.width / 2;
    for (const l of g.ladders) {
      if (cx > l.x - 10 && cx < l.x + l.width + 10 && p.y + p.height > l.y && p.y < l.y + l.height) return l;
    }
    return null;
  };

  const findPlatform = (e: any) => {
    const g = gameRef.current;
    const cx = e.x + e.width / 2;
    for (const pl of g.platforms) {
      if (cx >= pl.x && cx <= pl.x + pl.width) {
        const py = pl.y + Math.sin((cx - pl.x) / 100) * pl.slope * 20;
        if (e.y + e.height >= py && e.y + e.height <= py + 18 && e.vy >= 0) {
          return { platform: pl, exactY: py };
        }
      }
    }
    return null;
  };

  const handleDeath = useCallback(() => {
    const g = gameRef.current;
    if (!g.player || g.player.invincibleTimer > 0) return;
    audioEngine.playHit();
    boom(g.player.x + PS / 2, g.player.y + PS / 2, '#ff0000', 40);

    setLives(prev => {
      const nl = prev - 1;
      if (nl <= 0) {
        setGameState('lost');
        audioEngine.playGameOver();
      } else {
        const layout = getStageLayout(level);
        if (g.player) {
          g.player.x = layout.playerStart.x;
          g.player.y = layout.playerStart.y;
          g.player.vx = 0; g.player.vy = 0;
          g.player.hasHammer = false;
          g.player.invincibleTimer = 120;
        }
      }
      return nl;
    });
  }, [level]);

  const update = useCallback(() => {
    const g = gameRef.current;
    if (!g.player || gameState !== 'playing' || isPaused || !g.difficulty) return;

    g.time++;
    const p = g.player;
    const k = g.keys;
    const d = g.difficulty;
    const danger = (d.barrelBaseSpeed - 2.4) / 3;

    if (p.invincibleTimer > 0) p.invincibleTimer--;

    g.timeBonusDecayTimer++;
    if (g.timeBonusDecayTimer >= 6) {
      g.timeBonusDecayTimer = 0;
      g.timeBonusRef = Math.max(0, g.timeBonusRef - 10);
      setTimeBonus(g.timeBonusRef);
    }

    // Boss Gorille
    if (g.boss) {
      if (g.boss.animTimer > 0) {
        g.boss.animTimer--;
        if (g.boss.animTimer <= 0) g.boss.state = 'idle';
      } else if (Math.random() < d.bossAnger) {
        g.boss.state = Math.random() < 0.5 ? 'chest' : 'angry';
        g.boss.animTimer = 45;
        audioEngine.playSmash();
      }
    }

    if (p.hasHammer) {
      p.hammerTimer--;
      if (p.hammerTimer <= 0) p.hasHammer = false;
    }

    const speed = 5.2;
    if (k['ArrowLeft'] || k['a'] || k['A'] || k['q'] || k['Q']) {
      p.vx = -speed; p.facingRight = false;
      p.distanceWalked += Math.abs(speed);
      p.walkFrame = Math.floor(p.distanceWalked / 12);
    } else if (k['ArrowRight'] || k['d'] || k['D']) {
      p.vx = speed; p.facingRight = true;
      p.distanceWalked += Math.abs(speed);
      p.walkFrame = Math.floor(p.distanceWalked / 12);
    } else { p.vx = 0; p.walkFrame = 0; }

    const ladder = findLadder(p);
    p.onLadder = ladder !== null;

    if (p.onLadder) {
      const lc = ladder!.x + ladder!.width / 2;
      if (k['ArrowUp'] || k['w'] || k['W'] || k['z'] || k['Z']) {
        p.vy = -3.5; p.climbing = true;
        p.distanceClimbed += 3.5; p.climbFrame = Math.floor(p.distanceClimbed / 10);
        if (Math.abs(p.x + p.width / 2 - lc) < 15) p.x += (lc - (p.x + p.width / 2)) * 0.2;
      } else if (k['ArrowDown'] || k['s'] || k['S']) {
        p.vy = 3.5; p.climbing = true;
        p.distanceClimbed += 3.5; p.climbFrame = Math.floor(p.distanceClimbed / 10);
      } else {
        if (p.climbing) p.vy = 0; else p.vy += 0.6;
      }
    } else {
      p.climbing = false;
      p.vy += 0.6;
      const jumpKey = k[' '] || k['ArrowUp'] || k['w'] || k['W'] || k['z'] || k['Z'];
      if (jumpKey && !p.isJumping) {
        p.vy = -11.5; p.isJumping = true;
        audioEngine.playJump();
        boom(p.x + p.width / 2, p.y + p.height, '#ffffff', 10);
      }
    }

    p.x += p.vx; p.y += p.vy;
    const pc = findPlatform(p);
    if (pc && !p.climbing) { p.y = pc.exactY - p.height; p.vy = 0; p.isJumping = false; }

    if (p.x < 0) p.x = 0;
    if (p.x + p.width > CW) p.x = CW - p.width;
    if (p.y > CH + 50) handleDeath();

    for (const h of g.hammers) {
      if (!h.collected && hitTest(p, h)) {
        h.collected = true;
        p.hasHammer = true;
        p.hammerTimer = d.hammerDuration;
        setScore(s => s + 500);
        addPopup(p.x, p.y, '+500', '#ffd700');
        audioEngine.playCollectHammer();
        boom(h.x, h.y, '#ffd700', 40);
      }
    }

    if (g.princess && hitTest(p, g.princess)) {
      const tb = g.timeBonusRef;
      const comp = d.completionBonus;
      setScore(s => s + comp + tb);
      setGameState('won');
      audioEngine.playRescue();
      confetti({ particleCount: 200, spread: 100, origin: { y: 0.6 }, colors: ['#ff1493', '#ffd700', '#00d2ff', '#a8ff78'] });
    }

    g.barrelSpawnTimer++;
    if (g.barrelSpawnTimer >= d.barrelSpawnInterval) {
      spawnBarrel();
      g.barrelSpawnTimer = 0;
    }

    if (d.fireballSpawnInterval > 0) {
      g.fireballSpawnTimer++;
      if (g.fireballSpawnTimer >= d.fireballSpawnInterval) {
        spawnFireball();
        g.fireballSpawnTimer = 0;
      }
    }

    for (let i = g.barrels.length - 1; i >= 0; i--) {
      const b = g.barrels[i];
      b.vy += 0.4; b.x += b.vx; b.y += b.vy;
      b.rotation += b.vx * 0.08;

      const bc = findPlatform(b);
      if (bc) {
        b.y = bc.exactY - b.height;
        if (b.bounceHeight < 0 && Math.abs(b.vy) > 2) b.vy = b.bounceHeight;
        else b.vy = 0;
        b.vx += bc.platform.slope * 0.7;
        if (b.x <= bc.platform.x || b.x + b.width >= bc.platform.x + bc.platform.width) b.vx = -b.vx;
      }

      if (hitTest(p, b) && p.invincibleTimer <= 0) {
        if (p.hasHammer) {
          b.hp--;
          if (b.hp <= 0) {
            const bonus = b.type === 'golden' ? 300 : b.type === 'steel' ? 200 : b.type === 'fire' ? 150 : 100;
            setScore(s => s + bonus);
            setBarrelsSmashed(n => n + 1);
            addPopup(b.x, b.y, `+${bonus}`, b.type === 'golden' ? '#ffff00' : '#ffae00');
            audioEngine.playSmash();
            boom(b.x + b.width / 2, b.y + b.height / 2, '#8b4513', 30);
            g.barrels.splice(i, 1);
          } else {
            addPopup(b.x, b.y - 10, 'CLING!', '#cccccc');
            audioEngine.playSmash();
          }
        } else {
          if (p.isJumping && p.vy > 0 && p.y + p.height < b.y + 15) {
            setScore(s => s + 100);
            setJumpsDodged(n => n + 1);
            addPopup(b.x, b.y - 20, '+100', '#00ffff');
            audioEngine.playScore();
          } else {
            handleDeath();
            g.barrels.splice(i, 1);
          }
        }
        continue;
      }

      if (b.y > CH || b.x < -60 || b.x > CW + 60) {
        g.barrels.splice(i, 1);
        setScore(s => s + 50);
      }
    }

    for (let i = g.fireballs.length - 1; i >= 0; i--) {
      const fb = g.fireballs[i];
      fb.vy += 0.4; fb.x += fb.vx; fb.y += fb.vy;

      const fbc = findPlatform(fb);
      if (fbc) {
        fb.y = fbc.exactY - fb.height; fb.vy = 0;
        if (fb.x <= fbc.platform.x || fb.x + fb.width >= fbc.platform.x + fbc.platform.width) {
          fb.vx = -fb.vx; fb.facingRight = fb.vx > 0;
        }
      }

      if (fb.canClimbLadders && Math.random() < 0.02) {
        const fLadder = findLadder({ ...fb, onLadder: false, climbing: false, hasHammer: false, hammerTimer: 0, facingRight: true, isJumping: false, walkFrame: 0, distanceWalked: 0, climbFrame: 0, distanceClimbed: 0, invincibleTimer: 0 } as Player);
        if (fLadder && p.y < fb.y) {
          fb.vy = -3; fb.x = fLadder.x + fLadder.width / 2 - fb.width / 2;
        }
      }

      if (hitTest(p, fb) && p.invincibleTimer <= 0) {
        if (p.hasHammer) {
          setScore(s => s + 200);
          setBarrelsSmashed(n => n + 1);
          addPopup(fb.x, fb.y, '+200', '#ff3300');
          audioEngine.playSmash();
          boom(fb.x, fb.y, '#ff3300', 35);
          g.fireballs.splice(i, 1);
        } else {
          handleDeath();
          g.fireballs.splice(i, 1);
        }
      }
    }

    for (let i = g.particles.length - 1; i >= 0; i--) {
      const pt = g.particles[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.life++;
      pt.alpha = 1 - pt.life / pt.maxLife;
      if (pt.life >= pt.maxLife) g.particles.splice(i, 1);
    }
    for (let i = g.scorePopups.length - 1; i >= 0; i--) {
      const sp = g.scorePopups[i];
      sp.y += sp.vy; sp.alpha -= 0.02;
      if (sp.alpha <= 0) g.scorePopups.splice(i, 1);
    }
  }, [gameState, isPaused, spawnBarrel, spawnFireball, handleDeath, level]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const g = gameRef.current;
    const theme = getThemeForLevel(level);
    const danger = g.difficulty ? (g.difficulty.barrelBaseSpeed - 2.4) / 3 : 0;

    GameRenderer.drawBackground(ctx, CW, CH, theme, level, g.time, danger);
    GameRenderer.drawPlatforms(ctx, g.platforms, theme);
    GameRenderer.drawLadders(ctx, g.ladders, theme);

    const groundPlat = g.platforms[0];
    if (groundPlat) GameRenderer.drawOilDrum(ctx, 20, groundPlat.y - 44, g.time);

    for (const h of g.hammers) GameRenderer.drawHammerPowerup(ctx, h, g.time);
    if (g.boss) GameRenderer.drawBossGorille(ctx, g.boss, g.time);
    if (g.princess) GameRenderer.drawPrincess(ctx, g.princess, g.time);
    GameRenderer.drawBarrels(ctx, g.barrels);
    GameRenderer.drawFireballs(ctx, g.fireballs, g.time);
    if (g.player) GameRenderer.drawPlayer(ctx, g.player, g.time);
    GameRenderer.drawParticles(ctx, g.particles);
    GameRenderer.drawScorePopups(ctx, g.scorePopups);

    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 8;
    ctx.font = 'bold 14px "Press Start 2P", "Courier New", monospace';
    ctx.fillText(`NIV.${level}  ${theme.name.toUpperCase()}`, 16, 25);

    const tbMax = g.difficulty?.timeBonus || 5000;
    const tbPct = g.timeBonusRef / tbMax;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(16, 34, 200, 12);
    const tbColor = tbPct > 0.5 ? '#00ff88' : tbPct > 0.2 ? '#ffcc00' : '#ff3300';
    ctx.fillStyle = tbColor;
    ctx.fillRect(16, 34, 200 * tbPct, 12);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(16, 34, 200, 12);
    ctx.font = 'bold 9px "Press Start 2P", "Courier New", monospace';
    ctx.fillStyle = '#fff';
    ctx.fillText(`BONUS: ${g.timeBonusRef}`, 22, 44);

    if (g.player?.hasHammer && g.difficulty) {
      const hPct = g.player.hammerTimer / g.difficulty.hammerDuration;
      ctx.fillStyle = '#ff3300';
      ctx.fillRect(520, 12, 260 * hPct, 16);
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2;
      ctx.strokeRect(520, 12, 260, 16);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px "Press Start 2P", "Courier New", monospace';
      ctx.fillText('🔨 MARTEAU ACTIF', 550, 24);
    }

    ctx.restore();
  }, [level]);

  const gameLoop = useCallback(() => {
    update(); draw();
    gameRef.current.animationId = requestAnimationFrame(gameLoop);
  }, [update, draw]);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      gameRef.current.keys[e.key] = true;
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => { gameRef.current.keys[e.key] = false; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  useEffect(() => {
    if (gameState === 'playing' && !isPaused) {
      const theme = getThemeForLevel(level);
      const danger = gameRef.current.difficulty ? (gameRef.current.difficulty.barrelBaseSpeed - 2.4) / 3 : 0;
      audioEngine.startBgm(theme.bgmTempo, danger);
      gameRef.current.animationId = requestAnimationFrame(gameLoop);
    } else {
      audioEngine.stopBgm();
    }
    return () => { if (gameRef.current.animationId) cancelAnimationFrame(gameRef.current.animationId); };
  }, [gameState, isPaused, gameLoop, level]);

  const startGame = () => {
    setScore(0); setLives(3); setLevel(1); setBarrelsSmashed(0); setJumpsDodged(0);
    initLevel(1);
    setGameState('briefing');
  };

  const launchLevel = () => {
    initLevel(level);
    setGameState('playing');
    setIsPaused(false);
  };

  const nextLevel = () => {
    const nl = level + 1;
    setLevel(nl);
    initLevel(nl);
    setGameState('briefing');
  };

  const ts = (key: string) => { gameRef.current.keys[key] = true; };
  const te = (key: string) => { gameRef.current.keys[key] = false; };

  const theme = getThemeForLevel(level);
  const diff = getDifficultyForLevel(level);
  const cycle = Math.floor((level - 1) / 10);

  return (
    <div role="main" className="min-h-screen bg-gradient-to-br from-gray-950 via-slate-900 to-indigo-950 text-white flex flex-col items-center justify-between p-3 select-none font-sans">
      <header className="w-full max-w-4xl flex flex-wrap items-center justify-between bg-black/60 backdrop-blur-md border-b-2 border-red-600/80 px-4 py-2 rounded-t-2xl shadow-xl mb-1">
        <div className="flex items-center space-x-3">
          <span className="text-2xl animate-pulse">🦍</span>
          <div>
            <h1 className="text-xl md:text-2xl font-black tracking-wider bg-gradient-to-r from-red-500 via-yellow-400 to-amber-500 bg-clip-text text-transparent">LA LÉGENDE DU GORILLE</h1>
            <div className="flex items-center space-x-2 text-xs text-red-400 font-semibold tracking-wide"><User className="w-3 h-3 text-yellow-400" /><span>Créateur : Geoffroy Streit (Hylst)</span></div>
          </div>
        </div>
        <div className="flex items-center space-x-5 mt-1 sm:mt-0">
          <div className="flex flex-col items-end"><span className="text-[10px] uppercase text-gray-400 font-bold">Niveau</span><span className="text-lg font-mono font-bold text-cyan-400">{level}</span></div>
          <div className="flex flex-col items-end"><span className="text-[10px] uppercase text-gray-400 font-bold">Score</span><span className="text-lg font-mono font-bold text-yellow-400">{score}</span></div>
          <div className="flex flex-col items-end"><span className="text-[10px] uppercase text-gray-400 font-bold flex items-center gap-0.5"><Trophy className="w-3 h-3 text-amber-500" />Record</span><span className="text-lg font-mono font-bold text-amber-500">{highScore}</span></div>
          <div className="flex flex-col items-end"><span className="text-[10px] uppercase text-gray-400 font-bold">Vies</span><div className="flex space-x-0.5 mt-0.5">{[...Array(5)].map((_, i) => (<span key={i} className={`text-base ${i < lives ? 'text-red-500 animate-pulse' : 'text-gray-700 opacity-40'}`}>❤️</span>))}</div></div>
        </div>
      </header>

      <div className="relative w-full max-w-4xl flex flex-col items-center border-4 border-red-600 rounded-2xl shadow-[0_0_40px_rgba(220,38,38,0.3)] bg-black overflow-hidden">
        <canvas ref={canvasRef} width={CW} height={CH} className="w-full h-auto aspect-[4/3]" />

        <div className="absolute top-3 right-3 flex items-center space-x-1.5">
          <button onClick={() => setIsMusicMuted(!isMusicMuted)} className={`px-2 py-1 rounded-full backdrop-blur-md border flex items-center gap-1 text-[10px] font-bold ${isMusicMuted ? 'bg-red-500/20 text-red-400 border-red-500/40' : 'bg-green-500/20 text-green-400 border-green-500/40'}`}>
            {isMusicMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}<span>Musique</span>
          </button>
          <button onClick={() => setIsSfxMuted(!isSfxMuted)} className={`px-2 py-1 rounded-full backdrop-blur-md border flex items-center gap-1 text-[10px] font-bold ${isSfxMuted ? 'bg-red-500/20 text-red-400 border-red-500/40' : 'bg-blue-500/20 text-blue-400 border-blue-500/40'}`}>
            {isSfxMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}<span>SFX</span>
          </button>
          {gameState === 'playing' && <button onClick={() => setIsPaused(!isPaused)} className="px-2 py-1 bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 rounded-full font-bold text-[10px] uppercase backdrop-blur-md">{isPaused ? '▶ Reprendre' : '❚❚ Pause'}</button>}
        </div>

        {gameState === 'start' && (
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/90 to-black/80 flex flex-col items-center justify-center p-6 backdrop-blur-sm">
            <span className="text-6xl mb-4 animate-bounce">🦍</span>
            <h2 className="text-4xl sm:text-5xl font-black text-yellow-400 tracking-wider drop-shadow-[0_4px_8px_rgba(255,150,0,0.6)]">LE GORILLE</h2>
            <h3 className="text-xl sm:text-2xl font-extrabold text-red-500 tracking-widest mt-1 mb-6">ÉDITION LÉGENDE : 10 NIVEAUX</h3>

            <div className="max-w-md bg-red-950/40 border-2 border-red-500/40 rounded-2xl p-5 mb-6 text-left space-y-2 shadow-2xl backdrop-blur-md">
              <h4 className="text-yellow-400 font-bold uppercase tracking-wider text-center border-b border-red-500/40 pb-2 mb-3">📜 Instructions</h4>
              <p className="flex items-center gap-2 text-sm"><span className="p-1 bg-red-600 rounded text-white font-mono font-bold text-[10px]">ZQSD/Flèches</span><span>Se déplacer</span></p>
              <p className="flex items-center gap-2 text-sm"><span className="p-1 bg-blue-600 rounded text-white font-mono font-bold text-[10px]">Z/Flèche Haut</span><span>Grimper aux échelles</span></p>
              <p className="flex items-center gap-2 text-sm"><span className="p-1 bg-green-700 rounded text-white font-mono font-bold text-[10px]">ESPACE</span><span>Sauter par-dessus les tonneaux</span></p>
              <p className="flex items-center gap-2 text-sm"><span className="text-xl">🔨</span><span>Marteau = invincibilité temporaire</span></p>
              <p className="flex items-center gap-2 text-sm font-semibold text-pink-400"><span className="text-xl">👸</span><span>Sauvez la Princesse Pauline !</span></p>
            </div>

            <button onClick={startGame} className="px-8 py-4 bg-gradient-to-r from-red-600 via-red-500 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-black text-xl tracking-widest rounded-xl shadow-[0_0_30px_rgba(239,68,68,0.6)] transform hover:-translate-y-1 transition-all">
              <span className="flex items-center gap-3"><Play className="w-6 h-6 fill-current animate-pulse" />LANCER LA PARTIE</span>
            </button>
          </div>
        )}

        {gameState === 'briefing' && (
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/95 to-black/85 flex flex-col items-center justify-center p-8 backdrop-blur-sm">
            <div className="text-6xl mb-4">{cycle > 0 ? '🔥' : '🦍'}</div>
            <h2 className="text-3xl sm:text-5xl font-black text-yellow-400 mb-1">NIVEAU {level}</h2>
            {cycle > 0 && <p className="text-lg font-bold text-red-400 mb-1">★ CYCLE {cycle + 1} : DIFFICULTÉ EXTRÊME ★</p>}
            <h3 className="text-xl sm:text-2xl font-bold mb-3" style={{ color: theme.edgeColor }}>{theme.name}</h3>
            <p className="text-base text-gray-300 mb-6 max-w-md text-center italic">{theme.subtitle}</p>

            <div className="bg-slate-900/80 border border-slate-600 rounded-xl p-4 mb-6 max-w-sm w-full space-y-2 text-sm">
              <h4 className="font-bold text-yellow-400 uppercase text-center text-xs border-b border-slate-600 pb-1 mb-2">Paramètres de difficulté</h4>
              <div className="flex justify-between"><span className="text-gray-400">Vitesse tonneaux</span><div className="text-right font-mono text-xs text-yellow-400">{diff.barrelBaseSpeed.toFixed(1)}</div></div>
              <div className="flex justify-between"><span className="text-gray-400">Flammes</span><div className="text-right font-mono text-xs text-orange-400">{diff.fireballMaxOnScreen}</div></div>
              <div className="flex justify-between"><span className="text-gray-400">Colère du boss</span><div className="text-right font-mono text-xs text-red-400">{(diff.bossAnger * 100).toFixed(0)}%</div></div>
              <div className="flex justify-between"><span className="text-gray-400">Bonus de complétion</span><div className="text-right font-mono text-xs text-emerald-400">+{diff.completionBonus}</div></div>
            </div>

            <button onClick={launchLevel} className="px-8 py-4 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white font-black text-xl tracking-widest rounded-xl shadow-[0_0_25px_rgba(34,197,94,0.5)] transform hover:-translate-y-1 transition-all">
              <span className="flex items-center gap-3"><Play className="w-6 h-6 fill-current" />C'EST PARTI !</span>
            </button>
          </div>
        )}

        {gameState === 'won' && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-6 backdrop-blur-md">
            <span className="text-6xl mb-3 animate-bounce">👑</span>
            <h2 className="text-4xl sm:text-5xl font-black bg-gradient-to-r from-green-400 to-emerald-500 bg-clip-text text-transparent mb-1">VICTOIRE !</h2>
            <p className="text-lg font-bold text-pink-400 mb-4">Princesse Pauline sauvée !</p>

            <div className="bg-emerald-950/50 border-2 border-emerald-500/50 rounded-2xl p-4 mb-5 min-w-[300px] space-y-2">
              <div className="flex justify-between text-sm"><span className="text-emerald-300">Bonus complétion</span><span className="text-yellow-400 font-bold">+{diff.completionBonus}</span></div>
              <div className="flex justify-between text-sm"><span className="text-emerald-300">Bonus temps restant</span><span className="text-yellow-400 font-bold">+{timeBonus}</span></div>
              <div className="flex justify-between text-sm"><span className="text-emerald-300">Tonneaux détruits</span><span className="text-white">{barrelsSmashed}</span></div>
              <div className="flex justify-between text-sm"><span className="text-emerald-300">Sauts esquivés</span><span className="text-white">{jumpsDodged}</span></div>
              <div className="border-t border-emerald-500/40 pt-2 mt-2 flex justify-between font-bold text-lg"><span className="text-white">Score total</span><span className="text-yellow-400">{score}</span></div>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <button onClick={nextLevel} className="px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 text-white font-bold text-lg rounded-xl shadow-lg hover:scale-105 transition-all flex items-center gap-2">
                NIVEAU {level + 1}<ArrowRight className="w-5 h-5" />
              </button>
              <button onClick={startGame} className="px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white font-bold text-lg rounded-xl shadow-lg hover:scale-105 transition-all flex items-center gap-2">
                <RotateCcw className="w-5 h-5" />RECOMMENCER
              </button>
            </div>
          </div>
        )}

        {gameState === 'lost' && (
          <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center p-6 backdrop-blur-md">
            <span className="text-6xl mb-3">💀</span>
            <h2 className="text-4xl sm:text-5xl font-black bg-gradient-to-r from-red-500 to-rose-700 bg-clip-text text-transparent mb-1">GAME OVER</h2>
            <p className="text-lg text-gray-300 mb-5">Le gorille a gagné... cette fois !</p>

            <div className="bg-red-950/50 border-2 border-red-500/50 rounded-2xl p-4 mb-5 min-w-[280px] space-y-2">
              <div className="flex justify-between text-sm"><span className="text-red-300">Niveau atteint</span><span className="text-white font-bold">{level}</span></div>
              <div className="flex justify-between text-sm"><span className="text-red-300">Tonneaux détruits</span><span className="text-white">{barrelsSmashed}</span></div>
              <div className="flex justify-between text-sm"><span className="text-red-300">Sauts esquivés</span><span className="text-white">{jumpsDodged}</span></div>
              <div className="border-t border-red-500/40 pt-2 mt-2 flex justify-between font-bold text-lg"><span className="text-white">Score final</span><span className="text-yellow-400">{score}</span></div>
            </div>

            <button onClick={startGame} className="px-8 py-4 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 text-white font-black text-xl rounded-xl shadow-[0_0_30px_rgba(239,68,68,0.5)] hover:scale-105 transition-all flex items-center gap-3">
              <RotateCcw className="w-6 h-6" />RÉESSAYER
            </button>
          </div>
        )}
      </div>

      <div className="w-full max-w-4xl mt-3 bg-slate-900/80 border border-slate-700 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center justify-center space-x-2 mx-auto sm:mx-0">
          <button aria-label="Aller à gauche" onTouchStart={() => ts('ArrowLeft')} onTouchEnd={() => te('ArrowLeft')} onMouseDown={() => ts('ArrowLeft')} onMouseUp={() => te('ArrowLeft')} className="w-12 h-12 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border-2 border-slate-600 rounded-xl flex items-center justify-center shadow-md active:scale-95"><ArrowLeft className="w-7 h-7" /></button>
          <div className="flex flex-col space-y-1.5">
            <button aria-label="Monter" onTouchStart={() => ts('ArrowUp')} onTouchEnd={() => te('ArrowUp')} onMouseDown={() => ts('ArrowUp')} onMouseUp={() => te('ArrowUp')} className="w-12 h-12 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border-2 border-slate-600 rounded-xl flex items-center justify-center shadow-md active:scale-95"><ArrowUp className="w-7 h-7" /></button>
            <button aria-label="Descendre" onTouchStart={() => ts('ArrowDown')} onTouchEnd={() => te('ArrowDown')} onMouseDown={() => ts('ArrowDown')} onMouseUp={() => te('ArrowDown')} className="w-12 h-12 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border-2 border-slate-600 rounded-xl flex items-center justify-center shadow-md active:scale-95"><ArrowDown className="w-7 h-7" /></button>
          </div>
          <button aria-label="Aller à droite" onTouchStart={() => ts('ArrowRight')} onTouchEnd={() => te('ArrowRight')} onMouseDown={() => ts('ArrowRight')} onMouseUp={() => te('ArrowRight')} className="w-12 h-12 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border-2 border-slate-600 rounded-xl flex items-center justify-center shadow-md active:scale-95"><ArrowRight className="w-7 h-7" /></button>
        </div>
        <div className="flex items-center justify-center mx-auto sm:mx-0">
          <button onTouchStart={() => ts(' ')} onTouchEnd={() => te(' ')} onMouseDown={() => ts(' ')} onMouseUp={() => te(' ')} className="w-16 h-16 bg-gradient-to-br from-red-600 to-rose-700 active:from-rose-700 active:to-red-800 border-4 border-red-400 rounded-full flex flex-col items-center justify-center font-black shadow-[0_0_20px_rgba(239,68,68,0.5)] active:scale-90">
            <span className="text-lg">💥</span><span className="text-[9px] uppercase">Saut</span>
          </button>
        </div>
      </div>

      <footer className="mt-2 text-center text-slate-500 text-[10px] tracking-wider">© 2026 La Légende du Gorille. Créé par Geoffroy Streit (Hylst), avec l'aide d'une IA.</footer>
    </div>
  );
};

export default App;
