import * as THREE from 'three';
import { state } from './state.js';
import { STATE_PLAY, STATE_VICTORY, STATE_MENU } from './constants.js';
import { audioSystem } from './audio.js';
import { reportGameplayStop } from './crazygames.js';
import { getClosestGhostDistance } from './ghosts.js';

export const storySlidesData = [
    { text: "October 14, 1998. During a backpacking expedition, you took a wrong turn and got separated from your group. Wandering deeper into the trees, you realized you were completely lost in the Blackout Forest." },
    { text: "Out of the thick, freezing fog, a mysterious old hermit silently approached. Before you could speak, he pressed a vintage camera and a custom viewfinder into your hands." },
    { text: "'Cursed stone altars bind this forest,' the old man whispered. 'Aim your camera at the purple altar crystals and flash them to purge the seal. Flash spirits once to <span class='green-glow'>STUN</span> them, and flash again while stunned to <span class='amber-glow'>BANISH</span> them and recharge battery. <span class='orange-glow'>Ignite campfires</span> to stay warm and repel spirits.'" },
    { text: "'Beware the three entities stalking these woods,' the hermit warned. 'The <span class='green-glow'>Bride</span> turns invisible, leaving glowing footprints—reveal her with your flashlight. The <span class='orange-glow'>Queen</span> warps through shadows. The <span class='amber-glow'>Keykeeper</span> freezes when watched, but creeps closer if you turn your back. Follow your Geiger reticle and radar!'" },
    { text: "In the blink of an eye, the hermit vanished back into the mist. Only the quiet thrum of the camera remains in your hands. Cleanse the <span class='highlight'>3 cursed altars</span> to break the seal and escape the dark." }
];

export const victorySlidesData = [
    { text: "With the third altar cleansed, a warm emerald light sweeps across the forest. The dark energy is shattered, and the suffocating purple mist begins to thin." },
    { text: "Walking through the dissolving shadows, you spot the bright, welcoming glow of a campfire in the distance. The sounds of laughter and familiar voices guide your steps." },
    { text: "You burst out of the trees and find your camp. Your friends rush to hug you, relieved and crying. The nightmare of the Blackout Forest is over... <span class='green-glow'>You survived.</span>" }
];

// FEAR CAPTIONS DATA SYSTEMS
export const FEAR_CAPTIONS = {
    chasing: [
        "No no no... it's right behind me...",
        "I can hear it breathing... DON'T LOOK BACK",
        "Oh god... it's getting closer...",
        "RUN. Just keep running...",
        "My hands won't stop shaking...",
        "I can feel it watching me...",
        "It's following my footsteps...",
    ],
    close: [
        "IT'S RIGHT THERE... don't move...",
        "I can smell the rot... it's so close...",
        "My heart... I can't take this...",
        "Please... just go away...",
        "I think I'm going to be sick...",
    ],
    exhausted: [
        "*heavy breathing* ... can't... run anymore...",
        "My legs are giving out... need to rest...",
        "*panting* ... just... a moment...",
        "Everything hurts... I can't keep this pace...",
        "*gasping* ... the air... it's so cold...",
    ],
    lowBattery: [
        "The battery... it's almost dead...",
        "Come on, don't die on me now...",
        "I need to find a power source... fast...",
        "The flashlight is flickering... this is bad...",
    ],
    critical: [
        "My vision is blurring... one more hit and I'm done...",
        "Everything's fading... keep moving...",
        "Stay calm... you'll make it... just stay calm...",
    ],
    safe: [
        "The warmth... I feel safer here. Just for a moment...",
        "The fire keeps them away... but for how long?",
        "I can breathe here... the light holds them back...",
    ],
    darkness: [
        "I can't see anything... just shadows and whispers...",
        "What was that sound? Something moved...",
        "The dark is alive... I can feel it pressing in...",
        "Every rustle could be one of them...",
    ],
    freezing: [
        "I am freezing, need campfire...",
        "I am freezing... need campfire...",
        "The cold is getting to me... I need a campfire...",
        "I'm freezing to death... where is a campfire?",
        "My fingers are going numb... why is it so cold out here?",
        "My hands are numb... I need warmth...",
    ],
    dissolved: [
        "Got it! One less of those things...",
        "The light burned right through it...",
        "That's how you banish them, back into the dark...",
        "My heart is pounding out of my chest...",
        "That was way too close... I can barely breathe...",
        "That nearly stopped my heart... keep moving...",
        "That entity came out of nowhere... stay sharp...",
    ],
    cleansed: [
        "The crystal... it turned. I can feel the curse lifting...",
        "One less altar of darkness. Keep going...",
    ],
    start: [
        "Something is very wrong here... I need to find those altars...",
    ],
    boundary: [
        "The boundary spell... I can't break through!",
        "The forest is sealed by dark magic.",
        "An invisible wall is blocking my way...",
        "I need to cleanse the altars to break this seal!",
    ],
};

export const FEAR_CAPTIONS_BABY = {
    chasing: [
        "Aaaaah! The bad man is behind me!",
        "Hold me, I'm scared!",
        "Mommy, pick me up!",
        "I want my teddy bear!",
        "Is it going to eat my cookies?!",
    ],
    close: [
        "Don't look at me, I'm a potato!",
        "Please don't jump scare me, I'm sensitive!",
        "Can we just be friends?",
        "I'm closing my eyes, so you can't see me!",
    ],
    exhausted: [
        "Ow, my little baby legs hurt...",
        "Is it nap time yet?",
        "Need... apple juice...",
        "Huff puff, babies don't run!",
    ],
    lowBattery: [
        "My camera is sleepy...",
        "Oh no, the light-up toy is dying!",
        "Need to change my AA batteries...",
    ],
    critical: [
        "Ouchie! That hurt!",
        "I want my pacifier...",
        "This game is too scary for a baby!",
    ],
    safe: [
        "Yay! Warm campfire fire! Comfy cozy!",
        "Spirits go shoo, baby is here!",
        "Safe under the blanket!",
    ],
    darkness: [
        "It's past my bedtime!",
        "I'm afraid of the dark!",
        "Where's my night light?",
    ],
    freezing: [
        "Burrr, baby is a popsicle!",
        "I need a warm hug!",
        "My toes are freezing off!",
    ],
    dissolved: [
        "Take that! I am a big hero!",
        "Spooky ghost is gone!",
        "I didn't even cry!",
    ],
    cleansed: [
        "Yay, shiny purple rock is clean!",
        "Shiny altar, yay!",
    ],
    start: [
        "I'm just a little baby, please go easy on me...",
    ],
    boundary: [
        "Ow! The shiny blue wall bumped my nose!",
        "Hey! No fair, a giant bubble is pushing me back!",
        "Is this a bounce house? Boing!",
        "I wanna go home, but the magic wall says no!",
    ],
};

export const FEAR_CAPTIONS_TEEN = {
    chasing: [
        "Bro, this entity is so toxic!",
        "Why is it chasing me, is it obsessed?",
        "Unsubscribe! UNSUBSCRIBE!",
        "I'm literally crying and shaking rn.",
    ],
    close: [
        "Ew, dynamic entry, not cool.",
        "It has zero rizz.",
        "Can you like, back off?",
        "This is a major red flag.",
    ],
    exhausted: [
        "Ugh, cardio is for losers.",
        "My asthma is acting up.",
        "I need a water break...",
        "Sprinting is so mid.",
    ],
    lowBattery: [
        "No charge, typical.",
        "This cheap phone battery is garbage.",
        "Of course it's dying, my life is a joke.",
    ],
    critical: [
        "Bruh, I'm on 1 HP.",
        "This is so unfair, dev is hacking.",
        "I'm about to rage quit.",
    ],
    safe: [
        "Okay, warm campfire. Cozy vibes.",
        "Safe zone, chill spot.",
        "I can finally check my imaginary texts.",
    ],
    darkness: [
        "Zero visibility, solid 0/10.",
        "I can't see, is this supposed to be aesthetic?",
        "It's pitch black, like my soul.",
    ],
    freezing: [
        "It's freezing, my fingers are literally ice.",
        "Who turned off the heater in this simulation?",
        "I'm becoming a human ice cube.",
    ],
    dissolved: [
        "Get wrecked, bozo!",
        "Imagine being a ghost, couldn't be me.",
        "EZ claps, next!",
        "L + ratio + dissolved.",
    ],
    cleansed: [
        "Clean altar check! #blessed",
        "Altar cleansed, we moving up.",
    ],
    start: [
        "Why did I agree to search this forest? This is so sketchy.",
    ],
    boundary: [
        "Bruh, this magic fence is blocking me.",
        "What is this, an invisible barrier? So cliché.",
        "Literally boxed in by a glowing cylinder. Unbelievable.",
        "Let me out! I want to speak to the forest manager!",
    ],
};

let hudAlertTimeout = null;
let fearCaptionTimeout = null;

export function triggerHUDAlert(text) {
    const hudAlert = document.getElementById('hud-alert');
    if (!hudAlert) return;
    hudAlert.textContent = text;
    hudAlert.classList.add('show');
    clearTimeout(hudAlertTimeout);
    hudAlertTimeout = setTimeout(() => {
        hudAlert.classList.remove('show');
    }, 2800);
}

export function triggerFearCaption(type) {
    const fearCaptionEl = document.getElementById('fear-caption');
    if (!fearCaptionEl) return;
    if (state.fearCaptionCooldown > 0) return;

    const pool = FEAR_CAPTIONS[type];
    if (!pool || pool.length === 0) return;

    let line = pool[Math.floor(Math.random() * pool.length)];
    let attempts = 0;
    while (line === state.lastFearCaption && pool.length > 1 && attempts < 5) {
        line = pool[Math.floor(Math.random() * pool.length)];
        attempts++;
    }
    state.lastFearCaption = line;

    fearCaptionEl.textContent = line;
    fearCaptionEl.className = '';

    if (type === 'exhausted') {
        fearCaptionEl.classList.add('show-exhausted');
    } else if (type === 'critical' || type === 'close') {
        fearCaptionEl.classList.add('show-critical');
    } else {
        fearCaptionEl.classList.add('show');
    }

    const duration = (type === 'start') ? 5000 : 3500;
    state.fearCaptionCooldown = (type === 'start') ? 6.0 : 8.0;

    clearTimeout(fearCaptionTimeout);
    fearCaptionTimeout = setTimeout(() => {
        fearCaptionEl.className = '';
    }, duration);
}

export function updateFearCaptions(deltaTime, time) {
    if (state.gameState !== STATE_PLAY) return;

    if (state.fearCaptionCooldown > 0) {
        state.fearCaptionCooldown -= deltaTime;
        return;
    }

    const closestGhostDist = getClosestGhostDistance();
    const anyChasing = state.ghosts.some(g => g.state === 'chasing');

    if (closestGhostDist < 6.0 && closestGhostDist > 2.8) {
        triggerFearCaption('close');
        return;
    }

    if (anyChasing && closestGhostDist < 20.0) {
        triggerFearCaption('chasing');
        return;
    }

    if (state.warmth <= 45.0) {
        triggerFearCaption('freezing');
        return;
    }

    if (state.health <= 30 && state.health > 0) {
        triggerFearCaption('critical');
        return;
    }

    if (state.batteryLevelValue < 20 && state.batteryLevelValue > 0) {
        triggerFearCaption('lowBattery');
        return;
    }

    if (!state.flashlightActive && !state.nightVisionActive) {
        let nearFire = false;
        state.campfires.forEach(fire => {
            if (fire.lit) {
                const dx = state.playerGroup.position.x - fire.x;
                const dz = state.playerGroup.position.z - fire.z;
                if (dx*dx + dz*dz < 49) nearFire = true;
            }
        });
        if (!nearFire && Math.random() < 0.15) {
            triggerFearCaption('darkness');
            return;
        }
    }

    let nearCampfire = false;
    state.campfires.forEach(fire => {
        if (fire.lit) {
            const dx = state.playerGroup.position.x - fire.x;
            const dz = state.playerGroup.position.z - fire.z;
            if (dx*dx + dz*dz < 49) nearCampfire = true;
        }
    });
    if (nearCampfire && Math.random() < 0.08) {
        triggerFearCaption('safe');
    }
}

export function updateStaminaHUD() {
    const staminaBar = document.getElementById('stamina-bar');
    if (!staminaBar) return;
    const pct = Math.floor(state.stamina);
    staminaBar.style.width = `${pct}%`;

    staminaBar.classList.remove('low', 'exhausted');
    if (state.isExhausted) {
        staminaBar.classList.add('exhausted');
    } else if (state.stamina < 30) {
        staminaBar.classList.add('low');
    }
}

// Pooled radar blips so we don't thrash DOM nodes every animation frame
const radarBlipPool = [];

function resetRadarPool() {
    radarBlipPool.forEach(el => { el.style.display = 'none'; });
}

function getPooledBlip(index, container) {
    if (!radarBlipPool[index]) {
        const el = document.createElement('div');
        container.appendChild(el);
        radarBlipPool.push(el);
    }
    const el = radarBlipPool[index];
    el.style.display = 'block';
    return el;
}

export function updateOnboardingWidget() {
    const panel = document.getElementById('onboarding-panel');
    if (!panel) return;
    if (state.gameState !== STATE_PLAY || state.isInCutscene || state.isPaused) {
        panel.classList.add('hidden');
        return;
    }

    const ob = state.onboarding;
    const allDone = ob.moved && ob.flashed && ob.flashlightUsed && ob.campfireUsed;
    if (!ob.active || allDone) {
        panel.classList.add('hidden');
        return;
    }

    panel.classList.remove('hidden');
    const mark = (id, done) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('done', Boolean(done));
    };
    mark('ob-move', ob.moved);
    mark('ob-flash', ob.flashed);
    mark('ob-light', ob.flashlightUsed);
    mark('ob-fire', ob.campfireUsed);
}

export function updateRadar(closestGhostDist) {
    if (state.gameState !== STATE_PLAY) return;
    
    const blipsContainer = document.getElementById('radar-blips');
    if (!blipsContainer) return;

    const playerX = state.playerGroup.position.x;
    const playerZ = state.playerGroup.position.z;
    const yaw = state.playerGroup.rotation.y;
    const maxRange = 55.0;
    let blipIdx = 0;

    // 1. Cursed Altars (always pinned to perimeter so objective direction is crystal clear)
    state.altars.forEach(altar => {
        const dx = altar.x - playerX;
        const dz = altar.z - playerZ;
        const cls = altar.cleansed ? 'radar-blip blip-altar-cleansed' : 'radar-blip blip-altar-cursed';
        if (drawRadarBlip(dx, dz, yaw, maxRange, cls, blipsContainer, true, blipIdx)) {
            blipIdx++;
        }
    });

    // 2. Campfires (pinned to perimeter whenever warmth < 65% so freezing players find warmth!)
    const pinCampfires = state.warmth < 65.0;
    state.campfires.forEach(camp => {
        const dx = camp.x - playerX;
        const dz = camp.z - playerZ;
        const cls = camp.lit ? 'radar-blip blip-campfire-lit' : 'radar-blip blip-campfire-unlit';
        if (drawRadarBlip(dx, dz, yaw, maxRange, cls, blipsContainer, pinCampfires || camp.lit, blipIdx)) {
            blipIdx++;
        }
    });

    // 3. Active Batteries (pinned if low battery)
    const pinBatteries = state.batteryLevelValue < 40.0;
    state.batteryPacks.forEach(batt => {
        if (batt.active && !batt.collected) {
            const dx = batt.x - playerX;
            const dz = batt.z - playerZ;
            if (drawRadarBlip(dx, dz, yaw, maxRange, 'radar-blip blip-battery', blipsContainer, pinBatteries, blipIdx)) {
                blipIdx++;
            }
        }
    });

    // 4. Active Energy Crystals (Holy Gems) within sensor range
    state.holyGems.forEach(gem => {
        if (gem.active && !gem.collected) {
            const dx = gem.x - playerX;
            const dz = gem.z - playerZ;
            if (drawRadarBlip(dx, dz, yaw, maxRange, 'radar-blip blip-gem', blipsContainer, false, blipIdx)) {
                blipIdx++;
            }
        }
    });

    for (let k = blipIdx; k < radarBlipPool.length; k++) {
        radarBlipPool[k].style.display = 'none';
    }

    // Proximity HUD glitch effect
    const hudContainer = document.getElementById('hud-container');
    if (closestGhostDist < 30.0 && hudContainer) {
        const glitchFactor = 1.0 - (closestGhostDist / 30.0);
        
        const tx = (Math.random() - 0.5) * glitchFactor * 12.0;
        const ty = (Math.random() - 0.5) * glitchFactor * 12.0;
        const skew = (Math.random() - 0.5) * glitchFactor * 10.0;
        
        const contrast = 1.0 + (Math.random() - 0.3) * glitchFactor * 0.8;
        const brightness = 1.0 + (Math.random() - 0.4) * glitchFactor * 0.6;
        const hue = (Math.random() - 0.5) * glitchFactor * 25.0;
        
        hudContainer.style.transform = `translate(${tx}px, ${ty}px) skewX(${skew}deg)`;
        hudContainer.style.filter = `contrast(${contrast}) brightness(${brightness}) hue-rotate(${hue}deg)`;
        
        document.body.classList.add('hud-glitch');
    } else {
        if (hudContainer) {
            hudContainer.style.transform = '';
            hudContainer.style.filter = '';
        }
        document.body.classList.remove('hud-glitch');
    }
}

export function drawRadarBlip(dx, dz, yaw, maxRange, className, container, clampToBorder, poolIdx = 0) {
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const rx =  dx * cosY + dz * sinY;
    const ry = -dx * sinY + dz * cosY;

    const dist = Math.sqrt(rx*rx + ry*ry);
    let rxNorm = rx;
    let ryNorm = ry;

    if (dist > maxRange) {
        if (!clampToBorder) return false;
        rxNorm = (rx / dist) * maxRange;
        ryNorm = (ry / dist) * maxRange;
    }

    const pctX = 50 + (rxNorm / maxRange) * 44;
    const pctY = 50 + (ryNorm / maxRange) * 44;

    const blip = getPooledBlip(poolIdx, container);
    blip.className = className;
    blip.style.left = `${pctX}%`;
    blip.style.top = `${pctY}%`;
    return true;
}

// SLIDESHOW INTRO AND OUTRO MANAGEMENT
export let currentSlideIndex = 0;
let slideInterval = null;
export let isSlideTextStreaming = false;

export function startStoryIntro() {
    const menuScreen = document.getElementById('menu-screen');
    const storyScreen = document.getElementById('story-screen');
    if (menuScreen) menuScreen.classList.add('hidden');
    if (storyScreen) storyScreen.classList.remove('hidden');
    currentSlideIndex = 0;
    showSlide(currentSlideIndex);
}

export function closeStoryIntro() {
    isSlideTextStreaming = false;
    clearTimeout(slideInterval);
    const storyScreen = document.getElementById('story-screen');
    const menuScreen = document.getElementById('menu-screen');
    if (storyScreen) storyScreen.classList.add('hidden');
    if (menuScreen) menuScreen.classList.remove('hidden');
}

export function showSlide(index) {
    const slides = document.querySelectorAll('.story-slide');
    slides.forEach(s => s.classList.remove('active'));
    
    const targetSlide = slides[index];
    if (targetSlide) {
        targetSlide.classList.add('active');
    }
    
    const textEl = document.getElementById(`slide-text-${index}`);
    if (textEl) {
        textEl.innerHTML = '';
        isSlideTextStreaming = true;
        clearTimeout(slideInterval);
        
        const fullText = storySlidesData[index].text;
        let charIndex = 0;
        
        function typeNextChar() {
            if (!isSlideTextStreaming) return;
            
            if (charIndex < fullText.length) {
                if (fullText[charIndex] === '<') {
                    const closingIdx = fullText.indexOf('>', charIndex);
                    if (closingIdx !== -1) {
                        textEl.innerHTML += fullText.substring(charIndex, closingIdx + 1);
                        charIndex = closingIdx + 1;
                    }
                } else {
                    textEl.innerHTML += fullText[charIndex];
                    charIndex++;
                }
                
                if (charIndex % 3 === 0) {
                    audioSystem.playFootstep(false);
                }
                slideInterval = setTimeout(typeNextChar, 18);
            } else {
                isSlideTextStreaming = false;
                updateStoryControls();
            }
        }
        typeNextChar();
    }
    updateStoryControls();
}

export function finishSlideText(index) {
    isSlideTextStreaming = false;
    clearTimeout(slideInterval);
    const textEl = document.getElementById(`slide-text-${index}`);
    if (textEl) {
        textEl.innerHTML = storySlidesData[index].text;
    }
    updateStoryControls();
}

export function updateStoryControls() {
    const btnPrev = document.getElementById('btn-prev-slide');
    const btnNext = document.getElementById('btn-next-slide');
    const btnSkip = document.getElementById('btn-skip-story');
    const btnBegin = document.getElementById('btn-begin');
    
    if (!btnPrev || !btnNext || !btnSkip || !btnBegin) return;

    btnPrev.style.visibility = (currentSlideIndex > 0) ? 'visible' : 'hidden';
    
    if (currentSlideIndex === storySlidesData.length - 1) {
        btnNext.classList.add('hidden');
        btnSkip.classList.add('hidden');
        if (!isSlideTextStreaming) {
            btnBegin.classList.remove('hidden');
        } else {
            btnBegin.classList.add('hidden');
        }
    } else {
        btnNext.classList.remove('hidden');
        btnSkip.classList.remove('hidden');
        btnBegin.classList.add('hidden');
    }
}

export function setCurrentSlideIndex(val) {
    currentSlideIndex = val;
}

export let currentVictoryIndex = 0;
let victoryInterval = null;
export let isVictoryTextStreaming = false;

export function startVictorySlideshow() {
    state.gameState = STATE_VICTORY;
    if (document.pointerLockElement) {
        try {
            document.exitPointerLock();
        } catch (e) {}
    }
    const hudContainer = document.getElementById('hud-container');
    const victoryScreen = document.getElementById('victory-screen');
    const victoryTimeText = document.getElementById('victory-time');
    const victoryScoreText = document.getElementById('victory-score');

    if (hudContainer) hudContainer.classList.add('hidden');
    if (victoryScreen) victoryScreen.classList.remove('hidden');
    document.body.classList.remove('hud-glitch');
    
    const m = Math.floor(state.gameTimeElapsed / 60);
    const s = Math.floor(state.gameTimeElapsed % 60);
    if (victoryTimeText) victoryTimeText.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    if (victoryScoreText) {
        victoryScoreText.textContent = state.ghostsCaptured;
    }
    
    audioSystem.stopAll();
    reportGameplayStop();

    currentVictoryIndex = 0;
    showVictorySlide(currentVictoryIndex);
}

export function showVictorySlide(index) {
    const slides = document.querySelectorAll('.victory-slide');
    slides.forEach(s => s.classList.remove('active'));
    
    const targetSlide = slides[index];
    if (targetSlide) {
        targetSlide.classList.add('active');
    }
    
    const textEl = document.getElementById(`victory-text-${index}`);
    if (textEl) {
        textEl.innerHTML = '';
        isVictoryTextStreaming = true;
        clearTimeout(victoryInterval);
        
        const fullText = victorySlidesData[index].text;
        let charIndex = 0;
        
        function typeNextChar() {
            if (!isVictoryTextStreaming) return;
            
            if (charIndex < fullText.length) {
                if (fullText[charIndex] === '<') {
                    const closingIdx = fullText.indexOf('>', charIndex);
                    if (closingIdx !== -1) {
                        textEl.innerHTML += fullText.substring(charIndex, closingIdx + 1);
                        charIndex = closingIdx + 1;
                    }
                } else {
                    textEl.innerHTML += fullText[charIndex];
                    charIndex++;
                }
                
                if (charIndex % 3 === 0) {
                    audioSystem.playFootstep(false);
                }
                victoryInterval = setTimeout(typeNextChar, 18);
            } else {
                isVictoryTextStreaming = false;
                updateVictoryControls();
            }
        }
        typeNextChar();
    }
    updateVictoryControls();
}

export function finishVictorySlideText(index) {
    isVictoryTextStreaming = false;
    clearTimeout(victoryInterval);
    const textEl = document.getElementById(`victory-text-${index}`);
    if (textEl) {
        textEl.innerHTML = victorySlidesData[index].text;
    }
    updateVictoryControls();
}

export function updateVictoryControls() {
    const btnPrev = document.getElementById('btn-prev-victory');
    const btnNext = document.getElementById('btn-next-victory');
    const btnReplay = document.getElementById('btn-replay');
    const btnVictoryMenu = document.getElementById('btn-victory-menu');
    const statsEl = document.getElementById('victory-stats');
    
    if (!btnPrev || !btnNext || !btnReplay || !statsEl) return;

    btnPrev.style.visibility = (currentVictoryIndex > 0) ? 'visible' : 'hidden';
    
    if (currentVictoryIndex === victorySlidesData.length - 1) {
        btnNext.classList.add('hidden');
        if (!isVictoryTextStreaming) {
            statsEl.classList.remove('hidden');
            btnReplay.classList.remove('hidden');
            if (btnVictoryMenu) btnVictoryMenu.classList.remove('hidden');
        } else {
            statsEl.classList.add('hidden');
            btnReplay.classList.add('hidden');
            if (btnVictoryMenu) btnVictoryMenu.classList.add('hidden');
        }
    } else {
        btnNext.classList.remove('hidden');
        statsEl.classList.add('hidden');
        btnReplay.classList.add('hidden');
        if (btnVictoryMenu) btnVictoryMenu.classList.add('hidden');
    }
}

export function setCurrentVictoryIndex(val) {
    currentVictoryIndex = val;
}
