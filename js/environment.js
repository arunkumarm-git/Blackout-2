import * as THREE from 'three';
import { state, CAMPFIRE_COORDS, ALTAR_COORDS } from './state.js';
import { MAP_SIZE, BOUNDARY_RADIUS } from './constants.js';

export function getGlowTexture() {
    if (state.glowTexture) return state.glowTexture;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    state.glowTexture = tex;
    return tex;
}

// Terrain height evaluator (flattened gently near spawn & campfires for clean placement)
export function getTerrainHeight(x, z) {
    return Math.sin(x * 0.12) * Math.cos(z * 0.12) * 1.15 + Math.sin(x * 0.035) * Math.cos(z * 0.035) * 3.1;
}

function createGroundTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#121b13';
    ctx.fillRect(0, 0, 256, 256);

    // Mossy/earthy low-poly texture patches
    for (let i = 0; i < 650; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        const r = 2 + Math.random() * 7;
        ctx.fillStyle = (Math.random() > 0.45)
            ? 'rgba(24, 42, 24, 0.35)'
            : 'rgba(18, 16, 12, 0.35)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // Pine needle & pebble speckles
    for (let i = 0; i < 900; i++) {
        ctx.fillStyle = (Math.random() > 0.5)
            ? 'rgba(40, 58, 36, 0.28)'
            : 'rgba(8, 10, 8, 0.32)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 28);
    return tex;
}

export function generateSkyAndMoon() {
    // Distant stars
    const starCount = 340;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.44;
        const radius = 260;
        starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = radius * Math.cos(phi) + 12;
        starPos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
        color: 0xcfdcff,
        size: 1.35,
        transparent: true,
        opacity: 0.72,
        fog: false
    });
    state.scene.add(new THREE.Points(starGeo, starMat));

    // Low-poly moon disc & halo aligned with directional moonLight (30, 80, -20)
    const moonDir = new THREE.Vector3(30, 80, -20).normalize().multiplyScalar(220);
    const moonGeo = new THREE.IcosahedronGeometry(11, 1);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xe6eeff, fog: false });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.copy(moonDir);
    state.scene.add(moon);

    const haloMat = new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0x6f8cd4,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.copy(moonDir);
    halo.scale.set(58, 58, 1);
    state.scene.add(halo);
}

export function generateGround() {
    const geo = new THREE.PlaneGeometry(MAP_SIZE * 1.6, MAP_SIZE * 1.6, 72, 72);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const baseMoss = new THREE.Color(0x283a2b);
    const trailDirt = new THREE.Color(0x3a2e22);
    const darkHollow = new THREE.Color(0x18221b);
    const tempColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getY(i);
        const yHeight = getTerrainHeight(x, z);
        pos.setZ(i, yHeight);

        // Blend subtle earthen dirt tone near spawn, campfires, and altar clearings
        let clearingFactor = 0;
        const distCenter = Math.sqrt(x * x + z * z);
        if (distCenter < 10) clearingFactor = Math.max(clearingFactor, 1 - distCenter / 10);
        for (const c of CAMPFIRE_COORDS) {
            const d = Math.hypot(x - c.x, z - c.z);
            if (d < 7.5) clearingFactor = Math.max(clearingFactor, 1 - d / 7.5);
        }
        for (const a of ALTAR_COORDS) {
            const d = Math.hypot(x - a.x, z - a.z);
            if (d < 8.5) clearingFactor = Math.max(clearingFactor, 1 - d / 8.5);
        }

        const heightMix = THREE.MathUtils.clamp((yHeight + 3.5) / 7.0, 0, 1);
        tempColor.copy(darkHollow).lerp(baseMoss, heightMix);
        tempColor.lerp(trailDirt, clearingFactor * 0.72);
        colors[i * 3] = tempColor.r;
        colors[i * 3 + 1] = tempColor.g;
        colors[i * 3 + 2] = tempColor.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const groundTex = createGroundTexture();
    const mat = new THREE.MeshStandardMaterial({
        map: groundTex,
        vertexColors: true,
        roughness: 0.94,
        metalness: 0.04,
        flatShading: true
    });

    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    state.scene.add(ground);
}

function isClearLocation(x, z) {
    if (Math.hypot(x, z) < 9.5) return false;
    if (CAMPFIRE_COORDS.some(c => Math.hypot(x - c.x, z - c.z) < 6.8)) return false;
    if (ALTAR_COORDS.some(a => Math.hypot(x - a.x, z - a.z) < 8.2)) return false;
    return true;
}

function findValidForestPos(spread) {
    for (let attempt = 0; attempt < 25; attempt++) {
        const x = (Math.random() - 0.5) * spread;
        const z = (Math.random() - 0.5) * spread;
        if (isClearLocation(x, z)) return { x, z };
    }
    const angle = Math.random() * Math.PI * 2;
    const radius = 48 + Math.random() * 14;
    return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
}

export function generateForest() {
    generateSkyAndMoon();

    const pineCount = 145;
    const deadTreeCount = 42;
    const bushCount = 95;
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    // 1. Live Pine Trees
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 3.4, 5);
    const trunkMat = new THREE.MeshStandardMaterial({
        color: 0x2a1c12,
        roughness: 0.92,
        flatShading: true
    });
    const trunkInstancedMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
    trunkInstancedMesh.castShadow = true;
    trunkInstancedMesh.receiveShadow = true;
    state.scene.add(trunkInstancedMesh);

    const coneMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.95,
        flatShading: true
    });

    const coneGeo0 = new THREE.ConeGeometry(1.75, 2.2, 6);
    const foliageInstMesh0 = new THREE.InstancedMesh(coneGeo0, coneMat, pineCount);
    foliageInstMesh0.castShadow = true;
    foliageInstMesh0.receiveShadow = true;
    state.scene.add(foliageInstMesh0);

    const coneGeo1 = new THREE.ConeGeometry(1.35, 1.95, 6);
    const foliageInstMesh1 = new THREE.InstancedMesh(coneGeo1, coneMat, pineCount);
    foliageInstMesh1.castShadow = true;
    foliageInstMesh1.receiveShadow = true;
    state.scene.add(foliageInstMesh1);

    const coneGeo2 = new THREE.ConeGeometry(0.92, 1.7, 6);
    const foliageInstMesh2 = new THREE.InstancedMesh(coneGeo2, coneMat, pineCount);
    foliageInstMesh2.castShadow = true;
    foliageInstMesh2.receiveShadow = true;
    state.scene.add(foliageInstMesh2);

    for (let i = 0; i < pineCount; i++) {
        const { x, z } = findValidForestPos(MAP_SIZE * 1.25);
        const y = getTerrainHeight(x, z);
        const scale = 0.85 + Math.random() * 0.55;
        const rotY = Math.random() * Math.PI * 2;

        dummy.position.set(x, y + 1.65 * scale, z);
        dummy.rotation.set((Math.random() - 0.5) * 0.05, rotY, (Math.random() - 0.5) * 0.05);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        trunkInstancedMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 2.6 * scale, z);
        dummy.updateMatrix();
        foliageInstMesh0.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 3.9 * scale, z);
        dummy.updateMatrix();
        foliageInstMesh1.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 5.1 * scale, z);
        dummy.updateMatrix();
        foliageInstMesh2.setMatrixAt(i, dummy.matrix);

        // Natural forest tint variations
        tint.setHSL(0.35 + (Math.random() - 0.5) * 0.04, 0.45, 0.1 + Math.random() * 0.06);
        foliageInstMesh0.setColorAt(i, tint);
        foliageInstMesh1.setColorAt(i, tint);
        foliageInstMesh2.setColorAt(i, tint);

        state.treeColliders.push({ x, z, r: 0.62 * scale });
    }

    trunkInstancedMesh.instanceMatrix.needsUpdate = true;
    [foliageInstMesh0, foliageInstMesh1, foliageInstMesh2].forEach(mesh => {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });

    // 2. Dead Gnarled Horror Trees (bare branches silhouetted against fog)
    const deadTrunkGeo = new THREE.CylinderGeometry(0.12, 0.34, 4.4, 5);
    const deadMat = new THREE.MeshStandardMaterial({
        color: 0x2d2825,
        roughness: 0.96,
        flatShading: true
    });
    const deadTrunks = new THREE.InstancedMesh(deadTrunkGeo, deadMat, deadTreeCount);
    deadTrunks.castShadow = true;
    deadTrunks.receiveShadow = true;
    state.scene.add(deadTrunks);

    const branchGeo = new THREE.CylinderGeometry(0.04, 0.11, 1.9, 4);
    const deadBranchesL = new THREE.InstancedMesh(branchGeo, deadMat, deadTreeCount);
    const deadBranchesR = new THREE.InstancedMesh(branchGeo, deadMat, deadTreeCount);
    deadBranchesL.castShadow = true;
    deadBranchesR.castShadow = true;
    state.scene.add(deadBranchesL);
    state.scene.add(deadBranchesR);

    for (let i = 0; i < deadTreeCount; i++) {
        const { x, z } = findValidForestPos(MAP_SIZE * 1.18);
        const y = getTerrainHeight(x, z);
        const scale = 0.9 + Math.random() * 0.5;
        const rotY = Math.random() * Math.PI * 2;
        const leanX = (Math.random() - 0.5) * 0.14;

        dummy.position.set(x, y + 2.1 * scale, z);
        dummy.rotation.set(leanX, rotY, (Math.random() - 0.5) * 0.14);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        deadTrunks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x + Math.cos(rotY) * 0.55 * scale, y + 3.2 * scale, z - Math.sin(rotY) * 0.55 * scale);
        dummy.rotation.set(0.3, rotY, -0.78);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        deadBranchesL.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x - Math.cos(rotY) * 0.5 * scale, y + 2.75 * scale, z + Math.sin(rotY) * 0.5 * scale);
        dummy.rotation.set(-0.25, rotY, 0.85);
        dummy.scale.set(scale * 0.85, scale * 0.85, scale * 0.85);
        dummy.updateMatrix();
        deadBranchesR.setMatrixAt(i, dummy.matrix);

        state.treeColliders.push({ x, z, r: 0.55 * scale });
    }
    deadTrunks.instanceMatrix.needsUpdate = true;
    deadBranchesL.instanceMatrix.needsUpdate = true;
    deadBranchesR.instanceMatrix.needsUpdate = true;

    // 3. Low-poly Undergrowth / Bushes (visual depth, non-blocking)
    const bushGeo = new THREE.DodecahedronGeometry(0.65, 0);
    const bushMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.96,
        flatShading: true
    });
    const bushMesh = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    bushMesh.receiveShadow = true;
    state.scene.add(bushMesh);

    for (let i = 0; i < bushCount; i++) {
        const { x, z } = findValidForestPos(MAP_SIZE * 1.15);
        const y = getTerrainHeight(x, z);
        const sx = 0.7 + Math.random() * 0.8;
        const sy = 0.55 + Math.random() * 0.5;
        dummy.position.set(x, y + 0.25 * sy, z);
        dummy.rotation.set(0, Math.random() * Math.PI, 0);
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();
        bushMesh.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.33 + (Math.random() - 0.5) * 0.05, 0.42, 0.08 + Math.random() * 0.05);
        bushMesh.setColorAt(i, tint);
    }
    bushMesh.instanceMatrix.needsUpdate = true;
    if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;

    // 4. Perimeter Boundary Mist Pillars & Border Rocks
    const rockCount = 55;
    const rockMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        flatShading: true
    });
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockInstancedMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rockInstancedMesh.castShadow = true;
    rockInstancedMesh.receiveShadow = true;
    state.scene.add(rockInstancedMesh);

    for (let i = 0; i < rockCount; i++) {
        const { x, z } = findValidForestPos(MAP_SIZE * 1.25);
        const y = getTerrainHeight(x, z) - 0.2;
        const size = 0.85 + Math.random() * 1.5;

        dummy.position.set(x, y, z);
        dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        dummy.scale.set(size, size * 0.75, size);
        dummy.updateMatrix();
        rockInstancedMesh.setMatrixAt(i, dummy.matrix);

        tint.setHSL(0.62, 0.08, 0.14 + Math.random() * 0.08);
        rockInstancedMesh.setColorAt(i, tint);

        if (size > 1.25) {
            state.treeColliders.push({ x, z, r: size * 0.75 });
        }
    }
    rockInstancedMesh.instanceMatrix.needsUpdate = true;
    if (rockInstancedMesh.instanceColor) rockInstancedMesh.instanceColor.needsUpdate = true;

    // Atmospheric stone monolith markers around the perimeter seal
    const markerCount = 24;
    const markerGeo = new THREE.ConeGeometry(1.1, 6.5, 5);
    const markerMat = new THREE.MeshStandardMaterial({ color: 0x161422, roughness: 0.9, flatShading: true });
    const markerMesh = new THREE.InstancedMesh(markerGeo, markerMat, markerCount);
    state.scene.add(markerMesh);
    for (let i = 0; i < markerCount; i++) {
        const angle = (i / markerCount) * Math.PI * 2;
        const mx = Math.cos(angle) * (BOUNDARY_RADIUS + 1.2);
        const mz = Math.sin(angle) * (BOUNDARY_RADIUS + 1.2);
        const my = getTerrainHeight(mx, mz);
        dummy.position.set(mx, my + 2.8, mz);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(1, 0.9 + Math.random() * 0.4, 1);
        dummy.updateMatrix();
        markerMesh.setMatrixAt(i, dummy.matrix);
    }
    markerMesh.instanceMatrix.needsUpdate = true;
}

export function generateFireflies() {
    const pCount = 200;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(pCount * 3);
    const basePos = new Float32Array(pCount * 3);

    for (let i = 0; i < pCount * 3; i += 3) {
        const x = (Math.random() - 0.5) * MAP_SIZE;
        const z = (Math.random() - 0.5) * MAP_SIZE;
        const y = getTerrainHeight(x, z) + 0.5 + Math.random() * 5.0;

        pos[i] = x;
        pos[i + 1] = y;
        pos[i + 2] = z;
        basePos[i] = x;
        basePos[i + 1] = y;
        basePos[i + 2] = z;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    const mat = new THREE.PointsMaterial({
        color: 0xaaff22,
        size: 0.2,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
    });

    state.fireflies = new THREE.Points(geo, mat);
    state.fireflies.userData.basePos = basePos;
    state.scene.add(state.fireflies);
}

export function updateFireflies(time) {
    if (state.fireflies) {
        const positions = state.fireflies.geometry.attributes.position.array;
        const basePos = state.fireflies.userData.basePos;
        for (let i = 0; i < positions.length; i += 3) {
            positions[i] = basePos[i] + Math.cos(time * 0.55 + i) * 0.85;
            positions[i + 1] = basePos[i + 1] + Math.sin(time * 0.9 + i) * 0.45;
            positions[i + 2] = basePos[i + 2] + Math.sin(time * 0.45 + i * 0.7) * 0.85;
        }
        state.fireflies.geometry.attributes.position.needsUpdate = true;
    }
}
