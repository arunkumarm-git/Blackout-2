import * as THREE from 'three';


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

export { audioSystem };
