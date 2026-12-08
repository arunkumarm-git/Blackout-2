import * as THREE from 'three';
import { state } from './state.js';
import { 
    GHOST_BRIDE, GHOST_QUEEN, GHOST_KEYKEEPER,
    STATE_PLAY, STATE_JUMPSCARE, BOUNDARY_RADIUS,
    PARTICLE_POOL_SIZE, PARTICLES_PER_SYSTEM, POST_JUMPSCARE_GRACE
} from './constants.js';
import { audioSystem } from './audio.js';
import { getTerrainHeight, getGlowTexture } from './environment.js';
import { triggerHUDAlert, triggerFearCaption, updateRadar } from './ui.js';

let ghostTextures = null;

// ==========================================
// GHOST MODEL BUILDERS (Stylized Low-Poly Horror)
// ==========================================
function buildReachingArm(bodyMat, side) {
    const armPivot = new THREE.Group();
    const upperGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.65, 5);
    const upper = new THREE.Mesh(upperGeo, bodyMat);
    upper.position.set(0, -0.25, -0.22);
    upper.rotation.x = Math.PI / 3;
    armPivot.add(upper);

    const clawGeo = new THREE.ConeGeometry(0.07, 0.25, 4);
    const claw = new THREE.Mesh(clawGeo, bodyMat);
    claw.position.set(0, -0.45, -0.52);
    claw.rotation.x = -Math.PI / 2;
    armPivot.add(claw);

    armPivot.position.set(side * 0.42, 0.58, 0);
    return armPivot;
}

export function createBrideMesh(bodyMat, coreMat) {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);

    // Tattered layered bridal gown
    const gownGeo = new THREE.ConeGeometry(0.58, 2.15, 7, 1, true);
    const gown = new THREE.Mesh(gownGeo, bodyMat);
    gown.position.y = -0.35;
    rig.add(gown);

    // Upper torso
    const torsoGeo = new THREE.CylinderGeometry(0.24, 0.34, 0.72, 6);
    const torso = new THREE.Mesh(torsoGeo, coreMat);
    torso.position.y = 0.48;
    rig.add(torso);

    // Jagged dress strips
    const stripGeo = new THREE.ConeGeometry(0.14, 0.85, 4);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const strip = new THREE.Mesh(stripGeo, bodyMat);
        strip.position.set(Math.cos(a) * 0.42, -1.25, Math.sin(a) * 0.42);
        strip.rotation.x = Math.PI;
        rig.add(strip);
    }

    // Head (slightly tilted)
    const headGeo = new THREE.IcosahedronGeometry(0.32, 1);
    const head = new THREE.Mesh(headGeo, coreMat);
    head.position.y = 1.05;
    head.rotation.z = 0.14;
    rig.add(head);

    // Flowing semi-transparent veil
    const veilGeo = new THREE.ConeGeometry(0.46, 1.55, 6, 1, true);
    const veilMat = new THREE.MeshStandardMaterial({
        color: 0xeaeaea,
        emissive: 0x222233,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        flatShading: true
    });
    const veil = new THREE.Mesh(veilGeo, veilMat);
    veil.position.set(0, 0.55, 0.08);
    rig.add(veil);

    // Withered crimson rose crown
    const flowerMat = new THREE.MeshBasicMaterial({ color: 0xff2255 });
    const flowerGeo = new THREE.DodecahedronGeometry(0.065, 0);
    for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2;
        const rose = new THREE.Mesh(flowerGeo, flowerMat);
        rose.position.set(Math.cos(angle) * 0.25, 1.24, Math.sin(angle) * 0.25);
        rig.add(rose);
    }

    const leftArm = buildReachingArm(coreMat, -1);
    const rightArm = buildReachingArm(coreMat, 1);
    rig.add(leftArm, rightArm);

    group.userData.animParts = { rig, leftArm, rightArm, head };
    return group;
}

export function createQueenMesh(bodyMat, coreMat) {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);

    // Tall imposing cloak & jagged flared base
    const robeGeo = new THREE.CylinderGeometry(0.22, 0.72, 2.55, 6, 1, true);
    const robe = new THREE.Mesh(robeGeo, bodyMat);
    robe.position.y = -0.25;
    rig.add(robe);

    // Spiked shoulder pauldrons
    const pauldronGeo = new THREE.ConeGeometry(0.22, 0.55, 4);
    const pL = new THREE.Mesh(pauldronGeo, coreMat);
    pL.position.set(-0.42, 0.75, 0);
    pL.rotation.z = 0.65;
    const pR = new THREE.Mesh(pauldronGeo, coreMat);
    pR.position.set(0.42, 0.75, 0);
    pR.rotation.z = -0.65;
    rig.add(pL, pR);

    // Head
    const headGeo = new THREE.IcosahedronGeometry(0.34, 1);
    const head = new THREE.Mesh(headGeo, coreMat);
    head.position.y = 1.1;
    rig.add(head);

    // Obsidian Horned Halo Crown
    const spikeGeo = new THREE.ConeGeometry(0.045, 0.58, 4);
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0x3b1e59, emissive: 0x441188, flatShading: true });
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const spike = new THREE.Mesh(spikeGeo, spikeMat);
        spike.position.set(Math.cos(angle) * 0.27, 1.32, Math.sin(angle) * 0.27);
        spike.rotation.z = -angle + Math.PI / 2;
        spike.rotation.x = Math.PI / 6;
        rig.add(spike);
    }

    // Orbiting shadow shards
    const shardRing = new THREE.Group();
    const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const shard = new THREE.Mesh(shardGeo, spikeMat);
        shard.position.set(Math.cos(a) * 0.75, -0.1, Math.sin(a) * 0.75);
        shardRing.add(shard);
    }
    rig.add(shardRing);

    const leftArm = buildReachingArm(bodyMat, -1);
    const rightArm = buildReachingArm(bodyMat, 1);
    rig.add(leftArm, rightArm);

    group.userData.animParts = { rig, leftArm, rightArm, head, shardRing };
    return group;
}

export function createKeykeeperMesh(bodyMat, coreMat) {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);

    // Tattered hooded cloak
    const gownGeo = new THREE.CylinderGeometry(0.2, 0.56, 2.1, 6, 1, true);
    const gown = new THREE.Mesh(gownGeo, bodyMat);
    gown.position.y = -0.35;
    rig.add(gown);

    // Hunched hood + pale skull mask
    const hoodGeo = new THREE.ConeGeometry(0.42, 0.75, 5);
    const hood = new THREE.Mesh(hoodGeo, bodyMat);
    hood.position.set(0, 1.0, 0.05);
    hood.rotation.x = -0.25;
    rig.add(hood);

    const headGeo = new THREE.IcosahedronGeometry(0.3, 1);
    const head = new THREE.Mesh(headGeo, coreMat);
    head.position.set(0, 0.92, -0.08);
    rig.add(head);

    // Waist keys & iron ring
    const keyRingGroup = new THREE.Group();
    const keyMat = new THREE.MeshStandardMaterial({ color: 0x8f9aaa, emissive: 0x114444, metalness: 0.75, roughness: 0.35 });
    const keyGeo = new THREE.BoxGeometry(0.045, 0.28, 0.045);
    for (let i = 0; i < 4; i++) {
        const key = new THREE.Mesh(keyGeo, keyMat);
        key.position.set(-0.2 + i * 0.12, 0, 0);
        key.rotation.z = (i - 1.5) * 0.15;
        keyRingGroup.add(key);
    }
    keyRingGroup.position.set(0.15, -0.1, -0.38);
    rig.add(keyRingGroup);

    const leftArm = buildReachingArm(coreMat, -1);
    const rightArm = buildReachingArm(coreMat, 1);
    rig.add(leftArm, rightArm);

    group.userData.animParts = { rig, leftArm, rightArm, head, keyRingGroup };
    return group;
}

export function createGhostTexture(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    if (type === GHOST_BRIDE) {
        ctx.fillStyle = '#e8e8e8';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 3000; i++) {
            ctx.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#cccccc';
            ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
        ctx.fillStyle = 'rgba(150, 20, 20, 0.4)';
        for(let i=0; i<30; i++) {
            ctx.beginPath();
            ctx.arc(Math.random()*256, Math.random()*256, Math.random()*15, 0, Math.PI*2);
            ctx.fill();
        }
    } else if (type === GHOST_QUEEN) {
        ctx.fillStyle = '#111118';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#441166';
        ctx.lineWidth = 3;
        for (let i = 0; i < 80; i++) {
            ctx.beginPath();
            ctx.moveTo(Math.random() * 256, Math.random() * 256);
            ctx.lineTo(Math.random() * 256, Math.random() * 256);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(100, 100, 150, 0.2)';
        for(let i=0; i<40; i++) {
            ctx.beginPath();
            ctx.arc(Math.random()*256, Math.random()*256, Math.random()*10, 0, Math.PI*2);
            ctx.fill();
        }
    } else {
        ctx.fillStyle = '#3a2b1c'; 
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 500; i++) {
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(70, 30, 10, 0.7)' : 'rgba(20, 60, 30, 0.5)';
            ctx.beginPath();
            ctx.arc(Math.random() * 256, Math.random() * 256, Math.random() * 12, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
}

export function spawnGhost() {
    if (state.gameState !== STATE_PLAY) return;

    if (!ghostTextures) {
        ghostTextures = {
            [GHOST_BRIDE]: createGhostTexture(GHOST_BRIDE),
            [GHOST_QUEEN]: createGhostTexture(GHOST_QUEEN),
            [GHOST_KEYKEEPER]: createGhostTexture(GHOST_KEYKEEPER)
        };
    }

    const pos = getValidGhostPos(state.playerGroup.position.x, state.playerGroup.position.z, 38, 60);
    const x = pos.x;
    const z = pos.z;
    const y = getTerrainHeight(x, z) + 1.8;

    const ghostGroup = new THREE.Group();
    ghostGroup.position.set(x, y, z);

    const type = Math.floor(Math.random() * 3);
    let bodyMat, coreMat, colorHex, lightHex, speed;
    
    if (type === GHOST_BRIDE) {
        colorHex = 0xffffff;
        bodyMat = new THREE.MeshStandardMaterial({ map: ghostTextures[type], color: colorHex, transparent: true, opacity: 0.75, roughness: 0.8, emissive: 0x330000 });
        coreMat = new THREE.MeshStandardMaterial({ map: ghostTextures[type], color: colorHex, transparent: true, opacity: 0.9, roughness: 0.6, emissive: 0x220000 });
        lightHex = 0xffaacc;
        speed = 2.2 + Math.random() * 0.8;
    } else if (type === GHOST_QUEEN) {
        colorHex = 0x22222d;
        bodyMat = new THREE.MeshStandardMaterial({ map: ghostTextures[type], color: colorHex, transparent: true, opacity: 0.9, roughness: 0.2, metalness: 0.4, emissive: 0x110022 });
        coreMat = new THREE.MeshStandardMaterial({ map: ghostTextures[type], color: colorHex, transparent: true, opacity: 1.0, roughness: 0.4, emissive: 0x110022 });
        lightHex = 0x6633cc;
        speed = 4.6 + Math.random() * 1.2;
    } else {
        colorHex = 0x0f5b61;
        bodyMat = new THREE.MeshStandardMaterial({ map: ghostTextures[type], color: colorHex, transparent: true, opacity: 0.85, roughness: 0.9, emissive: 0x111100 });
        coreMat = new THREE.MeshStandardMaterial({ map: ghostTextures[type], color: colorHex, transparent: true, opacity: 1.0, roughness: 0.9, emissive: 0x111100 });
        lightHex = 0x00ccbb;
        speed = 3.6 + Math.random() * 0.9;
    }

    let ghostMesh;
    if (type === GHOST_BRIDE) {
        ghostMesh = createBrideMesh(bodyMat, coreMat);
    } else if (type === GHOST_QUEEN) {
        ghostMesh = createQueenMesh(bodyMat, coreMat);
    } else {
        ghostMesh = createKeykeeperMesh(bodyMat, coreMat);
    }
    ghostGroup.add(ghostMesh);

    const eyeGeo = new THREE.SphereGeometry(0.065, 6, 6);
    const eyeMat = new THREE.MeshBasicMaterial({ color: (type === GHOST_QUEEN) ? 0xffffff : 0xff1122 });
    
    const eyeLeft = new THREE.Mesh(eyeGeo, eyeMat);
    eyeLeft.position.set(-0.14, 1.02, -0.31);
    ghostGroup.add(eyeLeft);

    const eyeRight = new THREE.Mesh(eyeGeo, eyeMat);
    eyeRight.position.set(0.14, 1.02, -0.31);
    ghostGroup.add(eyeRight);

    // Lightweight additive spirit aura sprite (avoids extra shader PointLights on Chromebooks)
    const auraMat = new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: lightHex,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const auraSprite = new THREE.Sprite(auraMat);
    auraSprite.position.set(0, 0.4, 0);
    auraSprite.scale.set(2.8, 3.8, 1);
    ghostGroup.add(auraSprite);

    // Minimal light proxy object for unified color/intensity updates
    const gLight = (state.graphicsQuality === 'high')
        ? new THREE.PointLight(lightHex, 1.1, 10, 1.6)
        : { color: new THREE.Color(lightHex), intensity: 1.1, isVirtual: true };
    if (!gLight.isVirtual) {
        gLight.position.set(0, 0.5, 0);
        ghostGroup.add(gLight);
    }

    state.scene.add(ghostGroup);

    state.ghosts.push({
        mesh: ghostGroup,
        animParts: ghostMesh.userData.animParts || null,
        auraMat: auraMat,
        bodyMat: bodyMat,
        coreMat: coreMat,
        eyeMat: eyeMat,
        light: gLight,
        type: type,
        speed: speed,
        state: 'drifting',
        angleOffset: Math.random() * Math.PI * 2,
        stunTimer: 0.0,
        deathTimer: 0.0,
        respawnTimer: 0.0,
        originalColorHex: colorHex,
        originalLightHex: lightHex,
        invisible: false,
        invisibilityTimer: (type === GHOST_BRIDE) ? (3.0 + Math.random() * 5.0) : 0.0,
        lastFootprintTime: 0.0,
        footprintSide: 0,
        warpTimer: (type === GHOST_QUEEN) ? (5.0 + Math.random() * 4.0) : 0.0,
        turnAwayTimer: 0.0
    });
}

export function spawnGhostFootprint(x, z, angle, side) {
    try {
        const fpGeo = new THREE.PlaneGeometry(0.32, 0.48);
        const fpMat = new THREE.MeshBasicMaterial({
            color: 0x00ff44,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const fpMesh = new THREE.Mesh(fpGeo, fpMat);
        
        fpMesh.rotation.x = -Math.PI / 2;
        fpMesh.rotation.z = -angle;

        const lateralOffset = (side === 0) ? -0.22 : 0.22;
        const forwardOffset = 0.15;
        
        const offset = new THREE.Vector3(lateralOffset, 0, forwardOffset);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        
        const fx = x + offset.x;
        const fz = z + offset.z;
        const fy = getTerrainHeight(fx, fz) + 0.02;

        fpMesh.position.set(fx, fy, fz);
        state.scene.add(fpMesh);

        state.footprints.push({
            mesh: fpMesh,
            material: fpMat,
            timer: 7.0,
            maxTime: 7.0
        });
    } catch (e) {
        console.warn("Error spawning footprint:", e);
    }
}

export function getValidGhostPos(playerX, playerZ, baseDistMin, baseDistMax) {
    let attempts = 0;
    let x, z;
    const maxBoundary = BOUNDARY_RADIUS - 3.0;
    do {
        const angle = Math.random() * Math.PI * 2;
        const dist = baseDistMin + Math.random() * (baseDistMax - baseDistMin);
        x = playerX + Math.cos(angle) * dist;
        z = playerZ + Math.sin(angle) * dist;
        attempts++;
    } while (Math.sqrt(x*x + z*z) > maxBoundary && attempts < 15);
    
    if (attempts >= 15) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * 30;
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
    }
    return { x, z };
}

export function updateGhosts(deltaTime, time) {
    let closestDist = Infinity;
    const playerX = state.playerGroup.position.x;
    const playerZ = state.playerGroup.position.z;

    // 1. Update footprint meshes
    for (let j = state.footprints.length - 1; j >= 0; j--) {
        const fp = state.footprints[j];
        fp.timer -= deltaTime;
        if (fp.timer <= 0) {
            state.scene.remove(fp.mesh);
            fp.mesh.geometry.dispose();
            fp.mesh.material.dispose();
            state.footprints.splice(j, 1);
        } else {
            fp.material.opacity = (fp.timer / fp.maxTime) * 0.85;
        }
    }

    const baseDetectionRange = state.flashlightActive ? 30.0 : 12.0;

    let anyGhostAimed = false;
    let closestActiveDist = Infinity;

    for (let i = state.ghosts.length - 1; i >= 0; i--) {
        const ghost = state.ghosts[i];
        
        if (ghost.state === 'dead') {
            ghost.respawnTimer -= deltaTime;
            if (ghost.respawnTimer <= 0.0) {
                const pos = getValidGhostPos(playerX, playerZ, 38, 60);
                const x = pos.x;
                const z = pos.z;
                const y = getTerrainHeight(x, z) + 1.8;
                ghost.mesh.position.set(x, y, z);
                
                ghost.state = 'drifting';
                ghost.mesh.scale.set(1, 1, 1);
                ghost.mesh.visible = true;
                ghost.light.intensity = 1.1;
                if (ghost.auraMat) ghost.auraMat.color.setHex(ghost.originalLightHex);
                ghost.stunTimer = 0.0;
                ghost.deathTimer = 0.0;
                ghost.bodyMat.color.setHex(ghost.originalColorHex);
                ghost.light.color.setHex(ghost.originalLightHex);
                ghost.bodyMat.opacity = (ghost.type === GHOST_BRIDE) ? 0.75 : (ghost.type === GHOST_QUEEN) ? 0.9 : 0.85;
                ghost.coreMat.opacity = (ghost.type === GHOST_BRIDE) ? 0.9 : 1.0;
                ghost.eyeMat.color.setHex((ghost.type === GHOST_QUEEN) ? 0xffffff : 0xff1122);
                
                ghost.invisible = false;
                ghost.invisibilityTimer = (ghost.type === GHOST_BRIDE) ? (3.0 + Math.random() * 5.0) : 0.0;
                ghost.lastFootprintTime = 0.0;
                ghost.footprintSide = 0;
                ghost.warpTimer = (ghost.type === GHOST_QUEEN) ? (5.0 + Math.random() * 4.0) : 0.0;
                ghost.turnAwayTimer = 0.0;
            }
            continue;
        }

        if (ghost.state === 'dying') {
            ghost.deathTimer += deltaTime;
            ghost.mesh.scale.subScalar(deltaTime * 2.5);
            ghost.mesh.rotation.y += deltaTime * 20;
            ghost.mesh.position.y += deltaTime * 5;
            
            if (ghost.deathTimer >= 0.4) {
                ghost.state = 'dead';
                ghost.respawnTimer = state.ghostRespawnDuration || 8.0;
                ghost.mesh.visible = false;
                ghost.light.intensity = 0;
            }
            continue;
        }

        const dx = playerX - ghost.mesh.position.x;
        const dz = playerZ - ghost.mesh.position.z;
        const dist = Math.sqrt(dx*dx + dz*dz);

        if (ghost.state === 'stunned') {
            ghost.stunTimer -= deltaTime;
            const sizzle = 1.0 + Math.sin(time * 35) * 0.09;
            ghost.mesh.scale.set(sizzle, sizzle, sizzle);
            ghost.light.intensity = 2.0 + Math.sin(time * 30) * 0.8;

            if (ghost.stunTimer <= 0.0) {
                ghost.state = 'drifting';
                ghost.bodyMat.color.setHex(ghost.originalColorHex);
                ghost.light.color.setHex(ghost.originalLightHex);
            }
            continue;
        }

        if (dist < closestActiveDist) {
            closestActiveDist = dist;
        }

        let isMoving = !state.isInCutscene;
        let currentSpeed = ghost.speed;

        let nearCampfire = false;
        state.tempRepelVector.set(0, 0, 0);
        state.campfires.forEach(fire => {
            if (fire.lit) {
                const fdx = ghost.mesh.position.x - fire.x;
                const fdz = ghost.mesh.position.z - fire.z;
                const fdist = Math.sqrt(fdx*fdx + fdz*fdz);
                if (fdist < 10.0) {
                    nearCampfire = true;
                    state.tempVec1.set(fdx, 0, fdz).normalize();
                    state.tempRepelVector.add(state.tempVec1);
                }
            }
        });

        if (nearCampfire) {
            ghost.state = 'drifting';
            ghost.eyeMat.color.setHex(0xff1122);
        } else if (!state.isInCutscene && dist <= baseDetectionRange && ghost.state === 'drifting') {
            ghost.state = 'chasing';
            audioSystem.playMoan();
            if (Math.random() < 0.5) {
                audioSystem.playLaugh();
            }
            ghost.eyeMat.color.setHex(0xff0000);
            triggerHUDAlert("ENTITY DETECTED YOU - RUN!");
        } else if (dist > 40.0 && ghost.state === 'chasing') {
            ghost.state = 'drifting';
            ghost.eyeMat.color.setHex(0xff1122);
        }

        // 1. Ghost Bride: Invisibility & Footprints
        if (ghost.type === GHOST_BRIDE && ghost.state !== 'stunned' && ghost.state !== 'dying') {
            ghost.invisibilityTimer -= deltaTime;
            if (ghost.invisibilityTimer <= 0.0) {
                ghost.invisible = !ghost.invisible;
                ghost.invisibilityTimer = ghost.invisible ? (4.0 + Math.random() * 4.0) : (6.0 + Math.random() * 6.0);
            }
        } else {
            ghost.invisible = false;
        }

        // 2. Ghost Queen: Teleport/Warp-chase (capped >= 9.5 units so it remains fair)
        if (ghost.type === GHOST_QUEEN && ghost.state === 'chasing' && ghost.state !== 'stunned' && ghost.state !== 'dying') {
            ghost.warpTimer -= deltaTime;
            if (ghost.warpTimer <= 0.0) {
                ghost.warpTimer = 5.5 + Math.random() * 4.5;
                
                if (dist > 12.0 && dist < 35.0) {
                    const oldPos = ghost.mesh.position.clone();
                    const targetDist = Math.max(9.5, dist * 0.52);
                    const pos = getValidGhostPos(playerX, playerZ, targetDist, targetDist + 2.5);
                    const tx = pos.x;
                    const tz = pos.z;
                    const ty = getTerrainHeight(tx, tz) + 1.8;
                    
                    ghost.mesh.position.set(tx, ty, tz);
                    
                    spawnCaptureParticles(oldPos, 0x6633cc);
                    spawnCaptureParticles(ghost.mesh.position.clone(), 0x6633cc);
                    
                    audioSystem.playLaugh();
                    state.shakeStrength = 0.35;
                    triggerHUDAlert("SHADOW QUEEN WARPED NEARBY!");
                }
            }
        }

        // 3. Ghost Keykeeper: Freeze/hunch when watched, ambush closer if ignored
        let isLookingAtKeykeeper = false;
        if (ghost.type === GHOST_KEYKEEPER && ghost.state !== 'stunned' && ghost.state !== 'dying') {
            state.camera.getWorldDirection(state.tempViewDir);
            state.tempViewDir.y = 0;
            state.tempViewDir.normalize();

            state.tempVec1.set(-dx, 0, -dz).normalize();
            const dot = state.tempViewDir.dot(state.tempVec1);
            const fadeAlpha = 1 - Math.exp(-8.0 * deltaTime);

            if (dot > 0.42) {
                isLookingAtKeykeeper = true;
                currentSpeed = ghost.speed * 0.14;
                
                ghost.bodyMat.opacity = THREE.MathUtils.lerp(ghost.bodyMat.opacity, 0.2, fadeAlpha);
                ghost.coreMat.opacity = THREE.MathUtils.lerp(ghost.coreMat.opacity, 0.28, fadeAlpha);
                ghost.light.intensity = THREE.MathUtils.lerp(ghost.light.intensity, 0.15, fadeAlpha);
                
                ghost.turnAwayTimer = 0.0;
            } else {
                ghost.bodyMat.opacity = THREE.MathUtils.lerp(ghost.bodyMat.opacity, 0.8, fadeAlpha);
                ghost.coreMat.opacity = THREE.MathUtils.lerp(ghost.coreMat.opacity, 0.9, fadeAlpha);
                ghost.light.intensity = THREE.MathUtils.lerp(ghost.light.intensity, 1.1, fadeAlpha);
                
                if (ghost.state === 'chasing') {
                    ghost.turnAwayTimer += deltaTime;
                    if (ghost.turnAwayTimer >= 4.2) {
                        ghost.turnAwayTimer = 0.0;
                        
                        const oldPos = ghost.mesh.position.clone();
                        const dirX = dx / (dist || 1);
                        const dirZ = dz / (dist || 1);
                        const teleportDist = Math.max(7.5, dist - 10.0);
                        
                        let tx = playerX - dirX * teleportDist;
                        let tz = playerZ - dirZ * teleportDist;
                        
                        const tDistFromCenter = Math.sqrt(tx*tx + tz*tz);
                        if (tDistFromCenter > BOUNDARY_RADIUS - 3.0) {
                            const ratio = (BOUNDARY_RADIUS - 3.0) / tDistFromCenter;
                            tx *= ratio;
                            tz *= ratio;
                        }

                        ghost.mesh.position.x = tx;
                        ghost.mesh.position.z = tz;
                        ghost.mesh.position.y = getTerrainHeight(tx, tz) + 1.8;
                        
                        spawnCaptureParticles(oldPos, 0x00ccbb);
                        spawnCaptureParticles(ghost.mesh.position.clone(), 0x00ccbb);
                        
                        audioSystem.playMoan();
                    }
                }
            }
        }

        // Flashlight slowing
        let shinedByFlashlight = false;
        if (state.flashlightActive && ghost.state !== 'stunned' && ghost.state !== 'dying') {
            state.camera.getWorldDirection(state.tempViewDir);
            state.tempViewDir.y = 0;
            state.tempViewDir.normalize();

            state.tempVec1.set(-dx, 0, -dz).normalize();
            const dot = state.tempViewDir.dot(state.tempVec1);

            if (dot >= 0.90 && dist <= 25.0) {
                shinedByFlashlight = true;
            }
        }

        if (ghost.state !== 'dead' && ghost.state !== 'dying') {
            if (ghost.invisible) {
                ghost.mesh.visible = shinedByFlashlight;
            } else {
                ghost.mesh.visible = true;
            }
        }

        if (shinedByFlashlight) {
            if (Math.floor(time * 25) % 2 === 0) {
                ghost.bodyMat.color.setHex(0xff5500);
                ghost.light.color.setHex(0xffaa00);
                ghost.light.intensity = 3.5;
            } else {
                ghost.bodyMat.color.setHex(ghost.originalColorHex);
                ghost.light.color.setHex(ghost.originalLightHex);
                ghost.light.intensity = 1.4;
            }
            if (!ghost.lastSizzleTime || time - ghost.lastSizzleTime > 0.45) {
                audioSystem.playStunSizzle();
                ghost.lastSizzleTime = time;
            }
        } else if (ghost.state !== 'stunned' && ghost.state !== 'dying') {
            ghost.bodyMat.color.setHex(ghost.originalColorHex);
            ghost.light.color.setHex(ghost.originalLightHex);
            if (!isLookingAtKeykeeper) {
                ghost.light.intensity = 1.4;
            }
        }

        // Geiger Aim detection
        let isAimedAt = false;
        if (ghost.state !== 'dying' && ghost.state !== 'dead') {
            state.camera.getWorldDirection(state.tempViewDir);
            state.tempViewDir.y = 0;
            state.tempViewDir.normalize();
            state.tempVec1.set(-dx, 0, -dz).normalize();
            const dotVal = state.tempViewDir.dot(state.tempVec1);
            if (dotVal >= 0.95 && dist <= 30.0) {
                isAimedAt = true;
                anyGhostAimed = true;
            }
        }

        if (isMoving) {
            if (dist < closestDist) {
                closestDist = dist;
            }

            if (nearCampfire) {
                state.tempRepelVector.normalize();
                ghost.mesh.position.x += state.tempRepelVector.x * ghost.speed * 1.6 * deltaTime;
                ghost.mesh.position.z += state.tempRepelVector.z * ghost.speed * 1.6 * deltaTime;
            } else {
                let dirX = dx / dist;
                let dirZ = dz / dist;

                if (ghost.state === 'chasing') {
                    currentSpeed = ghost.speed * 1.45;
                }

                if (ghost.type === GHOST_BRIDE) {
                    const driftAngle = time * 2.0 + ghost.angleOffset;
                    dirX += Math.sin(driftAngle) * 0.42;
                    dirZ += Math.cos(driftAngle) * 0.42;

                    if (ghost.state === 'chasing' || ghost.state === 'drifting') {
                        if (!ghost.lastFootprintTime || time - ghost.lastFootprintTime > 0.7) {
                            ghost.lastFootprintTime = time;
                            const dirAngle = Math.atan2(dx, dz);
                            spawnGhostFootprint(ghost.mesh.position.x, ghost.mesh.position.z, dirAngle + Math.PI, ghost.footprintSide);
                            ghost.footprintSide = 1 - ghost.footprintSide;
                        }
                    }
                }

                if (shinedByFlashlight) {
                    currentSpeed *= 0.35;
                }

                ghost.mesh.position.x += dirX * currentSpeed * deltaTime;
                ghost.mesh.position.z += dirZ * currentSpeed * deltaTime;
            }

            // Tree / rock obstacle collision avoidance so ghosts steer around solid obstacles
            for (let c = 0; c < state.treeColliders.length; c++) {
                const col = state.treeColliders[c];
                const cdx = ghost.mesh.position.x - col.x;
                const cdz = ghost.mesh.position.z - col.z;
                const cDistSq = cdx * cdx + cdz * cdz;
                const minDist = col.r + 0.55;
                if (cDistSq < minDist * minDist && cDistSq > 0.0001) {
                    const cDist = Math.sqrt(cDistSq);
                    ghost.mesh.position.x = col.x + (cdx / cDist) * minDist;
                    ghost.mesh.position.z = col.z + (cdz / cDist) * minDist;
                }
            }
        }

        // Face player
        const angle = Math.atan2(dx, dz);
        ghost.mesh.rotation.y = angle + Math.PI;

        // Skeletal / eerie limb & posture animations
        if (ghost.animParts) {
            const parts = ghost.animParts;
            const swing = Math.sin(time * 4.5 + ghost.angleOffset);
            if (parts.leftArm) parts.leftArm.rotation.x = -0.3 + swing * 0.22;
            if (parts.rightArm) parts.rightArm.rotation.x = -0.3 - swing * 0.22;
            if (parts.rig) {
                parts.rig.rotation.x = isLookingAtKeykeeper ? 0.35 : (ghost.state === 'chasing' ? 0.16 : 0.04);
                parts.rig.rotation.z = Math.sin(time * 2.2 + ghost.angleOffset) * 0.06;
            }
            if (parts.shardRing) {
                parts.shardRing.rotation.y += deltaTime * 2.6;
            }
            if (parts.keyRingGroup) {
                parts.keyRingGroup.rotation.z = Math.sin(time * 6.0 + ghost.angleOffset) * 0.25;
            }
        }

        // Bobbing vertical height
        const terrainY = getTerrainHeight(ghost.mesh.position.x, ghost.mesh.position.z);
        ghost.mesh.position.y = terrainY + 1.8 + Math.sin(time * 3.5 + ghost.angleOffset) * 0.35;
        
        const jitter = 1.0 + Math.sin(time * 15 + ghost.angleOffset) * 0.05;
        ghost.mesh.scale.set(jitter, jitter, jitter);

        if (dist > 95) {
            const pos = getValidGhostPos(playerX, playerZ, 38, 60);
            const sx = pos.x;
            const sz = pos.z;
            const sy = getTerrainHeight(sx, sz) + 1.8;
            ghost.mesh.position.set(sx, sy, sz);
            
            ghost.state = 'drifting';
            ghost.mesh.scale.set(1, 1, 1);
            ghost.light.intensity = 1.1;
            ghost.bodyMat.color.setHex(ghost.originalColorHex);
            ghost.light.color.setHex(ghost.originalLightHex);
            ghost.eyeMat.color.setHex((ghost.type === GHOST_QUEEN) ? 0xffffff : 0xff1122);

            ghost.invisible = false;
            ghost.invisibilityTimer = (ghost.type === GHOST_BRIDE) ? (3.0 + Math.random() * 5.0) : 0.0;
            ghost.lastFootprintTime = 0.0;
            ghost.footprintSide = 0;
            ghost.warpTimer = (ghost.type === GHOST_QUEEN) ? (5.0 + Math.random() * 4.0) : 0.0;
            ghost.turnAwayTimer = 0.0;
            continue;
        }

        // Jumpscare
        if (dist < 2.65 && state.gameState === STATE_PLAY && state.postJumpscareGrace <= 0 && !state.isVictorySequence) {
            triggerJumpscare(ghost);
        }
    }

    const focusReticle = document.querySelector('.focus-reticle');
    if (focusReticle) {
        if (anyGhostAimed) {
            focusReticle.classList.add('aimed');
        } else {
            focusReticle.classList.remove('aimed');
        }
    }

    // Geiger click audio trigger
    state.geigerTimer -= deltaTime;
    if (state.geigerTimer <= 0.0) {
        if (anyGhostAimed) {
            audioSystem.playGeigerClick(1.0);
            const aimedDist = closestActiveDist !== Infinity ? closestActiveDist : 15.0;
            state.geigerTimer = 0.04 + (aimedDist / 30.0) * 0.12;
        } else if (closestActiveDist < 25.0) {
            const rateScale = 1.0 - (closestActiveDist / 25.0);
            audioSystem.playGeigerClick(rateScale * 0.4);
            state.geigerTimer = 0.35 + (closestActiveDist / 25.0) * 0.55;
        } else {
            if (Math.random() < 0.15) {
                audioSystem.playGeigerClick(0.0);
            }
            state.geigerTimer = 2.0 + Math.random() * 3.0;
        }
    }

    updateHeartRate(closestDist, deltaTime);
    updateRadar(closestDist);
}

export function updateHeartRate(closestGhostDist, deltaTime) {
    if (state.gameState !== STATE_PLAY) return;

    let targetBPM = 72;
    if (closestGhostDist < 30) {
        const ratio = 1 - Math.max(0, closestGhostDist - 2.8) / 27.2;
        targetBPM = 72 + Math.floor(ratio * 93);
    }
    
    const anyGhostChasing = state.ghosts.some(g => g.state === 'chasing');

    if (!anyGhostChasing || closestGhostDist === Infinity) {
        state.heartRateBPM = 72;
        audioSystem.adjustBreathVolume(0, true);
    } else {
        const bpmAlpha = 1 - Math.exp(-4.5 * deltaTime);
        state.heartRateBPM = Math.floor(THREE.MathUtils.lerp(state.heartRateBPM, targetBPM, bpmAlpha));
        if (state.heartRateBPM > 90) {
            const threatScale = (state.heartRateBPM - 72) / 93;
            audioSystem.adjustBreathVolume(threatScale);
        } else {
            audioSystem.adjustBreathVolume(0);
        }
    }

    audioSystem.updateMusic(anyGhostChasing, closestGhostDist, deltaTime);

    const hrBpmText = document.getElementById('hr-bpm');
    if (hrBpmText) hrBpmText.textContent = `${state.heartRateBPM} BPM`;

    state.heartbeatTimer -= deltaTime;
    if (state.heartbeatTimer <= 0) {
        audioSystem.playHeartbeat(state.heartRateBPM);
        state.heartbeatTimer = 60 / state.heartRateBPM;
        state.heartbeatPulse = 1.0;
    }

    if (state.heartbeatPulse > 0.0) {
        const decayRate = 3.2 + (state.heartRateBPM / 60.0) * 1.8;
        state.heartbeatPulse = Math.max(0.0, state.heartbeatPulse - deltaTime * decayRate);
    }

    const heartbeatOverlay = document.getElementById('heartbeat-overlay');
    if (heartbeatOverlay) {
        const threatScale = Math.max(0.0, (state.heartRateBPM - 72) / 88.0);
        const intensity = state.heartbeatPulse * threatScale;
        
        if (intensity > 0.01) {
            heartbeatOverlay.style.opacity = intensity * 0.8;
            heartbeatOverlay.style.boxShadow = `inset 0 0 ${40 + intensity * 90}px rgba(180, 0, 0, ${0.45 + intensity * 0.5})`;
            heartbeatOverlay.style.transform = `scale(${1.0 + intensity * 0.02})`;
        } else {
            heartbeatOverlay.style.opacity = 0;
            heartbeatOverlay.style.boxShadow = 'none';
            heartbeatOverlay.style.transform = 'none';
        }
    }

    animateECGGraph(deltaTime);
}

const ecgHistory = [];
const ecgLength = 60;
for (let i = 0; i < ecgLength; i++) ecgHistory.push(15);
let ecgTime = 0;

export function animateECGGraph(deltaTime) {
    const speedMult = state.heartRateBPM / 60;
    ecgTime += speedMult * deltaTime * 2.8;

    const cycle = ecgTime % 1.0;
    let y = 15;

    if (cycle > 0.08 && cycle <= 0.13) {
        y = 15 - Math.sin(((cycle - 0.08) / 0.05) * Math.PI) * 2;
    } else if (cycle > 0.16 && cycle <= 0.19) {
        y = 15 + ((cycle - 0.16) / 0.03) * 4;
    } else if (cycle > 0.19 && cycle <= 0.23) {
        const ratio = (cycle - 0.19) / 0.04;
        y = 19 - ratio * 16;
    } else if (cycle > 0.23 && cycle <= 0.27) {
        const ratio = (cycle - 0.23) / 0.04;
        y = 3 + ratio * 23;
    } else if (cycle > 0.27 && cycle <= 0.31) {
        const ratio = (cycle - 0.27) / 0.04;
        y = 26 - ratio * 11;
    } else if (cycle > 0.36 && cycle <= 0.46) {
        y = 15 - Math.sin(((cycle - 0.36) / 0.10) * Math.PI) * 3.5;
    }

    ecgHistory.shift();
    ecgHistory.push(y);

    let d = `M0,${ecgHistory[0]}`;
    for (let i = 1; i < ecgHistory.length; i++) {
        const x = (i / (ecgLength - 1)) * 100;
        d += ` L${x},${ecgHistory[i]}`;
    }
    const ecgPath = document.getElementById('ecg-path');
    if (ecgPath) {
        ecgPath.setAttribute('d', d);

        if (state.heartRateBPM > 125) {
            ecgPath.setAttribute('stroke', '#ff1111');
            ecgPath.style.filter = 'drop-shadow(0 0 3px #ff1111)';
        } else if (state.heartRateBPM > 90) {
            ecgPath.setAttribute('stroke', '#ffcc00');
            ecgPath.style.filter = 'drop-shadow(0 0 2px #ffcc00)';
        } else {
            ecgPath.setAttribute('stroke', '#00ff66');
            ecgPath.style.filter = 'none';
        }
    }
}

export function triggerJumpscare(attackingGhost) {
    if (state.isInCutscene || state.postJumpscareGrace > 0 || state.isVictorySequence) return;
    state.gameState = STATE_JUMPSCARE;
    state.postJumpscareGrace = POST_JUMPSCARE_GRACE;
    state.shakeStrength = 1.35;

    // Step 1: Brief 3D ghost lunge straight into the camera view before impact flash
    const camPos = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    state.camera.getWorldPosition(camPos);
    state.camera.getWorldDirection(camDir);
    attackingGhost.mesh.visible = true;
    attackingGhost.mesh.position.copy(camPos).addScaledVector(camDir, 1.35);
    attackingGhost.mesh.position.y -= 0.45;
    attackingGhost.mesh.lookAt(camPos);
    attackingGhost.eyeMat.color.setHex(0xff0000);

    audioSystem.playScream();

    const jumpscareContainer = document.getElementById('jumpscare-container');

    setTimeout(() => {
        if (state.gameState !== STATE_JUMPSCARE) return;
        if (jumpscareContainer) jumpscareContainer.classList.remove('hidden');
    }, 180);

    setTimeout(() => {
        if (jumpscareContainer) jumpscareContainer.classList.add('hidden');
        if (state.gameState !== STATE_JUMPSCARE) return;

        state.health -= 50;
        
        if (state.health <= 0) {
            if (state.triggerDeath) state.triggerDeath();
        } else {
            // Relocate attacking ghost AND push away any other ghosts within 26u to prevent unfair chain jumpscares
            const px = state.playerGroup.position.x;
            const pz = state.playerGroup.position.z;
            state.ghosts.forEach(g => {
                if (g.state === 'dead' || g.state === 'dying') return;
                const d = Math.hypot(g.mesh.position.x - px, g.mesh.position.z - pz);
                if (g === attackingGhost || d < 26) {
                    const pos = getValidGhostPos(px, pz, 36, 52);
                    g.mesh.position.x = pos.x;
                    g.mesh.position.z = pos.z;
                    g.mesh.position.y = getTerrainHeight(pos.x, pos.z) + 1.8;
                    g.state = 'drifting';
                    g.eyeMat.color.setHex((g.type === GHOST_QUEEN) ? 0xffffff : 0xff1122);
                }
            });
            
            state.gameState = STATE_PLAY;
            state.clock.getDelta();
        }
    }, 1150);
}

export function getClosestGhostDistance() {
    let minDist = Infinity;
    const px = state.playerGroup.position.x;
    const pz = state.playerGroup.position.z;
    state.ghosts.forEach(g => {
        if (g.state === 'dying' || g.state === 'dead') return;
        const dx = px - g.mesh.position.x;
        const dz = pz - g.mesh.position.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        if (dist < minDist) minDist = dist;
    });
    return minDist;
}

// ==========================================
// GPU PARTICLE SYSTEMS (Particle Pool)
// ==========================================
export function initParticlePool() {
    state.particleSystemPool = [];
    const baseGeo = new THREE.IcosahedronGeometry(0.08, 0);

    for (let p = 0; p < PARTICLE_POOL_SIZE; p++) {
        const instGeo = new THREE.InstancedBufferGeometry();
        instGeo.index = baseGeo.index;
        instGeo.attributes.position = baseGeo.attributes.position;
        if (baseGeo.attributes.normal) instGeo.attributes.normal = baseGeo.attributes.normal;
        if (baseGeo.attributes.uv) instGeo.attributes.uv = baseGeo.attributes.uv;

        const velocities = new Float32Array(PARTICLES_PER_SYSTEM * 3);
        for (let i = 0; i < PARTICLES_PER_SYSTEM; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos((Math.random() * 2) - 1);
            const speed = 3.0 + Math.random() * 6.0;

            velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
            velocities[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
            velocities[i * 3 + 2] = Math.cos(phi) * speed;
        }
        instGeo.setAttribute('aInstanceVelocity', new THREE.InstancedBufferAttribute(velocities, 3));

        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uSpawnTime: { value: 0 },
                uDuration: { value: 0.85 },
                uColor: { value: new THREE.Color(0x00ccff) }
            },
            vertexShader: `
                uniform float uTime;
                uniform float uSpawnTime;
                uniform float uDuration;
                attribute vec3 aInstanceVelocity;
                varying float vLife;
                void main() {
                    float elapsed = uTime - uSpawnTime;
                    vLife = clamp(elapsed / uDuration, 0.0, 1.0);
                    
                    vec3 displacement = aInstanceVelocity * elapsed + vec3(0.0, -3.25 * elapsed * elapsed, 0.0);
                    vec3 localPos = position * (1.0 - vLife);
                    
                    vec4 mvPosition = modelViewMatrix * vec4(localPos + displacement, 1.0);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying float vLife;
                uniform vec3 uColor;
                void main() {
                    if (vLife >= 1.0) discard;
                    float alpha = 1.0 - vLife;
                    gl_FragColor = vec4(uColor, alpha);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const mesh = new THREE.Mesh(instGeo, mat);
        mesh.visible = true;
        state.scene.add(mesh);

        state.particleSystemPool.push({
            mesh: mesh,
            material: mat,
            geometry: instGeo,
            active: false,
            spawnTime: 0.0,
            duration: 0.85
        });
    }

    state.renderer.compile(state.scene, state.camera);
    state.particleSystemPool.forEach(sys => {
        sys.mesh.visible = false;
    });

    baseGeo.dispose();
}

export function updateCaptureParticles(time) {
    state.particleSystemPool.forEach(sys => {
        if (!sys.active) return;
        
        sys.material.uniforms.uTime.value = time;
        const elapsed = time - sys.spawnTime;
        if (elapsed > sys.duration) {
            sys.active = false;
            sys.mesh.visible = false;
        }
    });
}

export function spawnCaptureParticles(position, colorHex = 0x00ccff) {
    let system = state.particleSystemPool.find(sys => !sys.active);
    if (!system) {
        system = state.particleSystemPool[0];
    }
    
    if (system) {
        const time = state.clock.getElapsedTime();
        system.spawnTime = time;
        system.active = true;
        system.mesh.position.copy(position);
        system.mesh.visible = true;
        
        system.material.uniforms.uSpawnTime.value = time;
        system.material.uniforms.uTime.value = time;
        system.material.uniforms.uColor.value.setHex(colorHex);
    }
}
