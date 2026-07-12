import * as THREE from 'three';
import { CutsceneManager } from './cutscenes.js';

// ==========================================
// CRAZYGAMES SDK WRAPPER & HELPERS
// ==========================================
function getCrazySDK() {
    return (typeof window !== 'undefined' && window.CrazyGames) ? window.CrazyGames.SDK : null;
}

function reportLoadingStart() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.loadingStart === 'function') {
        try {
            sdk.game.loadingStart();
            console.log("CrazyGames: loadingStart reported.");
        } catch (e) {
            console.error("CrazyGames: loadingStart error:", e);
        }
    }
}

function reportLoadingStop() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.loadingStop === 'function') {
        try {
            sdk.game.loadingStop();
            console.log("CrazyGames: loadingStop reported.");
        } catch (e) {
            console.error("CrazyGames: loadingStop error:", e);
        }
    }
}

function reportGameplayStart() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.gameplayStart === 'function') {
        try {
            sdk.game.gameplayStart();
            console.log("CrazyGames: gameplayStart reported.");
        } catch (e) {
            console.error("CrazyGames: gameplayStart error:", e);
        }
    }
}

function reportGameplayStop() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.gameplayStop === 'function') {
        try {
            sdk.game.gameplayStop();
            console.log("CrazyGames: gameplayStop reported.");
        } catch (e) {
            console.error("CrazyGames: gameplayStop error:", e);
        }
    }
}

function triggerHappyTime() {
    const sdk = getCrazySDK();
    if (sdk && sdk.game && typeof sdk.game.happytime === 'function') {
        try {
            sdk.game.happytime();
            console.log("CrazyGames: happytime reported.");
        } catch (e) {
            console.error("CrazyGames: happytime error:", e);
        }
    }
}

// Call loadingStart immediately as script loads
reportLoadingStart();

// ==========================================
// AUDIO SYSTEM (Synthesized & File-based)
// ==========================================
class AudioSystem {
    constructor() {
        this.ctx = null;
        this.wind = null;
        this.musicAmbient = null;
        this.musicChase = null;
        this.moans = [];
        this.screams = [];
        this.breath = null;
        this.laugh = null;
        this.unlocked = false;
        this.flatlineOsc = null;
        this.windSource = null;
        this.thunderAudio = null;
    }

    init() {
        if (this.unlocked) return;

        // Initialize AudioContext for synthesized effects (shutter, hum, heartbeat, flatline, battery chime, sizzle, synthesized wind)
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn("Web Audio API not supported:", e);
        }

        // Load files
        this.wind = new Audio('assets/Sounds/wind.mp3');
        this.wind.loop = true;
        this.wind.volume = 0.55;

        this.musicAmbient = new Audio('assets/Sounds/ambient_horror.mp3');
        this.musicAmbient.loop = true;
        this.musicAmbient.volume = 0.35;

        this.musicChase = new Audio('assets/Sounds/chase_horror.mp3');
        this.musicChase.loop = true;
        this.musicChase.volume = 0.0;

        this.breath = new Audio('assets/Sounds/ghostbreath.flac');
        this.breath.loop = true;
        this.breath.volume = 0; // modulated by distance

        this.laugh = new Audio('assets/Sounds/ghost_laugh.mp3');
        this.laugh.volume = 0.55;

        this.screams = [
            new Audio('assets/Sounds/ghost_1.flac'),
            new Audio('assets/Sounds/ghost_2.flac')
        ];
        this.screams.forEach(s => s.volume = 0.95);

        for (let i = 1; i <= 5; i++) {
            const moan = new Audio(`assets/Sounds/GhostMoan0${i}.mp3`);
            moan.volume = 0.4;
            this.moans.push(moan);
        }

        this.thunderAudio = new Audio('assets/Sounds/thunder.mp3');
        this.thunderAudio.volume = 0.8;

        // Attempt playback
        this.wind.play()
            .then(() => console.log("Wind audio file loaded and playing."))
            .catch(err => {
                console.log("Wind file autoplay blocked or loading. Activating synthesizer fallback.");
                this.synthesizeWind();
            });

        this.musicAmbient.play().catch(err => console.log("Ambient music play blocked:", err));
        this.musicChase.play().catch(err => console.log("Chase music play blocked:", err));
        this.breath.play().catch(err => console.log("Breath play blocked:", err));

        this.unlocked = true;
    }

    stopAll() {
        if (!this.unlocked) return;
        try {
            this.wind.pause();
            if (this.musicAmbient) this.musicAmbient.pause();
            if (this.musicChase) this.musicChase.pause();
            this.breath.pause();
            if (this.laugh) this.laugh.pause();
            if (this.thunderAudio) this.thunderAudio.pause();
            if (this.flatlineOsc) {
                this.flatlineOsc.stop();
                this.flatlineOsc = null;
            }
            if (this.windSource) {
                this.windSource.stop();
                this.windSource = null;
            }
        } catch (e) {
            console.log("Error pausing audio:", e);
        }
    }

    resumeAll() {
        if (!this.unlocked) return;
        this.wind.play().catch(e => {});
        if (this.musicAmbient) this.musicAmbient.play().catch(e => {});
        if (this.musicChase) this.musicChase.play().catch(e => {});
        this.breath.play().catch(e => {});
    }

    playLaugh() {
        if (!this.unlocked || !this.laugh) return;
        try {
            if (!this.laugh.paused) {
                this.laugh.currentTime = 0;
            }
            // Randomize volume and playback rate slightly for variance
            this.laugh.volume = 0.45 + Math.random() * 0.25;
            this.laugh.play().catch(e => {});
        } catch (e) {
            console.warn("Ghost laugh playback error:", e);
        }
    }

    playGeigerClick(rateScale) {
        if (!this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            const duration = 0.006;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();

            osc.type = 'triangle';
            // Adjust pitch/frequency to sound higher/faster when aimed at target
            osc.frequency.setValueAtTime(600 + rateScale * 900 + Math.random() * 200, now);

            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1000, now);
            filter.Q.setValueAtTime(2.0, now);

            gain.gain.setValueAtTime(0.06 + rateScale * 0.05, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + duration);
        } catch (e) {
            console.warn("Geiger click synthesis error:", e);
        }
    }

    playThunder() {
        if (!this.ctx) return;
        
        if (this.thunderAudio) {
            this.thunderAudio.currentTime = 0;
            this.thunderAudio.play().catch(err => console.warn("Failed to play thunder audio:", err));
        }

        try {
            const now = this.ctx.currentTime;
            
            // 1. Synthesize Thunder Crack (sharp low impact)
            const crackOsc = this.ctx.createOscillator();
            const crackGain = this.ctx.createGain();
            
            crackOsc.type = 'sawtooth';
            crackOsc.frequency.setValueAtTime(80, now);
            crackOsc.frequency.linearRampToValueAtTime(30, now + 0.35);
            
            crackGain.gain.setValueAtTime(0.5, now);
            crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
            
            const crackFilter = this.ctx.createBiquadFilter();
            crackFilter.type = 'lowpass';
            crackFilter.frequency.setValueAtTime(250, now);
            
            crackOsc.connect(crackFilter);
            crackFilter.connect(crackGain);
            crackGain.connect(this.ctx.destination);
            
            crackOsc.start(now);
            crackOsc.stop(now + 0.4);
            
            // 2. Synthesize Rolling Thunder (low-frequency noise rumble)
            const bufferSize = this.ctx.sampleRate * 4.0;
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            
            const noiseNode = this.ctx.createBufferSource();
            noiseNode.buffer = buffer;
            
            const rumbleFilter = this.ctx.createBiquadFilter();
            rumbleFilter.type = 'bandpass';
            rumbleFilter.frequency.setValueAtTime(55, now);
            rumbleFilter.Q.setValueAtTime(1.5, now);
            
            const rumbleGain = this.ctx.createGain();
            
            // Automation curves to simulate rolling echoes
            rumbleGain.gain.setValueAtTime(0.0, now);
            rumbleGain.gain.linearRampToValueAtTime(0.35, now + 0.2);
            rumbleGain.gain.linearRampToValueAtTime(0.15, now + 0.85);
            rumbleGain.gain.linearRampToValueAtTime(0.28, now + 1.35);
            rumbleGain.gain.linearRampToValueAtTime(0.08, now + 2.2);
            rumbleGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.9);
            
            noiseNode.connect(rumbleFilter);
            rumbleFilter.connect(rumbleGain);
            rumbleGain.connect(this.ctx.destination);
            
            noiseNode.start(now);
            noiseNode.stop(now + 4.0);
        } catch (e) {
            console.warn("Thunder sound synthesis error:", e);
        }
    }

    playBoundaryZap() {
        if (!this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(60, now);
            osc.frequency.exponentialRampToValueAtTime(800, now + 0.15);
            osc.frequency.exponentialRampToValueAtTime(100, now + 0.35);

            filter.type = 'peaking';
            filter.frequency.setValueAtTime(400, now);
            filter.Q.setValueAtTime(3.0, now);

            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.4);
        } catch (e) {
            console.warn("Boundary zap synthesis error:", e);
        }
    }

    // Synthesize real-time wind howls using white noise and sweeping bandpass filter
    synthesizeWind() {
        if (!this.ctx || this.windSource) return;

        const bufferSize = this.ctx.sampleRate * 2.0; // 2 seconds looping buffer
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1; // White noise
        }

        this.windSource = this.ctx.createBufferSource();
        this.windSource.buffer = buffer;
        this.windSource.loop = true;

        // Bandpass filter to sculpt white noise into a howling wind sound
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(2.5, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.08, this.ctx.currentTime);

        this.windSource.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        this.windSource.start();

        // Continuously sweep the bandpass filter frequency to simulate rising/falling gusts of wind
        const sweepWind = () => {
            if (!this.windSource) return;
            const now = this.ctx.currentTime;
            const targetFreq = 180 + Math.random() * 220; // 180Hz - 400Hz range
            const sweepDuration = 2.5 + Math.random() * 3.5;
            
            filter.frequency.setValueAtTime(filter.frequency.value || 250, now);
            filter.frequency.exponentialRampToValueAtTime(targetFreq, now + sweepDuration);
            
            setTimeout(sweepWind, sweepDuration * 1000);
        };
        sweepWind();
    }

    playScream() {
        if (!this.unlocked) return;
        const s = this.screams[Math.floor(Math.random() * this.screams.length)];
        if (!s.paused) {
            s.currentTime = 0;
        }
        s.play().catch(e => {});

        // Dynamic horrifying Web Audio API synthesized stinger
        this.synthesizeJumpscareStinger();
    }

    synthesizeJumpscareStinger() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        // 1. Terrifying Low-Frequency Bass Shockwave / Thump with wave distortion
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(130, now);
        bassOsc.frequency.exponentialRampToValueAtTime(10, now + 0.8);
        
        bassGain.gain.setValueAtTime(0.8, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

        const makeDistortionCurve = (amount) => {
            const k = typeof amount === 'number' ? amount : 50;
            const n_samples = 44100;
            const curve = new Float32Array(n_samples);
            const deg = Math.PI / 180;
            for (let i = 0; i < n_samples; ++i) {
                const x = (i * 2) / n_samples - 1;
                curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
            }
            return curve;
        };

        const distNode = this.ctx.createWaveShaper();
        distNode.curve = makeDistortionCurve(100);

        bassOsc.connect(distNode);
        distNode.connect(bassGain);
        bassGain.connect(this.ctx.destination);
        bassOsc.start(now);
        bassOsc.stop(now + 1.2);

        // 2. High-Pitch Screeching Metallic Stingers (Multi-oscillator detuning)
        const numOscs = 4;
        const baseFreq = 880; 
        for (let i = 0; i < numOscs; i++) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();

            osc.type = (i % 2 === 0) ? 'sawtooth' : 'triangle';
            const detuneAmount = (Math.random() - 0.5) * 60; 
            osc.frequency.setValueAtTime(baseFreq + (i * 120), now);
            osc.frequency.linearRampToValueAtTime(baseFreq + (i * 120) + (Math.random() > 0.5 ? 200 : -200), now + 0.6);
            osc.detune.setValueAtTime(detuneAmount, now);

            filter.type = 'peaking';
            filter.frequency.setValueAtTime(2500, now);
            filter.Q.setValueAtTime(4.0, now);

            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 1.0);
        }
    }

    updateMusic(anyGhostChasing, closestGhostDist, deltaTime) {
        if (!this.unlocked || !this.musicAmbient || !this.musicChase) return;

        let targetAmbientVol = 0.35;
        let targetChaseVol = 0.0;

        if (anyGhostChasing && closestGhostDist !== Infinity) {
            const maxChaseDist = 40.0;
            const minChaseDist = 2.8;
            const clampDist = Math.max(minChaseDist, Math.min(maxChaseDist, closestGhostDist));
            const ratio = 1 - (clampDist - minChaseDist) / (maxChaseDist - minChaseDist); 

            targetChaseVol = 0.15 + ratio * 0.45; // 0.15 to 0.60
            targetAmbientVol = 0.35 * (1 - ratio); 
        } else {
            targetAmbientVol = 0.35;
            targetChaseVol = 0.0;
        }

        this.musicAmbient.volume = THREE.MathUtils.lerp(this.musicAmbient.volume, targetAmbientVol, deltaTime * 1.5);
        this.musicChase.volume = THREE.MathUtils.lerp(this.musicChase.volume, targetChaseVol, deltaTime * 1.5);
    }

    playMoan() {
        if (!this.unlocked) return;
        const moan = this.moans[Math.floor(Math.random() * this.moans.length)];
        if (!moan.paused) {
            moan.currentTime = 0;
        }
        moan.volume = 0.3 + Math.random() * 0.4;
        moan.play().catch(e => {});
    }

    adjustBreathVolume(vol, immediate = false) {
        if (!this.unlocked || !this.breath) return;
        if (immediate) {
            this.breath.volume = vol * 0.7;
        } else {
            this.breath.volume = THREE.MathUtils.lerp(this.breath.volume, vol * 0.7, 0.1);
        }
    }

    playShutter() {
        if (!this.ctx) return;
        const duration = 0.08;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1000, this.ctx.currentTime);
        filter.Q.setValueAtTime(1.5, this.ctx.currentTime);

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(0.4, this.ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        source.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        source.start();
    }

    playCharge() {
        if (!this.ctx) return;
        const duration = 2.0;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1600, this.ctx.currentTime + duration);

        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playHeartbeat(bpm) {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;
        const intensity = THREE.MathUtils.mapLinear(bpm, 70, 160, 0.4, 0.95);
        
        this.synthesizeThump(time, 75, 0.12, intensity);
        this.synthesizeThump(time + 0.16, 55, 0.14, intensity * 0.75);
    }

    synthesizeThump(startTime, freq, duration, maxVolume) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        osc.frequency.exponentialRampToValueAtTime(10, startTime + duration);

        gain.gain.setValueAtTime(maxVolume, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(startTime);
        osc.stop(startTime + duration);
    }

    playFlatline() {
        if (!this.ctx) return;
        // Stop any existing flatline first
        this.stopFlatline();

        this.flatlineOsc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        this.flatlineGain = gain;

        this.flatlineOsc.type = 'sine';
        this.flatlineOsc.frequency.setValueAtTime(950, this.ctx.currentTime);

        gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
        // Fade out over 2.5 seconds to avoid abrupt crackling
        gain.gain.linearRampToValueAtTime(0.0, this.ctx.currentTime + 2.5);

        this.flatlineOsc.connect(gain);
        gain.connect(this.ctx.destination);
        
        this.flatlineOsc.start();
        // Auto-stop after fadeout to release resources
        this.flatlineOsc.stop(this.ctx.currentTime + 2.6);
        this.flatlineOsc.onended = () => {
            this.flatlineOsc = null;
            this.flatlineGain = null;
        };
    }

    stopFlatline() {
        if (this.flatlineOsc) {
            try {
                this.flatlineOsc.stop();
            } catch (e) { /* already stopped */ }
            this.flatlineOsc = null;
            this.flatlineGain = null;
        }
    }

    playBatteryChime() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        this.synthesizeChimeTone(now, 587.33, 0.15); // D5
        this.synthesizeChimeTone(now + 0.12, 880.00, 0.25); // A5
    }

    playAltarChime() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        this.synthesizeChimeTone(now, 523.25, 0.2); // C5
        this.synthesizeChimeTone(now + 0.15, 659.25, 0.2); // E5
        this.synthesizeChimeTone(now + 0.3, 783.99, 0.4); // G5
    }

    synthesizeChimeTone(startTime, freq, duration) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.18, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
    }

    playStunSizzle() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const duration = 0.35;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(60, now + duration);

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.linearRampToValueAtTime(0.001, now + duration);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200, now);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + duration);
    }

    // Synthesized running footstep sound (rhythmic low thump)
    playFootstep(isSprinting) {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const freq = isSprinting ? 90 : 70;
        const duration = isSprinting ? 0.06 : 0.08;
        const volume = isSprinting ? 0.10 : 0.06;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + duration);

        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        // Add a brief noise burst for ground texture
        const noiseLen = Math.floor(this.ctx.sampleRate * duration);
        const noiseBuf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
        const noiseData = noiseBuf.getChannelData(0);
        for (let i = 0; i < noiseLen; i++) {
            noiseData[i] = (Math.random() * 2 - 1) * (1 - i / noiseLen);
        }
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = noiseBuf;
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(volume * 0.5, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.setValueAtTime(600, now);

        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);
        noiseSrc.start(now);
        noiseSrc.stop(now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
    }

    // Exhausted heavy panting sound
    playExhaustedPant() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const duration = 0.4;

        // White noise shaped into a heavy breath
        const bufLen = Math.floor(this.ctx.sampleRate * duration);
        const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
            const envelope = Math.sin((i / bufLen) * Math.PI); // bell curve
            data[i] = (Math.random() * 2 - 1) * envelope;
        }

        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(350, now);
        filter.Q.setValueAtTime(1.5, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.07, now);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + duration);
    }
}

const audioSystem = new AudioSystem();

// ==========================================
// GAME SYSTEM VARIABLES & CONSTANTS
// ==========================================
const MAP_SIZE = 120;
let MAX_GHOSTS = 3; // Mutable for difficulty levels
const WIN_TARGET = 3; // Cleanse 3 Altars to escape
const INITIAL_HEALTH = 100;

// Difficulty System
let selectedDifficulty = 'adult'; // 'baby', 'teen', 'adult'
let batteryCostValue = 40.0;
let flashCooldownDuration = 2.0;
let batteryPassiveDrainMultiplier = 1.0;

// Boundary System
let boundaryMesh;
let boundaryMaterial;
const BOUNDARY_RADIUS = 66.0;

// Ghost Type Constants (Reference Image Match)
const GHOST_BRIDE = 0;      
const GHOST_QUEEN = 1;      
const GHOST_KEYKEEPER = 2;  

// States
const STATE_MENU = 0;
const STATE_PLAY = 1;
const STATE_JUMPSCARE = 2;
const STATE_DEATH = 3;
const STATE_VICTORY = 4;

let gameState = STATE_MENU;
let isPaused = false; // True when pointer lock lost during STATE_PLAY
let isInCutscene = false;
let cutsceneManager;

// Three.js instances
let scene, camera, renderer;
let ambientLight, moonLight, playerFlashLight, playerAmbientLight;

// Pre-allocated reusable vectors for performance (eliminates GC lag stutters)
const tempVec1 = new THREE.Vector3();
const tempVec2 = new THREE.Vector3();
const tempVec3 = new THREE.Vector3();
const tempPlayerPos = new THREE.Vector3();
const tempRepelVector = new THREE.Vector3();
const tempViewDir = new THREE.Vector3();
const moveForward = new THREE.Vector3();
const moveRight = new THREE.Vector3();
const playerMoveDirection = new THREE.Vector3();

// Flashlight & battery variables
let flashlight;
let flashlightActive = false;
let nightVisionActive = false;
let batteryLevelValue = 100.0;
let flashCooldownTimer = 0.0;
let flashIntensity = 0.0;

// Entities
let playerGroup;
let trees = [];
let treeColliders = [];
let ghosts = []; // { mesh, bodyMat, coreMat, light, type, speed, state, angleOffset, stunTimer, deathTimer, detected }
let fireflies;

// Collectible Battery Packs
let batteryPacks = [];
const BATTERY_SPAWN_COORDS = [
    { x: -35, z: 12 }, { x: 30, z: -15 }, { x: -18, z: -40 },
    { x: -10, z: 35 }, { x: 25, z: 30 }
];

// Collectible Holy Gems (Violet Crystals)
let holyGems = [];
const HOLY_GEM_SPAWN_COORDS = [
    { x: -10, z: -15 }, { x: 15, z: -30 }, { x: -35, z: 30 }, { x: 35, z: -35 },
    { x: -20, z: -5 }, { x: 5, z: 25 }
];

// Particle Pool (InstancedBufferGeometry)
let particleSystemPool = [];
const PARTICLE_POOL_SIZE = 5;
const PARTICLES_PER_SYSTEM = 45;

// Sanctuary Safe Zones - Campfires
let campfires = [];
const CAMPFIRE_COORDS = [
    { x: 20, z: 10 },
    { x: -25, z: -20 },
    { x: 0, z: -40 }
];

// Cursed Altars (New Objective)
let altars = [];
const ALTAR_COORDS = [
    { x: -30, z: -35 },
    { x: 35, z: 10 },
    { x: -5, z: 40 }
];
let altarsCleansed = 0;
let ghostsCaptured = 0; // Track ghosts dissolved
const GHOST_CAPTURE_CAP = 5; // Max ghosts before they stop respawning

// Gameplay Details
let keys = { w: false, a: false, s: false, d: false, shift: false, space: false };
let mouseLook = { yaw: 0, pitch: 0 };
let health = INITIAL_HEALTH;
let heartRateBPM = 72;
let heartbeatTimer = 0;
let gameTimeElapsed = 0;
let soundMoanTimer = 5.0;

// Player physics (Jump & Sprint)
let playerVelocityY = 0;
let isGrounded = true;
const GRAVITY = 18.0;
const JUMP_FORCE = 7.5;
const WALK_SPEED = 4.2;
const SPRINT_SPEED = 7.8;
let headBobTimer = 0;

// Sprint Stamina System
let stamina = 100.0;
const STAMINA_MAX = 100.0;
const STAMINA_DRAIN_RATE = 18.0;    // depletes in ~5.5 seconds
const STAMINA_REGEN_RATE = 10.0;    // regens in ~10 seconds
const STAMINA_EXHAUSTED_THRESHOLD = 5.0; // can't sprint below this
let isExhausted = false;  // true when stamina fully drained (needs to regen to 30 to sprint again)
let footstepTimer = 0;
let exhaustPantTimer = 0;

// Fear Caption System
let fearCaptionTimer = 0;
let lastFearCaption = '';
let fearCaptionCooldown = 0;

// Visual feedback
let shakeStrength = 0;
const ecgHistory = [];
const ecgLength = 60;
for (let i = 0; i < ecgLength; i++) ecgHistory.push(15);
let ecgTime = 0;

// Warmth/Temperature System
let warmth = 100.0;
const WARMTH_DROP_RATE = 1.6;     // drops in ~62 seconds in the cold
const WARMTH_REGEN_RATE = 10.0;   // regens in 10 seconds near lit campfire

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
const storyTextEl = document.getElementById('story-text');
const storyImagesEl = document.getElementById('story-images');
const btnBegin = document.getElementById('btn-begin');
const btnSkipStory = document.getElementById('btn-skip-story');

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

// New Visual, Audio, & AI Global Tracking Variables
let heartbeatPulse = 0.0;
let footprints = [];
let geigerTimer = 0.0;
let soundLaughTimer = 15.0 + Math.random() * 15.0;
let lightningTimer = 15.0 + Math.random() * 20.0;



// Time tracker
let clock = new THREE.Clock();

// Terrain height evaluator
function getTerrainHeight(x, z) {
    return Math.sin(x * 0.12) * Math.cos(z * 0.12) * 1.2 + Math.sin(x * 0.035) * Math.cos(z * 0.035) * 3.5;
}

// ==========================================
// SCENE INITIALIZATION & GENERATION
// ==========================================
function initEngine() {
    const container = document.getElementById('canvas-container');
    
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x010108);
    // Spooky foggy nighttime
    scene.fog = new THREE.FogExp2(0x020215, 0.035);

    // Camera
    camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.rotation.order = 'YXZ';

    // Player Group wrapper
    playerGroup = new THREE.Group();
    playerGroup.position.set(0, getTerrainHeight(0, 0) + 1.6, 0);
    playerGroup.add(camera);
    scene.add(playerGroup);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    // Moonlight Visual Brightness Boost (Solving Pitch Black Issue)
    // Ambient light: cool blue indigo moonlight glow
    ambientLight = new THREE.AmbientLight(0x0b0c2a, 0.55);
    scene.add(ambientLight);

    // Moon Directional Light: Cool silver light throwing long trees shadows
    moonLight = new THREE.DirectionalLight(0xa5b8d9, 1.45);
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

    // Camera Flash Point Light
    playerFlashLight = new THREE.PointLight(0xffffff, 0, 50, 1.4);
    playerFlashLight.castShadow = false; // Point light shadows are extremely expensive (6 render passes). Disabled for performance.
    camera.add(playerFlashLight);

    // Viewfinder ambient night light
    playerAmbientLight = new THREE.SpotLight(0x4466aa, 0.45, 25, Math.PI / 4, 0.5, 2.0);
    playerAmbientLight.position.set(0, 0, 0);
    camera.add(playerAmbientLight);
    
    const ambientTarget = new THREE.Object3D();
    ambientTarget.position.set(0, 0, -1);
    camera.add(ambientTarget);
    playerAmbientLight.target = ambientTarget;

    // Rechargeable Flashlight SpotLight
    flashlight = new THREE.SpotLight(0xffffff, 0, 42, Math.PI / 4.8, 0.45, 1.5);
    flashlight.position.set(0, 0, 0);
    flashlight.castShadow = true;
    flashlight.shadow.mapSize.width = 512;
    flashlight.shadow.mapSize.height = 512;
    flashlight.shadow.bias = -0.0003;
    camera.add(flashlight);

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
    boundaryMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ffcc, // magical cyan/teal glow
        wireframe: true,
        transparent: true,
        opacity: 0.0, // starts invisible
        side: THREE.DoubleSide,
        depthWrite: false
    });
    boundaryMesh = new THREE.Mesh(boundaryGeo, boundaryMaterial);
    boundaryMesh.position.set(0, 15, 0); // centered at y=15
    scene.add(boundaryMesh);

    window.addEventListener('resize', onWindowResize);
    setupInputControls();

    // Initialize Cutscene Manager
    cutsceneManager = new CutsceneManager({
        THREE,
        scene,
        camera,
        playerGroup,
        moonLight,
        ambientLight,
        getAltars: () => altars,
        getGhosts: () => ghosts,
        getTerrainHeight: (x, z) => getTerrainHeight(x, z),
        onCutsceneStart: () => {
            isInCutscene = true;
            if (hudContainer) hudContainer.classList.add('hidden');
        },
        onCutsceneEnd: () => {
            isInCutscene = false;
            if (hudContainer) hudContainer.classList.remove('hidden');
        }
    });

    reportLoadingStop();
}

function generateGround() {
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
    scene.add(ground);
}

function generateForest() {
    const treeCount = 180;
    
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

        const treeGroup = new THREE.Group();
        treeGroup.position.set(x, y, z);
        treeGroup.scale.set(scale, scale, scale);

        // Trunk
        const trunkGeo = new THREE.CylinderGeometry(0.18, 0.35, 3.2, 5);
        const trunkMat = new THREE.MeshStandardMaterial({
            color: 0x1d130c,
            roughness: 0.9,
            flatShading: true
        });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 1.6;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        treeGroup.add(trunk);

        // Foliage
        const coneMat = new THREE.MeshStandardMaterial({
            color: 0x0c2512,
            roughness: 0.95,
            flatShading: true
        });

        const coneLevels = 3;
        for (let j = 0; j < coneLevels; j++) {
            const rad = 1.6 - j * 0.35;
            const h = 2.0 - j * 0.2;
            const coneGeo = new THREE.ConeGeometry(rad, h, 5);
            const cone = new THREE.Mesh(coneGeo, coneMat);
            cone.position.y = 2.5 + j * 1.25;
            cone.castShadow = true;
            cone.receiveShadow = true;
            treeGroup.add(cone);
        }

        scene.add(treeGroup);
        trees.push(treeGroup);

        treeColliders.push({ x: x, z: z, r: 0.6 * scale });
    }

    // Border rocks
    const rockCount = 60;
    const rockMat = new THREE.MeshStandardMaterial({
        color: 0x222227,
        roughness: 0.9,
        flatShading: true
    });
    for (let i = 0; i < rockCount; i++) {
        const x = (Math.random() - 0.5) * (MAP_SIZE * 1.3);
        const z = (Math.random() - 0.5) * (MAP_SIZE * 1.3);
        const y = getTerrainHeight(x, z) - 0.2;
        const size = 1.0 + Math.random() * 1.8;

        const rockGeo = new THREE.DodecahedronGeometry(size, 0);
        const rock = new THREE.Mesh(rockGeo, rockMat);
        rock.position.set(x, y, z);
        rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        rock.castShadow = true;
        rock.receiveShadow = true;
        scene.add(rock);
        
        if (size > 1.3) {
            treeColliders.push({ x: x, z: z, r: size * 0.8 });
        }
    }
}

function generateFireflies() {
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

    fireflies = new THREE.Points(geo, mat);
    scene.add(fireflies);
}

// ==========================================
// CURSED ALTARS GENERATION (New Objective)
// ==========================================
function spawnCursedAltars() {
    ALTAR_COORDS.forEach((coord, idx) => {
        const y = getTerrainHeight(coord.x, coord.z);
        const altarGroup = new THREE.Group();
        altarGroup.position.set(coord.x, y, coord.z);

        // Raised stone pedestal base
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x2d2d35, roughness: 0.9, flatShading: true });
        const baseGeo = new THREE.BoxGeometry(2.4, 0.5, 2.4);
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 0.25;
        base.receiveShadow = true;
        base.castShadow = true;
        altarGroup.add(base);

        // Obelisk core pillar
        const pillarGeo = new THREE.CylinderGeometry(0.3, 0.55, 1.8, 4);
        const pillar = new THREE.Mesh(pillarGeo, baseMat);
        pillar.position.y = 1.15;
        pillar.receiveShadow = true;
        pillar.castShadow = true;
        altarGroup.add(pillar);

        // Floating cursed crystal
        const crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
        const crystalMat = new THREE.MeshBasicMaterial({
            color: 0xaa22ff, // Cursed purple color
            transparent: true,
            opacity: 0.85
        });
        const crystal = new THREE.Mesh(crystalGeo, crystalMat);
        crystal.position.set(0, 2.3, 0);
        altarGroup.add(crystal);

        // Altar Cursed Beacon Point Light
        const altarLight = new THREE.PointLight(0xaa22ff, 1.8, 12, 1.5);
        altarLight.position.set(0, 2.3, 0);
        altarLight.castShadow = false; // Disabled point light shadows to avoid rendering the scene 18 extra times per frame.
        altarGroup.add(altarLight);

        // Rising evil particles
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

        scene.add(altarGroup);
        treeColliders.push({ x: coord.x, z: coord.z, r: 1.3 });

        altars.push({
            group: altarGroup,
            light: altarLight,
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

function updateAltars(deltaTime, time) {
    altars.forEach(altar => {
        if (!altar.cleansed) {
            // Spin cursed crystal
            altar.crystal.rotation.y += deltaTime * 2.0;
            altar.crystal.rotation.x = Math.sin(time * 2.0) * 0.15;
            altar.crystal.position.y = 2.3 + Math.sin(time * 3.5) * 0.08;

            // Animate rising smoke particles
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
            // Pulsate PointLight intensity
            altar.light.intensity = 1.4 + Math.sin(time * 8.0) * 0.35;
        } else {
            // Cleansed animations (solid gentle spin, white glowing color)
            altar.crystal.rotation.y += deltaTime * 0.4;
            altar.crystal.position.y = 2.3 + Math.sin(time * 0.8) * 0.02;
        }
    });
}

// ==========================================
// BATTERY PACKS GENERATION & DYNAMICS
// ==========================================
function spawnBatteryPacks() {
    BATTERY_SPAWN_COORDS.forEach((coord) => {
        const y = getTerrainHeight(coord.x, coord.z);
        const battGroup = new THREE.Group();
        battGroup.position.set(coord.x, y + 0.35, coord.z);

        // Yellow cylinder battery body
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

        // Copper cap
        const capGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.08, 5);
        const capMat = new THREE.MeshStandardMaterial({ color: 0xaa5522, metalness: 0.9 });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 0.25;
        battGroup.add(cap);

        // Yellow point light glow
        const light = new THREE.PointLight(0xffcc00, 1.2, 5, 1.5);
        light.position.set(0, 0, 0);
        battGroup.add(light);

        scene.add(battGroup);

        batteryPacks.push({
            mesh: battGroup,
            light: light,
            x: coord.x,
            z: coord.z,
            collected: false,
            respawnTimer: 0.0
        });

        treeColliders.push({ x: coord.x, z: coord.z, r: 0.4 });
    });
}

function updateBatteryPacks(deltaTime, time) {
    const playerX = playerGroup.position.x;
    const playerZ = playerGroup.position.z;

    batteryPacks.forEach(batt => {
        if (!batt.active) return;
        if (batt.collected) {
            batt.respawnTimer -= deltaTime;
            if (batt.respawnTimer <= 0.0) {
                batt.collected = false;
                batt.mesh.visible = true;
                batt.light.intensity = 1.2;
                batt.respawnTimer = 0.0;
            }
        } else {
            // Spin battery mesh slowly
            batt.mesh.rotation.y += deltaTime * 1.5;
            batt.mesh.position.y = (getTerrainHeight(batt.x, batt.z) + 0.45) + Math.sin(time * 3.0) * 0.08;

            // Distance check to player
            const dx = playerX - batt.x;
            const dz = playerZ - batt.z;
            const dist = Math.sqrt(dx*dx + dz*dz);

            if (dist < 1.8) {
                batt.collected = true;
                batt.mesh.visible = false;
                batt.light.intensity = 0;
                
                let respawnDuration = 22.0;
                if (selectedDifficulty === 'baby') respawnDuration = 10.0;
                else if (selectedDifficulty === 'adult') respawnDuration = 35.0;
                batt.respawnTimer = respawnDuration;

                batteryLevelValue = Math.min(100.0, batteryLevelValue + 40.0);
                audioSystem.playBatteryChime();
                triggerHUDAlert("BATTERY COLLECTED (+40%)");
            }
        }
    });
}

function spawnHolyGems() {
    HOLY_GEM_SPAWN_COORDS.forEach((coord) => {
        const y = getTerrainHeight(coord.x, coord.z);
        const gemGroup = new THREE.Group();
        gemGroup.position.set(coord.x, y + 0.35, coord.z);

        // Violet crystal body (octahedron)
        const gemGeo = new THREE.OctahedronGeometry(0.22, 0);
        const gemMat = new THREE.MeshStandardMaterial({
            color: 0xaa22ff, // Violet/purple
            emissive: 0x8811cc,
            emissiveIntensity: 0.8,
            roughness: 0.1,
            metalness: 0.9,
            flatShading: true
        });
        const mesh = new THREE.Mesh(gemGeo, gemMat);
        mesh.castShadow = true;
        gemGroup.add(mesh);

        // Violet point light glow
        const light = new THREE.PointLight(0xaa22ff, 1.4, 6, 1.5);
        light.position.set(0, 0, 0);
        gemGroup.add(light);

        scene.add(gemGroup);

        holyGems.push({
            mesh: gemGroup,
            light: light,
            x: coord.x,
            z: coord.z,
            collected: false,
            respawnTimer: 0.0
        });

        treeColliders.push({ x: coord.x, z: coord.z, r: 0.4 });
    });
}

function updateHolyGems(deltaTime, time) {
    const playerX = playerGroup.position.x;
    const playerZ = playerGroup.position.z;

    holyGems.forEach(gem => {
        if (!gem.active) return;
        if (gem.collected) {
            gem.respawnTimer -= deltaTime;
            if (gem.respawnTimer <= 0.0) {
                gem.collected = false;
                gem.mesh.visible = true;
                gem.light.intensity = 1.4;
                gem.respawnTimer = 0.0;
            }
        } else {
            // Spin gem slowly
            gem.mesh.rotation.y += deltaTime * 2.0;
            gem.mesh.rotation.x += deltaTime * 0.5;
            gem.mesh.position.y = (getTerrainHeight(gem.x, gem.z) + 0.45) + Math.sin(time * 3.5) * 0.08;

            // Distance check to player
            const dx = playerX - gem.x;
            const dz = playerZ - gem.z;
            const dist = Math.sqrt(dx*dx + dz*dz);

            if (dist < 1.8) {
                gem.collected = true;
                gem.mesh.visible = false;
                gem.light.intensity = 0;
                
                let respawnDuration = 30.0;
                if (selectedDifficulty === 'baby') respawnDuration = 15.0;
                else if (selectedDifficulty === 'adult') respawnDuration = 45.0;
                gem.respawnTimer = respawnDuration;

                // Recharge the camera!
                // 1. Reset flash cooldown immediately
                flashCooldownTimer = 0.0;
                // 2. Refill battery level completely
                batteryLevelValue = 100.0;
                
                audioSystem.playBatteryChime(); // Play the chime
                triggerHUDAlert("HOLY GEM COLLECTED - CAMERA & BATTERY CHARGED");
            }
        }
    });
}

// ==========================================
// INTERACTIVE HUD MESSAGE OVERLAYS
// ==========================================
let hudAlertTimeout = null;
function triggerHUDAlert(text) {
    if (!hudAlert) return;
    hudAlert.textContent = text;
    hudAlert.classList.add('show');
    clearTimeout(hudAlertTimeout);
    hudAlertTimeout = setTimeout(() => {
        hudAlert.classList.remove('show');
    }, 2800);
}

// ==========================================
// FEAR CAPTION SUBTITLE SYSTEM
// ==========================================
const fearCaptionEl = document.getElementById('fear-caption');
const staminaBar = document.getElementById('stamina-bar');

const FEAR_CAPTIONS = {
    // Ghost chasing the player
    chasing: [
        "No no no... it's right behind me...",
        "I can hear it breathing... DON'T LOOK BACK",
        "Oh god... it's getting closer...",
        "RUN. Just keep running...",
        "My hands won't stop shaking...",
        "I can feel it watching me...",
        "It's following my footsteps...",
    ],
    // Ghost very close (near jumpscare range)
    close: [
        "IT'S RIGHT THERE... don't move...",
        "I can smell the rot... it's so close...",
        "My heart... I can't take this...",
        "Please... just go away...",
        "I think I'm going to be sick...",
    ],
    // Player is exhausted from sprinting
    exhausted: [
        "*heavy breathing* ... can't... run anymore...",
        "My legs are giving out... need to rest...",
        "*panting* ... just... a moment...",
        "Everything hurts... I can't keep this pace...",
        "*gasping* ... the air... it's so cold...",
    ],
    // Low battery
    lowBattery: [
        "The battery... it's almost dead...",
        "Come on, don't die on me now...",
        "I need to find a power source... fast...",
        "The flashlight is flickering... this is bad...",
    ],
    // Health critical (below 30)
    critical: [
        "I can barely see straight... vision is blurring...",
        "One more hit and I'm done...",
        "I taste blood... this forest will be my grave...",
        "Stay calm... you'll make it... just stay calm...",
    ],
    // Near campfire (safe zone)
    safe: [
        "The warmth... I feel safer here. Just for a moment...",
        "The fire keeps them away... but for how long?",
        "I can breathe here... the light holds them back...",
    ],
    // In complete darkness (no flashlight, no campfire)
    darkness: [
        "I can't see anything... just shadows and whispers...",
        "What was that sound? Something moved...",
        "The dark is alive... I can feel it pressing in...",
        "Every rustle could be one of them...",
    ],
    // Player is freezing
    freezing: [
        "I am freezing, need campfire...",
        "I am freezing... need campfire...",
        "The cold is getting to me... I need a campfire...",
        "I'm freezing to death... where is a campfire?",
        "this game creator is shitty man... why is it so cold?",
        "My hands are numb... I need warmth...",
    ],
    // Just dissolved a ghost
    dissolved: [
        "Got it! One less of those things...",
        "The light burned right through it...",
        "That's how you die, you spectral freak...",
        "I almost pissed my pant...",
        "Oh god... I almost pissed my pant...",
        "Holy shit, that was close... I almost pissed my pant...",
        "this game creator is shitty man... that scared the crap out of me...",
    ],
    // Altar cleansed
    cleansed: [
        "The crystal... it turned. I can feel the curse lifting...",
        "One less altar of darkness. Keep going...",
    ],
    // Game start
    start: [
        "Something is very wrong here... I need to find those altars...",
    ],
    // Boundary reached
    boundary: [
        "The boundary spell... I can't break through!",
        "The forest is sealed by dark magic.",
        "An invisible wall is blocking my way...",
        "I need to cleanse the altars to break this seal!",
    ],
};

const FEAR_CAPTIONS_BABY = {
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
        "Take that! I am a big boy!",
        "Poo-poo ghost is gone!",
        "I didn't even cry!",
    ],
    cleansed: [
        "Yay, shiny purple rock is clean!",
        "Clean altar, clean diaper!",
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

const FEAR_CAPTIONS_TEEN = {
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
        "I need a vape break...",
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

let fearCaptionTimeout = null;

function triggerFearCaption(type) {
    if (!fearCaptionEl) return;
    // Global cooldown to avoid spam
    if (fearCaptionCooldown > 0) return;

    let pool = FEAR_CAPTIONS[type];
    if (selectedDifficulty === 'baby') {
        pool = FEAR_CAPTIONS_BABY[type];
    } else if (selectedDifficulty === 'teen') {
        pool = FEAR_CAPTIONS_TEEN[type];
    }

    if (!pool || pool.length === 0) return;

    // Pick a random line, avoid repeating
    let line = pool[Math.floor(Math.random() * pool.length)];
    let attempts = 0;
    while (line === lastFearCaption && pool.length > 1 && attempts < 5) {
        line = pool[Math.floor(Math.random() * pool.length)];
        attempts++;
    }
    lastFearCaption = line;

    fearCaptionEl.textContent = line;
    fearCaptionEl.className = ''; // reset

    if (type === 'exhausted') {
        fearCaptionEl.classList.add('show-exhausted');
    } else if (type === 'critical' || type === 'close') {
        fearCaptionEl.classList.add('show-critical');
    } else {
        fearCaptionEl.classList.add('show');
    }

    // Duration the caption stays visible
    const duration = (type === 'start') ? 5000 : 3500;
    fearCaptionCooldown = (type === 'start') ? 6.0 : 8.0; // seconds before next caption

    clearTimeout(fearCaptionTimeout);
    fearCaptionTimeout = setTimeout(() => {
        fearCaptionEl.className = '';
    }, duration);
}

function updateFearCaptions(deltaTime, time) {
    if (gameState !== STATE_PLAY) return;

    // Tick global cooldown
    if (fearCaptionCooldown > 0) {
        fearCaptionCooldown -= deltaTime;
        return; // Don't evaluate triggers during cooldown
    }

    // --- Evaluate fear triggers ---
    const closestGhostDist = getClosestGhostDistance();
    const anyChasing = ghosts.some(g => g.state === 'chasing');

    // Priority 1: Ghost extremely close
    if (closestGhostDist < 6.0 && closestGhostDist > 2.8) {
        triggerFearCaption('close');
        return;
    }

    // Priority 2: Ghost chasing
    if (anyChasing && closestGhostDist < 20.0) {
        triggerFearCaption('chasing');
        return;
    }

    // Priority 3: Freezing
    if (warmth <= 45.0) {
        triggerFearCaption('freezing');
        return;
    }

    // Priority 4: Health critical
    if (health <= 30 && health > 0) {
        triggerFearCaption('critical');
        return;
    }

    // Priority 4: Low battery
    if (batteryLevelValue < 20 && batteryLevelValue > 0) {
        triggerFearCaption('lowBattery');
        return;
    }

    // Priority 5: Total darkness (no flashlight, not near campfire, no night vision)
    if (!flashlightActive && !nightVisionActive) {
        let nearFire = false;
        campfires.forEach(fire => {
            if (fire.lit) {
                const dx = playerGroup.position.x - fire.x;
                const dz = playerGroup.position.z - fire.z;
                if (dx*dx + dz*dz < 49) nearFire = true;
            }
        });
        if (!nearFire && Math.random() < 0.15) { // 15% chance each eligible frame
            triggerFearCaption('darkness');
            return;
        }
    }

    // Priority 6: Safe at campfire (calming)
    let nearCampfire = false;
    campfires.forEach(fire => {
        if (fire.lit) {
            const dx = playerGroup.position.x - fire.x;
            const dz = playerGroup.position.z - fire.z;
            if (dx*dx + dz*dz < 49) nearCampfire = true;
        }
    });
    if (nearCampfire && Math.random() < 0.08) {
        triggerFearCaption('safe');
    }
}

function getClosestGhostDistance() {
    let minDist = Infinity;
    const px = playerGroup.position.x;
    const pz = playerGroup.position.z;
    ghosts.forEach(g => {
        if (g.state === 'dying' || g.state === 'dead') return;
        const dx = px - g.mesh.position.x;
        const dz = pz - g.mesh.position.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        if (dist < minDist) minDist = dist;
    });
    return minDist;
}

function updateStaminaHUD() {
    if (!staminaBar) return;
    const pct = Math.floor(stamina);
    staminaBar.style.width = `${pct}%`;

    staminaBar.classList.remove('low', 'exhausted');
    if (isExhausted) {
        staminaBar.classList.add('exhausted');
    } else if (stamina < 30) {
        staminaBar.classList.add('low');
    }
}

// ==========================================
// SANCTUARY CAMPFIRES GENERATOR (SAFE ZONES)
// ==========================================
function spawnCampfires() {
    CAMPFIRE_COORDS.forEach((coord) => {
        const y = getTerrainHeight(coord.x, coord.z);
        const campGroup = new THREE.Group();
        campGroup.position.set(coord.x, y, coord.z);

        // Circular stone border
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0x333333, flatShading: true });
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const stoneGeo = new THREE.DodecahedronGeometry(0.3, 0);
            const stone = new THREE.Mesh(stoneGeo, stoneMat);
            stone.position.set(Math.cos(angle) * 0.9, 0.1, Math.sin(angle) * 0.9);
            campGroup.add(stone);
        }

        // Crossed wood logs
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
        fireLight.castShadow = false; // Disabled point light shadows on campfires to avoid rendering scene 30 extra times.
        campGroup.add(fireLight);

        // Flame Embers Particle System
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

        scene.add(campGroup);

        fireLight.intensity = 0;
        firePoints.visible = false;

        campfires.push({
            group: campGroup,
            light: fireLight,
            particles: firePoints,
            particlePositions: positions,
            particleVelocities: velocities,
            x: coord.x,
            z: coord.z,
            lit: false,
            burnTime: 0.0
        });

        treeColliders.push({ x: coord.x, z: coord.z, r: 1.1 });
    });
}

function updateCampfireParticles(deltaTime) {
    campfires.forEach(camp => {
        if (!camp.lit) {
            camp.light.intensity = 0;
            camp.particles.visible = false;
            return;
        }

        camp.burnTime -= deltaTime;
        if (camp.burnTime <= 0.0) {
            camp.lit = false;
            camp.burnTime = 0.0;
            camp.light.intensity = 0;
            camp.particles.visible = false;
            triggerHUDAlert("CAMPFIRE HAS BURNT OUT!");
            return;
        }

        camp.particles.visible = true;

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
        
        // Scale down intensity as fire burns out (last 10 seconds)
        const fuelRatio = Math.min(1.0, camp.burnTime / 10.0);
        camp.light.intensity = (2.0 + Math.sin(clock.getElapsedTime() * 18 + camp.x) * 0.4) * fuelRatio;
    });
}

function interactWithCampfire() {
    if (gameState !== STATE_PLAY) return;

    let closestCamp = null;
    let closestDist = Infinity;
    const playerX = playerGroup.position.x;
    const playerZ = playerGroup.position.z;

    campfires.forEach(camp => {
        const dx = playerX - camp.x;
        const dz = playerZ - camp.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        if (dist < closestDist) {
            closestDist = dist;
            closestCamp = camp;
        }
    });

    if (closestCamp && closestDist <= 3.5) {
        if (!closestCamp.lit) {
            closestCamp.lit = true;
            closestCamp.burnTime = 40.0;
            closestCamp.light.intensity = 2.5;
            closestCamp.particles.visible = true;
            audioSystem.playBatteryChime();
            triggerHUDAlert("CAMPFIRE IGNITED - SAFE ZONE ACTIVE");
        } else {
            closestCamp.burnTime = Math.min(60.0, closestCamp.burnTime + 20.0);
            audioSystem.playBatteryChime();
            triggerHUDAlert("CAMPFIRE REFUELLED (+20s)");
        }
    }
}

function updateInteractionPrompts() {
    if (gameState !== STATE_PLAY) {
        interactPrompt.classList.remove('show');
        return;
    }

    let closestCamp = null;
    let closestDist = Infinity;
    const playerX = playerGroup.position.x;
    const playerZ = playerGroup.position.z;

    campfires.forEach(camp => {
        const dx = playerX - camp.x;
        const dz = playerZ - camp.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        if (dist < closestDist) {
            closestDist = dist;
            closestCamp = camp;
        }
    });

    if (closestCamp && closestDist <= 3.5) {
        if (!closestCamp.lit) {
            interactPrompt.textContent = "PRESS [E] TO LIGHT CAMPFIRE";
            interactPrompt.classList.add('show');
        } else {
            interactPrompt.textContent = `CAMPFIRE ACTIVE (${Math.ceil(closestCamp.burnTime)}s) - PRESS [E] TO REFUEL`;
            interactPrompt.classList.add('show');
        }
    } else {
        interactPrompt.classList.remove('show');
    }
}

// ==========================================
// GHOST MODEL BUILDERS (Weeping Bride, Spiked Queen, Keykeeper)
// ==========================================
function createBrideMesh(bodyMat, coreMat) {
    const group = new THREE.Group();
    
    // Gown
    const gownGeo = new THREE.ConeGeometry(0.55, 2.3, 6, 1, true);
    const gown = new THREE.Mesh(gownGeo, bodyMat);
    gown.position.y = -0.3;
    group.add(gown);

    // Head
    const headGeo = new THREE.SphereGeometry(0.35, 5, 5);
    const head = new THREE.Mesh(headGeo, coreMat);
    head.position.y = 0.95;
    group.add(head);

    // Veil
    const veilGeo = new THREE.ConeGeometry(0.48, 1.4, 5, 1, true);
    const veilMat = new THREE.MeshBasicMaterial({
        color: 0xdddddd,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide
    });
    const veil = new THREE.Mesh(veilGeo, veilMat);
    veil.position.set(0, 0.45, 0.05);
    group.add(veil);

    // Rose crown
    const flowerMat = new THREE.MeshBasicMaterial({ color: 0xff3377 });
    const flowerGeo = new THREE.SphereGeometry(0.06, 4, 4);
    for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2;
        const rose = new THREE.Mesh(flowerGeo, flowerMat);
        rose.position.set(Math.cos(angle) * 0.25, 1.12, Math.sin(angle) * 0.25);
        group.add(rose);
    }

    return group;
}

function createQueenMesh(bodyMat, coreMat) {
    const group = new THREE.Group();

    // Robe
    const robeGeo = new THREE.CylinderGeometry(0.18, 0.65, 2.4, 5, 1, true);
    const robe = new THREE.Mesh(robeGeo, bodyMat);
    robe.position.y = -0.35;
    group.add(robe);

    // Head
    const headGeo = new THREE.SphereGeometry(0.35, 5, 5);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.y = 0.95;
    group.add(head);

    // Sleeves
    const sleeveGeo = new THREE.CylinderGeometry(0.08, 0.35, 1.3, 4);
    
    const sleeveL = new THREE.Mesh(sleeveGeo, bodyMat);
    sleeveL.position.set(-0.55, 0.35, 0);
    sleeveL.rotation.z = Math.PI / 4.2;
    sleeveL.rotation.y = -Math.PI / 6;
    group.add(sleeveL);

    const sleeveR = new THREE.Mesh(sleeveGeo, bodyMat);
    sleeveR.position.set(0.55, 0.35, 0);
    sleeveR.rotation.z = -Math.PI / 4.2;
    sleeveR.rotation.y = Math.PI / 6;
    group.add(sleeveR);

    // Spiky Halo Crown
    const spikeGeo = new THREE.ConeGeometry(0.03, 0.45, 4);
    const spikeMat = new THREE.MeshBasicMaterial({ color: 0x44444f });
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const spike = new THREE.Mesh(spikeGeo, spikeMat);
        spike.position.set(Math.cos(angle) * 0.25, 1.05, Math.sin(angle) * 0.25);
        spike.rotation.z = -angle + Math.PI / 2;
        spike.rotation.x = Math.PI / 5;
        group.add(spike);
    }

    return group;
}

function createKeykeeperMesh(bodyMat, coreMat) {
    const group = new THREE.Group();

    // Gown
    const gownGeo = new THREE.CylinderGeometry(0.16, 0.52, 2.2, 5, 1, true);
    const gown = new THREE.Mesh(gownGeo, bodyMat);
    gown.position.y = -0.3;
    group.add(gown);

    // Head
    const headGeo = new THREE.SphereGeometry(0.35, 5, 5);
    const head = new THREE.Mesh(headGeo, coreMat);
    head.position.y = 0.95;
    group.add(head);

    // Waist keys
    const keyMat = new THREE.MeshBasicMaterial({ color: 0x666677 });
    const keyGeo = new THREE.BoxGeometry(0.04, 0.24, 0.04);
    for (let i = 0; i < 3; i++) {
        const key = new THREE.Mesh(keyGeo, keyMat);
        key.position.set(-0.2 + i * 0.08, -0.22, -0.26);
        key.rotation.z = (Math.random() - 0.5) * 0.45;
        group.add(key);
    }

    return group;
}

function spawnGhostFootprint(x, z, angle, side) {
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
        scene.add(fpMesh);

        footprints.push({
            mesh: fpMesh,
            material: fpMat,
            timer: 7.0,
            maxTime: 7.0
        });
    } catch (e) {
        console.warn("Error spawning footprint:", e);
    }
}

function getValidGhostPos(playerX, playerZ, baseDistMin, baseDistMax) {
    let attempts = 0;
    let x, z;
    const maxBoundary = BOUNDARY_RADIUS - 3.0; // keep them strictly inside
    do {
        const angle = Math.random() * Math.PI * 2;
        const dist = baseDistMin + Math.random() * (baseDistMax - baseDistMin);
        x = playerX + Math.cos(angle) * dist;
        z = playerZ + Math.sin(angle) * dist;
        attempts++;
    } while (Math.sqrt(x*x + z*z) > maxBoundary && attempts < 15);
    
    if (attempts >= 15) {
        // Fallback: Pick a spot around the origin (center) that is at least some distance from the player
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * 30; // safely inside the 66 radius
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
    }
    return { x, z };
}

function createGhostTexture(type) {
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
        // Tear stains / blood drops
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
        // Pale spots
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

let ghostTextures = null;

function spawnGhost() {
    if (gameState !== STATE_PLAY) return;

    if (!ghostTextures) {
        ghostTextures = {
            [GHOST_BRIDE]: createGhostTexture(GHOST_BRIDE),
            [GHOST_QUEEN]: createGhostTexture(GHOST_QUEEN),
            [GHOST_KEYKEEPER]: createGhostTexture(GHOST_KEYKEEPER)
        };
    }

    const pos = getValidGhostPos(playerGroup.position.x, playerGroup.position.z, 38, 60);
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

    const eyeGeo = new THREE.SphereGeometry(0.065, 4, 4);
    const eyeMat = new THREE.MeshBasicMaterial({ color: (type === GHOST_QUEEN) ? 0xffffff : 0xff1122 });
    
    const eyeLeft = new THREE.Mesh(eyeGeo, eyeMat);
    eyeLeft.position.set(-0.16, 0.95, -0.32);
    ghostGroup.add(eyeLeft);

    const eyeRight = new THREE.Mesh(eyeGeo, eyeMat);
    eyeRight.position.set(0.16, 0.95, -0.32);
    ghostGroup.add(eyeRight);

    const gLight = new THREE.PointLight(lightHex, 1.4, 12, 1.5);
    gLight.position.set(0, 0.5, 0);
    ghostGroup.add(gLight);

    scene.add(ghostGroup);

    ghosts.push({
        mesh: ghostGroup,
        bodyMat: bodyMat,
        coreMat: coreMat,
        eyeMat: eyeMat,
        light: gLight,
        type: type,
        speed: speed,
        state: 'drifting', // drifting, chasing, stunned, dying
        angleOffset: Math.random() * Math.PI * 2,
        stunTimer: 0.0,
        deathTimer: 0.0,
        originalColorHex: colorHex,
        originalLightHex: lightHex,
        invisible: false,
        invisibilityTimer: (type === GHOST_BRIDE) ? (3.0 + Math.random() * 5.0) : 0.0,
        lastFootprintTime: 0.0,
        footprintSide: 0,
        warpTimer: (type === GHOST_QUEEN) ? (4.0 + Math.random() * 4.0) : 0.0,
        turnAwayTimer: 0.0
    });
}

// ==========================================
// GHOST BEHAVIORS & AI ROUTINES (STEALTH MECHANIC)
// ==========================================
function updateGhosts(deltaTime, time) {
    let closestDist = Infinity;
    const playerX = playerGroup.position.x;
    const playerZ = playerGroup.position.z;

    // 1. Update footprint meshes (fade out and remove when expired)
    for (let j = footprints.length - 1; j >= 0; j--) {
        const fp = footprints[j];
        fp.timer -= deltaTime;
        if (fp.timer <= 0) {
            scene.remove(fp.mesh);
            fp.mesh.geometry.dispose();
            fp.mesh.material.dispose();
            footprints.splice(j, 1);
        } else {
            fp.material.opacity = (fp.timer / fp.maxTime) * 0.85;
        }
    }

    // Detection variables based on flashlight state (STEALTH MECHANICS)
    const baseDetectionRange = flashlightActive ? 30.0 : 12.0;

    let anyGhostAimed = false;
    let closestActiveDist = Infinity;

    for (let i = ghosts.length - 1; i >= 0; i--) {
        const ghost = ghosts[i];
        
        if (ghost.state === 'dead') {
            // If player has captured enough ghosts, don't respawn
            if (ghostsCaptured >= GHOST_CAPTURE_CAP) {
                continue; // Stay dead permanently
            }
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
                ghost.light.intensity = 1.4;
                ghost.stunTimer = 0.0;
                ghost.deathTimer = 0.0;
                ghost.bodyMat.color.setHex(ghost.originalColorHex);
                ghost.light.color.setHex(ghost.originalLightHex);
                ghost.bodyMat.opacity = (ghost.type === GHOST_BRIDE) ? 0.75 : (ghost.type === GHOST_QUEEN) ? 0.9 : 0.85;
                ghost.coreMat.opacity = (ghost.type === GHOST_BRIDE) ? 0.9 : 1.0;
                ghost.eyeMat.color.setHex((ghost.type === GHOST_QUEEN) ? 0xffffff : 0xff1122);
                
                // Reset AI state variables
                ghost.invisible = false;
                ghost.invisibilityTimer = (ghost.type === GHOST_BRIDE) ? (3.0 + Math.random() * 5.0) : 0.0;
                ghost.lastFootprintTime = 0.0;
                ghost.footprintSide = 0;
                ghost.warpTimer = (ghost.type === GHOST_QUEEN) ? (4.0 + Math.random() * 4.0) : 0.0;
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
                ghost.respawnTimer = 3.5;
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

        // Keep track of closest active ghost distance for heartbeat/Geiger systems
        if (dist < closestActiveDist) {
            closestActiveDist = dist;
        }

        // --- ENEMY STATE MACHINE / CHASE LOGIC ---
        let isMoving = !isInCutscene;
        let currentSpeed = ghost.speed;

        // Campfire sanctuaries repel chasing ghosts
        let nearCampfire = false;
        tempRepelVector.set(0, 0, 0);
        campfires.forEach(fire => {
            if (fire.lit) {
                const fdx = ghost.mesh.position.x - fire.x;
                const fdz = ghost.mesh.position.z - fire.z;
                const fdist = Math.sqrt(fdx*fdx + fdz*fdz);
                if (fdist < 10.0) {
                    nearCampfire = true;
                    tempVec1.set(fdx, 0, fdz).normalize();
                    tempRepelVector.add(tempVec1);
                }
            }
        });

        // Toggle Chase/Drift state based on detection & distance
        if (nearCampfire) {
            ghost.state = 'drifting';
            ghost.eyeMat.color.setHex(0xff1122); // Reset eye color
        } else if (!isInCutscene && dist <= baseDetectionRange && ghost.state === 'drifting') {
            // Player detected! Trigger CHASE
            ghost.state = 'chasing';
            audioSystem.playMoan();
            if (Math.random() < 0.5) {
                audioSystem.playLaugh();
            }
            ghost.eyeMat.color.setHex(0xff0000); // glowing hot red eyes
            triggerHUDAlert("ENTITY DETECTED YOU - RUN!");
        } else if (dist > 40.0 && ghost.state === 'chasing') {
            // Escaped ghost sight
            ghost.state = 'drifting';
            ghost.eyeMat.color.setHex(0xff1122);
        }

        // --- GHOST-SPECIFIC AI LOGICS ---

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

        // 2. Ghost Queen: Teleport/Warp-chase
        if (ghost.type === GHOST_QUEEN && ghost.state === 'chasing' && ghost.state !== 'stunned' && ghost.state !== 'dying') {
            ghost.warpTimer -= deltaTime;
            if (ghost.warpTimer <= 0.0) {
                ghost.warpTimer = 5.0 + Math.random() * 5.0; // reset
                
                if (dist > 8.0 && dist < 35.0) {
                    const oldPos = ghost.mesh.position.clone();
                    
                    // Warp closer at a random angle
                    const targetDist = Math.max(5.5, dist * 0.45);
                    const pos = getValidGhostPos(playerX, playerZ, targetDist, targetDist + 2.0);
                    const tx = pos.x;
                    const tz = pos.z;
                    const ty = getTerrainHeight(tx, tz) + 1.8;
                    
                    ghost.mesh.position.set(tx, ty, tz);
                    
                    spawnCaptureParticles(oldPos, 0x6633cc);
                    spawnCaptureParticles(ghost.mesh.position.clone(), 0x6633cc);
                    
                    audioSystem.playLaugh();
                    shakeStrength = 0.45;
                    triggerHUDAlert("ENTITY WARPED!");
                }
            }
        }

        // 3. Ghost Keykeeper: Weeping Angel crawl and turn-away teleport
        let isLookingAtKeykeeper = false;
        if (ghost.type === GHOST_KEYKEEPER && ghost.state !== 'stunned' && ghost.state !== 'dying') {
            camera.getWorldDirection(tempViewDir);
            tempViewDir.y = 0;
            tempViewDir.normalize();

            tempVec1.set(-dx, 0, -dz).normalize();
            const dot = tempViewDir.dot(tempVec1);

            if (dot > 0.42) {
                // Looked at: Keykeeper slow crawls at 15% speed
                isLookingAtKeykeeper = true;
                currentSpeed = ghost.speed * 0.15;
                
                ghost.bodyMat.opacity = THREE.MathUtils.lerp(ghost.bodyMat.opacity, 0.12, 0.1);
                ghost.coreMat.opacity = THREE.MathUtils.lerp(ghost.coreMat.opacity, 0.18, 0.1);
                ghost.light.intensity = THREE.MathUtils.lerp(ghost.light.intensity, 0.1, 0.1);
                
                ghost.turnAwayTimer = 0.0;
            } else {
                // Not looked at: normal movement
                ghost.bodyMat.opacity = THREE.MathUtils.lerp(ghost.bodyMat.opacity, 0.6, 0.1);
                ghost.coreMat.opacity = THREE.MathUtils.lerp(ghost.coreMat.opacity, 0.72, 0.1);
                ghost.light.intensity = THREE.MathUtils.lerp(ghost.light.intensity, 1.4, 0.1);
                
                if (ghost.state === 'chasing') {
                    ghost.turnAwayTimer += deltaTime;
                    if (ghost.turnAwayTimer >= 4.0) {
                        ghost.turnAwayTimer = 0.0;
                        
                        const oldPos = ghost.mesh.position.clone();
                        const dirX = dx / dist;
                        const dirZ = dz / dist;
                        const teleportDist = Math.max(3.8, dist - 12.0); // leap closer
                        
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

        // Shine flashlight on ghost to slow them down, and reveal invisible Bride
        let shinedByFlashlight = false;
        if (flashlightActive && ghost.state !== 'stunned' && ghost.state !== 'dying') {
            camera.getWorldDirection(tempViewDir);
            tempViewDir.y = 0;
            tempViewDir.normalize();

            tempVec1.set(-dx, 0, -dz).normalize();
            const dot = tempViewDir.dot(tempVec1);

            if (dot >= 0.90 && dist <= 25.0) {
                shinedByFlashlight = true;
            }
        }

        // Reveal mesh if visible or shined on by flashlight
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

        // Geiger aimed checking (narrow dot and within range)
        let isAimedAt = false;
        if (ghost.state !== 'dying' && ghost.state !== 'dead') {
            camera.getWorldDirection(tempViewDir);
            tempViewDir.y = 0;
            tempViewDir.normalize();
            tempVec1.set(-dx, 0, -dz).normalize();
            const dotVal = tempViewDir.dot(tempVec1);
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
                tempRepelVector.normalize();
                ghost.mesh.position.x += tempRepelVector.x * ghost.speed * 1.6 * deltaTime;
                ghost.mesh.position.z += tempRepelVector.z * ghost.speed * 1.6 * deltaTime;
            } else {
                let dirX = dx / dist;
                let dirZ = dz / dist;

                if (ghost.state === 'chasing') {
                    currentSpeed = ghost.speed * 1.45; // sprint chase speed
                }

                if (ghost.type === GHOST_BRIDE) {
                    const driftAngle = time * 2.0 + ghost.angleOffset;
                    dirX += Math.sin(driftAngle) * 0.42;
                    dirZ += Math.cos(driftAngle) * 0.42;

                    // Spawn footprints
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
                    currentSpeed *= 0.35; // slow down by 65%
                }

                ghost.mesh.position.x += dirX * currentSpeed * deltaTime;
                ghost.mesh.position.z += dirZ * currentSpeed * deltaTime;
            }
        }

        // Face player orientation
        const angle = Math.atan2(dx, dz);
        ghost.mesh.rotation.y = angle + Math.PI;

        // Bobbing vertical height
        const terrainY = getTerrainHeight(ghost.mesh.position.x, ghost.mesh.position.z);
        ghost.mesh.position.y = terrainY + 1.8 + Math.sin(time * 3.5 + ghost.angleOffset) * 0.35;
        
        const jitter = 1.0 + Math.sin(time * 15 + ghost.angleOffset) * 0.06;
        ghost.mesh.scale.set(jitter, jitter, jitter);

        if (dist > 95) {
            const pos = getValidGhostPos(playerX, playerZ, 38, 60);
            const sx = pos.x;
            const sz = pos.z;
            const sy = getTerrainHeight(sx, sz) + 1.8;
            ghost.mesh.position.set(sx, sy, sz);
            
            // Reset states
            ghost.state = 'drifting';
            ghost.mesh.scale.set(1, 1, 1);
            ghost.light.intensity = 1.4;
            ghost.bodyMat.color.setHex(ghost.originalColorHex);
            ghost.light.color.setHex(ghost.originalLightHex);
            ghost.eyeMat.color.setHex((ghost.type === GHOST_QUEEN) ? 0xffffff : 0xff1122);

            ghost.invisible = false;
            ghost.invisibilityTimer = (ghost.type === GHOST_BRIDE) ? (3.0 + Math.random() * 5.0) : 0.0;
            ghost.lastFootprintTime = 0.0;
            ghost.footprintSide = 0;
            ghost.warpTimer = (ghost.type === GHOST_QUEEN) ? (4.0 + Math.random() * 4.0) : 0.0;
            ghost.turnAwayTimer = 0.0;
            continue;
        }

        // Jumpscare
        if (dist < 2.8 && gameState === STATE_PLAY) {
            triggerJumpscare(ghost);
        }
    }

    // Update Geiger reticle state based on target aiming
    if (focusReticle) {
        if (anyGhostAimed) {
            focusReticle.classList.add('aimed');
        } else {
            focusReticle.classList.remove('aimed');
        }
    }

    // Tick Geiger counter sound
    geigerTimer -= deltaTime;
    if (geigerTimer <= 0.0) {
        if (anyGhostAimed) {
            // Aimed at target: rapid clicks
            audioSystem.playGeigerClick(1.0);
            const aimedDist = closestActiveDist !== Infinity ? closestActiveDist : 15.0;
            geigerTimer = 0.04 + (aimedDist / 30.0) * 0.12;
        } else if (closestActiveDist < 25.0) {
            // Proximity warning clicks
            const rateScale = 1.0 - (closestActiveDist / 25.0);
            audioSystem.playGeigerClick(rateScale * 0.4);
            geigerTimer = 0.35 + (closestActiveDist / 25.0) * 0.55;
        } else {
            // Rare background ambient radiation clicks
            if (Math.random() < 0.15) {
                audioSystem.playGeigerClick(0.0);
            }
            geigerTimer = 2.0 + Math.random() * 3.0;
        }
    }

    updateHeartRate(closestDist, deltaTime);
    updateRadar(closestDist);
}

// ==========================================
// CAMERA VIEWFINDER RADAR MAP (Mini-map)
// ==========================================
function updateRadar(closestGhostDist) {
    if (gameState !== STATE_PLAY) return;
    
    const blipsContainer = document.getElementById('radar-blips');
    if (!blipsContainer) return;
    blipsContainer.innerHTML = ''; // clear old sweeps

    const playerX = playerGroup.position.x;
    const playerZ = playerGroup.position.z;
    const yaw = playerGroup.rotation.y;
    const maxRange = 55.0;

    // 1. Draw Cursed Altars (Green Beacons)
    altars.forEach(altar => {
        const dx = altar.x - playerX;
        const dz = altar.z - playerZ;
        // Cleanse status dictates blip color tag
        const blipClass = altar.cleansed ? 'campfire' : 'campfire-pulsing';
        drawRadarBlip(dx, dz, yaw, maxRange, blipClass, blipsContainer, true);
    });

    // 2. Draw active batteries (yellow)
    batteryPacks.forEach(batt => {
        if (!batt.collected) {
            const dx = batt.x - playerX;
            const dz = batt.z - playerZ;
            drawRadarBlip(dx, dz, yaw, maxRange, 'battery', blipsContainer, true);
        }
    });

    // 3. Ghosts are hidden from radar to increase spooky tension and difficulty (per request)
    /*
    ghosts.forEach(ghost => {
        if (ghost.state !== 'dying') {
            const dx = ghost.mesh.position.x - playerX;
            const dz = ghost.mesh.position.z - playerZ;
            const dist = Math.sqrt(dx*dx + dz*dz);
            if (dist <= 35.0) {
                drawRadarBlip(dx, dz, yaw, maxRange, 'ghost', blipsContainer, false);
            }
        }
    });
    */

    // Trigger Viewfinder Camera screen skew glitching on proximity (organic and continuous under 30.0 units)
    if (closestGhostDist < 30.0 && hudContainer) {
        const glitchFactor = 1.0 - (closestGhostDist / 30.0);
        
        // Jitter / translation offset (up to 12px) and skew angle (up to 10 degrees)
        const tx = (Math.random() - 0.5) * glitchFactor * 12.0;
        const ty = (Math.random() - 0.5) * glitchFactor * 12.0;
        const skew = (Math.random() - 0.5) * glitchFactor * 10.0;
        
        // CSS filters: contrast variance, random brightness spike/flicker, and hue color rotation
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

function drawRadarBlip(dx, dz, yaw, maxRange, type, container, clampToBorder) {
    // Transform world-space delta into player-facing-up radar coordinates
    // Three.js: forward = -Z. After rotation, we want:
    //   screenX = right of player, screenY = forward of player (up on radar)
    // Standard 2D rotation to player-local frame:
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    // rx: positive = to player's right
    const rx =  dx * cosY + dz * sinY;
    // ry: positive = in front of player (forward = up on radar)
    const ry = -dx * sinY + dz * cosY;

    const dist = Math.sqrt(rx*rx + ry*ry);
    let rxNorm = rx;
    let ryNorm = ry;

    if (dist > maxRange) {
        if (!clampToBorder) return;
        rxNorm = (rx / dist) * maxRange;
        ryNorm = (ry / dist) * maxRange;
    }

    // Map to radar: right=+pctX, forward=up=-pctY
    const pctX = 50 + (rxNorm / maxRange) * 44;
    const pctY = 50 + (ryNorm / maxRange) * 44;

    const blip = document.createElement('div');
    // Map altar pulsing/static classes correctly
    let actualType = type;
    if (type === 'campfire-pulsing') {
        blip.style.animation = 'blip-ghost-ping 1.2s infinite';
        actualType = 'campfire';
    }
    blip.className = `radar-blip blip-${actualType}`;
    blip.style.left = `${pctX}%`;
    blip.style.top = `${pctY}%`;
    container.appendChild(blip);
}

// ==========================================
// HEARTRATE MONITOR & ECG SIMULATOR
// ==========================================
function updateHeartRate(closestGhostDist, deltaTime) {
    if (gameState !== STATE_PLAY) return;

    let targetBPM = 72;
    if (closestGhostDist < 30) {
        const ratio = 1 - Math.max(0, closestGhostDist - 2.8) / 27.2;
        targetBPM = 72 + Math.floor(ratio * 93);
    }
    
    const anyGhostChasing = ghosts.some(g => g.state === 'chasing');

    if (!anyGhostChasing || closestGhostDist === Infinity) {
        heartRateBPM = 72;
        audioSystem.adjustBreathVolume(0, true);
    } else {
        heartRateBPM = Math.floor(THREE.MathUtils.lerp(heartRateBPM, targetBPM, 0.08));
        if (heartRateBPM > 90) {
            const threatScale = (heartRateBPM - 72) / 93;
            audioSystem.adjustBreathVolume(threatScale);
        } else {
            audioSystem.adjustBreathVolume(0);
        }
    }

    // Crossfade ambient & chase music based on state and distance
    audioSystem.updateMusic(anyGhostChasing, closestGhostDist, deltaTime);

    hrBpmText.textContent = `${heartRateBPM} BPM`;

    heartbeatTimer -= deltaTime;
    if (heartbeatTimer <= 0) {
        audioSystem.playHeartbeat(heartRateBPM);
        heartbeatTimer = 60 / heartRateBPM;
        heartbeatPulse = 1.0;
    }

    // Decay the visual heartbeat pulse
    if (heartbeatPulse > 0.0) {
        const decayRate = 3.2 + (heartRateBPM / 60.0) * 1.8;
        heartbeatPulse = Math.max(0.0, heartbeatPulse - deltaTime * decayRate);
    }

    // Update the visual heartbeat vignette
    if (heartbeatOverlay) {
        const threatScale = Math.max(0.0, (heartRateBPM - 72) / 88.0);
        const intensity = heartbeatPulse * threatScale;
        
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

function animateECGGraph(deltaTime) {
    const speedMult = heartRateBPM / 60;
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
    ecgPath.setAttribute('d', d);

    if (heartRateBPM > 125) {
        ecgPath.setAttribute('stroke', '#ff1111');
        ecgPath.style.filter = 'drop-shadow(0 0 3px #ff1111)';
    } else if (heartRateBPM > 90) {
        ecgPath.setAttribute('stroke', '#ffcc00');
        ecgPath.style.filter = 'drop-shadow(0 0 2px #ffcc00)';
    } else {
        ecgPath.setAttribute('stroke', '#00ff66');
        ecgPath.style.filter = 'none';
    }
}

// ==========================================
// INPUT CONTROLS
// ==========================================
function setupInputControls() {
    window.addEventListener('keydown', (e) => {
        if (isInCutscene) return;
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') keys.w = true;
        if (k === 'a' || k === 'arrowleft') keys.a = true;
        if (k === 's' || k === 'arrowdown') keys.s = true;
        if (k === 'd' || k === 'arrowright') keys.d = true;
        if (k === 'shift') keys.shift = true;
        if (k === ' ') { e.preventDefault(); keys.space = true; }

        if (k === 'tab') {
            e.preventDefault();
            toggleNightVision();
        }
        if (k === 'f') {
            toggleFlashlight();
        }
        if (k === 'e') {
            interactWithCampfire();
        }
    });

    window.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') keys.w = false;
        if (k === 'a' || k === 'arrowleft') keys.a = false;
        if (k === 's' || k === 'arrowdown') keys.s = false;
        if (k === 'd' || k === 'arrowright') keys.d = false;
        if (k === 'shift') keys.shift = false;
        if (k === ' ') keys.space = false;
    });

    document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement === document.body) {
            resumeScreen.classList.add('hidden');
            if (gameState === STATE_PLAY) {
                isPaused = false;
                audioSystem.resumeAll();
                clock.getDelta(); // discard large delta from pause
            }
        } else {
            if (gameState === STATE_PLAY && !isInCutscene) {
                isPaused = true;
                resumeScreen.classList.remove('hidden');
                audioSystem.stopAll();
                // Reset movement keys to prevent stuck movement on resume
                keys.w = false; keys.a = false; keys.s = false; keys.d = false;
                keys.shift = false; keys.space = false;
            }
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (document.pointerLockElement !== document.body || gameState !== STATE_PLAY || isInCutscene) return;

        const sensitivity = 0.0022;
        mouseLook.yaw -= e.movementX * sensitivity;
        mouseLook.pitch -= e.movementY * sensitivity;
        mouseLook.pitch = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, mouseLook.pitch));

        playerGroup.rotation.y = mouseLook.yaw;
        camera.rotation.x = mouseLook.pitch;
    });

    window.addEventListener('contextmenu', e => e.preventDefault());

    window.addEventListener('mousedown', (e) => {
        if (isInCutscene) return;
        if (document.pointerLockElement !== document.body) return;
        if (e.button === 0) {
            fireCameraFlash();
        } else if (e.button === 2) {
            toggleFlashlight();
        }
    });
}

function toggleFlashlight() {
    if (gameState !== STATE_PLAY) return;
    if (batteryLevelValue <= 0) return;

    flashlightActive = !flashlightActive;
    flashlight.intensity = flashlightActive ? 2.8 : 0;
    audioSystem.playShutter();
}

function toggleNightVision() {
    if (gameState !== STATE_PLAY) return;

    nightVisionActive = !nightVisionActive;
    if (nightVisionActive) {
        document.body.classList.add('night-vision');
    } else {
        document.body.classList.remove('night-vision');
    }
    audioSystem.playShutter();
}

function repelPlayer(pos) {
    const angle = Math.atan2(pos.z, pos.x);
    playerGroup.position.x = Math.cos(angle) * (BOUNDARY_RADIUS - 1.2);
    playerGroup.position.z = Math.sin(angle) * (BOUNDARY_RADIUS - 1.2);

    audioSystem.playBoundaryZap();
    shakeStrength = 0.48;

    if (boundaryMaterial) {
        boundaryMaterial.opacity = 0.85;
    }

    triggerHUDAlert("BOUNDARY SPELL REPELLING YOU");
    triggerFearCaption("boundary");
}

function updatePlayerMovement(deltaTime) {
    if (gameState !== STATE_PLAY || isInCutscene) return;

    moveForward.set(0, 0, -1).applyQuaternion(playerGroup.quaternion);
    moveRight.set(1, 0, 0).applyQuaternion(playerGroup.quaternion);
    
    moveForward.y = 0;
    moveForward.normalize();
    moveRight.y = 0;
    moveRight.normalize();

    playerMoveDirection.set(0, 0, 0);
    if (keys.w) playerMoveDirection.add(moveForward);
    if (keys.s) playerMoveDirection.sub(moveForward);
    if (keys.d) playerMoveDirection.add(moveRight);
    if (keys.a) playerMoveDirection.sub(moveRight);

    // --- STAMINA SYSTEM ---
    const wantsToSprint = keys.shift && playerMoveDirection.lengthSq() > 0;
    let isSprinting = false;

    if (isExhausted) {
        // Must regen to 30% before sprinting again
        if (stamina >= 30.0) {
            isExhausted = false;
        }
    }

    if (wantsToSprint && !isExhausted && stamina > STAMINA_EXHAUSTED_THRESHOLD) {
        isSprinting = true;
        stamina = Math.max(0, stamina - STAMINA_DRAIN_RATE * deltaTime);
        if (stamina <= STAMINA_EXHAUSTED_THRESHOLD) {
            isExhausted = true;
            triggerFearCaption('exhausted');
        }
    } else if (playerMoveDirection.lengthSq() > 0) {
        // Walking: regen slower
        stamina = Math.min(STAMINA_MAX, stamina + STAMINA_REGEN_RATE * 0.6 * deltaTime);
    } else {
        // Standing still: regen faster
        stamina = Math.min(STAMINA_MAX, stamina + STAMINA_REGEN_RATE * deltaTime);
    }

    // Exhausted panting sound
    if (isExhausted) {
        exhaustPantTimer -= deltaTime;
        if (exhaustPantTimer <= 0) {
            audioSystem.playExhaustedPant();
            exhaustPantTimer = 0.6 + Math.random() * 0.3;
        }
    }

    const isMoving = playerMoveDirection.lengthSq() > 0;

    if (isMoving) {
        playerMoveDirection.normalize();
        
        const speed = isSprinting ? SPRINT_SPEED : WALK_SPEED;
        tempPlayerPos.copy(playerGroup.position).addScaledVector(playerMoveDirection, speed * deltaTime);
        
        const tempDist = Math.sqrt(tempPlayerPos.x * tempPlayerPos.x + tempPlayerPos.z * tempPlayerPos.z);
        if (tempDist < BOUNDARY_RADIUS) {
            // Sliding collision resolution: push player out of obstacles and allow sliding
            for (let i = 0; i < treeColliders.length; i++) {
                const collider = treeColliders[i];
                const dx = tempPlayerPos.x - collider.x;
                const dz = tempPlayerPos.z - collider.z;
                const distSq = dx*dx + dz*dz;
                const minDist = collider.r + 0.7;
                
                if (distSq < minDist * minDist) {
                    const dist = Math.sqrt(distSq);
                    const pushX = (dx / (dist || 1)) * (minDist - dist);
                    const pushZ = (dz / (dist || 1)) * (minDist - dist);
                    
                    tempPlayerPos.x += pushX;
                    tempPlayerPos.z += pushZ;
                }
            }
            // Double check distance after sliding push
            const slideDist = Math.sqrt(tempPlayerPos.x * tempPlayerPos.x + tempPlayerPos.z * tempPlayerPos.z);
            if (slideDist < BOUNDARY_RADIUS) {
                playerGroup.position.copy(tempPlayerPos);
            } else {
                repelPlayer(tempPlayerPos);
            }
        } else {
            repelPlayer(tempPlayerPos);
        }

        // Head bob effect (stronger when sprinting)
        if (isGrounded) {
            const bobSpeed = isSprinting ? 14.0 : 8.0;
            const bobAmount = isSprinting ? 0.06 : 0.03;
            headBobTimer += deltaTime * bobSpeed;
            camera.position.y = Math.sin(headBobTimer) * bobAmount;
        }

        // --- FOOTSTEP SOUNDS ---
        if (isGrounded) {
            const stepInterval = isSprinting ? 0.28 : 0.48;
            footstepTimer -= deltaTime;
            if (footstepTimer <= 0) {
                audioSystem.playFootstep(isSprinting);
                footstepTimer = stepInterval;
            }
        }
    } else {
        // Smoothly return camera to neutral when not moving
        headBobTimer = 0;
        footstepTimer = 0;
    }

    // --- JUMP PHYSICS ---
    const groundY = getTerrainHeight(playerGroup.position.x, playerGroup.position.z) + 1.6;

    // Jump trigger
    if (keys.space && isGrounded) {
        playerVelocityY = JUMP_FORCE;
        isGrounded = false;
        keys.space = false; // Consume the input to prevent multi-jump
    }

    if (!isGrounded) {
        // Apply gravity
        playerVelocityY -= GRAVITY * deltaTime;
        playerGroup.position.y += playerVelocityY * deltaTime;

        // Landing check
        if (playerGroup.position.y <= groundY) {
            playerGroup.position.y = groundY;
            playerVelocityY = 0;
            isGrounded = true;
        }
    } else {
        // Stick to terrain when grounded
        playerGroup.position.y = THREE.MathUtils.lerp(playerGroup.position.y, groundY, 0.15);
        // Ensure we detect ground correctly even on slopes
        if (Math.abs(playerGroup.position.y - groundY) < 0.1) {
            isGrounded = true;
        }
    }
}

// ==========================================
// CAMERA WEAPON (Flash, Altar Cleansing & Stuns)
// ==========================================
function fireCameraFlash() {
    if (gameState !== STATE_PLAY) return;
    if (flashCooldownTimer > 0) return;
    
    if (batteryLevelValue < batteryCostValue) {
        triggerHUDAlert("LOW BATTERY - RECHARGE NEEDED");
        return;
    }

    batteryLevelValue = Math.max(0, batteryLevelValue - batteryCostValue);
    flashCooldownTimer = flashCooldownDuration;

    flashOverlay.style.transition = 'none';
    flashOverlay.style.opacity = '1.0';
    flashOverlay.offsetHeight;
    flashOverlay.style.transition = 'opacity 0.5s ease-out';
    flashOverlay.style.opacity = '0';

    flashIntensity = 18.0;
    playerFlashLight.intensity = flashIntensity;

    audioSystem.playShutter();
    audioSystem.playCharge();

    shakeStrength = 0.55;

    // Process altar cleansing & ghost stuns
    processFlashCombat();
}

function processFlashCombat() {
    const viewDirection = new THREE.Vector3();
    camera.getWorldDirection(viewDirection);
    viewDirection.y = 0;
    viewDirection.normalize();

    const maxCombatDist = 30.0;
    const dotThreshold = 0.866; // 60-degree cone

    // 1. Process Altar Cleansing (Concept: Stand within 5.5 units and photograph)
    let cleansedAltarThisFrame = false;
    for (let i = 0; i < altars.length; i++) {
        const altar = altars[i];
        if (altar.cleansed) continue;

        const dx = altar.x - playerGroup.position.x;
        const dz = altar.z - playerGroup.position.z;
        const dist = Math.sqrt(dx*dx + dz*dz);

        if (dist <= 6.0) { // Photograph altar up close to cleanse
            const toAltar = new THREE.Vector3(dx, 0, dz).normalize();
            const dot = viewDirection.dot(toAltar);

            if (dot >= 0.707) { // 90 degree field of view to photograph it
                altar.cleansed = true;
                altarsCleansed++;
                triggerHappyTime();
                filmCapturedText.textContent = altarsCleansed;
                cleansedAltarThisFrame = true;

                // Alter visual to white/green glow
                altar.crystalMat.color.setHex(0x00ff66);
                altar.light.color.setHex(0x00ff66);
                altar.particleMat.color.setHex(0x00ff66);

                // Play satisfying cleanse sound
                audioSystem.playAltarChime();

                // Spark explosion at altar
                spawnCaptureParticles(new THREE.Vector3(altar.x, 2.3 + getTerrainHeight(altar.x, altar.z), altar.z));

                if (altarsCleansed >= WIN_TARGET) {
                    setTimeout(triggerVictory, 1500);
                } else {
                    triggerHUDAlert(`CURSED ALTAR CLEANSED (${altarsCleansed}/3)`);
                    triggerFearCaption('cleansed');
                }
                break;
            }
        }
    }

    if (cleansedAltarThisFrame) return; // Prioritize cleansing check

    // 2. Process Ghost Stun / Capture
    for (let i = 0; i < ghosts.length; i++) {
        const ghost = ghosts[i];
        if (ghost.state === 'dying' || ghost.state === 'dead') continue;

        const gPos = ghost.mesh.position;
        const dx = gPos.x - playerGroup.position.x;
        const dz = gPos.z - playerGroup.position.z;
        const dist = Math.sqrt(dx*dx + dz*dz);

        if (dist <= maxCombatDist) {
            const toGhost = new THREE.Vector3(dx, 0, dz).normalize();
            const dot = viewDirection.dot(toGhost);

            if (dot >= dotThreshold) {
                if (ghost.state === 'drifting' || ghost.state === 'chasing') {
                    // STUN
                    ghost.state = 'stunned';
                    ghost.stunTimer = 2.6;
                    ghost.bodyMat.color.setHex(0xffaa00);
                    ghost.light.color.setHex(0xffaa00);
                    audioSystem.playStunSizzle();
                    triggerHUDAlert("ENTITY STUNNED - PHOTOGRAPH AGAIN TO DISSOLVE");
                } 
                else if (ghost.state === 'stunned') {
                    // CAPTURE
                    ghost.state = 'dying';
                    ghost.deathTimer = 0.0;
                    spawnCaptureParticles(gPos.clone());
                    audioSystem.playMoan();
                    ghostsCaptured++;
                    triggerHappyTime();
                    if (ghostsCaptured >= GHOST_CAPTURE_CAP) {
                        triggerHUDAlert(`ALL SPIRITS BANISHED (${ghostsCaptured}/${GHOST_CAPTURE_CAP}) — FIND THE ALTARS`);
                    } else {
                        triggerHUDAlert(`ENTITY DISSOLVED (${ghostsCaptured}/${GHOST_CAPTURE_CAP})`);
                    }
                    // Trigger victorious fear caption with forced cooldown reset
                    fearCaptionCooldown = 0;
                    triggerFearCaption('dissolved');
                }
            }
        }
    }
}

function initParticlePool() {
    particleSystemPool = [];
    const baseGeo = new THREE.IcosahedronGeometry(0.08, 0);

    for (let p = 0; p < PARTICLE_POOL_SIZE; p++) {
        const instGeo = new THREE.InstancedBufferGeometry();
        instGeo.index = baseGeo.index;
        instGeo.attributes.position = baseGeo.attributes.position;
        if (baseGeo.attributes.normal) instGeo.attributes.normal = baseGeo.attributes.normal;
        if (baseGeo.attributes.uv) instGeo.attributes.uv = baseGeo.attributes.uv;

        // Add instance attributes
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
                    
                    // vt + 0.5 * gravity * t^2. Gravity is -6.5
                    vec3 displacement = aInstanceVelocity * elapsed + vec3(0.0, -3.25 * elapsed * elapsed, 0.0);
                    
                    // Shrink size to zero over time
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
        scene.add(mesh);

        particleSystemPool.push({
            mesh: mesh,
            material: mat,
            geometry: instGeo,
            active: false,
            spawnTime: 0.0,
            duration: 0.85
        });
    }

    // Force shader compilation on startup to avoid gameplay stutters
    renderer.compile(scene, camera);
    particleSystemPool.forEach(sys => {
        sys.mesh.visible = false;
    });

    baseGeo.dispose();
}

function updateCaptureParticles(time) {
    particleSystemPool.forEach(sys => {
        if (!sys.active) return;
        
        sys.material.uniforms.uTime.value = time;
        const elapsed = time - sys.spawnTime;
        if (elapsed > sys.duration) {
            sys.active = false;
            sys.mesh.visible = false;
        }
    });
}

function spawnCaptureParticles(position, colorHex = 0x00ccff) {
    let system = particleSystemPool.find(sys => !sys.active);
    if (!system) {
        system = particleSystemPool[0];
    }
    
    if (system) {
        const time = clock.getElapsedTime();
        system.spawnTime = time;
        system.active = true;
        system.mesh.position.copy(position);
        system.mesh.visible = true;
        
        system.material.uniforms.uSpawnTime.value = time;
        system.material.uniforms.uTime.value = time;
        system.material.uniforms.uColor.value.setHex(colorHex);
    }
}

function triggerLightningStrike() {
    if (gameState !== STATE_PLAY) return;

    audioSystem.playThunder();

    if (flashOverlay && ambientLight) {
        const origAmbient = ambientLight.intensity;
        
        // Flash 1
        flashOverlay.style.transition = 'none';
        flashOverlay.style.backgroundColor = 'rgba(235, 245, 255, 0.96)';
        flashOverlay.style.opacity = '1.0';
        flashOverlay.offsetHeight;
        ambientLight.intensity = 7.0;

        setTimeout(() => {
            flashOverlay.style.transition = 'opacity 0.15s ease-out';
            flashOverlay.style.opacity = '0.0';
            ambientLight.intensity = origAmbient + 1.2;

            setTimeout(() => {
                // Flash 2
                flashOverlay.style.transition = 'none';
                flashOverlay.style.backgroundColor = 'rgba(235, 245, 255, 0.98)';
                flashOverlay.style.opacity = '1.0';
                flashOverlay.offsetHeight;
                ambientLight.intensity = 9.0;

                setTimeout(() => {
                    flashOverlay.style.transition = 'opacity 0.85s ease-out';
                    flashOverlay.style.opacity = '0.0';
                    
                    setTimeout(() => {
                        ambientLight.intensity = nightVisionActive ? 0.85 : 0.55;
                    }, 850);
                }, 40);
            }, 100);
        }, 60);
    }
}

// ==========================================
// JUMPSCARE & GAME STATE TRIGGERS
// ==========================================
function triggerJumpscare(attackingGhost) {
    if (isInCutscene) return;
    gameState = STATE_JUMPSCARE;
    shakeStrength = 1.2;

    jumpscareContainer.classList.remove('hidden');
    audioSystem.playScream();

    setTimeout(() => {
        jumpscareContainer.classList.add('hidden');
        health -= 50;
        
        if (health <= 0) {
            triggerDeath();
        } else {
            const angle = Math.random() * Math.PI * 2;
            const teleDist = 45;
            attackingGhost.mesh.position.x = playerGroup.position.x + Math.cos(angle) * teleDist;
            attackingGhost.mesh.position.z = playerGroup.position.z + Math.sin(angle) * teleDist;
            attackingGhost.state = 'drifting';
            attackingGhost.eyeMat.color.setHex(0xff1122);
            
            gameState = STATE_PLAY;
        }
    }, 1200);
}

function triggerDeath() {
    gameState = STATE_DEATH;
    document.exitPointerLock();
    hudContainer.classList.add('hidden');
    deathScreen.classList.remove('hidden');
    
    const reasonEl = document.getElementById('death-reason');
    if (reasonEl) {
        reasonEl.textContent = "You were consumed by the entities of the Blackout forest.";
    }
    
    scoreText.textContent = ghostsCaptured;
    if (deathAltarsText) {
        deathAltarsText.textContent = `${altarsCleansed} / 3 Altars`;
    }
    document.body.classList.remove('hud-glitch');

    audioSystem.stopAll();
    audioSystem.playFlatline();
    reportGameplayStop();
}

function triggerFreezingDeath() {
    gameState = STATE_DEATH;
    document.exitPointerLock();
    hudContainer.classList.add('hidden');
    deathScreen.classList.remove('hidden');
    
    const reasonEl = document.getElementById('death-reason');
    if (reasonEl) {
        reasonEl.textContent = "You froze to death in the silent, cursed cold of the Blackout forest.";
    }
    
    scoreText.textContent = ghostsCaptured;
    if (deathAltarsText) {
        deathAltarsText.textContent = `${altarsCleansed} / 3 Altars`;
    }
    document.body.classList.remove('hud-glitch');

    audioSystem.stopAll();
    audioSystem.playFlatline();
    reportGameplayStop();
}

function triggerVictory() {
    if (cutsceneManager) {
        cutsceneManager.playVictoryCutscene(() => {
            startVictorySlideshow();
        });
    } else {
        startVictorySlideshow();
    }
}

const storySlidesData = [
    { text: "October 14, 1998. During a backpacking expedition, you took a wrong turn and got separated from your group. Wandering deeper into the trees, you realized you were completely lost in the Blackout Forest." },
    { text: "Out of the thick, freezing fog, a mysterious old hermit silently approached. Before you could speak, he pressed a vintage camera and a custom viewfinder into your hands." },
    { text: "'Cursed stone altars bind this forest,' the old man whispered. 'Aim your camera at the altar crystals and flash them to purge the seal. Banish the spirits. Flash once to <span class='green-glow'>STUN</span> them, and flash again while they are stunned to <span class='amber-glow'>DISSOLVE</span> them. <span class='orange-glow'>Ignite campfires</span> to keep yourself warm and repel the entities, or freeze to death in this cursed cold.'" },
    { text: "'Beware the three types of entities that stalk these woods,' the hermit warned. 'The <span class='green-glow'>Bride</span> turns invisible, leaving only glowing footprints; sweep your light or check the Geiger reticle to find her. The <span class='orange-glow'>Queen</span> is aggressive and will warp directly behind you. The <span class='amber-glow'>Keykeeper</span> crawls forward even when shined on, and teleports closer if you ignore her. Keep your camera aimed; the Geiger counter will tick faster and blink green when you point at them!'" },
    { text: "In the blink of an eye, the hermit vanished back into the mist. Only the quiet thrum of the camera remains in your hands. Cleanse the <span class='highlight'>3 cursed altars</span> and dissolve <span class='highlight'>5 spirits</span> to find your way back home." }
];

let currentSlideIndex = 0;
let slideInterval = null;
let isSlideTextStreaming = false;

function startStoryIntro() {
    menuScreen.classList.add('hidden');
    storyScreen.classList.remove('hidden');
    currentSlideIndex = 0;
    showSlide(currentSlideIndex);
}

function showSlide(index) {
    // Hide all slides
    const slides = document.querySelectorAll('.story-slide');
    slides.forEach(s => s.classList.remove('active'));
    
    // Show target slide
    const targetSlide = slides[index];
    if (targetSlide) {
        targetSlide.classList.add('active');
    }
    
    // Set up text streaming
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
                    audioSystem.playFootstep(false); // soft click sound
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

function finishSlideText(index) {
    isSlideTextStreaming = false;
    clearTimeout(slideInterval);
    const textEl = document.getElementById(`slide-text-${index}`);
    if (textEl) {
        textEl.innerHTML = storySlidesData[index].text;
    }
    updateStoryControls();
}

function updateStoryControls() {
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

const victorySlidesData = [
    { text: "With the third altar cleansed, a warm emerald light sweeps across the forest. The dark energy is shattered, and the suffocating purple mist begins to thin." },
    { text: "Walking through the dissolving shadows, you spot the bright, welcoming glow of a campfire in the distance. The sounds of laughter and familiar voices guide your steps." },
    { text: "You burst out of the trees and find your camp. Your friends rush to hug you, relieved and crying. The nightmare of the Blackout Forest is over... <span class='green-glow'>You survived.</span>" }
];

let currentVictoryIndex = 0;
let victoryInterval = null;
let isVictoryTextStreaming = false;

function startVictorySlideshow() {
    gameState = STATE_VICTORY;
    document.exitPointerLock();
    hudContainer.classList.add('hidden');
    victoryScreen.classList.remove('hidden');
    document.body.classList.remove('hud-glitch');
    
    // Calculate final time and score
    const m = Math.floor(gameTimeElapsed / 60);
    const s = Math.floor(gameTimeElapsed % 60);
    victoryTimeText.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    if (victoryScoreText) {
        victoryScoreText.textContent = ghostsCaptured;
    }
    
    audioSystem.stopAll();
    reportGameplayStop();

    currentVictoryIndex = 0;
    showVictorySlide(currentVictoryIndex);
}

function showVictorySlide(index) {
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
                    audioSystem.playFootstep(false); // soft click sound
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

function finishVictorySlideText(index) {
    isVictoryTextStreaming = false;
    clearTimeout(victoryInterval);
    const textEl = document.getElementById(`victory-text-${index}`);
    if (textEl) {
        textEl.innerHTML = victorySlidesData[index].text;
    }
    updateVictoryControls();
}

function updateVictoryControls() {
    const btnPrev = document.getElementById('btn-prev-victory');
    const btnNext = document.getElementById('btn-next-victory');
    const btnReplay = document.getElementById('btn-replay');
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

function startGame() {
    if (storyScreen) storyScreen.classList.add('hidden');
    gameState = STATE_PLAY;
    isPaused = false;
    health = INITIAL_HEALTH;
    altarsCleansed = 0;
    ghostsCaptured = 0;
    gameTimeElapsed = 0;
    flashCooldownTimer = 0;
    batteryLevelValue = 100.0;
    heartRateBPM = 72;
    warmth = 100.0;
    filmCapturedText.textContent = '0';
    flashlightActive = false;
    nightVisionActive = false;
    document.body.classList.remove('night-vision');
    document.body.classList.remove('hud-glitch');

    // Configure difficulty multipliers
    if (selectedDifficulty === 'baby') {
        MAX_GHOSTS = 2;
        batteryCostValue = 15.0;
        flashCooldownDuration = 1.0;
        batteryPassiveDrainMultiplier = 0.5;
    } else if (selectedDifficulty === 'teen') {
        MAX_GHOSTS = 3;
        batteryCostValue = 25.0;
        flashCooldownDuration = 1.5;
        batteryPassiveDrainMultiplier = 1.0;
    } else {
        MAX_GHOSTS = 4;
        batteryCostValue = 40.0;
        flashCooldownDuration = 2.0;
        batteryPassiveDrainMultiplier = 1.8;
    }

    // Reset player physics
    playerVelocityY = 0;
    isGrounded = true;
    headBobTimer = 0;
    keys.shift = false;
    keys.space = false;

    // Reset stamina
    stamina = STAMINA_MAX;
    isExhausted = false;
    footstepTimer = 0;
    exhaustPantTimer = 0;
    fearCaptionTimer = 0;
    fearCaptionCooldown = 0;
    lastFearCaption = '';

    // Stop any lingering flatline from previous death
    audioSystem.stopFlatline();

    menuScreen.classList.add('hidden');
    deathScreen.classList.add('hidden');
    victoryScreen.classList.add('hidden');
    resumeScreen.classList.add('hidden');
    hudContainer.classList.remove('hidden');

    playerGroup.position.set(0, getTerrainHeight(0, 0) + 1.6, 0);
    mouseLook = { yaw: 0, pitch: 0 };
    playerGroup.rotation.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    flashlight.intensity = 0;

    // Reset entities
    for (let i = 0; i < ghosts.length; i++) {
        scene.remove(ghosts[i].mesh);
    }
    ghosts = [];

    // Clean up and dispose all active footprints
    for (let i = 0; i < footprints.length; i++) {
        scene.remove(footprints[i].mesh);
        footprints[i].mesh.geometry.dispose();
        footprints[i].mesh.material.dispose();
    }
    footprints = [];
    geigerTimer = 0.0;
    heartbeatPulse = 0.0;
    lightningTimer = 15.0 + Math.random() * 20.0;

    for (let i = 0; i < MAX_GHOSTS; i++) {
        spawnGhost();
    }

    batteryPacks.forEach((batt, idx) => {
        let active = true;
        if (selectedDifficulty === 'teen' && idx >= 3) active = false;
        if (selectedDifficulty === 'adult' && idx >= 2) active = false;

        batt.collected = false;
        batt.mesh.visible = active;
        batt.light.intensity = active ? 1.2 : 0;
        batt.respawnTimer = 0;
        batt.active = active;
    });

    campfires.forEach(camp => {
        camp.lit = false;
        camp.burnTime = 0.0;
        camp.light.intensity = 0;
        camp.particles.visible = false;
    });

    holyGems.forEach((gem, idx) => {
        let active = true;
        if (selectedDifficulty === 'teen' && idx >= 4) active = false;
        if (selectedDifficulty === 'adult' && idx >= 3) active = false;

        gem.collected = false;
        gem.mesh.visible = active;
        gem.light.intensity = active ? 1.4 : 0;
        gem.respawnTimer = 0;
        gem.active = active;
    });

    altars.forEach(altar => {
        altar.cleansed = false;
        altar.crystalMat.color.setHex(0xaa22ff);
        altar.light.color.setHex(0xaa22ff);
        altar.particleMat.color.setHex(0xaa22ff);
    });

    audioSystem.init();
    audioSystem.resumeAll();

    clock.getDelta();

    // Start intro cutscene
    if (cutsceneManager) {
        cutsceneManager.playIntroCutscene(() => {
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

    const deltaTime = Math.min(0.1, clock.getDelta());
    const time = clock.getElapsedTime();

    if (gameState === STATE_PLAY && !isPaused) {
        gameTimeElapsed += deltaTime;
        
        const m = Math.floor(gameTimeElapsed / 60);
        const s = Math.floor(gameTimeElapsed % 60);
        const ms = Math.floor((gameTimeElapsed % 1) * 100);
        timecodeText.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;

        updatePlayerMovement(deltaTime);

        // --- BOUNDARY SPELL VISUAL ANIMATION ---
        if (boundaryMesh && boundaryMaterial) {
            boundaryMesh.rotation.y += deltaTime * 0.15;
            
            // ripple effect using time
            const pulse = 0.85 + Math.sin(time * 5.0) * 0.15;
            
            const pDist = Math.sqrt(playerGroup.position.x * playerGroup.position.x + playerGroup.position.z * playerGroup.position.z);
            if (pDist > 45.0) {
                const scale = (pDist - 45.0) / (BOUNDARY_RADIUS - 45.0);
                boundaryMaterial.opacity = THREE.MathUtils.lerp(boundaryMaterial.opacity, Math.min(0.75, scale * 0.75) * pulse, 0.1);
            } else {
                boundaryMaterial.opacity = THREE.MathUtils.lerp(boundaryMaterial.opacity, 0.0, 0.1);
            }
        }

        let nearCampfire = false;
        campfires.forEach(fire => {
            if (fire.lit) {
                const dx = playerGroup.position.x - fire.x;
                const dz = playerGroup.position.z - fire.z;
                if (dx*dx + dz*dz < 49) { // Using standard distance checking formula
                    nearCampfire = true;
                }
            }
        });

        // --- WARMTH / TEMPERATURE SYSTEM ---
        if (nearCampfire) {
            warmth = Math.min(100.0, warmth + deltaTime * WARMTH_REGEN_RATE);
        } else {
            warmth = Math.max(0.0, warmth - deltaTime * WARMTH_DROP_RATE);
        }

        if (warmthBar && warmthText && freezeOverlay) {
            const warmthInt = Math.floor(warmth);
            warmthBar.style.width = `${warmthInt}%`;
            
            // Map warmth to body temperature (98.6°F down to 90.0°F)
            const bodyTempF = 90.0 + (warmth / 100.0) * 8.6;
            warmthText.textContent = `${bodyTempF.toFixed(1)}°F`;

            if (warmth <= 50.0) {
                warmthBar.classList.add('cold');
                warmthText.style.color = '#88ddff';
            } else {
                warmthBar.classList.remove('cold');
                warmthText.style.color = '#ff6666';
            }

            // Expand freeze vignette overlay
            const shadowIntensity = (100.0 - warmth) / 100.0;
            if (shadowIntensity > 0) {
                freezeOverlay.style.boxShadow = `inset 0 0 ${40 + shadowIntensity * 120}px rgba(0, 170, 255, ${shadowIntensity * 0.55})`;
                freezeOverlay.style.setProperty('--freeze-opacity', shadowIntensity);
            } else {
                freezeOverlay.style.boxShadow = 'none';
                freezeOverlay.style.setProperty('--freeze-opacity', 0);
            }
        }

        if (warmth <= 0.0) {
            triggerFreezingDeath();
        }

        // Flashlight battery drain (always active, campfire does NOT recharge)
        if (flashlightActive) {
            batteryLevelValue = Math.max(0.0, batteryLevelValue - deltaTime * 1.5 * batteryPassiveDrainMultiplier);
            if (batteryLevelValue <= 0.0) {
                flashlightActive = false;
                flashlight.intensity = 0;
                audioSystem.playShutter();
                triggerHUDAlert("FLASHLIGHT BATTERY DRAINED");
            }
        }

        if (nearCampfire) {
            // Campfire electromagnetic interference blocks flash cooldown recovery
            // Flash cooldown does NOT decrease near campfire
            rechargeStatus.textContent = 'EM INTERFERENCE — FLASH JAMMED';
            rechargeStatus.className = 'recharge-status charging';
        } else {
            if (flashCooldownTimer > 0) {
                flashCooldownTimer -= deltaTime;
                if (flashCooldownTimer <= 0) flashCooldownTimer = 0;
            }

            const percent = Math.floor(batteryLevelValue);
            if (percent < batteryCostValue) {
                rechargeStatus.textContent = 'LOW BATTERY';
                rechargeStatus.className = 'recharge-status charging';
            } else if (flashlightActive) {
                rechargeStatus.textContent = 'DRAINING...';
                rechargeStatus.className = 'recharge-status charging';
            } else {
                rechargeStatus.textContent = (flashCooldownTimer > 0) ? 'CHARGING FLASH...' : 'FLASH READY';
                rechargeStatus.className = (flashCooldownTimer > 0) ? 'recharge-status charging' : 'recharge-status ready';
            }
        }

        const battPct = Math.floor(batteryLevelValue);
        batteryLevel.style.width = `${battPct}%`;
        batteryText.textContent = `${battPct}%`;
        if (battPct < 20) {
            batteryLevel.classList.add('critical');
            batteryLevel.classList.remove('recharging');
        } else if (battPct < batteryCostValue) {
            batteryLevel.classList.add('recharging');
            batteryLevel.classList.remove('critical');
        } else {
            batteryLevel.classList.remove('recharging');
            batteryLevel.classList.remove('critical');
        }

        if (flashIntensity > 0) {
            flashIntensity -= deltaTime * 36;
            if (flashIntensity < 0) flashIntensity = 0;
            playerFlashLight.intensity = flashIntensity;
        }

        if (nightVisionActive) {
            ambientLight.intensity = 0.85;
            ambientLight.color.setHex(0x228822);
            if (flashlightActive) {
                flashlight.color.setHex(0x55ff55);
            }
        } else {
            ambientLight.intensity = 0.55; // silver moonlight ambient
            ambientLight.color.setHex(0x0a0c1f);
            if (flashlightActive) {
                flashlight.color.setHex(0xffffff);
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

        soundMoanTimer -= deltaTime;
        if (soundMoanTimer <= 0) {
            audioSystem.playMoan();
            soundMoanTimer = 6.0 + Math.random() * 8.0;
        }

        soundLaughTimer -= deltaTime;
        if (soundLaughTimer <= 0) {
            audioSystem.playLaugh();
            soundLaughTimer = 18.0 + Math.random() * 22.0;
        }

        lightningTimer -= deltaTime;
        if (lightningTimer <= 0) {
            triggerLightningStrike();
            lightningTimer = 35.0 + Math.random() * 40.0;
        }



        if (fireflies) {
            const positions = fireflies.geometry.attributes.position.array;
            for (let i = 0; i < positions.length; i += 3) {
                positions[i + 1] += Math.sin(time * 0.8 + i) * 0.0035;
                positions[i] += Math.cos(time * 0.4 + i) * 0.0025;
            }
            fireflies.geometry.attributes.position.needsUpdate = true;
        }
    }

    if (shakeStrength > 0.01) {
        shakeStrength = THREE.MathUtils.lerp(shakeStrength, 0, 0.08);
        camera.position.x = (Math.random() - 0.5) * shakeStrength;
        camera.position.z = (Math.random() - 0.5) * shakeStrength;
    } else {
        camera.position.x = 0;
        camera.position.z = 0;
    }

    renderer.render(scene, camera);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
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

btnPlay.addEventListener('click', () => {
    requestFullscreenMode();
    startStoryIntro();
});

const btnPrevVictory = document.getElementById('btn-prev-victory');
const btnNextVictory = document.getElementById('btn-next-victory');

if (btnPrevSlide) {
    btnPrevSlide.addEventListener('click', () => {
        if (isSlideTextStreaming) {
            finishSlideText(currentSlideIndex);
        } else if (currentSlideIndex > 0) {
            currentSlideIndex--;
            showSlide(currentSlideIndex);
        }
    });
}

if (btnNextSlide) {
    btnNextSlide.addEventListener('click', () => {
        if (isSlideTextStreaming) {
            finishSlideText(currentSlideIndex);
        } else if (currentSlideIndex < storySlidesData.length - 1) {
            currentSlideIndex++;
            showSlide(currentSlideIndex);
        }
    });
}

if (btnPrevVictory) {
    btnPrevVictory.addEventListener('click', () => {
        if (isVictoryTextStreaming) {
            finishVictorySlideText(currentVictoryIndex);
        } else if (currentVictoryIndex > 0) {
            currentVictoryIndex--;
            showVictorySlide(currentVictoryIndex);
        }
    });
}

if (btnNextVictory) {
    btnNextVictory.addEventListener('click', () => {
        if (isVictoryTextStreaming) {
            finishVictorySlideText(currentVictoryIndex);
        } else if (currentVictoryIndex < victorySlidesData.length - 1) {
            currentVictoryIndex++;
            showVictorySlide(currentVictoryIndex);
        }
    });
}

btnSkipStory.addEventListener('click', () => {
    currentSlideIndex = storySlidesData.length - 1;
    showSlide(currentSlideIndex);
    finishSlideText(currentSlideIndex);
});

btnBegin.addEventListener('click', () => {
    requestFullscreenMode();
    document.body.requestPointerLock();
    startGame();
});

btnRetry.addEventListener('click', () => {
    requestFullscreenMode();
    document.body.requestPointerLock();
    startGame();
});

btnReplay.addEventListener('click', () => {
    requestFullscreenMode();
    document.body.requestPointerLock();
    startGame();
});

// Difficulty select button click listeners
const btnDifficulties = document.querySelectorAll('.btn-difficulty');
const difficultyMockEl = document.getElementById('difficulty-mock');

if (btnDifficulties && difficultyMockEl) {
    btnDifficulties.forEach(btn => {
        btn.addEventListener('click', () => {
            btnDifficulties.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedDifficulty = btn.getAttribute('data-diff');
            
            if (audioSystem.unlocked) {
                audioSystem.playFootstep(false); // soft click sound
            }

            if (selectedDifficulty === 'baby') {
                difficultyMockEl.textContent = "Aww, is the little baby scared of the dark? Here's some extra training wheels!";
            } else if (selectedDifficulty === 'teen') {
                difficultyMockEl.textContent = "Tsk, too cool for baby mode but too scared to face the real night? Fine, a moderate challenge.";
            } else {
                difficultyMockEl.textContent = "The dark demands respect. No hand-holding.";
            }
        });
    });
}

// Menu buttons from game over and victory screens
if (btnDeathMenu) {
    btnDeathMenu.addEventListener('click', () => {
        audioSystem.stopFlatline();
        audioSystem.stopAll();
        audioSystem.resumeAll(); // keep ambient sounds playing in main menu
        
        deathScreen.classList.add('hidden');
        hudContainer.classList.add('hidden');
        menuScreen.classList.remove('hidden');
        gameState = STATE_MENU;
    });
}

if (btnVictoryMenu) {
    btnVictoryMenu.addEventListener('click', () => {
        audioSystem.stopAll();
        audioSystem.resumeAll(); // keep ambient sounds playing in main menu
        
        victoryScreen.classList.add('hidden');
        hudContainer.classList.add('hidden');
        menuScreen.classList.remove('hidden');
        gameState = STATE_MENU;
    });
}

resumeScreen.addEventListener('click', () => {
    document.body.requestPointerLock();
});

initEngine();
animate();
