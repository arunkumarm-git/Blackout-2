import * as THREE from 'three';
import { INITIAL_HEALTH } from './constants.js';

export const state = {
    // Three.js instances
    scene: null,
    camera: null,
    renderer: null,
    playerGroup: null,
    ambientLight: null,
    moonLight: null,
    playerFlashLight: null,
    playerAmbientLight: null,
    flashlight: null,
    boundaryMesh: null,
    boundaryMaterial: null,
    clock: new THREE.Clock(),

    // Game Managers
    cutsceneManager: null,

    // Game flags and stats
    gameState: 0, // STATE_MENU
    isPaused: false,
    isInCutscene: false,
    selectedDifficulty: 'adult', // 'baby', 'teen', 'adult'
    
    health: INITIAL_HEALTH,
    warmth: 100.0,
    stamina: 100.0,
    batteryLevelValue: 100.0,
    isExhausted: false,
    
    flashlightActive: false,
    nightVisionActive: false,
    flashCooldownTimer: 0.0,
    flashIntensity: 0.0,

    altarsCleansed: 0,
    ghostsCaptured: 0,
    gameTimeElapsed: 0,

    // Controls
    keys: { w: false, a: false, s: false, d: false, shift: false, space: false },
    mouseLook: { yaw: 0, pitch: 0 },

    // Player physics
    playerVelocityY: 0,
    isGrounded: true,
    headBobTimer: 0,
    footstepTimer: 0,
    exhaustPantTimer: 0,

    // Entity collections
    trees: [],
    treeColliders: [],
    ghosts: [],
    fireflies: null,
    batteryPacks: [],
    holyGems: [],
    campfires: [],
    altars: [],
    footprints: [],
    particleSystemPool: [],

    // Visual feedback, timers and sound triggers
    shakeStrength: 0,
    lightningTimer: 15.0,
    soundMoanTimer: 5.0,
    soundLaughTimer: 15.0,
    geigerTimer: 0.0,
    heartbeatPulse: 0.0,
    heartbeatTimer: 0.0,
    heartRateBPM: 72,

    fearCaptionTimer: 0,
    fearCaptionCooldown: 0,
    lastFearCaption: '',

    // Difficulty config values (mutable)
    MAX_GHOSTS: 3,
    batteryCostValue: 40.0,
    flashCooldownDuration: 2.0,
    batteryPassiveDrainMultiplier: 1.0,

    // Pre-allocated reusable vectors for GC optimization
    tempVec1: new THREE.Vector3(),
    tempVec2: new THREE.Vector3(),
    tempVec3: new THREE.Vector3(),
    tempPlayerPos: new THREE.Vector3(),
    tempRepelVector: new THREE.Vector3(),
    tempViewDir: new THREE.Vector3(),
    moveForward: new THREE.Vector3(),
    moveRight: new THREE.Vector3(),
    playerMoveDirection: new THREE.Vector3()
};

// Spawn Coordinate configurations
export const BATTERY_SPAWN_COORDS = [
    { x: -35, z: 12 }, { x: 30, z: -15 }, { x: -18, z: -40 },
    { x: -10, z: 35 }, { x: 25, z: 30 }
];

export const HOLY_GEM_SPAWN_COORDS = [
    { x: -10, z: -15 }, { x: 15, z: -30 }, { x: -35, z: 30 }, { x: 35, z: -35 },
    { x: -20, z: -5 }, { x: 5, z: 25 }
];

export const CAMPFIRE_COORDS = [
    { x: 20, z: 10 },
    { x: -25, z: -20 },
    { x: 0, z: -40 }
];

export const ALTAR_COORDS = [
    { x: -30, z: -35 },
    { x: 35, z: 10 },
    { x: -5, z: 40 }
];
