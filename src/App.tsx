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
    <div role="main" className="flex h-dvh min-h-0 flex-col items-center justify-between overflow-hidden bg-gradient-to-br from-gray-950 via-slate-900 to-indigo-950 p-2 text-white select-none font-sans sm:p-3">
      <header className="w-full max-w-4xl shrink-0 flex flex-wrap items-center justify-between gap-1 bg-black/60 backdrop-blur-md border-b-2 border-red-600/80 px-3 py-1.5 rounded-t-2xl shadow-xl sm:px-4 sm:py-2">
        <div className="flex items-center space-x-2 sm:space-x-3">
          <span className="text-xl sm:text-2xl animate-pulse">🦍</span>
          <div className="min-w-0">
            <h1 className="text-base leading-tight sm:text-xl md:text-2xl font-black tracking-wider bg-gradient-to-r from-red-500 via-yellow-400 to-amber-500 bg-clip-text text-transparent">LA LÉGENDE DU GORILLE</h1>
            <div className="flex items-center space-x-1.5 text-[10px] sm:text-xs text-red-400 font-semibold tracking-wide"><User className="w-3 h-3 text-yellow-400" /><span>Créateur : Geoffroy Streit (Hylst)</span></div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <div className="flex items-center space-x-3 sm:space-x-5">
            <div className="flex flex-col items-end"><span className="text-[9px] sm:text-[10px] uppercase text-gray-400 font-bold">Niveau</span><span className="text-sm sm:text-lg font-mono font-bold text-cyan-400">{level}</span></div>
            <div className="flex flex-col items-end"><span className="text-[9px] sm:text-[10px] uppercase text-gray-400 font-bold">Score</span><span className="text-sm sm:text-lg font-mono font-bold text-yellow-400">{score}</span></div>
            <div className="flex flex-col items-end"><span className="text-[9px] sm:text-[10px] uppercase text-gray-400 font-bold flex items-center gap-0.5"><Trophy className="w-3 h-3 text-amber-500" />Record</span><span className="text-sm sm:text-lg font-mono font-bold text-amber-500">{highScore}</span></div>
            <div className="flex flex-col items-end"><span className="text-[9px] sm:text-[10px] uppercase text-gray-400 font-bold">Vies</span><div className="flex space-x-0.5 mt-0.5">{[...Array(5)].map((_, i) => (<span key={i} className={`text-sm sm:text-base ${i < lives ? 'text-red-500 animate-pulse' : 'text-gray-700 opacity-40'}`}>❤️</span>))}</div></div>
          </div>
          <div className="flex items-center gap-1" data-game-control="true">
            <button
              type="button"
              onClick={() => setIsMusicMuted(!isMusicMuted)}
              aria-label={isMusicMuted ? 'Activer la musique' : 'Couper la musique'}
              title={isMusicMuted ? 'Activer la musique' : 'Couper la musique'}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md ${isMusicMuted ? 'bg-red-500/20 text-red-400 border-red-500/40' : 'bg-green-500/20 text-green-400 border-green-500/40'}`}
            >
              {isMusicMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setIsSfxMuted(!isSfxMuted)}
              aria-label={isSfxMuted ? 'Activer les effets' : 'Couper les effets'}
              title={isSfxMuted ? 'Activer les effets' : 'Couper les effets'}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md text-[10px] font-bold ${isSfxMuted ? 'bg-red-500/20 text-red-400 border-red-500/40' : 'bg-blue-500/20 text-blue-400 border-blue-500/40'}`}
            >
              {isSfxMuted ? <VolumeX className="w-4 h-4" /> : 'SFX'}
            </button>
            {gameState === 'playing' && (
              <button
                type="button"
                onClick={() => setIsPaused(!isPaused)}
                aria-label={isPaused ? 'Reprendre' : 'Mettre en pause'}
                title={isPaused ? 'Reprendre' : 'Mettre en pause'}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-yellow-500/40 bg-yellow-500/20 text-xs font-bold uppercase text-yellow-400 backdrop-blur-md"
              >
                {isPaused ? '▶' : '❚❚'}
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 w-full max-w-4xl flex-1 items-center justify-center py-1">
        <div
          className="relative flex max-w-full flex-col items-center overflow-hidden rounded-2xl border-4 border-red-600 bg-black shadow-[0_0_40px_rgba(220,38,38,0.3)]"
          style={{ width: 'min(100%, calc((100dvh - 15rem) * 4 / 3))' }}
        >
        <canvas ref={canvasRef} width={CW} height={CH} className="block w-full h-auto aspect-[4/3]" />

        {gameState === 'start' && (
          <div className="fixed inset-0 z-40 overflow-y-auto bg-black/85 p-3 backdrop-blur-sm" style={{ touchAction: 'pan-y pinch-zoom' }}>
            <div className="flex min-h-full items-center justify-center">
              <div className="flex w-full max-w-md flex-col items-center rounded-2xl border-2 border-red-600/50 bg-gradient-to-b from-red-950/60 to-black/90 px-4 py-5 text-center shadow-2xl sm:px-6 sm:py-6">
                <span className="mb-2 text-4xl animate-bounce sm:mb-4 sm:text-6xl">🦍</span>
                <h2 className="text-3xl sm:text-5xl font-black text-yellow-400 tracking-wider drop-shadow-[0_4px_8px_rgba(255,150,0,0.6)]">LE GORILLE</h2>
                <h3 className="mt-1 mb-4 text-base sm:mb-6 sm:text-2xl font-extrabold text-red-500 tracking-widest">ÉDITION LÉGENDE : 10 NIVEAUX</h3>

                <div className="mb-4 w-full space-y-2 rounded-2xl border-2 border-red-500/40 bg-red-950/40 p-3 text-left text-sm shadow-2xl backdrop-blur-md sm:mb-6 sm:p-5">
                  <h4 className="mb-2 border-b border-red-500/40 pb-2 text-center font-bold uppercase tracking-wider text-yellow-400">📜 Instructions</h4>
                  <p className="keyboard-only flex items-center gap-2 text-sm"><span className="p-1 bg-red-600 rounded text-white font-mono font-bold text-[10px]">ZQSD/Flèches</span><span>Se déplacer</span></p>
                  <p className="keyboard-only flex items-center gap-2 text-sm"><span className="p-1 bg-blue-600 rounded text-white font-mono font-bold text-[10px]">Z/Flèche Haut</span><span>Grimper aux échelles</span></p>
                  <p className="keyboard-only flex items-center gap-2 text-sm"><span className="p-1 bg-green-700 rounded text-white font-mono font-bold text-[10px]">ESPACE</span><span>Sauter par-dessus les tonneaux</span></p>
                  <p className="touch-only flex items-center gap-2 text-sm"><span className="p-1 bg-slate-700 rounded text-white font-bold text-[10px]">Pavé tactile</span><span>Se déplacer et grimper aux échelles</span></p>
                  <p className="touch-only flex items-center gap-2 text-sm"><span className="p-1 bg-red-600 rounded text-white font-bold text-[10px]">Saut</span><span>Sauter par-dessus les tonneaux</span></p>
                  <p className="flex items-center gap-2 text-sm"><span className="text-xl">🔨</span><span>Marteau = invincibilité temporaire</span></p>
                  <p className="flex items-center gap-2 text-sm font-semibold text-pink-400"><span className="text-xl">👸</span><span>Sauvez la Princesse Pauline !</span></p>
                </div>

                <button onClick={startGame} className="min-h-[44px] rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-amber-600 px-6 py-3 text-lg font-black tracking-widest text-white shadow-[0_0_30px_rgba(239,68,68,0.6)] transition-all hover:from-red-500 hover:to-amber-500 sm:px-8 sm:py-4 sm:text-xl">
                  <span className="flex items-center gap-3"><Play className="w-6 h-6 fill-current animate-pulse" />LANCER LA PARTIE</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {gameState === 'briefing' && (
          <div className="fixed inset-0 z-40 overflow-y-auto bg-black/90 p-3 backdrop-blur-sm" style={{ touchAction: 'pan-y pinch-zoom' }}>
            <div className="flex min-h-full items-center justify-center">
              <div className="flex w-full max-w-md flex-col items-center rounded-2xl border-2 border-emerald-600/40 bg-gradient-to-b from-slate-900/95 to-black/95 px-4 py-5 text-center sm:px-6 sm:py-6">
                <div className="mb-2 text-4xl sm:mb-4 sm:text-6xl">{cycle > 0 ? '🔥' : '🦍'}</div>
                <h2 className="mb-1 text-3xl sm:text-5xl font-black text-yellow-400">NIVEAU {level}</h2>
                {cycle > 0 && <p className="mb-1 text-base sm:text-lg font-bold text-red-400">★ CYCLE {cycle + 1} : DIFFICULTÉ EXTRÊME ★</p>}
                <h3 className="mb-2 text-lg sm:text-2xl font-bold sm:mb-3" style={{ color: theme.edgeColor }}>{theme.name}</h3>
                <p className="mb-4 max-w-md text-center text-sm italic text-gray-300 sm:mb-6 sm:text-base">{theme.subtitle}</p>

                <div className="mb-4 w-full space-y-2 rounded-xl border border-slate-600 bg-slate-900/80 p-3 text-sm sm:mb-6 sm:p-4">
                  <h4 className="mb-2 border-b border-slate-600 pb-1 text-center text-xs font-bold uppercase text-yellow-400">Paramètres de difficulté</h4>
                  <div className="flex justify-between"><span className="text-gray-400">Vitesse tonneaux</span><div className="text-right font-mono text-xs text-yellow-400">{diff.barrelBaseSpeed.toFixed(1)}</div></div>
                  <div className="flex justify-between"><span className="text-gray-400">Flammes</span><div className="text-right font-mono text-xs text-orange-400">{diff.fireballMaxOnScreen}</div></div>
                  <div className="flex justify-between"><span className="text-gray-400">Colère du boss</span><div className="text-right font-mono text-xs text-red-400">{(diff.bossAnger * 100).toFixed(0)}%</div></div>
                  <div className="flex justify-between"><span className="text-gray-400">Bonus de complétion</span><div className="text-right font-mono text-xs text-emerald-400">+{diff.completionBonus}</div></div>
                </div>

                <button onClick={launchLevel} className="min-h-[44px] rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 px-6 py-3 text-lg font-black tracking-widest text-white shadow-[0_0_25px_rgba(34,197,94,0.5)] transition-all hover:from-green-500 hover:to-emerald-500 sm:px-8 sm:py-4 sm:text-xl">
                  <span className="flex items-center gap-3"><Play className="w-6 h-6 fill-current" />C'EST PARTI !</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {gameState === 'won' && (
          <div className="fixed inset-0 z-40 overflow-y-auto bg-black/85 p-3 backdrop-blur-md" style={{ touchAction: 'pan-y pinch-zoom' }}>
            <div className="flex min-h-full items-center justify-center">
              <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border-2 border-emerald-500/40 bg-black/80 px-4 py-5 text-center sm:px-6 sm:py-6">
                <span className="mb-2 text-4xl animate-bounce sm:mb-3 sm:text-6xl">👑</span>
                <h2 className="mb-1 bg-gradient-to-r from-green-400 to-emerald-500 bg-clip-text text-3xl font-black text-transparent sm:text-5xl">VICTOIRE !</h2>
                <p className="mb-3 text-base font-bold text-pink-400 sm:mb-4 sm:text-lg">Princesse Pauline sauvée !</p>

                <div className="mb-4 w-full space-y-2 rounded-2xl border-2 border-emerald-500/50 bg-emerald-950/50 p-3 sm:mb-5 sm:p-4">
                  <div className="flex justify-between text-sm"><span className="text-emerald-300">Bonus complétion</span><span className="font-bold text-yellow-400">+{diff.completionBonus}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-emerald-300">Bonus temps restant</span><span className="font-bold text-yellow-400">+{timeBonus}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-emerald-300">Tonneaux détruits</span><span className="text-white">{barrelsSmashed}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-emerald-300">Sauts esquivés</span><span className="text-white">{jumpsDodged}</span></div>
                  <div className="mt-2 flex justify-between border-t border-emerald-500/40 pt-2 text-base font-bold sm:text-lg"><span className="text-white">Score total</span><span className="text-yellow-400">{score}</span></div>
                </div>

                <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                  <button onClick={nextLevel} className="min-h-[44px] flex items-center gap-2 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 px-4 py-3 text-base font-bold text-white shadow-lg transition-all hover:scale-105 hover:from-green-500 sm:px-6 sm:text-lg">
                    NIVEAU {level + 1}<ArrowRight className="w-5 h-5" />
                  </button>
                  <button onClick={startGame} className="min-h-[44px] flex items-center gap-2 rounded-xl bg-gray-800 px-4 py-3 text-base font-bold text-white shadow-lg transition-all hover:scale-105 hover:bg-gray-700 sm:px-6 sm:text-lg">
                    <RotateCcw className="w-5 h-5" />RECOMMENCER
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {gameState === 'lost' && (
          <div className="fixed inset-0 z-40 overflow-y-auto bg-black/90 p-3 backdrop-blur-md" style={{ touchAction: 'pan-y pinch-zoom' }}>
            <div className="flex min-h-full items-center justify-center">
              <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border-2 border-red-500/40 bg-black/80 px-4 py-5 text-center sm:px-6 sm:py-6">
                <span className="mb-2 text-4xl sm:mb-3 sm:text-6xl">💀</span>
                <h2 className="mb-1 bg-gradient-to-r from-red-500 to-rose-700 bg-clip-text text-3xl font-black text-transparent sm:text-5xl">GAME OVER</h2>
                <p className="mb-3 text-base text-gray-300 sm:mb-5 sm:text-lg">Le gorille a gagné... cette fois !</p>

                <div className="mb-4 w-full space-y-2 rounded-2xl border-2 border-red-500/50 bg-red-950/50 p-3 sm:mb-5 sm:p-4">
                  <div className="flex justify-between text-sm"><span className="text-red-300">Niveau atteint</span><span className="font-bold text-white">{level}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-red-300">Tonneaux détruits</span><span className="text-white">{barrelsSmashed}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-red-300">Sauts esquivés</span><span className="text-white">{jumpsDodged}</span></div>
                  <div className="mt-2 flex justify-between border-t border-red-500/40 pt-2 text-base font-bold sm:text-lg"><span className="text-white">Score final</span><span className="text-yellow-400">{score}</span></div>
                </div>

                <button onClick={startGame} className="min-h-[44px] flex items-center gap-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-6 py-3 text-lg font-black text-white shadow-[0_0_30px_rgba(239,68,68,0.5)] transition-all hover:scale-105 hover:from-red-500 sm:px-8 sm:py-4 sm:text-xl">
                  <RotateCcw className="w-6 h-6" />RÉESSAYER
                </button>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      <div className="w-full max-w-4xl shrink-0 mt-1.5 sm:mt-3 bg-slate-900/80 border border-slate-700 rounded-2xl p-2 sm:p-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shadow-xl">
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

      <footer className="mt-1 shrink-0 text-center text-slate-500 text-[9px] sm:mt-2 sm:text-[10px] tracking-wider">© 2026 La Légende du Gorille. Créé par Geoffroy Streit (Hylst), avec l'aide d'une IA. Graphismes générés par IA.</footer>
    </div>
  );
};

export default App;
