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

        // Keyboard handler for skipping
        this.skipHandler = (e) => {
            if (this.isInCutscene && e.key === ' ') {
                e.preventDefault();
                this.skipActiveCutscene();
            }
        };
        window.addEventListener('keydown', this.skipHandler);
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
        if (this.onCutsceneStart) this.onCutsceneStart();

        // Show cinematic overlay container & skip prompt
        if (this.container) this.container.classList.remove('hidden');
        if (this.skipPromptEl) {
            this.skipPromptEl.style.opacity = 1;
            this.skipPromptEl.textContent = "PRESS [SPACE] TO SKIP";
        }

        // Save original camera parent and attach to scene
        this.originalCameraParent = this.camera.parent;
        this.scene.attach(this.camera);

        const startY = this.getTerrainHeight(0, 0) + 1.6;

        // Check if we should drive this via Theatre.js (editor mode)
        const params = new URLSearchParams(window.location.search);
        const isEditorMode = params.get('editor') === 'true';

        if (isEditorMode && this.introSheet) {
            console.log("Playing Intro Cutscene via Theatre.js Studio...");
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

        // Standard programmatic GSAP Timeline for seamless out-of-the-box flight
        const camControl = {
            posX: 0,
            posY: startY + 30,
            posZ: 40,
            lookX: 0,
            lookY: startY,
            lookZ: 0,
            barsHeight: 0,
            subOpacity: 0,
            subText: ""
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

        // Altar coords: (-30, -35), Campfire coords: (-25, -20)
        const altarPos = { x: -30, y: this.getTerrainHeight(-30, -35) + 2.3, z: -35 };
        const campPos = { x: -25, y: this.getTerrainHeight(-25, -20) + 0.5, z: -20 };

        // Define the cinematic sequence
        // 0.0s -> 1.0s: Fade in black bars and first caption
        timeline.to(camControl, { barsHeight: 12, subOpacity: 1, duration: 1.2, ease: "power2.out" })
            .set(camControl, { subText: "October 14, 1998. You got separated from your group in the Blackout Forest..." }, 0);

        // 0.0s -> 4.5s: Glide high above starting spot
        timeline.to(camControl, {
            posX: -15,
            posY: startY + 18,
            posZ: 25,
            lookX: -8,
            lookY: startY,
            lookZ: -8,
            duration: 4.5,
            ease: "sine.inOut"
        }, 0);

        // 4.5s -> 5.0s: Transition subtitle
        timeline.to(camControl, { subOpacity: 0, duration: 0.5 }, 4.2)
            .set(camControl, { subText: "Cursed altars bind the forest in an eerie purple mist..." }, 4.7)
            .to(camControl, { subOpacity: 1, duration: 0.5 }, 4.7);

        // 4.5s -> 9.0s: Sweep down past the first cursed Altar
        timeline.to(camControl, {
            posX: -38,
            posY: this.getTerrainHeight(-38, -42) + 6.0,
            posZ: -42,
            lookX: altarPos.x,
            lookY: altarPos.y,
            lookZ: altarPos.z,
            duration: 4.5,
            ease: "sine.inOut"
        }, 4.5);

        // 9.0s -> 9.5s: Transition subtitle
        timeline.to(camControl, { subOpacity: 0, duration: 0.5 }, 8.7)
            .set(camControl, { subText: "Ignite campfires to ward off entities and stay warm, or freeze to death..." }, 9.2)
            .to(camControl, { subOpacity: 1, duration: 0.5 }, 9.2);

        // 9.0s -> 13.5s: Sweep low near the campfire logs
        timeline.to(camControl, {
            posX: -18,
            posY: this.getTerrainHeight(-18, -12) + 4.5,
            posZ: -12,
            lookX: campPos.x,
            lookY: campPos.y,
            lookZ: campPos.z,
            duration: 4.5,
            ease: "sine.inOut"
        }, 9.0);

        // 13.5s -> 14.0s: Transition subtitle
        timeline.to(camControl, { subOpacity: 0, duration: 0.5 }, 13.2)
            .set(camControl, { subText: "Cleanse all 3 altars to break the seal and escape the dark." }, 13.7)
            .to(camControl, { subOpacity: 1, duration: 0.5 }, 13.7);

        // 13.5s -> 18.0s: Fly back into the player's head, looking forward
        timeline.to(camControl, {
            posX: 0,
            posY: startY,
            posZ: 0.15,
            lookX: 0,
            lookY: startY,
            lookZ: -15,
            duration: 4.5,
            ease: "power2.inOut"
        }, 13.5);

        // 17.5s -> 19.5s: Dissolve cinematic HUD and return control
        timeline.to(camControl, { subOpacity: 0, barsHeight: 0, duration: 1.5, ease: "power2.inOut" }, 17.5);
    }

    completeIntro(onComplete) {
        if (!this.isInCutscene) return;

        // Reattach camera back to the player physics container
        if (this.originalCameraParent) {
            this.originalCameraParent.attach(this.camera);
        } else {
            this.playerGroup.add(this.camera);
        }

        // Smoothly snap camera back to local (0, 0, 0) and (0, 0, 0) rotation
        window.gsap.to(this.camera.position, { x: 0, y: 0, z: 0, duration: 0.8, ease: "power2.out" });
        window.gsap.to(this.camera.rotation, { x: 0, y: 0, z: 0, duration: 0.8, ease: "power2.out", onComplete: () => {
            this.isInCutscene = false;
            this.activeTimeline = null;
            if (this.container) this.container.classList.add('hidden');
            if (this.onCutsceneEnd) this.onCutsceneEnd();
            if (onComplete) onComplete();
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

            window.gsap.killTweensOf(this.camera.position);
            window.gsap.killTweensOf(this.camera.rotation);

            this.camera.position.set(0, 0, 0);
            this.camera.rotation.set(0, 0, 0);

            this.isInCutscene = false;
            this.activeTimeline = null;
            if (this.container) this.container.classList.add('hidden');

            if (this.onCutsceneEnd) this.onCutsceneEnd();
        } else if (this.activeTimeline.type.includes('victory')) {
            // Victory cannot be skipped as it transitions immediately to slideshow
            this.completeVictory(() => {});
        }
    }

    destroy() {
        window.removeEventListener('keydown', this.skipHandler);
    }
}
