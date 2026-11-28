import {
  Platform,
  Ladder,
  Player,
  Barrel,
  Hammer,
  Princess,
  BossGorille,
  ScorePopup,
  Particle,
  LevelTheme,
  Fireball,
} from '../types';

export class GameRenderer {
  public static drawBackground(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: LevelTheme,
    level: number,
    time: number,
    dangerLevel: number = 0
  ) {
    // Deep parallax background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, theme.bgColor);
    bgGrad.addColorStop(0.6, theme.bgColor2);
    bgGrad.addColorStop(1, '#000000');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Distant city/building silhouette (parallax)
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    for (let i = 0; i < 6; i++) {
      const x = ((time * 0.2 + i * 120) % (width + 200)) - 100;
      ctx.fillRect(x, height * 0.55 + i * 12, 90 + i * 18, height);
    }

    // Scanlines with CRT effect
    ctx.strokeStyle = dangerLevel > 0.5 ? 'rgba(255, 60, 60, 0.12)' : 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    for (let y = 4; y < height; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Vignette
    const vignette = ctx.createRadialGradient(width / 2, height / 2, 200, width / 2, height / 2, Math.max(width, height));
    vignette.addColorStop(0, 'transparent');
    vignette.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    // Floating ambient sparks / embers (danger level affects density and color)
    ctx.shadowBlur = 12;
    const particleCount = 28 + Math.floor(dangerLevel * 22);
    ctx.fillStyle = dangerLevel > 0.6 ? '#ff8800' : theme.particleColor;

    const seed = level * 100;
    for (let i = 0; i < particleCount; i++) {
      const speedMod = 1 + dangerLevel * 1.6;
      const sx = (Math.sin(seed + i * 999) * 420 + 400 + time * speedMod * (i % 4 + 1)) % (width + 80) - 40;
      const sy = (Math.cos(seed + i * 777) * 280 + 280 + Math.sin(time * 0.03 + i) * 30) % (height * 0.85);
      const pulse = Math.sin(time * 0.1 + i) * 0.6 + 1.6;
      ctx.globalAlpha = 0.6 + dangerLevel * 0.4;
      ctx.beginPath();
      ctx.arc(sx, sy, pulse, 0, Math.PI * 2);
      ctx.fill();

      // Extra glow on high danger
      if (dangerLevel > 0.5) {
        ctx.globalAlpha = 0.2;
        ctx.beginPath();
        ctx.arc(sx, sy, pulse * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  public static drawPlatforms(ctx: CanvasRenderingContext2D, platforms: Platform[], theme: LevelTheme) {
    platforms.forEach((p) => {
      ctx.save();

      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      for (let i = 0; i <= p.width; i += 10) {
        const yOffset = Math.sin(i / 100) * p.slope * 20;
        ctx.lineTo(p.x + i, p.y + yOffset);
      }
      ctx.lineTo(p.x + p.width, p.y + p.height + (Math.sin(p.width / 100) * p.slope * 20));
      for (let i = p.width; i >= 0; i -= 10) {
        const yOffset = Math.sin(i / 100) * p.slope * 20;
        ctx.lineTo(p.x + i, p.y + p.height + yOffset);
      }
      ctx.closePath();

      const girderGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.height);
      girderGrad.addColorStop(0, theme.girderColor1);
      girderGrad.addColorStop(1, theme.girderColor2);
      ctx.fillStyle = girderGrad;
      ctx.fill();

      // Trusses
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const trussStep = 20;
      let isUp = false;
      for (let i = 0; i <= p.width; i += trussStep) {
        const yOffset = Math.sin(i / 100) * p.slope * 20;
        const py = p.y + yOffset + (isUp ? 4 : p.height - 4);
        if (i === 0) ctx.moveTo(p.x + i, py);
        else ctx.lineTo(p.x + i, py);
        isUp = !isUp;
      }
      ctx.stroke();

      // Edge highlight
      ctx.strokeStyle = theme.edgeColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      for (let i = 0; i <= p.width; i += 10) {
        const yOffset = Math.sin(i / 100) * p.slope * 20;
        ctx.lineTo(p.x + i, p.y + yOffset);
      }
      ctx.stroke();

      ctx.strokeStyle = theme.girderColor1;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= p.width; i += 10) {
        const yOffset = Math.sin(i / 100) * p.slope * 20;
        ctx.lineTo(p.x + i, p.y + p.height + yOffset);
      }
      ctx.stroke();

      // Rivets
      ctx.fillStyle = theme.rivetColor;
      for (let i = 10; i < p.width; i += 30) {
        const yOffset = Math.sin(i / 100) * p.slope * 20;
        ctx.beginPath();
        ctx.arc(p.x + i, p.y + yOffset + p.height / 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    });
  }

  public static drawLadders(ctx: CanvasRenderingContext2D, ladders: Ladder[], theme: LevelTheme) {
    ladders.forEach((ladder) => {
      ctx.save();
      ctx.fillStyle = theme.ladderColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;

      ctx.fillRect(ladder.x, ladder.y, 6, ladder.height);
      ctx.strokeRect(ladder.x, ladder.y, 6, ladder.height);
      ctx.fillRect(ladder.x + ladder.width - 6, ladder.y, 6, ladder.height);
      ctx.strokeRect(ladder.x + ladder.width - 6, ladder.y, 6, ladder.height);

      for (let ry = ladder.y + 10; ry < ladder.y + ladder.height; ry += 16) {
        ctx.fillRect(ladder.x + 6, ry, ladder.width - 12, 4);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(ladder.x + 6, ry, ladder.width - 12, 1);
        ctx.fillStyle = theme.ladderColor;
      }

      ctx.restore();
    });
  }

  public static drawOilDrum(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
    ctx.save();
    const width = 36;
    const height = 44;

    const drumGrad = ctx.createLinearGradient(x, y, x + width, y);
    drumGrad.addColorStop(0, '#111');
    drumGrad.addColorStop(0.3, '#333');
    drumGrad.addColorStop(0.5, '#666');
    drumGrad.addColorStop(0.8, '#222');
    drumGrad.addColorStop(1, '#111');
    ctx.fillStyle = drumGrad;
    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = '#ff3300';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y + 8, width, 4);
    ctx.strokeRect(x, y + 28, width, 4);

    ctx.fillStyle = '#ff8800';
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillText('OIL', x + 7, y + 24);

    ctx.fillStyle = '#ff3300';
    ctx.beginPath();
    ctx.moveTo(x, y);
    const f1 = Math.sin(time * 0.3) * 12;
    const f2 = Math.cos(time * 0.4) * 16;
    const f3 = Math.sin(time * 0.5) * 14;
    ctx.lineTo(x + 8, y - 10 - f1);
    ctx.lineTo(x + 18, y - 15 - f2);
    ctx.lineTo(x + 28, y - 10 - f3);
    ctx.lineTo(x + width, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffcc00';
    ctx.beginPath();
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 14, y - 6 - f1 * 0.6);
    ctx.lineTo(x + 18, y - 10 - f2 * 0.6);
    ctx.lineTo(x + 24, y - 6 - f3 * 0.6);
    ctx.lineTo(x + width - 6, y);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = '#ff3300';
    ctx.shadowBlur = 15;
    ctx.fillStyle = 'rgba(255, 100, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y - 5, 20, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  public static drawBossGorille(ctx: CanvasRenderingContext2D, boss: BossGorille, time: number) {
    ctx.save();
    const { x, y, width, height, state } = boss;
    ctx.translate(x + width / 2, y + height / 2);
    const bob = Math.sin(time * 0.1) * 2;
    ctx.translate(0, bob);

    // Body
    ctx.fillStyle = '#2b1d0c';
    ctx.beginPath();
    ctx.ellipse(0, 10, width * 0.45, height * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Chest
    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.ellipse(-12, 6, 16, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(12, 6, 16, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1d0c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Head
    ctx.fillStyle = '#2b1d0c';
    ctx.beginPath();
    ctx.arc(0, -20, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-24, -20, 10, 0, Math.PI * 2);
    ctx.arc(24, -20, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.arc(-24, -20, 6, 0, Math.PI * 2);
    ctx.arc(24, -20, 6, 0, Math.PI * 2);
    ctx.fill();

    // Face
    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.ellipse(0, -14, 20, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-18, -28, 36, 10);

    // Angry Eyes - redder when angry
    const angerRed = boss.anger > 0.03 ? '#ff0000' : '#cc2200';
    ctx.fillStyle = angerRed;
    ctx.beginPath();
    ctx.arc(-8, -23, 4, 0, Math.PI * 2);
    ctx.arc(8, -23, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-7, -24, 1.5, 0, Math.PI * 2);
    ctx.arc(9, -24, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Teeth
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-12, -12, 24, 6);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.strokeRect(-12, -12, 24, 6);
    ctx.beginPath();
    ctx.moveTo(0, -12); ctx.lineTo(0, -6);
    ctx.moveTo(-6, -12); ctx.lineTo(-6, -6);
    ctx.moveTo(6, -12); ctx.lineTo(6, -6);
    ctx.stroke();

    // Nostrils
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(-5, -16, 2, 0, Math.PI * 2);
    ctx.arc(5, -16, 2, 0, Math.PI * 2);
    ctx.fill();

    // Arms
    ctx.fillStyle = '#2b1d0c';
    if (state === 'chest') {
      const armBeat = Math.sin(time * 0.4) > 0;
      ctx.beginPath();
      ctx.ellipse(armBeat ? -16 : -28, 6, 14, 20, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(!armBeat ? 16 : 28, 6, 14, 20, -Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.arc(armBeat ? -12 : -32, 6, 10, 0, Math.PI * 2);
      ctx.arc(!armBeat ? 12 : 32, 6, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (state === 'throw') {
      ctx.beginPath();
      ctx.ellipse(-30, -10, 14, 25, -Math.PI / 6, 0, Math.PI * 2);
      ctx.ellipse(25, -25, 14, 25, Math.PI / 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.arc(35, -45, 12, 0, Math.PI * 2);
      ctx.arc(-35, 10, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b4513';
      ctx.fillRect(20, -75, 30, 25);
      ctx.fillStyle = '#ffd700';
      ctx.fillRect(20, -70, 30, 4);
      ctx.fillRect(20, -56, 30, 4);
    } else if (state === 'angry') {
      // Angry special anim
      const shake = Math.sin(time * 0.8) * 4;
      ctx.translate(shake, 0);
      ctx.beginPath();
      ctx.ellipse(-20, -15, 16, 28, -Math.PI / 3, 0, Math.PI * 2);
      ctx.ellipse(20, -15, 16, 28, Math.PI / 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.arc(-28, -40, 12, 0, Math.PI * 2);
      ctx.arc(28, -40, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-32, 10, 14, 25, Math.PI / 8, 0, Math.PI * 2);
      ctx.ellipse(32, 10, 14, 25, -Math.PI / 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.arc(-35, 30, 12, 0, Math.PI * 2);
      ctx.arc(35, 30, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  public static drawPrincess(ctx: CanvasRenderingContext2D, princess: Princess, time: number) {
    ctx.save();
    const { x, y, width, height } = princess;
    ctx.translate(x + width / 2, y + height / 2);
    const bounce = Math.sin(time * 0.15) * 2;
    ctx.translate(0, bounce);

    // Dress
    ctx.fillStyle = '#ff1493';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(16, 20);
    ctx.lineTo(-16, 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let fx = -14; fx <= 14; fx += 6) {
      ctx.beginPath();
      ctx.arc(fx, 20, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff69b4';
    ctx.fillRect(-6, -10, 12, 12);

    // Arms
    ctx.fillStyle = '#ffdbac';
    const waveArm = Math.sin(time * 0.3) * 10;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffdbac';
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(-18, -12 + waveArm);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -6);
    ctx.lineTo(16, -4);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#ffdbac';
    ctx.beginPath();
    ctx.arc(0, -16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2e18';
    ctx.beginPath();
    ctx.arc(0, -18, 10, Math.PI * 0.8, Math.PI * 2.2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -26, 7, 0, Math.PI * 2);
    ctx.fill();

    // Crown
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.moveTo(-7, -22);
    ctx.lineTo(-4, -28);
    ctx.lineTo(0, -23);
    ctx.lineTo(4, -28);
    ctx.lineTo(7, -22);
    ctx.closePath();
    ctx.fill();

    // Face
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(-3, -16, 1.5, 0, Math.PI * 2);
    ctx.arc(3, -16, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff1493';
    ctx.beginPath();
    ctx.arc(0, -12, 2, 0, Math.PI);
    ctx.fill();

    // Parasol
    ctx.save();
    ctx.translate(16, -4);
    ctx.rotate(Math.PI / 8);
    ctx.strokeStyle = '#8b4513';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -30);
    ctx.stroke();
    ctx.fillStyle = '#ff0000';
    ctx.beginPath();
    ctx.arc(0, -25, 20, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -25, 14, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff0000';
    ctx.beginPath();
    ctx.arc(0, -25, 8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Speech bubble
    ctx.save();
    ctx.translate(x - 30, y - 35 + Math.sin(time * 0.1) * 3);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ff1493';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(0, 0, 115, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(70, 30);
    ctx.lineTo(80, 42);
    ctx.lineTo(85, 30);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff1493';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillText('AU SECOURS !', 10, 20);

    const heartScale = (Math.sin(time * 0.2) + 1) * 0.2 + 0.8;
    ctx.translate(125, 10);
    ctx.scale(heartScale, heartScale);
    ctx.fillStyle = '#ff007f';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-10, -10, -10, 10, 0, 15);
    ctx.bezierCurveTo(10, 10, 10, -10, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  public static drawPlayer(ctx: CanvasRenderingContext2D, player: Player, time: number) {
    ctx.save();
    const { x, y, width, height, hasHammer, facingRight, onLadder, climbing, isJumping, walkFrame, climbFrame, invincibleTimer } = player;
    ctx.translate(x + width / 2, y + height / 2);

    if (!facingRight && !climbing) ctx.scale(-1, 1);

    // Invincibility flash
    if (invincibleTimer > 0 && Math.floor(time * 0.3) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    if (hasHammer) {
      ctx.shadowColor = '#ffd700';
      ctx.shadowBlur = 15;
      ctx.fillStyle = 'rgba(255, 215, 0, 0.2)';
      ctx.beginPath();
      ctx.arc(0, 0, width * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    if (climbing && onLadder) {
      const cLeg = climbFrame % 2 === 0;
      ctx.fillStyle = '#0055ff';
      ctx.fillRect(-9, -2, 18, 14);
      ctx.fillStyle = '#ff1111';
      ctx.fillRect(-14, -8, 28, 10);
      ctx.fillStyle = '#ff1111';
      ctx.beginPath();
      ctx.arc(0, -12, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a2e18';
      ctx.fillRect(-8, -6, 16, 4);
      ctx.fillStyle = '#ffdbac';
      const leftHandY = cLeg ? -18 : -10;
      const rightHandY = !cLeg ? -18 : -10;
      ctx.beginPath();
      ctx.arc(-14, leftHandY, 4, 0, Math.PI * 2);
      ctx.arc(14, rightHandY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#654321';
      const leftFootY = cLeg ? 12 : 18;
      const rightFootY = !cLeg ? 12 : 18;
      ctx.fillRect(-12, leftFootY, 8, 6);
      ctx.fillRect(4, rightFootY, 8, 6);
    } else {
      // Shirt
      ctx.fillStyle = '#ff1111';
      ctx.fillRect(-10, -5, 20, 14);
      // Overalls
      ctx.fillStyle = '#0055ff';
      ctx.fillRect(-8, 0, 16, 12);
      ctx.fillStyle = '#ffd700';
      ctx.fillRect(-5, 2, 3, 3);
      ctx.fillRect(2, 2, 3, 3);

      // Legs
      ctx.fillStyle = '#654321';
      if (isJumping) {
        ctx.save();
        ctx.rotate(-Math.PI / 6);
        ctx.fillRect(-10, 10, 8, 7);
        ctx.restore();
        ctx.save();
        ctx.rotate(Math.PI / 6);
        ctx.fillRect(2, 10, 8, 7);
        ctx.restore();
      } else {
        const wFrame = walkFrame % 3;
        if (wFrame === 0) {
          ctx.fillRect(-8, 12, 7, 6);
          ctx.fillRect(1, 12, 7, 6);
        } else if (wFrame === 1) {
          ctx.fillRect(-11, 12, 8, 6);
          ctx.fillRect(3, 10, 7, 6);
        } else {
          ctx.fillRect(-5, 10, 7, 6);
          ctx.fillRect(5, 12, 8, 6);
        }
      }

      // Head
      ctx.fillStyle = '#ffdbac';
      ctx.beginPath();
      ctx.arc(0, -12, 10, 0, Math.PI * 2);
      ctx.fill();
      // Mustache
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.ellipse(4, -9, 8, 3, Math.PI / 12, 0, Math.PI * 2);
      ctx.fill();
      // Nose
      ctx.fillStyle = '#f0b888';
      ctx.beginPath();
      ctx.arc(8, -11, 4, 0, Math.PI * 2);
      ctx.fill();
      // Eyes
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(4, -14, 2, 0, Math.PI * 2);
      ctx.fill();
      // Cap
      ctx.fillStyle = '#ff1111';
      ctx.beginPath();
      ctx.arc(0, -14, 10, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(0, -16, 14, 4);

      // Arms
      ctx.fillStyle = '#ff1111';
      if (isJumping && !hasHammer) {
        ctx.fillRect(-4, -20, 6, 12);
        ctx.fillStyle = '#ffdbac';
        ctx.beginPath();
        ctx.arc(-1, -22, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-2, -5, 8, 10);
        ctx.fillStyle = '#ffdbac';
        ctx.beginPath();
        ctx.arc(2, 6, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hammer
      if (hasHammer) {
        ctx.save();
        const swingAngle = Math.sin(time * 0.3) * Math.PI * 0.6;
        ctx.translate(0, -5);
        ctx.rotate(swingAngle);
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(-3, -25, 6, 30);
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.roundRect(-18, -35, 36, 20, 6);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(-18, -35, 36, 20);
        ctx.fillStyle = '#ffae00';
        ctx.fillRect(-14, -31, 28, 12);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.sin(time) * 20, -35 + Math.cos(time) * 10, 2, 0, Math.PI * 2);
        ctx.arc(Math.cos(time * 1.5) * 25, -25 + Math.sin(time * 1.5) * 15, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  public static drawBarrels(ctx: CanvasRenderingContext2D, barrels: Barrel[]) {
    barrels.forEach((barrel) => {
      ctx.save();
      const { x, y, width, type, rotation } = barrel;
      ctx.translate(x + width / 2, y + width / 2);
      ctx.rotate(rotation);

      if (type === 'blue') {
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#0066aa';
        ctx.beginPath();
        ctx.arc(0, 0, width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, width / 2 - 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'golden') {
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#ffaa00';
        ctx.beginPath();
        ctx.arc(0, 0, width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, width / 2 - 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffff00';
        ctx.font = 'bold 16px Arial';
        ctx.fillText('★', -8, 6);
      } else if (type === 'fire') {
        ctx.shadowColor = '#ff3300';
        ctx.shadowBlur = 15;
        ctx.fillStyle = '#cc2200';
        ctx.beginPath();
        ctx.arc(0, 0, width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff6600';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, width / 2 - 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.arc(0, -2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff3300';
        ctx.font = 'bold 12px Arial';
        ctx.fillText('🔥', -7, 4);
      } else if (type === 'steel') {
        ctx.fillStyle = '#555555';
        ctx.beginPath();
        ctx.arc(0, 0, width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#aaaaaa';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, width / 2 - 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-width / 2 + 4, -5);
        ctx.lineTo(width / 2 - 4, -5);
        ctx.moveTo(-width / 2 + 4, 5);
        ctx.lineTo(width / 2 - 4, 5);
        ctx.stroke();
        // HP dots
        if (barrel.hp > 1) {
          ctx.fillStyle = '#ffcc00';
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#8b4513';
        ctx.beginPath();
        ctx.arc(0, 0, width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5c2e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-width / 2 + 4, -8);
        ctx.lineTo(width / 2 - 4, -8);
        ctx.moveTo(-width / 2 + 2, 0);
        ctx.lineTo(width / 2 - 2, 0);
        ctx.moveTo(-width / 2 + 4, 8);
        ctx.lineTo(width / 2 - 4, 8);
        ctx.stroke();
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, width / 2 - 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, width / 2 - 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    });
  }

  public static drawFireballs(ctx: CanvasRenderingContext2D, fireballs: Fireball[], time: number) {
    fireballs.forEach((fb) => {
      ctx.save();
      const { x, y, width, facingRight } = fb;
      ctx.translate(x + width / 2, y + width / 2);
      if (!facingRight) ctx.scale(-1, 1);

      ctx.shadowColor = '#ff3300';
      ctx.shadowBlur = 15;
      const wobble = Math.sin(time * 0.4) * 3;
      ctx.fillStyle = '#ff3300';
      ctx.beginPath();
      ctx.arc(0, wobble, width / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffff00';
      ctx.beginPath();
      ctx.arc(0, wobble + 2, width / 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6600';
      ctx.beginPath();
      ctx.moveTo(-width / 2, wobble);
      ctx.bezierCurveTo(-width, -10 + wobble, -width * 0.8, -20, -width * 0.4, -10 + wobble);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(4, wobble - 3, 3, 0, Math.PI * 2);
      ctx.arc(10, wobble - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(5, wobble - 4, 1, 0, Math.PI * 2);
      ctx.arc(11, wobble - 4, 1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  public static drawHammerPowerup(ctx: CanvasRenderingContext2D, hammer: Hammer, time: number) {
    if (hammer.collected) return;
    ctx.save();
    ctx.translate(hammer.x + hammer.width / 2, hammer.y + hammer.height / 2);
    const hover = Math.sin(time * 0.15) * 6;
    ctx.translate(0, hover);
    ctx.rotate(time * 0.05);
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = 25;
    ctx.fillStyle = 'rgba(255, 215, 0, 0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.roundRect(-20, -10, 40, 20, 4);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-20, -10, 40, 20);
    ctx.fillStyle = '#8b4513';
    ctx.fillRect(-4, 10, 8, 22);
    ctx.restore();
  }

  public static drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  public static drawScorePopups(ctx: CanvasRenderingContext2D, popups: ScorePopup[]) {
    popups.forEach((pop) => {
      ctx.save();
      ctx.globalAlpha = pop.alpha;
      ctx.fillStyle = pop.color;
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 6;
      ctx.font = 'bold 22px "Press Start 2P", "Courier New", monospace';
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    });
  }
}
