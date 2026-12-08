import * as THREE from 'three';
import { CutsceneManager } from './cutscenes.js';
import { audioSystem } from './js/audio.js';
import { state } from './js/state.js';
import {
    MAP_SIZE, BOUNDARY_RADIUS, INITIAL_HEALTH, WIN_TARGET,
    WARMTH_DROP_RATE, WARMTH_REGEN_RATE,
    STATE_MENU, STATE_PLAY, STATE_JUMPSCARE, STATE_DEATH, STATE_VICTORY
} from './js/constants.js';
import {
    initCrazySDK, getSdkSettings, subscribeSettingsChange, checkAdblock,
    reportLoadingStart, reportLoadingStop, reportGameplayStart, reportGameplayStop,
    triggerHappyTime, requestMidgameAd, requestRewardedAd
} from './js/crazygames.js';
import {
    getTerrainHeight, generateGround, generateForest, generateFireflies, updateFireflies
} from './js/environment.js';
import {
    setupInputControls, updatePlayerMovement, toggleFlashlight, toggleNightVision, fireCameraFlash
} from './js/player.js';
import {
    spawnGhost, updateGhosts, initParticlePool, updateCaptureParticles, spawnCaptureParticles
} from './js/ghosts.js';
import {
    spawnCampfires, spawnBatteryPacks, spawnHolyGems, spawnCursedAltars,
    updateAltars, updateCampfireParticles, updateBatteryPacks, updateHolyGems, updateInteractionPrompts, interactWithCampfire
} from './js/items.js';
import {
    startStoryIntro, closeStoryIntro, showSlide, finishSlideText, startVictorySlideshow,
    showVictorySlide, finishVictorySlideText, triggerHUDAlert, triggerFearCaption,
    updateFearCaptions, updateStaminaHUD, updateOnboardingWidget, currentSlideIndex, setCurrentSlideIndex,
    currentVictoryIndex, setCurrentVictoryIndex, isSlideTextStreaming, isVictoryTextStreaming,
    storySlidesData, victorySlidesData
} from './js/ui.js';

// HTML DOM references
const menuScreen = document.getElementById('menu-screen');
const hudContainer = document.getElementById('hud-container');
const deathScreen = document.getElementById('death-screen');
const victoryScreen = document.getElementById('victory-screen');
const resumeScreen = document.getElementById('resume-screen');
const resumeTitle = document.getElementById('resume-title');
const resumeDesc = document.getElementById('resume-desc');
const adLoadingOverlay = document.getElementById('ad-loading-overlay');
const adLoadingText = adLoadingOverlay ? adLoadingOverlay.querySelector('.ad-loading-text') : null;
const jumpscareContainer = document.getElementById('jumpscare-container');
const flashOverlay = document.getElementById('flash-overlay');
const hudAlert = document.getElementById('hud-alert');
const interactPrompt = document.getElementById('interact-prompt');

const btnPlay = document.getElementById('btn-play');
const btnStory = document.getElementById('btn-story');
const btnStoryBack = document.getElementById('btn-story-back');
const btnMute = document.getElementById('btn-mute');
const btnRevive = document.getElementById('btn-revive');
const deathAdStatus = document.getElementById('death-ad-status');
const btnRetry = document.getElementById('btn-retry');
const btnReplay = document.getElementById('btn-replay');
const btnDeathMenu = document.getElementById('btn-death-menu');
const btnVictoryMenu = document.getElementById('btn-victory-menu');
const btnResumePlay = document.getElementById('btn-resume-play');
const btnPauseRetry = document.getElementById('btn-pause-retry');
const btnPauseMenu = document.getElementById('btn-pause-menu');
const sliderSensitivity = document.getElementById('slider-sensitivity');
const valSensitivity = document.getElementById('val-sensitivity');
const sliderVolume = document.getElementById('slider-volume');
const valVolume = document.getElementById('val-volume');
const btnQuality = document.getElementById('btn-quality');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingStatusText = document.getElementById('loading-status-text');
const storyScreen = document.getElementById('story-screen');

const batteryLevel = document.getElementById('battery-level');
const batteryText = document.getElementById('battery-text');
const rechargeStatus = document.getElementById('recharge-status');
const hrBpmText = document.getElementById('hr-bpm');
const ecgPath = document.getElementById('ecg-path');
const filmCapturedText = document.getElementById('film-captured');
const timecodeText = document.getElementById('hud-timecode');
const scoreText = document.getElementById('death-score');
const deathAltarsText = document.getElementById('death-altars');
const victoryScoreText = document.getElementById('victory-score');
const victoryTimeText = document.getElementById('victory-time');

const warmthBar = document.getElementById('warmth-bar');
const warmthText = document.getElementById('warmth-text');
const freezeOverlay = document.getElementById('freeze-overlay');
const heartbeatOverlay = document.getElementById('heartbeat-overlay');
const focusReticle = document.querySelector('.focus-reticle');

// ==========================================
// SCENE INITIALIZATION & GENERATION
// ==========================================
function initEngine() {
    const container = document.getElementById('canvas-container');

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x010108);
    scene.fog = new THREE.FogExp2(0x020215, 0.035);
    state.scene = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.rotation.order = 'YXZ';
    state.camera = camera;

    // Player Group wrapper
    const playerGroup = new THREE.Group();
    playerGroup.position.set(0, getTerrainHeight(0, 0) + 1.6, 0);
    playerGroup.add(camera);
    scene.add(playerGroup);
    state.playerGroup = playerGroup;

    // Renderer (HiDPI capped at 1.5 for crispness + Chromebook performance)
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = (state.graphicsQuality === 'high');
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    state.renderer = renderer;

    // Moonlight Visual Brightness Boost
    const ambientLight = new THREE.AmbientLight(0x0b0c2a, 0.55);
    scene.add(ambientLight);
    state.ambientLight = ambientLight;

    const moonLight = new THREE.DirectionalLight(0xa5b8d9, 1.45);
    moonLight.position.set(30, 80, -20);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.width = 1024;
    moonLight.shadow.mapSize.height = 1024;
    moonLight.shadow.camera.near = 0.5;
    moonLight.shadow.camera.far = 200;
    const d = 60;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    scene.add(moonLight);
    state.moonLight = moonLight;

    // Camera Flash Point Light
    const playerFlashLight = new THREE.PointLight(0xffffff, 0, 50, 1.4);
    playerFlashLight.castShadow = false;
    camera.add(playerFlashLight);
    state.playerFlashLight = playerFlashLight;

    // Viewfinder ambient night light
    const playerAmbientLight = new THREE.SpotLight(0x4466aa, 0.45, 25, Math.PI / 4, 0.5, 2.0);
    playerAmbientLight.position.set(0, 0, 0);
    camera.add(playerAmbientLight);
    state.playerAmbientLight = playerAmbientLight;

    const ambientTarget = new THREE.Object3D();
    ambientTarget.position.set(0, 0, -1);
    camera.add(ambientTarget);
    playerAmbientLight.target = ambientTarget;

    // Rechargeable Flashlight SpotLight
    const flashlight = new THREE.SpotLight(0xffffff, 0, 42, Math.PI / 4.8, 0.45, 1.5);
    flashlight.position.set(0, 0, 0);
    flashlight.castShadow = true;
    flashlight.shadow.mapSize.width = 512;
    flashlight.shadow.mapSize.height = 512;
    flashlight.shadow.bias = -0.0003;
    camera.add(flashlight);
    state.flashlight = flashlight;

    const flashTarget = new THREE.Object3D();
    flashTarget.position.set(0, 0, -1);
    camera.add(flashTarget);
    flashlight.target = flashTarget;

    // Environment Generation
    generateGround();
    generateForest();
    generateFireflies();
    spawnCampfires();
    spawnBatteryPacks();
    spawnHolyGems();
    spawnCursedAltars();
    initParticlePool();

    // Atmospheric Cursed Seal Barrier (subtle translucent mist wall instead of wireframe)
    const boundaryGeo = new THREE.CylinderGeometry(BOUNDARY_RADIUS, BOUNDARY_RADIUS, 36.0, 36, 1, true);
    const boundaryMaterial = new THREE.MeshBasicMaterial({
        color: 0x330a3d,
        wireframe: false,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const boundaryMesh = new THREE.Mesh(boundaryGeo, boundaryMaterial);
    boundaryMesh.position.set(0, 14, 0);
    scene.add(boundaryMesh);
    state.boundaryMesh = boundaryMesh;
    state.boundaryMaterial = boundaryMaterial;

    window.addEventListener('resize', onWindowResize);
    setupInputControls();
    setupTouchControls();

    // Initialize Cutscene Manager
    const cutsceneManager = new CutsceneManager({
        THREE,
        scene,
        camera,
        playerGroup,
        moonLight,
        ambientLight,
        getAltars: () => state.altars,
        getGhosts: () => state.ghosts,
        getTerrainHeight: (x, z) => getTerrainHeight(x, z),
        isInputBlocked: () => state.isAdPlaying,
        onCutsceneStart: () => {
            state.isInCutscene = true;
            if (hudContainer) hudContainer.classList.add('hidden');
        },
        onCutsceneEnd: () => {
            state.isInCutscene = false;
            if (state.gameState === STATE_PLAY && !state.isVictorySequence) {
                if (hudContainer) hudContainer.classList.remove('hidden');
                if (state.isTouchDevice || document.pointerLockElement === document.body) {
                    state.isPaused = false;
                    reportGameplayStart();
                } else {
                    enterPausedPointerPrompt(
                        'CLICK TO ENTER VIEWFINDER',
                        'Click Resume to lock mouse and begin hunting.'
                    );
                }
            }
        }
    });
    state.cutsceneManager = cutsceneManager;

    // Bind state trigger actions
    state.triggerDeath = triggerDeath;
    state.triggerFreezingDeath = triggerFreezingDeath;
    state.triggerVictory = triggerVictory;
    state.triggerHappyTime = triggerHappyTime;
}

function safeExitPointerLock() {
    if (document.pointerLockElement) {
        try {
            document.exitPointerLock();
        } catch (e) {
            // Ignore exit errors
        }
    }
}

function safeRequestPointerLock() {
    try {
        const result = document.body.requestPointerLock();
        if (result && typeof result.catch === 'function') {
            result.catch(() => {});
        }
    } catch (e) {
        // Fallback handled by resume overlay when lock isn't active
    }
}

function enterPausedPointerPrompt(titleText, descText) {
    state.isPaused = true;
    audioSystem.stopAll();
    reportGameplayStop();
    if (resumeTitle) resumeTitle.textContent = titleText;
    if (resumeDesc) resumeDesc.textContent = descText;
    if (resumeScreen) resumeScreen.classList.remove('hidden');
}

function toggleTouchPause() {
    if (state.gameState !== STATE_PLAY || state.isInCutscene || state.isAdPlaying) return;
    if (state.isPaused) {
        state.isPaused = false;
        if (resumeScreen) resumeScreen.classList.add('hidden');
        audioSystem.resumeAll();
        state.clock.getDelta();
        reportGameplayStart();
    } else {
        enterPausedPointerPrompt('PAUSED', 'Adjust settings or tap Resume to continue.');
    }
}
state.toggleTouchPause = toggleTouchPause;

function handlePlayerDeath(reasonText) {
    state.gameState = STATE_DEATH;
    state.isPaused = false;
    safeExitPointerLock();
    if (hudContainer) hudContainer.classList.add('hidden');
    if (resumeScreen) resumeScreen.classList.add('hidden');
    if (deathScreen) deathScreen.classList.remove('hidden');

    const reasonEl = document.getElementById('death-reason');
    if (reasonEl) {
        reasonEl.textContent = reasonText;
    }

    if (scoreText) scoreText.textContent = state.ghostsCaptured;
    if (deathAltarsText) {
        deathAltarsText.textContent = `${state.altarsCleansed} / 3 Altars`;
    }
    if (deathAdStatus) {
        deathAdStatus.textContent = '';
    }
    if (btnRevive) {
        const canRevive = state.revivesUsedThisRun < 1;
        btnRevive.classList.toggle('hidden', !canRevive);
        btnRevive.disabled = false;
    }

    document.body.classList.remove('hud-glitch');
    audioSystem.stopAll(false);
    audioSystem.playFlatline();
    reportGameplayStop();
}

function triggerDeath() {
    handlePlayerDeath('You were consumed by the entities of the Blackout forest.');
}

function triggerFreezingDeath() {
    handlePlayerDeath('You froze to death in the silent, cursed cold of the Blackout forest.');
}

function triggerVictory() {
    state.isVictorySequence = true;
    reportGameplayStop();
    triggerHappyTime();
    if (state.cutsceneManager) {
        state.cutsceneManager.playVictoryCutscene(() => {
            startVictorySlideshow();
        });
    } else {
        startVictorySlideshow();
    }
}

function setAdOverlayVisible(visible, label = 'LOADING AD...') {
    state.isAdPlaying = visible;
    if (adLoadingText) adLoadingText.textContent = label;
    if (adLoadingOverlay) adLoadingOverlay.classList.toggle('hidden', !visible);
}

function triggerMidgameThen(onComplete) {
    if (state.isAdPlaying) return;
    safeExitPointerLock();
    audioSystem.stopAll();
    reportGameplayStop();
    setAdOverlayVisible(true, 'LOADING AD...');

    const finishFlow = () => {
        audioSystem.setAdMuted(false);
        setAdOverlayVisible(false);
        if (onComplete) onComplete();
    };

    requestMidgameAd({
        onStart: () => {
            audioSystem.setAdMuted(true);
        },
        onFinish: finishFlow,
        onError: finishFlow
    });
}

function revivePlayer() {
    state.revivesUsedThisRun += 1;
    audioSystem.stopFlatline();

    state.health = INITIAL_HEALTH;
    state.warmth = 100.0;
    state.stamina = 100.0;
    state.isExhausted = false;
    state.batteryLevelValue = Math.max(state.batteryLevelValue, 60.0);
    state.flashCooldownTimer = 0.0;
    state.heartRateBPM = 72;
    state.keys = { w: false, a: false, s: false, d: false, shift: false, space: false };

    if (warmthBar && warmthText && freezeOverlay) {
        warmthBar.style.width = '100%';
        warmthBar.classList.remove('cold');
        warmthText.textContent = '98.6°F';
        warmthText.style.color = '#ff6666';
        freezeOverlay.style.boxShadow = 'none';
        freezeOverlay.style.setProperty('--freeze-opacity', 0);
    }
    if (heartbeatOverlay) {
        heartbeatOverlay.style.opacity = '0';
    }
    if (batteryLevel && batteryText) {
        const pct = Math.floor(state.batteryLevelValue);
        batteryLevel.style.width = `${pct}%`;
        batteryLevel.classList.remove('critical', 'recharging');
        batteryText.textContent = `${pct}%`;
    }
    updateStaminaHUD();
    document.body.classList.remove('hud-glitch');

    // Reposition active ghosts safely away from the revived player
    const px = state.playerGroup.position.x;
    const pz = state.playerGroup.position.z;
    const safeRadius = BOUNDARY_RADIUS - 6;
    state.ghosts.forEach((ghost, idx) => {
        if (ghost.state === 'dead' || ghost.state === 'dying') return;
        const angle = (idx / Math.max(1, state.ghosts.length)) * Math.PI * 2 + Math.random() * 0.6;
        let gx = px + Math.cos(angle) * 38;
        let gz = pz + Math.sin(angle) * 38;
        const distFromOrigin = Math.sqrt(gx * gx + gz * gz);
        if (distFromOrigin > safeRadius) {
            const scale = safeRadius / distFromOrigin;
            gx *= scale;
            gz *= scale;
        }
        ghost.mesh.position.x = gx;
        ghost.mesh.position.z = gz;
        ghost.state = 'drifting';
        if (ghost.eyeMat) ghost.eyeMat.color.setHex(0xff1122);
    });

    if (deathScreen) deathScreen.classList.add('hidden');
    if (hudContainer) hudContainer.classList.remove('hidden');
    state.gameState = STATE_PLAY;
    state.postJumpscareGrace = 2.5;
    state.clock.getDelta();

    if (state.isTouchDevice) {
        state.isPaused = false;
        audioSystem.resumeAll();
        reportGameplayStart();
    } else {
        enterPausedPointerPrompt(
            'REVIVED — CLICK RESUME',
            'Health, warmth, and battery restored. Click Resume to return to the hunt.'
        );
    }
}

function handleReviveAdClick() {
    if (state.isAdPlaying || state.revivesUsedThisRun >= 1) return;
    if (deathAdStatus) deathAdStatus.textContent = '';
    setAdOverlayVisible(true, 'LOADING REWARDED AD...');

    requestRewardedAd({
        onStart: () => {
            audioSystem.setAdMuted(true);
        },
        onFinish: () => {
            audioSystem.setAdMuted(false);
            setAdOverlayVisible(false);
            revivePlayer();
        },
        onError: (_err, errorData) => {
            audioSystem.setAdMuted(false);
            setAdOverlayVisible(false);
            if (deathAdStatus) {
                deathAdStatus.textContent = (errorData && errorData.code === 'adblock')
                    ? 'Ad blocker detected — disable it to watch a revive ad, or click Try Again.'
                    : 'Rewarded ad unavailable right now. Please click Try Again or Main Menu.';
            }
        }
    });
}

function returnToMenu() {
    audioSystem.stopFlatline();
    audioSystem.stopAll();
    state.isPaused = false;
    state.isVictorySequence = false;
    state.gameState = STATE_MENU;
    safeExitPointerLock();
    if (deathScreen) deathScreen.classList.add('hidden');
    if (victoryScreen) victoryScreen.classList.add('hidden');
    if (resumeScreen) resumeScreen.classList.add('hidden');
    if (hudContainer) hudContainer.classList.add('hidden');
    if (menuScreen) menuScreen.classList.remove('hidden');
    reportGameplayStop();
}

function startGame() {
    if (storyScreen) storyScreen.classList.add('hidden');
    state.gameState = STATE_PLAY;
    state.isPaused = false;
    state.isVictorySequence = false;
    state.revivesUsedThisRun = 0;
    state.postJumpscareGrace = 0;
    state.health = INITIAL_HEALTH;
    state.altarsCleansed = 0;
    state.ghostsCaptured = 0;
    state.gameTimeElapsed = 0;
    state.flashCooldownTimer = 0;
    state.batteryLevelValue = 100.0;
    state.heartRateBPM = 72;
    state.warmth = 100.0;
    if (filmCapturedText) filmCapturedText.textContent = '0';
    const spiritsBanishedEl = document.getElementById('spirits-banished');
    if (spiritsBanishedEl) spiritsBanishedEl.textContent = '0';
    state.flashlightActive = false;
    state.nightVisionActive = false;
    document.body.classList.remove('night-vision');
    document.body.classList.remove('hud-glitch');

    // Configure difficulty multipliers
    if (state.selectedDifficulty === 'easy') {
        state.MAX_GHOSTS = 2;
        state.batteryCostValue = 18.0;
        state.flashCooldownDuration = 1.0;
        state.batteryPassiveDrainMultiplier = 0.55;
        state.warmthDropMultiplier = 0.65;
        state.ghostRespawnDuration = 11.0;
    } else if (state.selectedDifficulty === 'normal') {
        state.MAX_GHOSTS = 3;
        state.batteryCostValue = 25.0;
        state.flashCooldownDuration = 1.4;
        state.batteryPassiveDrainMultiplier = 1.0;
        state.warmthDropMultiplier = 1.0;
        state.ghostRespawnDuration = 8.0;
    } else {
        state.MAX_GHOSTS = 4;
        state.batteryCostValue = 35.0;
        state.flashCooldownDuration = 1.8;
        state.batteryPassiveDrainMultiplier = 1.6;
        state.warmthDropMultiplier = 1.35;
        state.ghostRespawnDuration = 5.5;
    }

    // Reset player physics
    state.playerVelocityY = 0;
    state.isGrounded = true;
    state.headBobTimer = 0;
    state.keys.shift = false;
    state.keys.space = false;

    // Reset stamina
    state.stamina = 100.0;
    state.isExhausted = false;
    state.footstepTimer = 0;
    state.exhaustPantTimer = 0;
    state.fearCaptionTimer = 0;
    state.fearCaptionCooldown = 0;
    state.lastFearCaption = '';

    // Stop flatline audio
    audioSystem.stopFlatline();

    if (menuScreen) menuScreen.classList.add('hidden');
    if (deathScreen) deathScreen.classList.add('hidden');
    if (victoryScreen) victoryScreen.classList.add('hidden');
    if (resumeScreen) resumeScreen.classList.add('hidden');
    if (hudContainer) hudContainer.classList.remove('hidden');

    state.playerGroup.position.set(0, getTerrainHeight(0, 0) + 1.6, 0);
    state.mouseLook = { yaw: 0, pitch: 0 };
    state.playerGroup.rotation.set(0, 0, 0);
    state.camera.rotation.set(0, 0, 0);
    state.flashlight.intensity = 0;

    // Reset entities
    for (let i = 0; i < state.ghosts.length; i++) {
        state.scene.remove(state.ghosts[i].mesh);
    }
    state.ghosts = [];

    // Clean up footprints
    for (let i = 0; i < state.footprints.length; i++) {
        state.scene.remove(state.footprints[i].mesh);
        state.footprints[i].mesh.geometry.dispose();
        state.footprints[i].mesh.material.dispose();
    }
    state.footprints = [];
    state.geigerTimer = 0.0;
    state.heartbeatPulse = 0.0;
    state.lightningTimer = 15.0 + Math.random() * 20.0;

    for (let i = 0; i < state.MAX_GHOSTS; i++) {
        spawnGhost();
    }

    state.batteryPacks.forEach((batt, idx) => {
        let active = true;
        if (state.selectedDifficulty === 'normal' && idx >= 4) active = false;
        if (state.selectedDifficulty === 'hard' && idx >= 3) active = false;

        batt.collected = false;
        batt.mesh.visible = active;
        if (batt.light) batt.light.intensity = active ? 1.2 : 0;
        batt.respawnTimer = 0;
        batt.active = active;
    });

    state.campfires.forEach(camp => {
        const initLit = Boolean(camp.startLit);
        camp.lit = initLit;
        camp.burnTime = initLit ? 65.0 : 0.0;
        camp.light.intensity = initLit ? 2.5 : 0;
        camp.particles.visible = initLit;
        if (camp.emberMat) camp.emberMat.emissiveIntensity = initLit ? 1.4 : 0.15;
    });

    state.holyGems.forEach((gem, idx) => {
        let active = true;
        if (state.selectedDifficulty === 'normal' && idx >= 4) active = false;
        if (state.selectedDifficulty === 'hard' && idx >= 3) active = false;

        gem.collected = false;
        gem.mesh.visible = active;
        if (gem.light) gem.light.intensity = active ? 1.4 : 0;
        gem.respawnTimer = 0;
        gem.active = active;
    });

    state.altars.forEach(altar => {
        altar.cleansed = false;
        altar.crystalMat.color.setHex(0xaa22ff);
        altar.light.color.setHex(0xaa22ff);
        altar.particleMat.color.setHex(0xaa22ff);
        if (altar.beaconMat) {
            altar.beaconMat.color.setHex(0xbb44ff);
            altar.beaconMat.opacity = 0.72;
        }
    });

    audioSystem.init();
    audioSystem.resumeAll();

    state.clock.getDelta();

    // Start intro cutscene
    if (state.cutsceneManager) {
        state.cutsceneManager.playIntroCutscene(() => {
            triggerFearCaption('start');
        });
    } else {
        if (document.pointerLockElement === document.body) {
            reportGameplayStart();
        } else {
            enterPausedPointerPrompt(
                'CLICK TO ENTER VIEWFINDER',
                'Click anywhere to lock mouse and begin hunting.'
            );
        }
        setTimeout(() => {
            triggerFearCaption('start');
        }, 2500);
    }
}

// ==========================================
// CORE RENDER LOOP
// ==========================================
function animate() {
    requestAnimationFrame(animate);

    const deltaTime = Math.min(0.1, state.clock.getDelta());
    const time = state.clock.getElapsedTime();

    if (state.gameState === STATE_PLAY && !state.isPaused) {
        state.gameTimeElapsed += deltaTime;
        if (state.postJumpscareGrace > 0) {
            state.postJumpscareGrace = Math.max(0, state.postJumpscareGrace - deltaTime);
        }

        const m = Math.floor(state.gameTimeElapsed / 60);
        const s = Math.floor(state.gameTimeElapsed % 60);
        const ms = Math.floor((state.gameTimeElapsed % 1) * 100);
        if (timecodeText) timecodeText.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;

        updatePlayerMovement(deltaTime);

        // --- BOUNDARY MIST VISUAL ANIMATION (frame-rate independent) ---
        if (state.boundaryMesh && state.boundaryMaterial) {
            const pDist = Math.hypot(state.playerGroup.position.x, state.playerGroup.position.z);
            const lerpAlpha = 1 - Math.exp(-6.0 * deltaTime);
            if (pDist > 48.0) {
                const scale = (pDist - 48.0) / (BOUNDARY_RADIUS - 48.0);
                const pulse = 0.85 + Math.sin(time * 4.5) * 0.15;
                state.boundaryMaterial.opacity = THREE.MathUtils.lerp(state.boundaryMaterial.opacity, Math.min(0.42, scale * 0.42) * pulse, lerpAlpha);
                if (state.scene.fog) {
                    state.scene.fog.density = THREE.MathUtils.lerp(state.scene.fog.density, 0.032 + scale * 0.025, lerpAlpha);
                }
            } else {
                state.boundaryMaterial.opacity = THREE.MathUtils.lerp(state.boundaryMaterial.opacity, 0.0, lerpAlpha);
                if (state.scene.fog) {
                    state.scene.fog.density = THREE.MathUtils.lerp(state.scene.fog.density, 0.032, lerpAlpha);
                }
            }
        }

        let nearCampfire = false;
        state.campfires.forEach(fire => {
            if (fire.lit) {
                const dx = state.playerGroup.position.x - fire.x;
                const dz = state.playerGroup.position.z - fire.z;
                if (dx * dx + dz * dz < 49) {
                    nearCampfire = true;
                }
            }
        });

        // --- WARMTH / TEMPERATURE SYSTEM ---
        if (nearCampfire) {
            state.warmth = Math.min(100.0, state.warmth + deltaTime * WARMTH_REGEN_RATE);
        } else {
            state.warmth = Math.max(0.0, state.warmth - deltaTime * WARMTH_DROP_RATE * state.warmthDropMultiplier);
        }

        if (warmthBar && warmthText && freezeOverlay) {
            const warmthInt = Math.floor(state.warmth);
            warmthBar.style.width = `${warmthInt}%`;

            const bodyTempF = 90.0 + (state.warmth / 100.0) * 8.6;
            warmthText.textContent = `${bodyTempF.toFixed(1)}°F`;

            if (state.warmth <= 50.0) {
                warmthBar.classList.add('cold');
                warmthText.style.color = '#88ddff';
            } else {
                warmthBar.classList.remove('cold');
                warmthText.style.color = '#ff6666';
            }

            // Expand freeze vignette overlay
            const shadowIntensity = (100.0 - state.warmth) / 100.0;
            if (shadowIntensity > 0) {
                freezeOverlay.style.boxShadow = `inset 0 0 ${40 + shadowIntensity * 120}px rgba(0, 170, 255, ${shadowIntensity * 0.55})`;
                freezeOverlay.style.setProperty('--freeze-opacity', shadowIntensity);
            } else {
                freezeOverlay.style.boxShadow = 'none';
                freezeOverlay.style.setProperty('--freeze-opacity', 0);
            }
        }

        if (state.warmth <= 0.0 && !state.isVictorySequence) {
            triggerFreezingDeath();
        }

        // Flashlight battery drain
        if (state.flashlightActive) {
            state.batteryLevelValue = Math.max(0.0, state.batteryLevelValue - deltaTime * 1.5 * state.batteryPassiveDrainMultiplier);
            if (state.batteryLevelValue <= 0.0) {
                state.flashlightActive = false;
                state.flashlight.intensity = 0;
                audioSystem.playShutter();
                triggerHUDAlert("FLASHLIGHT BATTERY DRAINED");
            }
        }

        if (state.flashCooldownTimer > 0) {
            state.flashCooldownTimer -= deltaTime;
            if (state.flashCooldownTimer <= 0) state.flashCooldownTimer = 0;
        }

        if (rechargeStatus) {
            const percent = Math.floor(state.batteryLevelValue);
            if (percent < state.batteryCostValue) {
                rechargeStatus.textContent = 'LOW BATTERY';
                rechargeStatus.className = 'recharge-status charging';
            } else if (state.flashCooldownTimer > 0) {
                rechargeStatus.textContent = 'CHARGING FLASH...';
                rechargeStatus.className = 'recharge-status charging';
            } else if (state.flashlightActive) {
                rechargeStatus.textContent = 'FLASHLIGHT ON';
                rechargeStatus.className = 'recharge-status ready';
            } else {
                rechargeStatus.textContent = 'FLASH READY';
                rechargeStatus.className = 'recharge-status ready';
            }
        }

        if (batteryLevel && batteryText) {
            const battPct = Math.floor(state.batteryLevelValue);
            batteryLevel.style.width = `${battPct}%`;
            batteryText.textContent = `${battPct}%`;
            if (battPct < 20) {
                batteryLevel.classList.add('critical');
                batteryLevel.classList.remove('recharging');
            } else if (battPct < state.batteryCostValue) {
                batteryLevel.classList.add('recharging');
                batteryLevel.classList.remove('critical');
            } else {
                batteryLevel.classList.remove('recharging');
                batteryLevel.classList.remove('critical');
            }
        }

        if (state.flashIntensity > 0) {
            state.flashIntensity -= deltaTime * 36;
            if (state.flashIntensity < 0) state.flashIntensity = 0;
            state.playerFlashLight.intensity = state.flashIntensity;
        }

        if (state.nightVisionActive) {
            state.ambientLight.intensity = 0.85;
            state.ambientLight.color.setHex(0x228822);
            if (state.flashlightActive) {
                state.flashlight.color.setHex(0x55ff55);
            }
        } else {
            state.ambientLight.intensity = 0.55;
            state.ambientLight.color.setHex(0x0a0c1f);
            if (state.flashlightActive) {
                state.flashlight.color.setHex(0xffffff);
            }
        }

        updateBatteryPacks(deltaTime, time);
        updateHolyGems(deltaTime, time);
        updateCampfireParticles(deltaTime);
        updateCaptureParticles(time);
        updateAltars(deltaTime, time);
        updateGhosts(deltaTime, time);
        updateInteractionPrompts();
        updateFearCaptions(deltaTime, time);
        updateStaminaHUD();
        updateOnboardingWidget();

        state.soundMoanTimer -= deltaTime;
        if (state.soundMoanTimer <= 0) {
            audioSystem.playMoan();
            state.soundMoanTimer = 6.0 + Math.random() * 8.0;
        }

        state.soundLaughTimer -= deltaTime;
        if (state.soundLaughTimer <= 0) {
            audioSystem.playLaugh();
            state.soundLaughTimer = 18.0 + Math.random() * 22.0;
        }

        state.lightningTimer -= deltaTime;
        if (state.lightningTimer <= 0) {
            triggerLightningStrike();
            state.lightningTimer = 35.0 + Math.random() * 40.0;
        }

        updateFireflies(time);
    }

    if (state.shakeStrength > 0.01) {
        const shakeDecay = 1 - Math.exp(-5.0 * deltaTime);
        state.shakeStrength = THREE.MathUtils.lerp(state.shakeStrength, 0, shakeDecay);
        state.camera.position.x = (Math.random() - 0.5) * state.shakeStrength;
        state.camera.position.z = (Math.random() - 0.5) * state.shakeStrength;
    } else {
        state.camera.position.x = 0;
        state.camera.position.z = 0;
    }

    state.renderer.render(state.scene, state.camera);
}

function onWindowResize() {
    state.camera.aspect = window.innerWidth / window.innerHeight;
    state.camera.updateProjectionMatrix();
    state.renderer.setSize(window.innerWidth, window.innerHeight);
}

function triggerLightningStrike() {
    if (state.gameState !== STATE_PLAY) return;

    audioSystem.playThunder();

    if (flashOverlay && state.ambientLight) {
        const origAmbient = state.ambientLight.intensity;

        flashOverlay.style.transition = 'none';
        flashOverlay.style.backgroundColor = 'rgba(235, 245, 255, 0.96)';
        flashOverlay.style.opacity = '1.0';
        flashOverlay.offsetHeight;
        state.ambientLight.intensity = 7.0;

        setTimeout(() => {
            flashOverlay.style.transition = 'opacity 0.15s ease-out';
            flashOverlay.style.opacity = '0.0';
            state.ambientLight.intensity = origAmbient + 1.2;

            setTimeout(() => {
                flashOverlay.style.transition = 'none';
                flashOverlay.style.backgroundColor = 'rgba(235, 245, 255, 0.98)';
                flashOverlay.style.opacity = '1.0';
                flashOverlay.offsetHeight;
                state.ambientLight.intensity = 9.0;

                setTimeout(() => {
                    flashOverlay.style.transition = 'opacity 0.85s ease-out';
                    flashOverlay.style.opacity = '0.0';

                    setTimeout(() => {
                        state.ambientLight.intensity = state.nightVisionActive ? 0.85 : 0.55;
                    }, 850);
                }, 40);
            }, 100);
        }, 60);
    }
}

// EVENT ATTACHMENTS
const btnPrevSlide = document.getElementById('btn-prev-slide');
const btnNextSlide = document.getElementById('btn-next-slide');
const btnSkipStory = document.getElementById('btn-skip-story');
const btnBegin = document.getElementById('btn-begin');

function syncMuteUI({ effectivelyMuted, sdkMuted }) {
    if (!btnMute) return;
    btnMute.classList.toggle('is-muted', effectivelyMuted);
    if (sdkMuted) {
        btnMute.textContent = 'SOUND: MUTED';
        btnMute.disabled = true;
        btnMute.title = 'Audio muted by CrazyGames platform settings';
    } else {
        btnMute.disabled = false;
        btnMute.textContent = effectivelyMuted ? 'SOUND: OFF [M]' : 'SOUND: ON [M]';
        btnMute.title = 'Toggle Audio [M]';
    }
}

audioSystem.onMuteChange(syncMuteUI);

document.addEventListener('pointerlockchange', () => {
    if (!btnMute) return;
    const isLocked = document.pointerLockElement === document.body;
    btnMute.classList.toggle('hidden', isLocked);
});

if (btnMute) {
    btnMute.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.isAdPlaying) return;
        audioSystem.toggleUserMute();
    });
}

if (btnPlay) {
    btnPlay.addEventListener('click', () => {
        if (state.isAdPlaying) return;
        audioSystem.init();
        safeRequestPointerLock();
        startGame();
    });
}

if (btnStory) {
    btnStory.addEventListener('click', () => {
        if (state.isAdPlaying) return;
        audioSystem.init();
        startStoryIntro();
    });
}

if (btnStoryBack) {
    btnStoryBack.addEventListener('click', () => {
        closeStoryIntro();
    });
}

const btnPrevVictory = document.getElementById('btn-prev-victory');
const btnNextVictory = document.getElementById('btn-next-victory');

if (btnPrevSlide) {
    btnPrevSlide.addEventListener('click', () => {
        if (isSlideTextStreaming) {
            finishSlideText(currentSlideIndex);
        } else if (currentSlideIndex > 0) {
            setCurrentSlideIndex(currentSlideIndex - 1);
            showSlide(currentSlideIndex);
        }
    });
}

if (btnNextSlide) {
    btnNextSlide.addEventListener('click', () => {
        if (isSlideTextStreaming) {
            finishSlideText(currentSlideIndex);
        } else if (currentSlideIndex < storySlidesData.length - 1) {
            setCurrentSlideIndex(currentSlideIndex + 1);
            showSlide(currentSlideIndex);
        }
    });
}

if (btnPrevVictory) {
    btnPrevVictory.addEventListener('click', () => {
        if (isVictoryTextStreaming) {
            finishVictorySlideText(currentVictoryIndex);
        } else if (currentVictoryIndex > 0) {
            setCurrentVictoryIndex(currentVictoryIndex - 1);
            showVictorySlide(currentVictoryIndex);
        }
    });
}

if (btnNextVictory) {
    btnNextVictory.addEventListener('click', () => {
        if (isVictoryTextStreaming) {
            finishVictorySlideText(currentVictoryIndex);
        } else if (currentVictoryIndex < victorySlidesData.length - 1) {
            setCurrentVictoryIndex(currentVictoryIndex + 1);
            showVictorySlide(currentVictoryIndex);
        }
    });
}

if (btnSkipStory) {
    btnSkipStory.addEventListener('click', () => {
        setCurrentSlideIndex(storySlidesData.length - 1);
        showSlide(currentSlideIndex);
        finishSlideText(currentSlideIndex);
    });
}

if (btnBegin) {
    btnBegin.addEventListener('click', () => {
        if (state.isAdPlaying) return;
        audioSystem.init();
        safeRequestPointerLock();
        startGame();
    });
}

if (btnRevive) {
    btnRevive.addEventListener('click', handleReviveAdClick);
}

if (btnRetry) {
    btnRetry.addEventListener('click', () => {
        if (state.gameTimeElapsed >= 45) {
            triggerMidgameThen(() => {
                startGame();
            });
        } else {
            safeRequestPointerLock();
            startGame();
        }
    });
}

if (btnReplay) {
    btnReplay.addEventListener('click', () => {
        triggerMidgameThen(() => {
            startGame();
        });
    });
}

const btnDifficulties = document.querySelectorAll('.btn-difficulty');
const difficultyMockEl = document.getElementById('difficulty-mock');

if (btnDifficulties && difficultyMockEl) {
    btnDifficulties.forEach(btn => {
        btn.addEventListener('click', () => {
            if (!btn.hasAttribute('data-diff')) return;
            btnDifficulties.forEach(b => {
                if (b.hasAttribute('data-diff')) b.classList.remove('active');
            });
            btn.classList.add('active');
            state.selectedDifficulty = btn.getAttribute('data-diff');

            if (audioSystem.unlocked) {
                audioSystem.playFootstep(false);
            }

            if (state.selectedDifficulty === 'easy') {
                difficultyMockEl.textContent = "Forgiving cold, slower spirits, and generous battery spawns.";
            } else if (state.selectedDifficulty === 'normal') {
                difficultyMockEl.textContent = "Balanced survival horror — fair battery spawns and warmth pace.";
            } else {
                difficultyMockEl.textContent = "Relentless spirits, scarce batteries, and harsh winter cold.";
            }
        });
    });
}

if (btnDeathMenu) {
    btnDeathMenu.addEventListener('click', () => {
        if (state.gameTimeElapsed >= 45) {
            triggerMidgameThen(returnToMenu);
        } else {
            returnToMenu();
        }
    });
}

if (btnVictoryMenu) {
    btnVictoryMenu.addEventListener('click', () => {
        triggerMidgameThen(returnToMenu);
    });
}

if (btnResumePlay) {
    btnResumePlay.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.isAdPlaying) return;
        if (state.isTouchDevice) {
            toggleTouchPause();
        } else {
            safeRequestPointerLock();
        }
    });
}

if (btnPauseRetry) {
    btnPauseRetry.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.isAdPlaying) return;
        if (!state.isTouchDevice) safeRequestPointerLock();
        startGame();
    });
}

if (btnPauseMenu) {
    btnPauseMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.isAdPlaying) return;
        returnToMenu();
    });
}

// Persist & bind Pause Settings (Mouse Sensitivity, Master Volume, Graphics Quality)
try {
    const savedSens = parseFloat(window.localStorage.getItem('blackout2_sensitivity'));
    if (Number.isFinite(savedSens)) {
        state.mouseSensitivity = Math.max(0.0008, Math.min(0.0045, savedSens));
    }
    const savedQual = window.localStorage.getItem('blackout2_quality');
    if (savedQual === 'low' || savedQual === 'high') {
        state.graphicsQuality = savedQual;
    }
} catch (e) {}

if (sliderSensitivity) {
    sliderSensitivity.value = state.mouseSensitivity;
    if (valSensitivity) valSensitivity.textContent = `${(state.mouseSensitivity / 0.0022).toFixed(1)}x`;
    sliderSensitivity.addEventListener('input', () => {
        const v = parseFloat(sliderSensitivity.value);
        state.mouseSensitivity = v;
        if (valSensitivity) valSensitivity.textContent = `${(v / 0.0022).toFixed(1)}x`;
        try { window.localStorage.setItem('blackout2_sensitivity', v.toFixed(4)); } catch (e) {}
    });
}

if (sliderVolume) {
    const curVol = audioSystem.getMasterVolume();
    sliderVolume.value = curVol;
    if (valVolume) valVolume.textContent = `${Math.round(curVol * 100)}%`;
    sliderVolume.addEventListener('input', () => {
        const v = parseFloat(sliderVolume.value);
        audioSystem.setMasterVolume(v);
        if (valVolume) valVolume.textContent = `${Math.round(v * 100)}%`;
    });
}

function updateQualityButtonUI() {
    if (!btnQuality) return;
    const isHigh = state.graphicsQuality === 'high';
    btnQuality.textContent = isHigh ? 'HIGH' : 'PERFORMANCE';
    btnQuality.classList.toggle('active', isHigh);
    if (state.renderer) {
        state.renderer.shadowMap.enabled = isHigh;
        state.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isHigh ? 1.5 : 1.0));
    }
}

if (btnQuality) {
    updateQualityButtonUI();
    btnQuality.addEventListener('click', () => {
        state.graphicsQuality = (state.graphicsQuality === 'high') ? 'low' : 'high';
        try { window.localStorage.setItem('blackout2_quality', state.graphicsQuality); } catch (e) {}
        updateQualityButtonUI();
    });
}

function setupTouchControls() {
    const isTouch = window.matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
    state.isTouchDevice = isTouch;
    const touchRoot = document.getElementById('touch-controls');
    const touchPauseBtn = document.getElementById('touch-btn-pause');
    if (!isTouch || !touchRoot) return;

    touchRoot.classList.remove('hidden');
    if (touchPauseBtn) {
        touchPauseBtn.classList.remove('hidden');
        touchPauseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleTouchPause();
        });
    }

    const moveZone = document.getElementById('touch-move-zone');
    const moveKnob = document.getElementById('touch-move-knob');
    const lookZone = document.getElementById('touch-look-zone');

    let moveTouchId = null;
    let moveOrigin = { x: 0, y: 0 };
    if (moveZone && moveKnob) {
        const maxRadius = 38;
        moveZone.addEventListener('touchstart', (e) => {
            const t = e.changedTouches[0];
            moveTouchId = t.identifier;
            const rect = moveZone.getBoundingClientRect();
            moveOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
            e.preventDefault();
        }, { passive: false });

        moveZone.addEventListener('touchmove', (e) => {
            for (const t of e.changedTouches) {
                if (t.identifier === moveTouchId) {
                    let dx = t.clientX - moveOrigin.x;
                    let dy = t.clientY - moveOrigin.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist > maxRadius) {
                        dx = (dx / dist) * maxRadius;
                        dy = (dy / dist) * maxRadius;
                    }
                    moveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
                    state.touchInput.moveX = dx / maxRadius;
                    state.touchInput.moveY = dy / maxRadius;
                }
            }
            e.preventDefault();
        }, { passive: false });

        const resetStick = (e) => {
            for (const t of e.changedTouches) {
                if (t.identifier === moveTouchId) {
                    moveTouchId = null;
                    moveKnob.style.transform = 'translate(-50%, -50%)';
                    state.touchInput.moveX = 0;
                    state.touchInput.moveY = 0;
                }
            }
        };
        moveZone.addEventListener('touchend', resetStick);
        moveZone.addEventListener('touchcancel', resetStick);
    }

    let lookTouchId = null;
    let lastLook = { x: 0, y: 0 };
    if (lookZone) {
        lookZone.addEventListener('touchstart', (e) => {
            if (lookTouchId !== null) return;
            const t = e.changedTouches[0];
            lookTouchId = t.identifier;
            lastLook = { x: t.clientX, y: t.clientY };
        }, { passive: true });

        lookZone.addEventListener('touchmove', (e) => {
            if (state.gameState !== STATE_PLAY || state.isPaused || state.isInCutscene) return;
            for (const t of e.changedTouches) {
                if (t.identifier === lookTouchId) {
                    const dx = t.clientX - lastLook.x;
                    const dy = t.clientY - lastLook.y;
                    lastLook = { x: t.clientX, y: t.clientY };
                    const sens = state.mouseSensitivity * 1.45;
                    state.mouseLook.yaw -= dx * sens;
                    state.mouseLook.pitch -= dy * sens;
                    state.mouseLook.pitch = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, state.mouseLook.pitch));
                    state.playerGroup.rotation.y = state.mouseLook.yaw;
                    state.camera.rotation.x = state.mouseLook.pitch;
                }
            }
            e.preventDefault();
        }, { passive: false });

        const endLook = (e) => {
            for (const t of e.changedTouches) {
                if (t.identifier === lookTouchId) lookTouchId = null;
            }
        };
        lookZone.addEventListener('touchend', endLook);
        lookZone.addEventListener('touchcancel', endLook);
    }

    const bindTouchTap = (id, fn) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('touchstart', (e) => {
            e.preventDefault();
            e.stopPropagation();
            fn(el);
        }, { passive: false });
    };

    bindTouchTap('touch-btn-flash', () => fireCameraFlash());
    bindTouchTap('touch-btn-light', (el) => {
        toggleFlashlight();
        el.classList.toggle('active', state.flashlightActive);
    });
    bindTouchTap('touch-btn-nv', (el) => {
        toggleNightVision();
        el.classList.toggle('active', state.nightVisionActive);
    });
    bindTouchTap('touch-btn-use', () => interactWithCampfire());
    bindTouchTap('touch-btn-jump', () => { state.keys.space = true; });
    const sprintBtn = document.getElementById('touch-btn-sprint');
    if (sprintBtn) {
        sprintBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            state.touchInput.sprinting = !state.touchInput.sprinting;
            sprintBtn.classList.toggle('active', state.touchInput.sprinting);
        }, { passive: false });
    }
}

// Boot engine + preloader + CrazyGames SDK v3 lifecycle
function setLoaderProgress(pct, label) {
    if (loadingBarFill) loadingBarFill.style.width = `${pct}%`;
    if (loadingStatusText && label) loadingStatusText.textContent = label;
}

initEngine();
updateQualityButtonUI();
animate();

(async function bootstrap() {
    setLoaderProgress(25, 'CONNECTING SDK...');
    await initCrazySDK();
    reportLoadingStart();

    const initialSettings = getSdkSettings();
    audioSystem.setSdkMuted(initialSettings.muteAudio);
    subscribeSettingsChange((newSettings) => {
        if (newSettings && typeof newSettings.muteAudio === 'boolean') {
            audioSystem.setSdkMuted(newSettings.muteAudio);
        }
    });

    checkAdblock().then((blocked) => {
        state.adblockDetected = blocked;
    });

    setLoaderProgress(60, 'PRELOADING AUDIO & ASSETS...');
    await Promise.all([
        audioSystem.preloadAssets(),
        (document.fonts && document.fonts.ready) ? document.fonts.ready.catch(() => {}) : Promise.resolve()
    ]);

    setLoaderProgress(100, 'READY');
    reportLoadingStop();
    if (loadingOverlay) {
        loadingOverlay.classList.add('hidden');
        setTimeout(() => { loadingOverlay.style.display = 'none'; }, 400);
    }
})();
