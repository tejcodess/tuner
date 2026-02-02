/**
 * Real-Time Pitch Detection Tuner
 * Uses autocorrelation for pitch detection (no external libraries required)
 * Signal processing pipeline: Audio Capture → Pitch Detection → Note Conversion → UI Update
 */

class PitchTuner {
    constructor() {
        // Audio context and nodes
        this.audioContext = null;
        this.analyser = null;
        this.microphone = null;
        this.stream = null;

        // Audio buffers
        this.audioBuffer = null;
        this.bufferSize = 2048;

        // Settings
        this.referenceFrequency = 440; // A4 reference
        this.sensitivity = 0.01; // Minimum RMS threshold (lowered for better detection)

        // State
        this.isRunning = false;
        this.animationId = null;

        // Smoothing (median filter for stable readings)
        this.pitchHistory = [];
        this.historySize = 5;

        // Note names
        this.noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

        // DOM elements
        this.elements = {
            startButton: document.getElementById('startButton'),
            stopButton: document.getElementById('stopButton'),
            statusIndicator: document.getElementById('statusIndicator'),
            statusText: document.getElementById('statusText'),
            noteName: document.getElementById('noteName'),
            octaveIndicator: document.getElementById('octaveIndicator'),
            frequencyValue: document.getElementById('frequencyValue'),
            centsValue: document.getElementById('centsValue'),
            tuningNeedle: document.getElementById('tuningNeedle'),
            waveformCanvas: document.getElementById('waveformCanvas'),
            referenceFreqInput: document.getElementById('referenceFreq'),
            sensitivityInput: document.getElementById('sensitivity'),
            sensitivityValue: document.getElementById('sensitivityValue')
        };

        // Canvas context for waveform
        this.canvasContext = this.elements.waveformCanvas.getContext('2d');

        this.initializeEventListeners();
        this.checkInitialCompatibility();
    }

    /**
     * Check initial browser compatibility and show warnings
     */
    checkInitialCompatibility() {
        const compatCheck = this.checkCompatibility();
        if (!compatCheck.compatible) {
            console.warn('⚠️ Compatibility issue detected:', compatCheck.message);
            this.elements.statusText.textContent = 'Compatibility Issue';
            this.elements.startButton.title = compatCheck.message.replace(/\n/g, ' ');
        } else {
            console.log('✅ All compatibility checks passed');
            console.log('📍 Using local autocorrelation for pitch detection');
        }
    }

    /**
     * Check browser compatibility and security context
     */
    checkCompatibility() {
        // Check if getUserMedia is supported
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return {
                compatible: false,
                message: '❌ Your browser does not support microphone access.\n\nPlease use Chrome, Firefox, Safari, or Edge (latest versions).'
            };
        }

        // Check if Web Audio API is supported
        if (!window.AudioContext && !window.webkitAudioContext) {
            return {
                compatible: false,
                message: '❌ Your browser does not support Web Audio API.\n\nPlease update your browser to the latest version.'
            };
        }

        // Check for secure context (HTTPS or localhost)
        const isSecureContext = window.isSecureContext ||
            location.protocol === 'https:' ||
            location.hostname === 'localhost' ||
            location.hostname === '127.0.0.1' ||
            location.hostname === '[::1]' ||
            location.protocol === 'file:';

        if (!isSecureContext) {
            return {
                compatible: false,
                message: '⚠️ Microphone access requires a secure connection.\n\n' +
                    'Solutions:\n' +
                    '1. Access via http://localhost:8000 (not 127.0.0.1)\n' +
                    '2. Use HTTPS instead of HTTP\n' +
                    '3. Run the included start.bat file\n\n' +
                    'Current URL: ' + location.href
            };
        }

        return { compatible: true };
    }

    /**
     * Initialize all event listeners
     */
    initializeEventListeners() {
        this.elements.startButton.addEventListener('click', () => this.start());
        this.elements.stopButton.addEventListener('click', () => this.stop());

        this.elements.referenceFreqInput.addEventListener('change', (e) => {
            this.referenceFrequency = parseFloat(e.target.value);
        });

        this.elements.sensitivityInput.addEventListener('input', (e) => {
            this.sensitivity = parseFloat(e.target.value);
            this.elements.sensitivityValue.textContent = this.sensitivity.toFixed(2);
        });
    }

    /**
     * Start the tuner - request microphone access and begin processing
     */
    async start() {
        // Check browser compatibility first
        const compatCheck = this.checkCompatibility();
        if (!compatCheck.compatible) {
            alert(compatCheck.message);
            return;
        }

        try {
            console.log('🎤 Requesting microphone access...');

            // Request microphone access with basic constraints
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }
            });

            console.log('✅ Microphone access granted');

            // Store stream for cleanup
            this.stream = stream;

            // Create audio context
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.audioContext = new AudioContextClass();

            // Resume context if suspended (required by some browsers)
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }

            console.log('✅ Audio context created, sample rate:', this.audioContext.sampleRate);

            // Create analyser node
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = this.bufferSize * 2;
            this.analyser.smoothingTimeConstant = 0;

            // Connect microphone to analyser
            this.microphone = this.audioContext.createMediaStreamSource(stream);
            this.microphone.connect(this.analyser);

            // Initialize audio buffer
            this.audioBuffer = new Float32Array(this.analyser.fftSize);

            console.log('✅ Audio pipeline connected');
            console.log('✅ Using local autocorrelation for pitch detection');

            // Update UI
            this.isRunning = true;
            this.elements.startButton.disabled = true;
            this.elements.stopButton.disabled = false;
            this.elements.statusIndicator.classList.add('active');
            this.elements.statusText.textContent = 'Listening...';
            document.querySelector('.display-container').classList.add('active');

            // Start processing loop
            this.processAudio();

            console.log('🎵 Tuner started successfully!');

        } catch (error) {
            console.error('❌ Error starting tuner:', error);

            let errorMessage = '❌ Could not access microphone.\n\n';

            // Provide specific error messages based on error type
            if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
                errorMessage += '🔒 Permission Denied\n\n' +
                    'To fix this:\n' +
                    '1. Look for the 🔒 or 🎤 icon in your browser\'s address bar\n' +
                    '2. Click it and allow microphone access\n' +
                    '3. Refresh the page and try again\n\n' +
                    '💡 Make sure you clicked "Allow" when prompted!';
            } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
                errorMessage += '🎤 No Microphone Found\n\n' +
                    'Please check:\n' +
                    '• Is a microphone connected?\n' +
                    '• Check Windows sound settings\n' +
                    '• Try restarting your browser';
            } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
                errorMessage += '⚠️ Microphone In Use\n\n' +
                    'The microphone is being used by another application.\n\n' +
                    'Please close other apps using the microphone.';
            } else {
                errorMessage += '❓ Unknown Error\n\n' +
                    'Error: ' + error.message + '\n\n' +
                    'Try refreshing the page.';
            }

            alert(errorMessage);
        }
    }

    /**
     * Stop the tuner and release resources
     */
    stop() {
        this.isRunning = false;

        // Cancel animation frame
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }

        // Stop all audio tracks
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
        }

        // Disconnect audio nodes
        if (this.microphone) {
            this.microphone.disconnect();
        }

        // Close audio context
        if (this.audioContext) {
            this.audioContext.close();
        }

        // Update UI
        this.elements.startButton.disabled = false;
        this.elements.stopButton.disabled = true;
        this.elements.statusIndicator.classList.remove('active');
        this.elements.statusText.textContent = 'Stopped';
        document.querySelector('.display-container').classList.remove('active');

        // Reset display
        this.resetDisplay();

        console.log('🛑 Tuner stopped');
    }

    /**
     * Main audio processing loop
     * Runs at ~60fps using requestAnimationFrame
     */
    processAudio() {
        if (!this.isRunning) return;

        // Get audio data from analyser
        this.analyser.getFloatTimeDomainData(this.audioBuffer);

        // Calculate RMS (Root Mean Square) to detect silence
        const rms = this.calculateRMS(this.audioBuffer);

        // Only process if signal is above threshold (not silence)
        if (rms > this.sensitivity) {
            // Detect pitch using autocorrelation
            const pitch = this.autoCorrelate(this.audioBuffer, this.audioContext.sampleRate);

            // Only update if pitch is valid
            if (pitch) {
                // Add to history for smoothing
                this.pitchHistory.push(pitch);
                if (this.pitchHistory.length > this.historySize) {
                    this.pitchHistory.shift();
                }

                // Get smoothed pitch (median filter)
                const smoothedPitch = this.getMedian(this.pitchHistory);

                // Update display
                this.updateDisplay(smoothedPitch);
            }
        }

        // Draw waveform
        this.drawWaveform(this.audioBuffer);

        // Continue loop
        this.animationId = requestAnimationFrame(() => this.processAudio());
    }

    /**
     * Autocorrelation pitch detection algorithm
     * This is a robust method that works well for voice and instruments
     */
    autoCorrelate(buffer, sampleRate) {
        // Minimum and maximum periods (corresponding to max and min frequencies)
        const minFreq = 80;  // Hz
        const maxFreq = 1000; // Hz
        const minPeriod = Math.floor(sampleRate / maxFreq);
        const maxPeriod = Math.floor(sampleRate / minFreq);

        let bestOffset = -1;
        let bestCorrelation = 0;

        // Calculate autocorrelation for different lags
        for (let offset = minPeriod; offset <= maxPeriod; offset++) {
            let correlation = 0;

            // Calculate correlation at this offset
            for (let i = 0; i < buffer.length - offset; i++) {
                correlation += Math.abs(buffer[i] - buffer[i + offset]);
            }

            // Normalize: convert difference to similarity
            correlation = 1 - (correlation / (buffer.length - offset));

            // Find the best correlation
            if (correlation > bestCorrelation) {
                bestCorrelation = correlation;
                bestOffset = offset;
            }
        }

        // Only return pitch if correlation is strong enough
        if (bestCorrelation > 0.9 && bestOffset !== -1) {
            return sampleRate / bestOffset;
        }

        return null;
    }

    /**
     * Calculate RMS (Root Mean Square) of audio buffer
     * Used to detect silence and filter out noise
     */
    calculateRMS(buffer) {
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) {
            sum += buffer[i] * buffer[i];
        }
        return Math.sqrt(sum / buffer.length);
    }

    /**
     * Get median value from array (for smoothing jittery readings)
     */
    getMedian(values) {
        if (values.length === 0) return 0;
        const sorted = [...values].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0
            ? (sorted[mid - 1] + sorted[mid]) / 2
            : sorted[mid];
    }

    /**
     * Convert frequency to musical note
     * Formula: note_number = 69 + 12 * log2(freq / 440)
     * Returns: { note, octave, cents }
     */
    frequencyToNote(frequency) {
        // Calculate note number (MIDI note number)
        const noteNumber = 69 + 12 * Math.log2(frequency / this.referenceFrequency);
        const roundedNoteNumber = Math.round(noteNumber);

        // Get note name and octave
        const noteIndex = roundedNoteNumber % 12;
        const octave = Math.floor(roundedNoteNumber / 12) - 1;
        const noteName = this.noteNames[noteIndex];

        // Calculate ideal frequency for this note
        const idealFrequency = this.referenceFrequency * Math.pow(2, (roundedNoteNumber - 69) / 12);

        // Calculate cents deviation
        // Formula: cents = 1200 * log2(detected_freq / ideal_freq)
        const cents = Math.round(1200 * Math.log2(frequency / idealFrequency));

        return {
            noteName,
            octave,
            cents,
            frequency: Math.round(frequency * 10) / 10 // Round to 1 decimal
        };
    }

    /**
     * Update all UI elements with detected pitch
     */
    updateDisplay(frequency) {
        const { noteName, octave, cents, frequency: displayFreq } = this.frequencyToNote(frequency);

        // Update note name
        this.elements.noteName.textContent = noteName;
        this.elements.octaveIndicator.textContent = octave;

        // Update frequency
        this.elements.frequencyValue.textContent = displayFreq.toFixed(1);

        // Update cents
        this.elements.centsValue.textContent = cents > 0 ? `+${cents}` : cents;

        // Update cents styling
        this.elements.centsValue.classList.remove('positive', 'negative');
        if (cents > 0) {
            this.elements.centsValue.classList.add('positive');
        } else if (cents < 0) {
            this.elements.centsValue.classList.add('negative');
        }

        // Update note styling (green if in tune)
        const inTune = Math.abs(cents) <= 5;
        if (inTune) {
            this.elements.noteName.classList.add('in-tune');
        } else {
            this.elements.noteName.classList.remove('in-tune');
        }

        // Update tuning needle position
        // Map cents (-50 to +50) to percentage (0% to 100%)
        const clampedCents = Math.max(-50, Math.min(50, cents));
        const needlePosition = ((clampedCents + 50) / 100) * 100;
        this.elements.tuningNeedle.style.left = `${needlePosition}%`;
    }

    /**
     * Reset display to initial state
     */
    resetDisplay() {
        this.elements.noteName.textContent = '--';
        this.elements.octaveIndicator.textContent = '';
        this.elements.frequencyValue.textContent = '---';
        this.elements.centsValue.textContent = '0';
        this.elements.centsValue.classList.remove('positive', 'negative');
        this.elements.noteName.classList.remove('in-tune');
        this.elements.tuningNeedle.style.left = '50%';
        this.pitchHistory = [];

        // Clear waveform
        this.canvasContext.clearRect(0, 0, this.elements.waveformCanvas.width, this.elements.waveformCanvas.height);
    }

    /**
     * Draw waveform visualization
     */
    drawWaveform(buffer) {
        const canvas = this.elements.waveformCanvas;
        const ctx = this.canvasContext;
        const width = canvas.width;
        const height = canvas.height;

        // Clear canvas
        ctx.fillStyle = 'rgba(30, 39, 66, 0.3)';
        ctx.fillRect(0, 0, width, height);

        // Draw waveform
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#6366f1';
        ctx.beginPath();

        const sliceWidth = width / buffer.length;
        let x = 0;

        for (let i = 0; i < buffer.length; i++) {
            const v = buffer[i];
            const y = (v + 1) / 2 * height;

            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }

            x += sliceWidth;
        }

        ctx.stroke();

        // Draw center line
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();
    }
}

// Initialize tuner when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const tuner = new PitchTuner();

    // Make tuner globally accessible for debugging
    window.tuner = tuner;

    console.log('🎵 Pitch Tuner initialized (NO EXTERNAL LIBRARIES REQUIRED)');
    console.log('📍 Current URL:', location.href);
    console.log('🔒 Secure context:', window.isSecureContext);
    console.log('Click "Start Tuner" to begin pitch detection');
});
