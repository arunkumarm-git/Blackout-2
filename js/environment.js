import * as THREE from 'three';
import { state, CAMPFIRE_COORDS, ALTAR_COORDS } from './state.js';
import { MAP_SIZE } from './constants.js';

// Terrain height evaluator
export function getTerrainHeight(x, z) {
    return Math.sin(x * 0.12) * Math.cos(z * 0.12) * 1.2 + Math.sin(x * 0.035) * Math.cos(z * 0.035) * 3.5;
}

export function generateGround() {
    const geo = new THREE.PlaneGeometry(MAP_SIZE * 1.5, MAP_SIZE * 1.5, 60, 60);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getY(i);
        const yHeight = getTerrainHeight(x, z);
        pos.setZ(i, yHeight);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
        color: 0x0c140e,
        roughness: 0.95,
        metalness: 0.05,
        flatShading: true
    });

    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    state.scene.add(ground);
}

export function generateForest() {
    const treeCount = 180;
    const dummy = new THREE.Object3D();

    // Instanced Mesh for trunks
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.35, 3.2, 5);
    const trunkMat = new THREE.MeshStandardMaterial({
        color: 0x1d130c,
        roughness: 0.9,
        flatShading: true
    });
    const trunkInstancedMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    trunkInstancedMesh.castShadow = true;
    trunkInstancedMesh.receiveShadow = true;
    state.scene.add(trunkInstancedMesh);

    // Instanced Meshes for foliage levels
    const coneMat = new THREE.MeshStandardMaterial({
        color: 0x0c2512,
        roughness: 0.95,
        flatShading: true
    });

    const coneGeo0 = new THREE.ConeGeometry(1.6, 2.0, 5);
    const foliageInstMesh0 = new THREE.InstancedMesh(coneGeo0, coneMat, treeCount);
    foliageInstMesh0.castShadow = true;
    foliageInstMesh0.receiveShadow = true;
    state.scene.add(foliageInstMesh0);

    const coneGeo1 = new THREE.ConeGeometry(1.25, 1.8, 5);
    const foliageInstMesh1 = new THREE.InstancedMesh(coneGeo1, coneMat, treeCount);
    foliageInstMesh1.castShadow = true;
    foliageInstMesh1.receiveShadow = true;
    state.scene.add(foliageInstMesh1);

    const coneGeo2 = new THREE.ConeGeometry(0.9, 1.6, 5);
    const foliageInstMesh2 = new THREE.InstancedMesh(coneGeo2, coneMat, treeCount);
    foliageInstMesh2.castShadow = true;
    foliageInstMesh2.receiveShadow = true;
    state.scene.add(foliageInstMesh2);

    for (let i = 0; i < treeCount; i++) {
        let x = (Math.random() - 0.5) * (MAP_SIZE * 1.2);
        let z = (Math.random() - 0.5) * (MAP_SIZE * 1.2);
        
        let distToCenter = Math.sqrt(x*x + z*z);
        let nearCampfire = CAMPFIRE_COORDS.some(c => Math.sqrt((x-c.x)**2 + (z-c.z)**2) < 14);
        let nearAltar = ALTAR_COORDS.some(a => Math.sqrt((x-a.x)**2 + (z-a.z)**2) < 14);

        if (distToCenter < 12 || nearCampfire || nearAltar) {
            x += (x >= 0 ? 15 : -15);
            z += (z >= 0 ? 15 : -15);
        }

        const y = getTerrainHeight(x, z);
        const scale = 0.85 + Math.random() * 0.45;

        // Trunk transform
        dummy.position.set(x, y + 1.6 * scale, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        trunkInstancedMesh.setMatrixAt(i, dummy.matrix);

        // Foliage Level 0
        dummy.position.set(x, y + 2.5 * scale, z);
        dummy.updateMatrix();
        foliageInstMesh0.setMatrixAt(i, dummy.matrix);

        // Foliage Level 1
        dummy.position.set(x, y + (2.5 + 1.25) * scale, z);
        dummy.updateMatrix();
        foliageInstMesh1.setMatrixAt(i, dummy.matrix);

        // Foliage Level 2
        dummy.position.set(x, y + (2.5 + 2.5) * scale, z);
        dummy.updateMatrix();
        foliageInstMesh2.setMatrixAt(i, dummy.matrix);

        state.treeColliders.push({ x: x, z: z, r: 0.6 * scale });
    }

    trunkInstancedMesh.instanceMatrix.needsUpdate = true;
    foliageInstMesh0.instanceMatrix.needsUpdate = true;
    foliageInstMesh1.instanceMatrix.needsUpdate = true;
    foliageInstMesh2.instanceMatrix.needsUpdate = true;

    // Border rocks
    const rockCount = 60;
    const rockMat = new THREE.MeshStandardMaterial({
        color: 0x222227,
        roughness: 0.9,
        flatShading: true
    });
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockInstancedMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rockInstancedMesh.castShadow = true;
    rockInstancedMesh.receiveShadow = true;
    state.scene.add(rockInstancedMesh);

    for (let i = 0; i < rockCount; i++) {
        const x = (Math.random() - 0.5) * (MAP_SIZE * 1.3);
        const z = (Math.random() - 0.5) * (MAP_SIZE * 1.3);
        const y = getTerrainHeight(x, z) - 0.2;
        const size = 1.0 + Math.random() * 1.8;

        dummy.position.set(x, y, z);
        dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        dummy.scale.set(size, size, size);
        dummy.updateMatrix();
        rockInstancedMesh.setMatrixAt(i, dummy.matrix);
        
        if (size > 1.3) {
            state.treeColliders.push({ x: x, z: z, r: size * 0.8 });
        }
    }
    rockInstancedMesh.instanceMatrix.needsUpdate = true;
}

export function generateFireflies() {
    const pCount = 200;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(pCount * 3);

    for (let i = 0; i < pCount * 3; i += 3) {
        const x = (Math.random() - 0.5) * MAP_SIZE;
        const z = (Math.random() - 0.5) * MAP_SIZE;
        const y = getTerrainHeight(x, z) + 0.5 + Math.random() * 5.0;

        pos[i] = x;
        pos[i + 1] = y;
        pos[i + 2] = z;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    const mat = new THREE.PointsMaterial({
        color: 0xaaff22,
        size: 0.18,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending
    });

    state.fireflies = new THREE.Points(geo, mat);
    state.scene.add(state.fireflies);
}

export function updateFireflies(time) {
    if (state.fireflies) {
        const positions = state.fireflies.geometry.attributes.position.array;
        for (let i = 0; i < positions.length; i += 3) {
            positions[i + 1] += Math.sin(time * 0.8 + i) * 0.0035;
            positions[i] += Math.cos(time * 0.4 + i) * 0.0025;
        }
        state.fireflies.geometry.attributes.position.needsUpdate = true;
    }
}
