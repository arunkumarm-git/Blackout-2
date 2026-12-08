// ==========================================
// GAME SYSTEM CONSTANTS
// ==========================================
export const MAP_SIZE = 120;
export const BOUNDARY_RADIUS = 66.0;

// Ghost Type Constants
export const GHOST_BRIDE = 0;      
export const GHOST_QUEEN = 1;      
export const GHOST_KEYKEEPER = 2;  

// Game States
export const STATE_MENU = 0;
export const STATE_PLAY = 1;
export const STATE_JUMPSCARE = 2;
export const STATE_DEATH = 3;
export const STATE_VICTORY = 4;

// Gameplay & Physics Parameters
export const INITIAL_HEALTH = 100;
export const WIN_TARGET = 3; // Cleanse 3 Altars to escape
export const SPIRIT_DISSOLVE_BATTERY_BONUS = 30.0;
export const SPIRIT_DISSOLVE_WARMTH_BONUS = 15.0;
export const POST_JUMPSCARE_GRACE = 2.2; // Seconds of invulnerability after a jumpscare

export const GRAVITY = 18.0;
export const JUMP_FORCE = 7.5;
export const WALK_SPEED = 4.4;
export const SPRINT_SPEED = 8.0;

export const STAMINA_MAX = 100.0;
export const STAMINA_DRAIN_RATE = 17.0;
export const STAMINA_REGEN_RATE = 11.0;
export const STAMINA_EXHAUSTED_THRESHOLD = 5.0;

export const WARMTH_DROP_RATE = 1.15;    // ~87 seconds baseline before hypothermia
export const WARMTH_REGEN_RATE = 14.0;   // regens quickly near lit campfire

export const PARTICLE_POOL_SIZE = 6;
export const PARTICLES_PER_SYSTEM = 45;
