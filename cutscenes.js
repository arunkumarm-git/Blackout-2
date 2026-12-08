import * as THREE from 'three';

export class CutsceneManager {
    constructor(config) {
        this.THREE = config.THREE;
        this.scene = config.scene;
        this.camera = config.camera;
        this.playerGroup = config.playerGroup;
        this.moonLight = config.moonLight;
        this.ambientLight = config.ambientLight;
        this.getAltars = config.getAltars;
        this.getGhosts = config.getGhosts;
        this.getTerrainHeight = config.getTerrainHeight;
        this.onCutsceneStart = config.onCutsceneStart;
        this.onCutsceneEnd = config.onCutsceneEnd;
        this.isInputBlocked = config.isInputBlocked || (() => false);

        // UI elements
        this.container = document.getElementById('cinematic-container');
        this.topBar = this.container ? this.container.querySelector('.top-bar') : null;
        this.bottomBar = this.container ? this.container.querySelector('.bottom-bar') : null;
        this.subtitlesEl = document.getElementById('cinematic-subtitles');
        this.skipPromptEl = document.getElementById('cinematic-skip');
        this.flashOverlay = document.getElementById('flash-overlay');

        // State flags
        this.isInCutscene = false;
        this.activeTimeline = null;
        this.originalAmbientColor = new THREE.Color(0x0a0c1f);
        this.originalAmbientIntensity = 0.55;

        // Theatre.js setup
        this.project = null;
        this.introSheet = null;
        this.victorySheet = null;
        this.initTheatre();

        // Keyboard & click handler for skipping
        this.activeOnComplete = null;
        this.skipHandler = (e) => {
            if (this.isInputBlocked()) return;
            if (this.isInCutscene && (e.key === ' ' || e.key === 'Enter')) {
                e.preventDefault();
                this.skipActiveCutscene();
            }
        };
        window.addEventListener('keydown', this.skipHandler);
        if (this.skipPromptEl) {
            this.skipPromptEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!this.isInputBlocked() && this.isInCutscene) {
                    this.skipActiveCutscene();
                }
            });
        }
    }

    initTheatre() {
        if (!window.Theatre) {
            console.log("Theatre.js is not loaded on window. Skipping Theatre.js setup.");
            return;
        }

        try {
            const params = new URLSearchParams(window.location.search);
            const isEditorMode = params.get('editor') === 'true';

            if (isEditorMode && window.Theatre.studio) {
                console.log("Initializing Theatre.js Studio...");
                window.Theatre.studio.initialize();
            }

            this.project = window.Theatre.core.getProject('Blackout 2 Cutscenes');
            this.introSheet = this.project.sheet('Intro Cutscene');
            this.victorySheet = this.project.sheet('Victory Cutscene');

            // Set up Theatre.js project variables
            if (this.introSheet) {
                this.introCamObj = this.introSheet.object('Camera', {
                    position: { x: 0, y: 15, z: 25 },
                    lookAt: { x: 0, y: 0, z: 0 },
                    fov: 65
                });
                
                this.introUIObj = this.introSheet.object('UI', {
                    barsHeight: 0.0,
                    subtitlesOpacity: 0.0,
                    subtitleTextId: 0.0
                });

                // Listen to intro values change (primarily for visual editor mode scrubbing)
                this.introCamObj.onValuesChange((values) => {
                    if (this.isInCutscene && this.activeTimeline && this.activeTimeline.type === 'theatre_intro') {
                        this.camera.position.set(values.position.x, values.position.y, values.position.z);
                        this.camera.lookAt(values.lookAt.x, values.lookAt.y, values.lookAt.z);
                        this.camera.fov = values.fov;
                        this.camera.updateProjectionMatrix();
                    }
                });

                this.introUIObj.onValuesChange((values) => {
                    if (this.isInCutscene && this.activeTimeline && this.activeTimeline.type === 'theatre_intro') {
                        if (this.topBar) this.topBar.style.height = `${values.barsHeight}%`;
                        if (this.bottomBar) this.bottomBar.style.height = `${values.barsHeight}%`;
                        if (this.subtitlesEl) {
                            this.subtitlesEl.style.opacity = values.subtitlesOpacity;
                            const idx = Math.floor(values.subtitleTextId);
                            const textList = [
                                "October 14, 1998. You got separated from your group in the Blackout Forest...",
                                "Cursed altars bind the forest in an eerie purple mist...",
                                "Ignite campfires to ward off entities and stay warm, or freeze to death...",
                                "Cleanse all 3 altars to break the seal and escape the dark."
                            ];
                            if (textList[idx]) this.subtitlesEl.textContent = textList[idx];
                        }
                    }
                });
            }

            console.log("Theatre.js objects registered successfully.");
        } catch (e) {
            console.error("Error setting up Theatre.js:", e);
        }
    }

    playIntroCutscene(onComplete) {
        if (this.isInCutscene) return;

        this.isInCutscene = true;
        this.activeOnComplete = onComplete || null;
        if (this.onCutsceneStart) this.onCutsceneStart();

        // Show cinematic overlay container & skip prompt
        if (this.container) this.container.classList.remove('hidden');
        if (this.skipPromptEl) {
            this.skipPromptEl.style.opacity = 1;
            this.skipPromptEl.textContent = "SKIP INTRO [SPACE]";
        }

        // Save original camera parent and attach to scene
        this.originalCameraParent = this.camera.parent;
        this.scene.attach(this.camera);

        const startY = this.getTerrainHeight(0, 0) + 1.6;

        // Check if we should drive this via Theatre.js (editor mode)
        const params = new URLSearchParams(window.location.search);
        const isEditorMode = params.get('editor') === 'true';

        if (isEditorMode && this.introSheet) {
            this.activeTimeline = {
                type: 'theatre_intro',
                stop: () => {
                    this.introSheet.sequence.pause();
                }
            };

            this.introSheet.sequence.play({ iterationCount: 1 }).then(() => {
                this.completeIntro(onComplete);
            });
            return;
        }

        if (!window.gsap) {
            this.completeIntro(onComplete);
            return;
        }

        // Snappy 3.6s atmospheric drop-in directly behind the player toward the starter campfire & altar glow
        const camControl = {
            posX: 4,
            posY: startY + 9.5,
            posZ: 12,
            lookX: 2,
            lookY: startY + 0.5,
            lookZ: -12,
            barsHeight: 0,
            subOpacity: 0,
            subText: "Cleanse the 3 purple altars to break the curse."
        };

        const timeline = window.gsap.timeline({
            onUpdate: () => {
                this.camera.position.set(camControl.posX, camControl.posY, camControl.posZ);
                this.camera.lookAt(camControl.lookX, camControl.lookY, camControl.lookZ);
                if (this.topBar) this.topBar.style.height = `${camControl.barsHeight}%`;
                if (this.bottomBar) this.bottomBar.style.height = `${camControl.barsHeight}%`;
                if (this.subtitlesEl) {
                    this.subtitlesEl.textContent = camControl.subText;
                    this.subtitlesEl.style.opacity = camControl.subOpacity;
                }
            },
            onComplete: () => {
                this.completeIntro(onComplete);
            }
        });

        this.activeTimeline = {
            type: 'gsap_intro',
            timeline: timeline,
            stop: () => timeline.kill()
        };

        timeline.to(camControl, { barsHeight: 10, subOpacity: 1, duration: 0.7, ease: "power2.out" }, 0);
        timeline.to(camControl, {
            posX: 0,
            posY: startY,
            posZ: 0.1,
            lookX: 0,
            lookY: startY,
            lookZ: -14,
            duration: 3.1,
            ease: "power2.inOut"
        }, 0);
        timeline.to(camControl, { subOpacity: 0, barsHeight: 0, duration: 0.6, ease: "power2.inOut" }, 2.9);
    }

    completeIntro(onComplete) {
        if (!this.isInCutscene) return;

        // Reattach camera back to the player physics container
        if (this.originalCameraParent) {
            this.originalCameraParent.attach(this.camera);
        } else {
            this.playerGroup.add(this.camera);
        }

        const cb = onComplete || this.activeOnComplete;
        this.activeOnComplete = null;

        // Snap camera back to local (0, 0, 0) cleanly
        if (!window.gsap) {
            this.camera.position.set(0, 0, 0);
            this.camera.rotation.set(0, 0, 0);
            this.isInCutscene = false;
            this.activeTimeline = null;
            if (this.container) this.container.classList.add('hidden');
            if (this.onCutsceneEnd) this.onCutsceneEnd();
            if (cb) cb();
            return;
        }
        window.gsap.to(this.camera.position, { x: 0, y: 0, z: 0, duration: 0.35, ease: "power2.out" });
        window.gsap.to(this.camera.rotation, { x: 0, y: 0, z: 0, duration: 0.35, ease: "power2.out", onComplete: () => {
            this.isInCutscene = false;
            this.activeTimeline = null;
            if (this.container) this.container.classList.add('hidden');
            if (this.onCutsceneEnd) this.onCutsceneEnd();
            if (cb) cb();
        }});
    }

    playVictoryCutscene(onComplete) {
        if (this.isInCutscene) return;

        this.isInCutscene = true;
        if (this.onCutsceneStart) this.onCutsceneStart();

        // Show cinematic overlay (no skip for the short victory reel)
        if (this.container) this.container.classList.remove('hidden');
        if (this.skipPromptEl) this.skipPromptEl.style.opacity = 0;

        // Save original camera parent and attach to scene
        this.originalCameraParent = this.camera.parent;
        this.scene.attach(this.camera);

        const playerPos = this.playerGroup.position.clone();
        
        // Turn ambient light green/emerald to signal cleansing
        this.originalAmbientColor.copy(this.ambientLight.color);
        this.originalAmbientIntensity = this.ambientLight.intensity;
        
        window.gsap.to(this.ambientLight.color, { r: 0.05, g: 0.75, b: 0.35, duration: 3.5, ease: "power1.out" });
        window.gsap.to(this.ambientLight, { intensity: 1.8, duration: 3.5, ease: "power1.out" });

        if (!window.gsap) {
            this.completeVictory(onComplete);
            return;
        }

        const camControl = {
            angle: 0.0,
            radius: 5.5,
            height: 1.8,
            barsHeight: 0,
            subOpacity: 0,
            subText: "The final altar is cleansed. The seal is broken."
        };

        const timeline = window.gsap.timeline({
            onUpdate: () => {
                // Calculate orbital camera position circling the player
                const x = playerPos.x + Math.cos(camControl.angle) * camControl.radius;
                const z = playerPos.z + Math.sin(camControl.angle) * camControl.radius;
                const y = this.getTerrainHeight(x, z) + camControl.height;

                this.camera.position.set(x, y, z);
                this.camera.lookAt(playerPos.x, playerPos.y + 0.6, playerPos.z);

                if (this.topBar) this.topBar.style.height = `${camControl.barsHeight}%`;
                if (this.bottomBar) this.bottomBar.style.height = `${camControl.barsHeight}%`;
                if (this.subtitlesEl) {
                    this.subtitlesEl.textContent = camControl.subText;
                    this.subtitlesEl.style.opacity = camControl.subOpacity;
                }
            },
            onComplete: () => {
                this.completeVictory(onComplete);
            }
        });

        this.activeTimeline = {
            type: 'gsap_victory',
            timeline: timeline,
            stop: () => timeline.kill()
        };

        // Animation sequence
        // 0.0s -> 0.8s: Slide black bars in
        timeline.to(camControl, { barsHeight: 12, subOpacity: 1, duration: 1.0 });

        // 0.0s -> 5.5s: Circle around player and raise altitude
        timeline.to(camControl, {
            angle: Math.PI * 1.6,
            radius: 8.5,
            height: 7.0,
            duration: 5.5,
            ease: "power1.inOut"
        }, 0);

        // 3.0s -> 3.5s: Update subtitles
        timeline.to(camControl, { subOpacity: 0, duration: 0.5 }, 2.8)
            .set(camControl, { subText: "The forest's curse dissolves... You can finally go home." }, 3.3)
            .to(camControl, { subOpacity: 1, duration: 0.5 }, 3.3);

        // 4.0s -> 5.5s: Fade to white
        timeline.to(camControl, { subOpacity: 0, duration: 0.6 }, 4.3);
        
        if (this.flashOverlay) {
            this.flashOverlay.style.transition = 'none';
            timeline.to(this.flashOverlay.style, { opacity: 1, duration: 1.5 }, 4.0);
        }
    }

    completeVictory(onComplete) {
        // Reset overlays and state
        if (this.flashOverlay) {
            this.flashOverlay.style.transition = 'opacity 0.05s ease-out';
            this.flashOverlay.style.opacity = 0;
        }

        // Restore lighting
        this.ambientLight.color.copy(this.originalAmbientColor);
        this.ambientLight.intensity = this.originalAmbientIntensity;

        // Reattach camera
        if (this.originalCameraParent) {
            this.originalCameraParent.attach(this.camera);
        } else {
            this.playerGroup.add(this.camera);
        }
        this.camera.position.set(0, 0, 0);
        this.camera.rotation.set(0, 0, 0);

        this.isInCutscene = false;
        this.activeTimeline = null;
        if (this.container) this.container.classList.add('hidden');

        if (this.onCutsceneEnd) this.onCutsceneEnd();
        if (onComplete) onComplete();
    }

    skipActiveCutscene() {
        if (!this.isInCutscene || !this.activeTimeline) return;

        console.log("Skipping cutscene...");

        // Stop active animation timeline
        this.activeTimeline.stop();

        if (this.activeTimeline.type.includes('intro')) {
            // Restore UI instantly
            if (this.topBar) this.topBar.style.height = '0%';
            if (this.bottomBar) this.bottomBar.style.height = '0%';
            if (this.subtitlesEl) this.subtitlesEl.style.opacity = 0;
            
            // Instantly transition camera back
            if (this.originalCameraParent) {
                this.originalCameraParent.attach(this.camera);
            } else {
                this.playerGroup.add(this.camera);
            }

            if (window.gsap) {
                window.gsap.killTweensOf(this.camera.position);
                window.gsap.killTweensOf(this.camera.rotation);
            }

            this.camera.position.set(0, 0, 0);
            this.camera.rotation.set(0, 0, 0);

            const cb = this.activeOnComplete;
            this.activeOnComplete = null;
            this.isInCutscene = false;
            this.activeTimeline = null;
            if (this.container) this.container.classList.add('hidden');

            if (this.onCutsceneEnd) this.onCutsceneEnd();
            if (cb) cb();
        } else if (this.activeTimeline.type.includes('victory')) {
            // Victory cannot be skipped as it transitions immediately to slideshow
            this.completeVictory(() => {});
        }
    }

    destroy() {
        window.removeEventListener('keydown', this.skipHandler);
    }
}
