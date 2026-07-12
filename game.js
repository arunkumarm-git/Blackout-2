import * as THREE from 'three';
import { CutsceneManager } from './cutscenes.js';
import { audioSystem } from './js/audio.js';
import { state } from './js/state.js';
import {
    MAP_SIZE, BOUNDARY_RADIUS, INITIAL_HEALTH, WIN_TARGET, GHOST_CAPTURE_CAP,
    STATE_MENU, STATE_PLAY, STATE_JUMPSCARE, STATE_DEATH, STATE_VICTORY
} from './js/constants.js';
import {
    reportLoadingStart, reportLoadingStop, reportGameplayStart, reportGameplayStop, triggerHappyTime
} from './js/crazygames.js';
import {
    getTerrainHeight, generateGround, generateForest, generateFireflies, updateFireflies
} from './js/environment.js';
import {
    setupInputControls, updatePlayerMovement, toggleFlashlight, toggleNightVision
} from './js/player.js';
import {
    spawnGhost, updateGhosts, initParticlePool, updateCaptureParticles, spawnCaptureParticles
} from './js/ghosts.js';
import {
    spawnCampfires, spawnBatteryPacks, spawnHolyGems, spawnCursedAltars,
    updateAltars, updateCampfireParticles, updateBatteryPacks, updateHolyGems, updateInteractionPrompts
} from './js/items.js';
import {
    startStoryIntro, showSlide, finishSlideText, startVictorySlideshow,
    showVictorySlide, finishVictorySlideText, triggerHUDAlert, triggerFearCaption,
    updateFearCaptions, updateStaminaHUD, currentSlideIndex, setCurrentSlideIndex,
    currentVictoryIndex, setCurrentVictoryIndex, isSlideTextStreaming, isVictoryTextStreaming,
    storySlidesData, victorySlidesData
} from './js/ui.js';

// Call loadingStart immediately as script loads
reportLoadingStart();

// HTML DOM references
const initScreen = document.getElementById('init-screen');
const btnInitAudio = document.getElementById('btn-init-audio');
const menuScreen = document.getElementById('menu-screen');
const hudContainer = document.getElementById('hud-container');
const deathScreen = document.getElementById('death-screen');
const victoryScreen = document.getElementById('victory-screen');
const resumeScreen = document.getElementById('resume-screen');
const jumpscareContainer = document.getElementById('jumpscare-container');
const flashOverlay = document.getElementById('flash-overlay');
const hudAlert = document.getElementById('hud-alert');
const interactPrompt = document.getElementById('interact-prompt');

const btnPlay = document.getElementById('btn-play');
const btnRetry = document.getElementById('btn-retry');
const btnReplay = document.getElementById('btn-replay');
const btnDeathMenu = document.getElementById('btn-death-menu');
const btnVictoryMenu = document.getElementById('btn-victory-menu');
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

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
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

    // Create Low-Poly Visual Boundary Spell (Cylinder)
    const boundaryGeo = new THREE.CylinderGeometry(BOUNDARY_RADIUS, BOUNDARY_RADIUS, 45.0, 32, 10, true);
    const boundaryMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ffcc,
        wireframe: true,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const boundaryMesh = new THREE.Mesh(boundaryGeo, boundaryMaterial);
    boundaryMesh.position.set(0, 15, 0);
    scene.add(boundaryMesh);
    state.boundaryMesh = boundaryMesh;
    state.boundaryMaterial = boundaryMaterial;

    window.addEventListener('resize', onWindowResize);
    setupInputControls();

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
        onCutsceneStart: () => {
            state.isInCutscene = true;
            if (hudContainer) hudContainer.classList.add('hidden');
        },
        onCutsceneEnd: () => {
            state.isInCutscene = false;
            if (hudContainer) hudContainer.classList.remove('hidden');
        }
    });
    state.cutsceneManager = cutsceneManager;

    // Bind state trigger actions
    state.triggerDeath = triggerDeath;
    state.triggerFreezingDeath = triggerFreezingDeath;
    state.triggerVictory = triggerVictory;
    state.triggerHappyTime = triggerHappyTime;

    reportLoadingStop();
}

function triggerDeath() {
    state.gameState = STATE_DEATH;
    document.exitPointerLock();
    if (hudContainer) hudContainer.classList.add('hidden');
    if (deathScreen) deathScreen.classList.remove('hidden');

    const reasonEl = document.getElementById('death-reason');
    if (reasonEl) {
        reasonEl.textContent = "You were consumed by the entities of the Blackout forest.";
    }

    if (scoreText) scoreText.textContent = state.ghostsCaptured;
    if (deathAltarsText) {
        deathAltarsText.textContent = `${state.altarsCleansed} / 3 Altars`;
    }
    document.body.classList.remove('hud-glitch');

    audioSystem.stopAll();
    audioSystem.playFlatline();
    reportGameplayStop();
}

function triggerFreezingDeath() {
    state.gameState = STATE_DEATH;
    document.exitPointerLock();
    if (hudContainer) hudContainer.classList.add('hidden');
    if (deathScreen) deathScreen.classList.remove('hidden');

    const reasonEl = document.getElementById('death-reason');
    if (reasonEl) {
        reasonEl.textContent = "You froze to death in the silent, cursed cold of the Blackout forest.";
    }

    if (scoreText) scoreText.textContent = state.ghostsCaptured;
    if (deathAltarsText) {
        deathAltarsText.textContent = `${state.altarsCleansed} / 3 Altars`;
    }
    document.body.classList.remove('hud-glitch');

    audioSystem.stopAll();
    audioSystem.playFlatline();
    reportGameplayStop();
}

function triggerVictory() {
    if (state.cutsceneManager) {
        state.cutsceneManager.playVictoryCutscene(() => {
            startVictorySlideshow();
        });
    } else {
        startVictorySlideshow();
    }
}

function startGame() {
    if (storyScreen) storyScreen.classList.add('hidden');
    state.gameState = STATE_PLAY;
    state.isPaused = false;
    state.health = INITIAL_HEALTH;
    state.altarsCleansed = 0;
    state.ghostsCaptured = 0;
    state.gameTimeElapsed = 0;
    state.flashCooldownTimer = 0;
    state.batteryLevelValue = 100.0;
    state.heartRateBPM = 72;
    state.warmth = 100.0;
    if (filmCapturedText) filmCapturedText.textContent = '0';
    state.flashlightActive = false;
    state.nightVisionActive = false;
    document.body.classList.remove('night-vision');
    document.body.classList.remove('hud-glitch');

    // Configure difficulty multipliers
    if (state.selectedDifficulty === 'baby') {
        state.MAX_GHOSTS = 2;
        state.batteryCostValue = 15.0;
        state.flashCooldownDuration = 1.0;
        state.batteryPassiveDrainMultiplier = 0.5;
    } else if (state.selectedDifficulty === 'teen') {
        state.MAX_GHOSTS = 3;
        state.batteryCostValue = 25.0;
        state.flashCooldownDuration = 1.5;
        state.batteryPassiveDrainMultiplier = 1.0;
    } else {
        state.MAX_GHOSTS = 4;
        state.batteryCostValue = 40.0;
        state.flashCooldownDuration = 2.0;
        state.batteryPassiveDrainMultiplier = 1.8;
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
        if (state.selectedDifficulty === 'teen' && idx >= 3) active = false;
        if (state.selectedDifficulty === 'adult' && idx >= 2) active = false;

        batt.collected = false;
        batt.mesh.visible = active;
        batt.light.intensity = active ? 1.2 : 0;
        batt.respawnTimer = 0;
        batt.active = active;
    });

    state.campfires.forEach(camp => {
        camp.lit = false;
        camp.burnTime = 0.0;
        camp.light.intensity = 0;
        camp.particles.visible = false;
    });

    state.holyGems.forEach((gem, idx) => {
        let active = true;
        if (state.selectedDifficulty === 'teen' && idx >= 4) active = false;
        if (state.selectedDifficulty === 'adult' && idx >= 3) active = false;

        gem.collected = false;
        gem.mesh.visible = active;
        gem.light.intensity = active ? 1.4 : 0;
        gem.respawnTimer = 0;
        gem.active = active;
    });

    state.altars.forEach(altar => {
        altar.cleansed = false;
        altar.crystalMat.color.setHex(0xaa22ff);
        altar.light.color.setHex(0xaa22ff);
        altar.particleMat.color.setHex(0xaa22ff);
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
        setTimeout(() => {
            triggerFearCaption('start');
        }, 2500);
    }

    reportGameplayStart();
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

        const m = Math.floor(state.gameTimeElapsed / 60);
        const s = Math.floor(state.gameTimeElapsed % 60);
        const ms = Math.floor((state.gameTimeElapsed % 1) * 100);
        if (timecodeText) timecodeText.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;

        updatePlayerMovement(deltaTime);

        // --- BOUNDARY SPELL VISUAL ANIMATION ---
        if (state.boundaryMesh && state.boundaryMaterial) {
            state.boundaryMesh.rotation.y += deltaTime * 0.15;
            const pulse = 0.85 + Math.sin(time * 5.0) * 0.15;
            const pDist = Math.sqrt(state.playerGroup.position.x * state.playerGroup.position.x + state.playerGroup.position.z * state.playerGroup.position.z);
            if (pDist > 45.0) {
                const scale = (pDist - 45.0) / (BOUNDARY_RADIUS - 45.0);
                state.boundaryMaterial.opacity = THREE.MathUtils.lerp(state.boundaryMaterial.opacity, Math.min(0.75, scale * 0.75) * pulse, 0.1);
            } else {
                state.boundaryMaterial.opacity = THREE.MathUtils.lerp(state.boundaryMaterial.opacity, 0.0, 0.1);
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
        const WARMTH_REGEN_RATE = 10.0;
        const WARMTH_DROP_RATE = 1.6;
        if (nearCampfire) {
            state.warmth = Math.min(100.0, state.warmth + deltaTime * WARMTH_REGEN_RATE);
        } else {
            state.warmth = Math.max(0.0, state.warmth - deltaTime * WARMTH_DROP_RATE);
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

        if (state.warmth <= 0.0) {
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

        if (nearCampfire) {
            if (rechargeStatus) {
                rechargeStatus.textContent = 'EM INTERFERENCE — FLASH JAMMED';
                rechargeStatus.className = 'recharge-status charging';
            }
        } else {
            if (state.flashCooldownTimer > 0) {
                state.flashCooldownTimer -= deltaTime;
                if (state.flashCooldownTimer <= 0) state.flashCooldownTimer = 0;
            }

            if (rechargeStatus) {
                const percent = Math.floor(state.batteryLevelValue);
                if (percent < state.batteryCostValue) {
                    rechargeStatus.textContent = 'LOW BATTERY';
                    rechargeStatus.className = 'recharge-status charging';
                } else if (state.flashlightActive) {
                    rechargeStatus.textContent = 'DRAINING...';
                    rechargeStatus.className = 'recharge-status charging';
                } else {
                    rechargeStatus.textContent = (state.flashCooldownTimer > 0) ? 'CHARGING FLASH...' : 'FLASH READY';
                    rechargeStatus.className = (state.flashCooldownTimer > 0) ? 'recharge-status charging' : 'recharge-status ready';
                }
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
        state.shakeStrength = THREE.MathUtils.lerp(state.shakeStrength, 0, 0.08);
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

function requestFullscreenMode() {
    const docEl = document.documentElement;
    const requestMethod = docEl.requestFullscreen ||
        docEl.webkitRequestFullscreen ||
        docEl.mozRequestFullScreen ||
        docEl.msRequestFullscreen;
    if (requestMethod) {
        requestMethod.call(docEl).catch(err => {
            console.log("Fullscreen request failed:", err);
            const bodyEl = document.body;
            const bodyRequestMethod = bodyEl.requestFullscreen ||
                bodyEl.webkitRequestFullscreen ||
                bodyEl.mozRequestFullScreen ||
                bodyEl.msRequestFullscreen;
            if (bodyRequestMethod) {
                bodyRequestMethod.call(bodyEl).catch(e => console.log("Body fullscreen failed too:", e));
            }
        });
    }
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
if (btnInitAudio) {
    btnInitAudio.addEventListener('click', () => {
        audioSystem.init();
        audioSystem.resumeAll();
        requestFullscreenMode();

        if (initScreen) initScreen.classList.add('hidden');
        if (menuScreen) menuScreen.classList.remove('hidden');
    });
}

const btnPrevSlide = document.getElementById('btn-prev-slide');
const btnNextSlide = document.getElementById('btn-next-slide');
const btnSkipStory = document.getElementById('btn-skip-story');
const btnBegin = document.getElementById('btn-begin');

if (btnPlay) {
    btnPlay.addEventListener('click', () => {
        requestFullscreenMode();
        startStoryIntro();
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
        requestFullscreenMode();
        document.body.requestPointerLock();
        startGame();
    });
}

if (btnRetry) {
    btnRetry.addEventListener('click', () => {
        requestFullscreenMode();
        document.body.requestPointerLock();
        startGame();
    });
}

if (btnReplay) {
    btnReplay.addEventListener('click', () => {
        requestFullscreenMode();
        document.body.requestPointerLock();
        startGame();
    });
}

const btnDifficulties = document.querySelectorAll('.btn-difficulty');
const difficultyMockEl = document.getElementById('difficulty-mock');

if (btnDifficulties && difficultyMockEl) {
    btnDifficulties.forEach(btn => {
        btn.addEventListener('click', () => {
            btnDifficulties.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.selectedDifficulty = btn.getAttribute('data-diff');

            if (audioSystem.unlocked) {
                audioSystem.playFootstep(false);
            }

            if (state.selectedDifficulty === 'baby') {
                difficultyMockEl.textContent = "Aww, is the little baby scared of the dark? Here's some extra training wheels!";
            } else if (state.selectedDifficulty === 'teen') {
                difficultyMockEl.textContent = "Tsk, too cool for baby mode but too scared to face the real night? Fine, a moderate challenge.";
            } else {
                difficultyMockEl.textContent = "The dark demands respect. No hand-holding.";
            }
        });
    });
}

if (btnDeathMenu) {
    btnDeathMenu.addEventListener('click', () => {
        audioSystem.stopFlatline();
        audioSystem.stopAll();
        audioSystem.resumeAll();

        if (deathScreen) deathScreen.classList.add('hidden');
        if (hudContainer) hudContainer.classList.add('hidden');
        if (menuScreen) menuScreen.classList.remove('hidden');
        state.gameState = STATE_MENU;
    });
}

if (btnVictoryMenu) {
    btnVictoryMenu.addEventListener('click', () => {
        audioSystem.stopAll();
        audioSystem.resumeAll();

        if (victoryScreen) victoryScreen.classList.add('hidden');
        if (hudContainer) hudContainer.classList.add('hidden');
        if (menuScreen) menuScreen.classList.remove('hidden');
        state.gameState = STATE_MENU;
    });
}

if (resumeScreen) {
    resumeScreen.addEventListener('click', () => {
        document.body.requestPointerLock();
    });
}

// Start everything up!
initEngine();
animate();
