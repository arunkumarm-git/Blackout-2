import * as THREE from 'three';


const MUTE_STORAGE_KEY = 'blackout2_user_muted';
const VOLUME_STORAGE_KEY = 'blackout2_master_volume';

// ==========================================
// AUDIO SYSTEM (Synthesized & File-based)
// ==========================================
class AudioSystem {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.wind = null;
        this.musicAmbient = null;
        this.musicChase = null;
        this.moans = [];
        this.screams = [];
        this.breath = null;
        this.laugh = null;
        this.unlocked = false;
        this.assetsCreated = false;
        this.flatlineOsc = null;
        this.windSource = null;
        this.windSweepTimeout = null;
        this.thunderAudio = null;

        this.userMuted = this.loadUserMutePreference();
        this.masterVolume = this.loadMasterVolumePreference();
        this.sdkMuted = false;
        this.adMuted = false;
        this.muteListeners = new Set();
    }

    loadMasterVolumePreference() {
        try {
            const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
            if (raw === null) return 0.85;
            const val = parseFloat(raw);
            return Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : 0.85;
        } catch (e) {
            return 0.85;
        }
    }

    setMasterVolume(vol) {
        const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
        this.masterVolume = clamped;
        try {
            window.localStorage.setItem(VOLUME_STORAGE_KEY, clamped.toFixed(2));
        } catch (e) {}
        this.syncMuteState();
    }

    getMasterVolume() {
        return this.masterVolume;
    }

    loadUserMutePreference() {
        try {
            return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
        } catch (e) {
            return false;
        }
    }

    saveUserMutePreference(muted) {
        try {
            window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
        } catch (e) {
            // Ignore storage restrictions inside sandboxed iframes
        }
    }

    isEffectivelyMuted() {
        return this.sdkMuted || this.adMuted || this.userMuted;
    }

    isSdkMuted() {
        return this.sdkMuted;
    }

    isUserMuted() {
        return this.userMuted;
    }

    getOutputNode() {
        return this.masterGain || (this.ctx ? this.ctx.destination : null);
    }

    onMuteChange(listener) {
        if (typeof listener !== 'function') return () => {};
        this.muteListeners.add(listener);
        listener({
            effectivelyMuted: this.isEffectivelyMuted(),
            userMuted: this.userMuted,
            sdkMuted: this.sdkMuted,
            adMuted: this.adMuted
        });
        return () => this.muteListeners.delete(listener);
    }

    notifyMuteListeners() {
        const snapshot = {
            effectivelyMuted: this.isEffectivelyMuted(),
            userMuted: this.userMuted,
            sdkMuted: this.sdkMuted,
            adMuted: this.adMuted
        };
        this.muteListeners.forEach(listener => {
            try {
                listener(snapshot);
            } catch (e) {
                console.warn("Audio mute listener error:", e);
            }
        });
    }

    getAllAudioElements() {
        const list = [
            this.wind,
            this.musicAmbient,
            this.musicChase,
            this.breath,
            this.laugh,
            this.thunderAudio,
            ...this.moans,
            ...this.screams
        ];
        return list.filter(Boolean);
    }

    syncMuteState() {
        const muted = this.isEffectivelyMuted();
        const effectiveVol = muted ? 0 : this.masterVolume;
        this.getAllAudioElements().forEach(el => {
            el.muted = muted;
            if (el === this.wind) el.volume = 0.45 * effectiveVol;
            else if (el === this.laugh) el.volume = 0.48 * effectiveVol;
            else if (el === this.thunderAudio) el.volume = 0.68 * effectiveVol;
            else if (this.screams.includes(el)) el.volume = 0.62 * effectiveVol;
        });

        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(effectiveVol, this.ctx.currentTime);
        }

        if (this.ctx) {
            if (muted && this.ctx.state === 'running') {
                this.ctx.suspend().catch(() => {});
            } else if (!muted && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        }

        this.notifyMuteListeners();
    }

    setSdkMuted(muted) {
        const next = Boolean(muted);
        if (this.sdkMuted === next) return;
        this.sdkMuted = next;
        this.syncMuteState();
    }

    setAdMuted(muted) {
        const next = Boolean(muted);
        if (this.adMuted === next) return;
        this.adMuted = next;
        if (next) {
            this.stopAll();
        }
        this.syncMuteState();
    }

    setUserMuted(muted) {
        const next = Boolean(muted);
        if (this.userMuted === next) return;
        this.userMuted = next;
        this.saveUserMutePreference(next);
        this.syncMuteState();
    }

    toggleUserMute() {
        // Platform muteAudio setting overrides local user toggles per CrazyGames SDK rules
        if (this.sdkMuted) {
            this.notifyMuteListeners();
            return true;
        }
        this.setUserMuted(!this.userMuted);
        return this.isEffectivelyMuted();
    }

    preloadAssets() {
        if (this.assetsCreated) return Promise.resolve();
        this.assetsCreated = true;

        const createAudio = (src, { loop = false, volume = 0.5, preload = 'auto' } = {}) => {
            const el = new Audio();
            el.preload = preload;
            el.loop = loop;
            el.volume = volume * this.masterVolume;
            el.src = src;
            return el;
        };

        this.wind = createAudio('assets/Sounds/wind.mp3', { loop: true, volume: 0.45 });
        this.musicAmbient = createAudio('assets/Sounds/ambient_horror.mp3', { loop: true, volume: 0.35 });
        this.musicChase = createAudio('assets/Sounds/chase_horror.mp3', { loop: true, volume: 0.0 });
        this.breath = createAudio('assets/Sounds/ghostbreath.mp3', { loop: true, volume: 0.0 });
        this.laugh = createAudio('assets/Sounds/ghost_laugh.mp3', { volume: 0.48 });

        this.screams = [
            createAudio('assets/Sounds/ghost_1.mp3', { volume: 0.62 }),
            createAudio('assets/Sounds/ghost_2.mp3', { volume: 0.62 })
        ];

        this.moans = [];
        for (let i = 1; i <= 5; i++) {
            this.moans.push(createAudio(`assets/Sounds/GhostMoan0${i}.mp3`, { volume: 0.38 }));
        }

        this.thunderAudio = createAudio('assets/Sounds/thunder.mp3', { volume: 0.68 });
        this.syncMuteState();

        const critical = [this.wind, this.musicAmbient, this.thunderAudio];
        return Promise.all(critical.map(el => new Promise((resolve) => {
            let done = false;
            const finish = () => {
                if (done) return;
                done = true;
                el.removeEventListener('canplaythrough', finish);
                el.removeEventListener('loadeddata', finish);
                el.removeEventListener('error', finish);
                resolve();
            };
            if (el.readyState >= 2) {
                finish();
                return;
            }
            el.addEventListener('canplaythrough', finish, { once: true });
            el.addEventListener('loadeddata', finish, { once: true });
            el.addEventListener('error', finish, { once: true });
            setTimeout(finish, 3500);
        })));
    }

    init() {
        if (!this.assetsCreated) {
            this.preloadAssets();
        }

        if (this.unlocked) {
            this.syncMuteState();
            return;
        }

        // Initialize AudioContext for synthesized effects
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.isEffectivelyMuted() ? 0 : this.masterVolume;
            this.masterGain.connect(this.ctx.destination);
        } catch (e) {
            console.warn("Web Audio API not supported:", e);
        }

        // Apply mute flags BEFORE starting playback so muted sessions never blip
        this.syncMuteState();

        this.wind.play()
            .catch(() => {
                this.synthesizeWind();
            });

        this.musicAmbient.play().catch(() => {});
        this.musicChase.play().catch(() => {});
        this.breath.play().catch(() => {});

        this.unlocked = true;
    }

    stopAll(suspendContext = true) {
        if (!this.unlocked) return;
        try {
            if (this.wind) this.wind.pause();
            if (this.musicAmbient) this.musicAmbient.pause();
            if (this.musicChase) this.musicChase.pause();
            if (this.breath) this.breath.pause();
            if (this.laugh) this.laugh.pause();
            if (this.thunderAudio) this.thunderAudio.pause();
            this.screams.forEach(s => { if (s) s.pause(); });
            this.moans.forEach(m => { if (m) m.pause(); });

            if (this.flatlineOsc) {
                this.flatlineOsc.stop();
                this.flatlineOsc = null;
            }
            if (this.windSweepTimeout) {
                clearTimeout(this.windSweepTimeout);
                this.windSweepTimeout = null;
            }
            if (this.windSource) {
                this.windSource.stop();
                this.windSource = null;
            }
            if (suspendContext && this.ctx && this.ctx.state === 'running') {
                this.ctx.suspend().catch(() => {});
            }
        } catch (e) {
            console.log("Error pausing audio:", e);
        }
    }

    resumeAll() {
        if (!this.unlocked || this.adMuted) return;
        this.syncMuteState();
        if (this.wind) this.wind.play().catch(() => {});
        if (this.musicAmbient) this.musicAmbient.play().catch(() => {});
        if (this.musicChase) this.musicChase.play().catch(() => {});
        if (this.breath) this.breath.play().catch(() => {});
    }

    playLaugh() {
        if (!this.unlocked || !this.laugh || this.isEffectivelyMuted()) return;
        try {
            if (!this.laugh.paused) {
                this.laugh.currentTime = 0;
            }
            this.laugh.volume = (0.38 + Math.random() * 0.18) * this.masterVolume;
            this.laugh.play().catch(() => {});
        } catch (e) {
            console.warn("Ghost laugh playback error:", e);
        }
    }

    playGeigerClick(rateScale) {
        if (!this.ctx || this.isEffectivelyMuted()) return;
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
            gain.connect(this.getOutputNode());
            osc.start(now);
            osc.stop(now + duration);
        } catch (e) {
            console.warn("Geiger click synthesis error:", e);
        }
    }

    playThunder() {
        if (!this.ctx || this.isEffectivelyMuted()) return;
        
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
            crackGain.connect(this.getOutputNode());
            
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
            rumbleGain.connect(this.getOutputNode());
            
            noiseNode.start(now);
            noiseNode.stop(now + 4.0);
        } catch (e) {
            console.warn("Thunder sound synthesis error:", e);
        }
    }

    playBoundaryZap() {
        if (!this.ctx || this.isEffectivelyMuted()) return;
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
            gain.connect(this.getOutputNode());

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
        gain.connect(this.getOutputNode());

        this.windSource.start();

        // Continuously sweep the bandpass filter frequency to simulate rising/falling gusts of wind
        const sweepWind = () => {
            if (!this.windSource) return;
            const now = this.ctx.currentTime;
            const targetFreq = 180 + Math.random() * 220; // 180Hz - 400Hz range
            const sweepDuration = 2.5 + Math.random() * 3.5;
            
            filter.frequency.setValueAtTime(filter.frequency.value || 250, now);
            filter.frequency.exponentialRampToValueAtTime(targetFreq, now + sweepDuration);
            
            this.windSweepTimeout = setTimeout(sweepWind, sweepDuration * 1000);
        };
        sweepWind();
    }

    playScream() {
        if (!this.unlocked || this.isEffectivelyMuted()) return;
        const s = this.screams[Math.floor(Math.random() * this.screams.length)];
        if (s) {
            if (!s.paused) {
                s.currentTime = 0;
            }
            s.volume = 0.62 * this.masterVolume;
            s.play().catch(() => {});
        }

        // Dynamic horror Web Audio API synthesized stinger (normalized level)
        this.synthesizeJumpscareStinger();
    }

    synthesizeJumpscareStinger() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        // 1. Low-Frequency Bass Shockwave / Thump with controlled distortion
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(130, now);
        bassOsc.frequency.exponentialRampToValueAtTime(14, now + 0.7);
        
        bassGain.gain.setValueAtTime(0.45, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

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
        bassGain.connect(this.getOutputNode());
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
            gain.connect(this.getOutputNode());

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

        this.musicAmbient.volume = THREE.MathUtils.lerp(this.musicAmbient.volume, targetAmbientVol * this.masterVolume, 1 - Math.exp(-1.5 * deltaTime));
        this.musicChase.volume = THREE.MathUtils.lerp(this.musicChase.volume, targetChaseVol * this.masterVolume, 1 - Math.exp(-1.5 * deltaTime));
    }

    playMoan() {
        if (!this.unlocked || this.isEffectivelyMuted()) return;
        const moan = this.moans[Math.floor(Math.random() * this.moans.length)];
        if (!moan.paused) {
            moan.currentTime = 0;
        }
        moan.volume = (0.28 + Math.random() * 0.32) * this.masterVolume;
        moan.play().catch(() => {});
    }

    adjustBreathVolume(vol, immediate = false) {
        if (!this.unlocked || !this.breath) return;
        const target = vol * 0.65 * this.masterVolume;
        if (immediate) {
            this.breath.volume = target;
        } else {
            this.breath.volume = THREE.MathUtils.lerp(this.breath.volume, target, 0.1);
        }
    }

    playShutter() {
        if (!this.ctx || this.isEffectivelyMuted()) return;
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
        gainNode.connect(this.getOutputNode());
        source.start();
    }

    playCharge() {
        if (!this.ctx || this.isEffectivelyMuted()) return;
        const duration = 2.0;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1600, this.ctx.currentTime + duration);

        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.getOutputNode());
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playHeartbeat(bpm) {
        if (!this.ctx || this.isEffectivelyMuted()) return;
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
        gain.connect(this.getOutputNode());
        
        osc.start(startTime);
        osc.stop(startTime + duration);
    }

    playFlatline() {
        if (!this.ctx || this.isEffectivelyMuted()) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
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
        gain.connect(this.getOutputNode());
        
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
        if (!this.ctx || this.isEffectivelyMuted()) return;
        const now = this.ctx.currentTime;
        this.synthesizeChimeTone(now, 587.33, 0.15); // D5
        this.synthesizeChimeTone(now + 0.12, 880.00, 0.25); // A5
    }

    playAltarChime() {
        if (!this.ctx || this.isEffectivelyMuted()) return;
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
        gain.connect(this.getOutputNode());
        osc.start(startTime);
        osc.stop(startTime + duration);
    }

    playStunSizzle() {
        if (!this.ctx || this.isEffectivelyMuted()) return;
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
        gain.connect(this.getOutputNode());

        osc.start(now);
        osc.stop(now + duration);
    }

    // Synthesized running footstep sound (rhythmic low thump)
    playFootstep(isSprinting) {
        if (!this.ctx || this.isEffectivelyMuted()) return;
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
        noiseGain.connect(this.getOutputNode());
        noiseSrc.start(now);
        noiseSrc.stop(now + duration);

        osc.connect(gain);
        gain.connect(this.getOutputNode());
        osc.start(now);
        osc.stop(now + duration);
    }

    // Exhausted heavy panting sound
    playExhaustedPant() {
        if (!this.ctx || this.isEffectivelyMuted()) return;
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
        gain.connect(this.getOutputNode());
        src.start(now);
        src.stop(now + duration);
    }
}

const audioSystem = new AudioSystem();

export { audioSystem };
