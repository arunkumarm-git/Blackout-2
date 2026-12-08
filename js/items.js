import * as THREE from 'three';
import { state, BATTERY_SPAWN_COORDS, HOLY_GEM_SPAWN_COORDS, CAMPFIRE_COORDS, ALTAR_COORDS } from './state.js';
import { WIN_TARGET, STATE_PLAY } from './constants.js';
import { audioSystem } from './audio.js';
import { getTerrainHeight, getGlowTexture } from './environment.js';
import { triggerHUDAlert, triggerFearCaption } from './ui.js';
import { spawnCaptureParticles } from './ghosts.js';

// ==========================================
// ALTARS (New Objective)
// ==========================================
export function spawnCursedAltars() {
    state.altars = [];
    ALTAR_COORDS.forEach((coord, idx) => {
        const y = getTerrainHeight(coord.x, coord.z);
        const altarGroup = new THREE.Group();
        altarGroup.position.set(coord.x, y, coord.z);

        const baseMat = new THREE.MeshStandardMaterial({ color: 0x2d2d35, roughness: 0.9, flatShading: true });
        const baseGeo = new THREE.BoxGeometry(2.4, 0.5, 2.4);
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 0.25;
        base.receiveShadow = true;
        base.castShadow = true;
        altarGroup.add(base);

        const pillarGeo = new THREE.CylinderGeometry(0.3, 0.55, 1.8, 4);
        const pillar = new THREE.Mesh(pillarGeo, baseMat);
        pillar.position.y = 1.15;
        pillar.receiveShadow = true;
        pillar.castShadow = true;
        altarGroup.add(pillar);

        const crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
        const crystalMat = new THREE.MeshBasicMaterial({
            color: 0xaa22ff,
            transparent: true,
            opacity: 0.85
        });
        const crystal = new THREE.Mesh(crystalGeo, crystalMat);
        crystal.position.set(0, 2.3, 0);
        altarGroup.add(crystal);

        const altarLight = new THREE.PointLight(0xaa22ff, 1.8, 12, 1.5);
        altarLight.position.set(0, 2.3, 0);
        altarLight.castShadow = false;
        altarGroup.add(altarLight);

        // Tall vertical landmark glow sprite so altars are visible landmarks through forest fog
        const beaconMat = new THREE.SpriteMaterial({
            map: getGlowTexture(),
            color: 0xbb44ff,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const beaconSprite = new THREE.Sprite(beaconMat);
        beaconSprite.position.set(0, 4.4, 0);
        beaconSprite.scale.set(2.4, 6.2, 1);
        altarGroup.add(beaconSprite);

        const pCount = 15;
        const partGeo = new THREE.BufferGeometry();
        const positions = new Float32Array(pCount * 3);
        const velocities = [];

        for (let p = 0; p < pCount; p++) {
            positions[p * 3] = (Math.random() - 0.5) * 0.8;
            positions[p * 3 + 1] = 0.5 + Math.random() * 1.8;
            positions[p * 3 + 2] = (Math.random() - 0.5) * 0.8;
            velocities.push(new THREE.Vector3(
                (Math.random() - 0.5) * 0.2,
                0.3 + Math.random() * 0.5,
                (Math.random() - 0.5) * 0.2
            ));
        }

        partGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const partMat = new THREE.PointsMaterial({
            color: 0xaa22ff,
            size: 0.14,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending
        });
        const particles = new THREE.Points(partGeo, partMat);
        altarGroup.add(particles);

        state.scene.add(altarGroup);
        state.treeColliders.push({ x: coord.x, z: coord.z, r: 1.3 });

        state.altars.push({
            group: altarGroup,
            light: altarLight,
            beaconSprite: beaconSprite,
            beaconMat: beaconMat,
            crystal: crystal,
            crystalMat: crystalMat,
            particles: particles,
            particlePositions: positions,
            particleVelocities: velocities,
            particleMat: partMat,
            x: coord.x,
            z: coord.z,
            cleansed: false
        });
    });
}

export function updateAltars(deltaTime, time) {
    state.altars.forEach(altar => {
        if (!altar.cleansed) {
            altar.crystal.rotation.y += deltaTime * 2.0;
            altar.crystal.rotation.x = Math.sin(time * 2.0) * 0.15;
            altar.crystal.position.y = 2.3 + Math.sin(time * 3.5) * 0.08;

            const pos = altar.particles.geometry.attributes.position.array;
            const vels = altar.particleVelocities;
            for (let i = 0; i < vels.length; i++) {
                pos[i * 3 + 1] += vels[i].y * deltaTime;
                pos[i * 3] += vels[i].x * deltaTime;
                pos[i * 3 + 2] += vels[i].z * deltaTime;

                if (pos[i * 3 + 1] > 2.8) {
                    pos[i * 3] = (Math.random() - 0.5) * 0.8;
                    pos[i * 3 + 1] = 0.5;
                    pos[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
                }
            }
            altar.particles.geometry.attributes.position.needsUpdate = true;
            altar.light.intensity = 1.4 + Math.sin(time * 8.0) * 0.35;
        } else {
            altar.crystal.rotation.y += deltaTime * 0.4;
            altar.crystal.position.y = 2.3 + Math.sin(time * 0.8) * 0.02;
        }
    });
}

// ==========================================
// BATTERY PACKS
// ==========================================
export function spawnBatteryPacks() {
    state.batteryPacks = [];
    BATTERY_SPAWN_COORDS.forEach((coord) => {
        const y = getTerrainHeight(coord.x, coord.z);
        const battGroup = new THREE.Group();
        battGroup.position.set(coord.x, y + 0.35, coord.z);

        const battGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.45, 6);
        const battMat = new THREE.MeshStandardMaterial({
            color: 0xffcc00,
            emissive: 0xffaa00,
            emissiveIntensity: 0.65,
            roughness: 0.2,
            metalness: 0.8,
            flatShading: true
        });
        const mesh = new THREE.Mesh(battGeo, battMat);
        mesh.castShadow = true;
        battGroup.add(mesh);

        const capGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.08, 5);
        const capMat = new THREE.MeshStandardMaterial({ color: 0xaa5522, metalness: 0.9 });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 0.25;
        battGroup.add(cap);

        const glowMat = new THREE.SpriteMaterial({
            map: getGlowTexture(),
            color: 0xffcc00,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const glowSprite = new THREE.Sprite(glowMat);
        glowSprite.scale.set(1.5, 1.5, 1);
        battGroup.add(glowSprite);

        state.scene.add(battGroup);

        state.batteryPacks.push({
            mesh: battGroup,
            light: null,
            glowSprite: glowSprite,
            x: coord.x,
            z: coord.z,
            collected: false,
            respawnTimer: 0.0,
            active: true
        });
    });
}

export function updateBatteryPacks(deltaTime, time) {
    const playerX = state.playerGroup.position.x;
    const playerZ = state.playerGroup.position.z;

    state.batteryPacks.forEach(batt => {
        if (!batt.active) return;
        if (batt.collected) {
            batt.respawnTimer -= deltaTime;
            if (batt.respawnTimer <= 0.0) {
                batt.collected = false;
                batt.mesh.visible = true;
                if (batt.light) batt.light.intensity = 1.2;
                batt.respawnTimer = 0.0;
            }
        } else {
            batt.mesh.rotation.y += deltaTime * 1.5;
            batt.mesh.position.y = (getTerrainHeight(batt.x, batt.z) + 0.45) + Math.sin(time * 3.0) * 0.08;

            const dx = playerX - batt.x;
            const dz = playerZ - batt.z;
            const dist = Math.sqrt(dx*dx + dz*dz);

            if (dist < 1.8) {
                batt.collected = true;
                batt.mesh.visible = false;
                if (batt.light) batt.light.intensity = 0;
                
                let respawnDuration = 22.0;
                if (state.selectedDifficulty === 'easy') respawnDuration = 12.0;
                else if (state.selectedDifficulty === 'hard') respawnDuration = 35.0;
                batt.respawnTimer = respawnDuration;

                state.batteryLevelValue = Math.min(100.0, state.batteryLevelValue + 40.0);
                audioSystem.playBatteryChime();
                triggerHUDAlert("BATTERY COLLECTED (+40%)");
            }
        }
    });
}

// ==========================================
// HOLY GEMS
// ==========================================
export function spawnHolyGems() {
    state.holyGems = [];
    HOLY_GEM_SPAWN_COORDS.forEach((coord) => {
        const y = getTerrainHeight(coord.x, coord.z);
        const gemGroup = new THREE.Group();
        gemGroup.position.set(coord.x, y + 0.35, coord.z);

        const gemGeo = new THREE.OctahedronGeometry(0.22, 0);
        const gemMat = new THREE.MeshStandardMaterial({
            color: 0x55eeff,
            emissive: 0x2299cc,
            emissiveIntensity: 0.9,
            roughness: 0.1,
            metalness: 0.9,
            flatShading: true
        });
        const mesh = new THREE.Mesh(gemGeo, gemMat);
        mesh.castShadow = true;
        gemGroup.add(mesh);

        const glowMat = new THREE.SpriteMaterial({
            map: getGlowTexture(),
            color: 0x55eeff,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const glowSprite = new THREE.Sprite(glowMat);
        glowSprite.scale.set(1.6, 1.6, 1);
        gemGroup.add(glowSprite);

        state.scene.add(gemGroup);

        state.holyGems.push({
            mesh: gemGroup,
            light: null,
            glowSprite: glowSprite,
            x: coord.x,
            z: coord.z,
            collected: false,
            respawnTimer: 0.0,
            active: true
        });
    });
}

export function updateHolyGems(deltaTime, time) {
    const playerX = state.playerGroup.position.x;
    const playerZ = state.playerGroup.position.z;

    state.holyGems.forEach(gem => {
        if (!gem.active) return;
        if (gem.collected) {
            gem.respawnTimer -= deltaTime;
            if (gem.respawnTimer <= 0.0) {
                gem.collected = false;
                gem.mesh.visible = true;
                if (gem.light) gem.light.intensity = 1.4;
                gem.respawnTimer = 0.0;
            }
        } else {
            gem.mesh.rotation.y += deltaTime * 2.0;
            gem.mesh.rotation.x += deltaTime * 0.5;
            gem.mesh.position.y = (getTerrainHeight(gem.x, gem.z) + 0.45) + Math.sin(time * 3.5) * 0.08;

            const dx = playerX - gem.x;
            const dz = playerZ - gem.z;
            const dist = Math.sqrt(dx*dx + dz*dz);

            if (dist < 1.8) {
                gem.collected = true;
                gem.mesh.visible = false;
                if (gem.light) gem.light.intensity = 0;
                
                let respawnDuration = 30.0;
                if (state.selectedDifficulty === 'easy') respawnDuration = 16.0;
                else if (state.selectedDifficulty === 'hard') respawnDuration = 45.0;
                gem.respawnTimer = respawnDuration;

                state.flashCooldownTimer = 0.0;
                state.batteryLevelValue = 100.0;
                state.warmth = Math.min(100.0, state.warmth + 20.0);
                
                audioSystem.playBatteryChime();
                triggerHUDAlert("ENERGY CRYSTAL — FULL BATTERY & +20% WARMTH");
            }
        }
    });
}

// ==========================================
// CAMPFIRES
// ==========================================
export function spawnCampfires() {
    state.campfires = [];
    CAMPFIRE_COORDS.forEach((coord) => {
        const y = getTerrainHeight(coord.x, coord.z);
        const campGroup = new THREE.Group();
        campGroup.position.set(coord.x, y, coord.z);

        const stoneMat = new THREE.MeshStandardMaterial({ color: 0x333333, flatShading: true });
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const stoneGeo = new THREE.DodecahedronGeometry(0.3, 0);
            const stone = new THREE.Mesh(stoneGeo, stoneMat);
            stone.position.set(Math.cos(angle) * 0.9, 0.1, Math.sin(angle) * 0.9);
            campGroup.add(stone);
        }

        const logMat = new THREE.MeshStandardMaterial({ color: 0x221105, flatShading: true });
        const logGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.2, 5);
        
        const log1 = new THREE.Mesh(logGeo, logMat);
        log1.rotation.set(0, 0, Math.PI / 4);
        log1.position.y = 0.25;
        campGroup.add(log1);

        const log2 = new THREE.Mesh(logGeo, logMat);
        log2.rotation.set(Math.PI / 4, 0, 0);
        log2.position.y = 0.25;
        campGroup.add(log2);

        const fireLight = new THREE.PointLight(0xff7722, 2.5, 20, 1.2);
        fireLight.position.set(0, 0.6, 0);
        fireLight.castShadow = false;
        campGroup.add(fireLight);

        const pCount = 20;
        const partGeo = new THREE.BufferGeometry();
        const positions = new Float32Array(pCount * 3);
        const velocities = [];

        for (let p = 0; p < pCount; p++) {
            positions[p * 3] = (Math.random() - 0.5) * 0.4;
            positions[p * 3 + 1] = 0.2 + Math.random() * 1.5;
            positions[p * 3 + 2] = (Math.random() - 0.5) * 0.4;
            velocities.push(new THREE.Vector3(
                (Math.random() - 0.5) * 0.3,
                0.8 + Math.random() * 1.0,
                (Math.random() - 0.5) * 0.3
            ));
        }

        partGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const partMat = new THREE.PointsMaterial({
            color: 0xffaa00,
            size: 0.16,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending
        });

        const firePoints = new THREE.Points(partGeo, partMat);
        campGroup.add(firePoints);

        // Ember core glow
        const emberMat = new THREE.MeshStandardMaterial({
            color: 0x331100,
            emissive: 0xff5500,
            emissiveIntensity: coord.startLit ? 1.4 : 0.15,
            roughness: 0.9
        });
        const emberMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), emberMat);
        emberMesh.position.y = 0.14;
        campGroup.add(emberMesh);

        state.scene.add(campGroup);

        const initiallyLit = Boolean(coord.startLit);
        fireLight.intensity = initiallyLit ? 2.5 : 0;
        firePoints.visible = initiallyLit;

        state.campfires.push({
            group: campGroup,
            light: fireLight,
            emberMat: emberMat,
            particles: firePoints,
            particlePositions: positions,
            particleVelocities: velocities,
            x: coord.x,
            z: coord.z,
            startLit: initiallyLit,
            lit: initiallyLit,
            burnTime: initiallyLit ? 65.0 : 0.0
        });

        state.treeColliders.push({ x: coord.x, z: coord.z, r: 1.1 });
    });
}

export function updateCampfireParticles(deltaTime) {
    state.campfires.forEach(camp => {
        if (!camp.lit) {
            camp.light.intensity = 0;
            camp.particles.visible = false;
            if (camp.emberMat) camp.emberMat.emissiveIntensity = 0.15;
            return;
        }

        camp.burnTime -= deltaTime;
        if (camp.burnTime <= 0.0) {
            camp.lit = false;
            camp.burnTime = 0.0;
            camp.light.intensity = 0;
            camp.particles.visible = false;
            if (camp.emberMat) camp.emberMat.emissiveIntensity = 0.15;
            triggerHUDAlert("CAMPFIRE HAS BURNT OUT!");
            return;
        }

        camp.particles.visible = true;
        if (camp.emberMat) camp.emberMat.emissiveIntensity = 1.4;

        const pos = camp.particles.geometry.attributes.position.array;
        const vels = camp.particleVelocities;

        for (let i = 0; i < vels.length; i++) {
            pos[i * 3] += vels[i].x * deltaTime;
            pos[i * 3 + 1] += vels[i].y * deltaTime;
            pos[i * 3 + 2] += vels[i].z * deltaTime;

            if (pos[i * 3 + 1] > 1.8) {
                pos[i * 3] = (Math.random() - 0.5) * 0.3;
                pos[i * 3 + 1] = 0.25;
                pos[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
            }
        }
        camp.particles.geometry.attributes.position.needsUpdate = true;
        
        const fuelRatio = Math.min(1.0, camp.burnTime / 10.0);
        camp.light.intensity = (2.0 + Math.sin(state.clock.getElapsedTime() * 18 + camp.x) * 0.4) * fuelRatio;
    });
}

export function interactWithCampfire() {
    if (state.gameState !== STATE_PLAY) return;

    let closestCamp = null;
    let closestDist = Infinity;
    const playerX = state.playerGroup.position.x;
    const playerZ = state.playerGroup.position.z;

    state.campfires.forEach(camp => {
        const dx = playerX - camp.x;
        const dz = playerZ - camp.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        if (dist < closestDist) {
            closestDist = dist;
            closestCamp = camp;
        }
    });

    if (closestCamp && closestDist <= 3.6) {
        state.onboarding.campfireUsed = true;
        if (!closestCamp.lit) {
            closestCamp.lit = true;
            closestCamp.burnTime = 45.0;
            closestCamp.light.intensity = 2.5;
            closestCamp.particles.visible = true;
            audioSystem.playBatteryChime();
            triggerHUDAlert("CAMPFIRE IGNITED — WARMTH & SAFE ZONE ACTIVE");
        } else {
            closestCamp.burnTime = Math.min(65.0, closestCamp.burnTime + 20.0);
            audioSystem.playBatteryChime();
            triggerHUDAlert("CAMPFIRE REFUELLED (+20s)");
        }
    }
}

export function updateInteractionPrompts() {
    const interactPrompt = document.getElementById('interact-prompt');
    if (!interactPrompt) return;

    if (state.gameState !== STATE_PLAY || state.isPaused || state.isInCutscene) {
        interactPrompt.classList.remove('show');
        interactPrompt.classList.add('hidden');
        return;
    }

    let closestCamp = null;
    let closestDist = Infinity;
    const playerX = state.playerGroup.position.x;
    const playerZ = state.playerGroup.position.z;

    state.campfires.forEach(camp => {
        const dx = playerX - camp.x;
        const dz = playerZ - camp.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        if (dist < closestDist) {
            closestDist = dist;
            closestCamp = camp;
        }
    });

    if (closestCamp && closestDist <= 3.6) {
        interactPrompt.classList.remove('hidden');
        if (!closestCamp.lit) {
            interactPrompt.textContent = state.isTouchDevice
                ? "TAP [USE] TO LIGHT CAMPFIRE"
                : "PRESS [E] TO LIGHT CAMPFIRE";
            interactPrompt.classList.add('show');
        } else {
            interactPrompt.textContent = state.isTouchDevice
                ? `CAMPFIRE LIT (${Math.ceil(closestCamp.burnTime)}s) — TAP [USE] TO REFUEL`
                : `CAMPFIRE LIT (${Math.ceil(closestCamp.burnTime)}s) — PRESS [E] TO REFUEL`;
            interactPrompt.classList.add('show');
        }
        return;
    }

    // Check proximity to un-cleansed Cursed Altars
    let closestAltarDist = Infinity;
    state.altars.forEach(altar => {
        if (altar.cleansed) return;
        const dx = playerX - altar.x;
        const dz = playerZ - altar.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        if (dist < closestAltarDist) closestAltarDist = dist;
    });

    if (closestAltarDist <= 6.5) {
        interactPrompt.classList.remove('hidden');
        interactPrompt.textContent = state.isTouchDevice
            ? "AIM AT CRYSTAL & TAP [FLASH] TO CLEANSE"
            : "AIM AT CRYSTAL & [LEFT-CLICK] FLASH TO CLEANSE";
        interactPrompt.classList.add('show');
    } else {
        interactPrompt.classList.remove('show');
        interactPrompt.classList.add('hidden');
    }
}

// Write the function bindings to state
state.interactWithCampfire = interactWithCampfire;
