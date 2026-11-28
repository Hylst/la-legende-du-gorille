export interface Position {
  x: number;
  y: number;
}

export interface Velocity {
  vx: number;
  vy: number;
}

export interface Player extends Position, Velocity {
  width: number;
  height: number;
  onLadder: boolean;
  climbing: boolean;
  hasHammer: boolean;
  hammerTimer: number;
  facingRight: boolean;
  isJumping: boolean;
  walkFrame: number;
  distanceWalked: number;
  climbFrame: number;
  distanceClimbed: number;
  invincibleTimer: number;
}

export type BarrelType = 'normal' | 'blue' | 'golden' | 'fire' | 'steel';

export interface Barrel extends Position, Velocity {
  width: number;
  height: number;
  rolling: boolean;
  type: BarrelType;
  rotation: number;
  bounceHeight: number;
  hp: number;
}

export interface Fireball extends Position, Velocity {
  width: number;
  height: number;
  facingRight: boolean;
  animFrame: number;
  speed: number;
  canClimbLadders: boolean;
}

export interface Platform {
  x: number;
  y: number;
  width: number;
  height: number;
  slope: number;
}

export interface Ladder {
  x: number;
  y: number;
  width: number;
  height: number;
  broken?: boolean;
}

export interface Hammer extends Position {
  width: number;
  height: number;
  collected: boolean;
}

export interface Rivet extends Position {
  width: number;
  height: number;
  removed: boolean;
}

export interface Princess extends Position {
  width: number;
  height: number;
  waveTimer: number;
}

export interface BossGorille extends Position {
  width: number;
  height: number;
  state: 'idle' | 'chest' | 'throw' | 'angry';
  animTimer: number;
  anger: number;
}

export interface ScorePopup extends Position {
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

export interface Particle extends Position, Velocity {
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface LevelTheme {
  name: string;
  subtitle: string;
  girderColor1: string;
  girderColor2: string;
  edgeColor: string;
  rivetColor: string;
  ladderColor: string;
  bgColor: string;
  bgColor2: string;
  particleColor: string;
  bgmTempo: number;
}

export interface StageLayout {
  platforms: Platform[];
  ladders: Ladder[];
  hammerPos: { x: number; y: number };
  hammerPos2?: { x: number; y: number };
  playerStart: { x: number; y: number };
  princessPos: { x: number; y: number };
  bossPos: { x: number; y: number };
  rivets?: { x: number; y: number }[];
}

export interface DifficultyConfig {
  barrelSpawnInterval: number;
  barrelBaseSpeed: number;
  barrelMaxOnScreen: number;
  blueBarrelChance: number;
  goldenBarrelChance: number;
  fireBarrelChance: number;
  steelBarrelChance: number;
  fireballSpawnInterval: number;
  fireballMaxOnScreen: number;
  fireballSpeed: number;
  fireballCanClimb: boolean;
  hammerDuration: number;
  timeBonus: number;
  completionBonus: number;
  bossAnger: number;
}
