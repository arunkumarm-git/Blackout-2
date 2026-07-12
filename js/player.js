import * as THREE from 'three';
import { state } from './state.js';
import { 
    WALK_SPEED, SPRINT_SPEED, JUMP_FORCE, GRAVITY, BOUNDARY_RADIUS,
    STAMINA_MAX, STAMINA_DRAIN_RATE, STAMINA_REGEN_RATE, STAMINA_EXHAUSTED_THRESHOLD,
    STATE_PLAY, WIN_TARGET
} from './constants.js';
import { audioSystem } from './audio.js';
import { getTerrainHeight } from './environment.js';
import { triggerHUDAlert, triggerFearCaption } from './ui.js';
import { spawnCaptureParticles } from './ghosts.js';

export function setupInputControls() {
    window.addEventListener('keydown', (e) => {
        if (state.isInCutscene) return;
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') state.keys.w = true;
        if (k === 'a' || k === 'arrowleft') state.keys.a = true;
        if (k === 's' || k === 'arrowdown') state.keys.s = true;
        if (k === 'd' || k === 'arrowright') state.keys.d = true;
        if (k === 'shift') state.keys.shift = true;
        if (k === ' ') { e.preventDefault(); state.keys.space = true; }

        if (k === 'tab') {
            e.preventDefault();
            toggleNightVision();
        }
        if (k === 'f') {
            toggleFlashlight();
        }
        if (k === 'e') {
            if (state.interactWithCampfire) {
                state.interactWithCampfire();
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') state.keys.w = false;
        if (k === 'a' || k === 'arrowleft') state.keys.a = false;
        if (k === 's' || k === 'arrowdown') state.keys.s = false;
        if (k === 'd' || k === 'arrowright') state.keys.d = false;
        if (k === 'shift') state.keys.shift = false;
        if (k === ' ') state.keys.space = false;
    });

    document.addEventListener('pointerlockchange', () => {
        const resumeScreen = document.getElementById('resume-screen');
        if (document.pointerLockElement === document.body) {
            if (resumeScreen) resumeScreen.classList.add('hidden');
            if (state.gameState === STATE_PLAY) {
                state.isPaused = false;
                audioSystem.resumeAll();
                state.clock.getDelta(); // discard large delta from pause
            }
        } else {
            if (state.gameState === STATE_PLAY && !state.isInCutscene) {
                state.isPaused = true;
                if (resumeScreen) resumeScreen.classList.remove('hidden');
                audioSystem.stopAll();
                // Reset movement keys to prevent stuck movement on resume
                state.keys.w = false; state.keys.a = false; state.keys.s = false; state.keys.d = false;
                state.keys.shift = false; state.keys.space = false;
            }
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (document.pointerLockElement !== document.body || state.gameState !== STATE_PLAY || state.isInCutscene) return;

        const sensitivity = 0.0022;
        state.mouseLook.yaw -= e.movementX * sensitivity;
        state.mouseLook.pitch -= e.movementY * sensitivity;
        state.mouseLook.pitch = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, state.mouseLook.pitch));

        state.playerGroup.rotation.y = state.mouseLook.yaw;
        state.camera.rotation.x = state.mouseLook.pitch;
    });

    window.addEventListener('contextmenu', e => e.preventDefault());

    window.addEventListener('mousedown', (e) => {
        if (state.isInCutscene) return;
        if (document.pointerLockElement !== document.body) return;
        if (e.button === 0) {
            fireCameraFlash();
        } else if (e.button === 2) {
            toggleFlashlight();
        }
    });
}

export function toggleFlashlight() {
    if (state.gameState !== STATE_PLAY) return;
    if (state.batteryLevelValue <= 0) return;

    state.flashlightActive = !state.flashlightActive;
    state.flashlight.intensity = state.flashlightActive ? 2.8 : 0;
    audioSystem.playShutter();
}

export function toggleNightVision() {
    if (state.gameState !== STATE_PLAY) return;

    state.nightVisionActive = !state.nightVisionActive;
    if (state.nightVisionActive) {
        document.body.classList.add('night-vision');
    } else {
        document.body.classList.remove('night-vision');
    }
    audioSystem.playShutter();
}

export function repelPlayer(pos) {
    const angle = Math.atan2(pos.z, pos.x);
    state.playerGroup.position.x = Math.cos(angle) * (BOUNDARY_RADIUS - 1.2);
    state.playerGroup.position.z = Math.sin(angle) * (BOUNDARY_RADIUS - 1.2);

    audioSystem.playBoundaryZap();
    state.shakeStrength = 0.48;

    if (state.boundaryMaterial) {
        state.boundaryMaterial.opacity = 0.85;
    }

    triggerHUDAlert("BOUNDARY SPELL REPELLING YOU");
    triggerFearCaption("boundary");
}

export function updatePlayerMovement(deltaTime) {
    if (state.gameState !== STATE_PLAY || state.isInCutscene) return;

    state.moveForward.set(0, 0, -1).applyQuaternion(state.playerGroup.quaternion);
    state.moveRight.set(1, 0, 0).applyQuaternion(state.playerGroup.quaternion);
    
    state.moveForward.y = 0;
    state.moveForward.normalize();
    state.moveRight.y = 0;
    state.moveRight.normalize();

    state.playerMoveDirection.set(0, 0, 0);
    if (state.keys.w) state.playerMoveDirection.add(state.moveForward);
    if (state.keys.s) state.playerMoveDirection.sub(state.moveForward);
    if (state.keys.d) state.playerMoveDirection.add(state.moveRight);
    if (state.keys.a) state.playerMoveDirection.sub(state.moveRight);

    // --- STAMINA SYSTEM ---
    const wantsToSprint = state.keys.shift && state.playerMoveDirection.lengthSq() > 0;
    let isSprinting = false;

    if (state.isExhausted) {
        // Must regen to 30% before sprinting again
        if (state.stamina >= 30.0) {
            state.isExhausted = false;
        }
    }

    if (wantsToSprint && !state.isExhausted && state.stamina > STAMINA_EXHAUSTED_THRESHOLD) {
        isSprinting = true;
        state.stamina = Math.max(0, state.stamina - STAMINA_DRAIN_RATE * deltaTime);
        if (state.stamina <= STAMINA_EXHAUSTED_THRESHOLD) {
            state.isExhausted = true;
            triggerFearCaption('exhausted');
        }
    } else if (state.playerMoveDirection.lengthSq() > 0) {
        // Walking: regen slower
        state.stamina = Math.min(STAMINA_MAX, state.stamina + STAMINA_REGEN_RATE * 0.6 * deltaTime);
    } else {
        // Standing still: regen faster
        state.stamina = Math.min(STAMINA_MAX, state.stamina + STAMINA_REGEN_RATE * deltaTime);
    }

    // Exhausted panting sound
    if (state.isExhausted) {
        state.exhaustPantTimer -= deltaTime;
        if (state.exhaustPantTimer <= 0) {
            audioSystem.playExhaustedPant();
            state.exhaustPantTimer = 0.6 + Math.random() * 0.3;
        }
    }

    const isMoving = state.playerMoveDirection.lengthSq() > 0;

    if (isMoving) {
        state.playerMoveDirection.normalize();
        
        const speed = isSprinting ? SPRINT_SPEED : WALK_SPEED;
        state.tempPlayerPos.copy(state.playerGroup.position).addScaledVector(state.playerMoveDirection, speed * deltaTime);
        
        const tempDist = Math.sqrt(state.tempPlayerPos.x * state.tempPlayerPos.x + state.tempPlayerPos.z * state.tempPlayerPos.z);
        if (tempDist < BOUNDARY_RADIUS) {
            // Sliding collision resolution: push player out of obstacles and allow sliding
            for (let i = 0; i < state.treeColliders.length; i++) {
                const collider = state.treeColliders[i];
                const dx = state.tempPlayerPos.x - collider.x;
                const dz = state.tempPlayerPos.z - collider.z;
                const distSq = dx*dx + dz*dz;
                const minDist = collider.r + 0.7;
                
                if (distSq < minDist * minDist) {
                    const dist = Math.sqrt(distSq);
                    const pushX = (dx / (dist || 1)) * (minDist - dist);
                    const pushZ = (dz / (dist || 1)) * (minDist - dist);
                    
                    state.tempPlayerPos.x += pushX;
                    state.tempPlayerPos.z += pushZ;
                }
            }
            // Double check distance after sliding push
            const slideDist = Math.sqrt(state.tempPlayerPos.x * state.tempPlayerPos.x + state.tempPlayerPos.z * state.tempPlayerPos.z);
            if (slideDist < BOUNDARY_RADIUS) {
                state.playerGroup.position.copy(state.tempPlayerPos);
            } else {
                repelPlayer(state.tempPlayerPos);
            }
        } else {
            repelPlayer(state.tempPlayerPos);
        }

        // Head bob effect (stronger when sprinting)
        if (state.isGrounded) {
            const bobSpeed = isSprinting ? 14.0 : 8.0;
            const bobAmount = isSprinting ? 0.06 : 0.03;
            state.headBobTimer += deltaTime * bobSpeed;
            state.camera.position.y = Math.sin(state.headBobTimer) * bobAmount;
        }

        // --- FOOTSTEP SOUNDS ---
        if (state.isGrounded) {
            const stepInterval = isSprinting ? 0.28 : 0.48;
            state.footstepTimer -= deltaTime;
            if (state.footstepTimer <= 0) {
                audioSystem.playFootstep(isSprinting);
                state.footstepTimer = stepInterval;
            }
        }
    } else {
        // Smoothly return camera to neutral when not moving
        state.headBobTimer = 0;
        state.footstepTimer = 0;
    }

    // --- JUMP PHYSICS ---
    const groundY = getTerrainHeight(state.playerGroup.position.x, state.playerGroup.position.z) + 1.6;

    // Jump trigger
    if (state.keys.space && state.isGrounded) {
        state.playerVelocityY = JUMP_FORCE;
        state.isGrounded = false;
        state.keys.space = false; // Consume input
    }

    if (!state.isGrounded) {
        // Apply gravity
        state.playerVelocityY -= GRAVITY * deltaTime;
        state.playerGroup.position.y += state.playerVelocityY * deltaTime;

        // Landing check
        if (state.playerGroup.position.y <= groundY) {
            state.playerGroup.position.y = groundY;
            state.playerVelocityY = 0;
            state.isGrounded = true;
        }
    } else {
        // Stick to terrain when grounded
        state.playerGroup.position.y = THREE.MathUtils.lerp(state.playerGroup.position.y, groundY, 0.15);
        if (Math.abs(state.playerGroup.position.y - groundY) < 0.1) {
            state.isGrounded = true;
        }
    }
}

export function fireCameraFlash() {
    if (state.gameState !== STATE_PLAY) return;
    if (state.flashCooldownTimer > 0) return;
    
    if (state.batteryLevelValue < state.batteryCostValue) {
        triggerHUDAlert("LOW BATTERY - RECHARGE NEEDED");
        return;
    }

    state.batteryLevelValue = Math.max(0, state.batteryLevelValue - state.batteryCostValue);
    state.flashCooldownTimer = state.flashCooldownDuration;

    const flashOverlay = document.getElementById('flash-overlay');
    if (flashOverlay) {
        flashOverlay.style.transition = 'none';
        flashOverlay.style.opacity = '1.0';
        flashOverlay.offsetHeight;
        flashOverlay.style.transition = 'opacity 0.5s ease-out';
        flashOverlay.style.opacity = '0';
    }

    state.flashIntensity = 18.0;
    state.playerFlashLight.intensity = state.flashIntensity;

    audioSystem.playShutter();
    audioSystem.playCharge();

    state.shakeStrength = 0.55;

    // Process altar cleansing & ghost stuns
    processFlashCombat();
}

export function processFlashCombat() {
    const viewDirection = new THREE.Vector3();
    state.camera.getWorldDirection(viewDirection);
    viewDirection.y = 0;
    viewDirection.normalize();

    const maxCombatDist = 30.0;
    const dotThreshold = 0.866; // 60-degree cone

    const filmCapturedText = document.getElementById('film-captured');

    // 1. Process Altar Cleansing (Concept: Stand within 6.0 units and photograph)
    let cleansedAltarThisFrame = false;
    for (let i = 0; i < state.altars.length; i++) {
        const altar = state.altars[i];
        if (altar.cleansed) continue;

        const dx = altar.x - state.playerGroup.position.x;
        const dz = altar.z - state.playerGroup.position.z;
        const dist = Math.sqrt(dx*dx + dz*dz);

        if (dist <= 6.0) {
            const toAltar = new THREE.Vector3(dx, 0, dz).normalize();
            const dot = viewDirection.dot(toAltar);

            if (dot >= 0.707) { // 90 degree FOV
                altar.cleansed = true;
                state.altarsCleansed++;
                if (state.triggerHappyTime) state.triggerHappyTime();
                if (filmCapturedText) filmCapturedText.textContent = state.altarsCleansed;
                cleansedAltarThisFrame = true;

                altar.crystalMat.color.setHex(0x00ff66);
                altar.light.color.setHex(0x00ff66);
                altar.particleMat.color.setHex(0x00ff66);

                audioSystem.playAltarChime();
                spawnCaptureParticles(new THREE.Vector3(altar.x, 2.3 + getTerrainHeight(altar.x, altar.z), altar.z));

                if (state.altarsCleansed >= WIN_TARGET) {
                    if (state.triggerVictory) {
                        setTimeout(state.triggerVictory, 1500);
                    }
                } else {
                    triggerHUDAlert(`CURSED ALTAR CLEANSED (${state.altarsCleansed}/3)`);
                    triggerFearCaption('cleansed');
                }
                break;
            }
        }
    }

    if (cleansedAltarThisFrame) return;

    // 2. Process Ghost Stun / Capture
    for (let i = 0; i < state.ghosts.length; i++) {
        const ghost = state.ghosts[i];
        if (ghost.state === 'dying' || ghost.state === 'dead') continue;

        const gPos = ghost.mesh.position;
        const dx = gPos.x - state.playerGroup.position.x;
        const dz = gPos.z - state.playerGroup.position.z;
        const dist = Math.sqrt(dx*dx + dz*dz);

        if (dist <= maxCombatDist) {
            const toGhost = new THREE.Vector3(dx, 0, dz).normalize();
            const dot = viewDirection.dot(toGhost);

            if (dot >= dotThreshold) {
                if (ghost.state === 'drifting' || ghost.state === 'chasing') {
                    ghost.state = 'stunned';
                    ghost.stunTimer = 2.6;
                    ghost.bodyMat.color.setHex(0xffaa00);
                    ghost.light.color.setHex(0xffaa00);
                    audioSystem.playStunSizzle();
                    triggerHUDAlert("ENTITY STUNNED - PHOTOGRAPH AGAIN TO DISSOLVE");
                } 
                else if (ghost.state === 'stunned') {
                    ghost.state = 'dying';
                    ghost.deathTimer = 0.0;
                    spawnCaptureParticles(gPos.clone());
                    audioSystem.playMoan();
                    state.ghostsCaptured++;
                    if (state.triggerHappyTime) state.triggerHappyTime();
                    
                    const GHOST_CAPTURE_CAP = 5;
                    if (state.ghostsCaptured >= GHOST_CAPTURE_CAP) {
                        triggerHUDAlert(`ALL SPIRITS BANISHED (${state.ghostsCaptured}/${GHOST_CAPTURE_CAP}) — FIND THE ALTARS`);
                    } else {
                        triggerHUDAlert(`ENTITY DISSOLVED (${state.ghostsCaptured}/${GHOST_CAPTURE_CAP})`);
                    }
                    
                    state.fearCaptionCooldown = 0;
                    triggerFearCaption('dissolved');
                }
            }
        }
    }
}
