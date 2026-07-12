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
export const GHOST_CAPTURE_CAP = 5; // Max ghosts dissolved

export const GRAVITY = 18.0;
export const JUMP_FORCE = 7.5;
export const WALK_SPEED = 4.2;
export const SPRINT_SPEED = 7.8;

export const STAMINA_MAX = 100.0;
export const STAMINA_DRAIN_RATE = 18.0;    // depletes in ~5.5 seconds
export const STAMINA_REGEN_RATE = 10.0;    // regens in ~10 seconds
export const STAMINA_EXHAUSTED_THRESHOLD = 5.0;

export const WARMTH_DROP_RATE = 1.6;     // drops in ~62 seconds in the cold
export const WARMTH_REGEN_RATE = 10.0;   // regens in 10 seconds near lit campfire

export const PARTICLE_POOL_SIZE = 5;
export const PARTICLES_PER_SYSTEM = 45;
