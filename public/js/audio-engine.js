class AudioEngine {
    constructor() {
        this.ctx = null;
        this.oscillator = null;
        this.gainNode = null;
        this.volume = 0.8;
        this.frequency = 600;
        this.isInitialized = false;

        // Flag para saber si debemos aplicar la rampa de inicio cuando el contexto despierte
        this._needsStartRamp = false;

        // --- Mitigación bug iOS 26 en apps standalone (añadidas a pantalla de inicio) ---
        // Detectamos si estamos corriendo como PWA instalada. En ese modo, iOS 26
        // deja a veces el AudioContext "vivo" (state === 'running') pero mudo tras
        // la primera reproducción, o no lo despierta correctamente al volver de
        // background. La única mitigación reportada que funciona de forma fiable
        // es reconstruir el AudioContext desde cero cuando se detecta el fallo.
        this.isStandalone = window.navigator.standalone === true ||
            (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

        this._rebuildInProgress = false;

        if (this.isStandalone) {
            // Al volver a primer plano (tras bloquear pantalla, cambiar de app, etc.)
            // comprobamos que el audio sigue realmente operativo.
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && this.isInitialized) {
                    this._checkAndRecover();
                }
            });
        }
    }

    init() {
        if (this.isInitialized) return;
        this._buildAudioGraph();
    }

    // Construye el oscilador + ganancia + contexto. Extraído de init() para
    // poder reutilizarlo también al reconstruir tras un fallo en standalone.
    _buildAudioGraph() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.oscillator = this.ctx.createOscillator();
        this.gainNode = this.ctx.createGain();

        this.oscillator.type = 'sine';
        this.oscillator.frequency.value = this.frequency;
        this.gainNode.gain.value = 0; // Iniciar silenciado

        this.oscillator.connect(this.gainNode);
        this.gainNode.connect(this.ctx.destination);
        this.oscillator.start();
        this.isInitialized = true;

        // Escuchamos cuando el contexto cambia de estado (de suspended a running)
        this.ctx.addEventListener('statechange', () => {
            if (this.ctx.state === 'running' && this._needsStartRamp) {
                this._needsStartRamp = false;
                this._applyStartRamp();
            }
        });
    }

    // Destruye el grafo de audio actual de forma limpia (oscilador + contexto).
    async _teardown() {
        try {
            if (this.oscillator) {
                this.oscillator.stop();
                this.oscillator.disconnect();
            }
            if (this.gainNode) this.gainNode.disconnect();
            if (this.ctx && this.ctx.state !== 'closed') {
                await this.ctx.close();
            }
        } catch (e) {
            // Un contexto ya roto puede lanzar al cerrarlo; lo ignoramos,
            // de todas formas vamos a sustituirlo por uno nuevo.
        }
        this.ctx = null;
        this.oscillator = null;
        this.gainNode = null;
        this.isInitialized = false;
    }

    // Reconstruye el AudioContext desde cero. Es el workaround más efectivo
    // reportado por otros desarrolladores para el bug de iOS 26 en standalone.
    async _rebuild() {
        if (this._rebuildInProgress) return;
        this._rebuildInProgress = true;
        await this._teardown();
        this._buildAudioGraph();
        this._rebuildInProgress = false;
    }

    // Comprueba si el contexto sigue realmente operativo (p.ej. al volver de
    // background). Si no llega a 'running' tras intentar resume(), reconstruye.
    async _checkAndRecover() {
        if (!this.ctx || this._rebuildInProgress) return;
        if (this.ctx.state === 'running') return;

        try {
            await this.ctx.resume();
        } catch (e) {
            // Si falla, el chequeo de abajo disparará la reconstrucción igualmente
        }

        // Pequeño margen para que el resume() surta efecto de verdad
        await new Promise(resolve => setTimeout(resolve, 150));

        if (this.ctx.state !== 'running') {
            await this._rebuild();
        }
    }

    _applyStartRamp() {
        const now = this.ctx.currentTime;
        this.gainNode.gain.cancelScheduledValues(now);
        this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
        // Rampa rápida de 5ms para evitar clics
        this.gainNode.gain.linearRampToValueAtTime(this.volume, now + 0.005);
    }

    _applyStopRamp() {
        const now = this.ctx.currentTime;
        this.gainNode.gain.cancelScheduledValues(now);
        this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
        this.gainNode.gain.linearRampToValueAtTime(0, now + 0.005);
    }

    async startTone() {
        if (!this.isInitialized) this._buildAudioGraph();

        // En modo standalone verificamos, antes de cada pulsación, que el
        // contexto está de verdad 'running' y no solo aparentemente vivo.
        if (this.isStandalone && this.ctx.state !== 'running') {
            this._needsStartRamp = true;
            try {
                await this.ctx.resume();
            } catch (e) {
                // seguirá el chequeo de abajo
            }

            await new Promise(resolve => setTimeout(resolve, 60));

            if (this.ctx.state !== 'running') {
                // El resume() no ha funcionado de verdad: reconstruimos el contexto
                await this._rebuild();
                this._needsStartRamp = true;
                try { await this.ctx.resume(); } catch (e) { /* no-op */ }
                return; // El listener 'statechange' aplicará la rampa cuando arranque
            }
        }

        if (this.ctx.state === 'suspended') {
            // Si está suspendido, marcamos la bandera y lo despertamos.
            // La rampa se aplicará automáticamente en el evento 'statechange'
            this._needsStartRamp = true;
            this.ctx.resume();
        } else {
            this._applyStartRamp();
        }
    }

    stopTone() {
        if (!this.isInitialized || !this.ctx) return;

        if (this.ctx.state === 'suspended') {
            // Si el usuario suelta la tecla antes de que el audio despierte (un punto muy rápido),
            // cancelamos la rampa de inicio y aseguramos que el volumen sea 0.
            this._needsStartRamp = false;
            this.gainNode.gain.cancelScheduledValues(0);
            this.gainNode.gain.setValueAtTime(0, 0);
        } else {
            this._applyStopRamp();
        }
    }

    setFrequency(freq) {
        this.frequency = freq;
        if (this.oscillator) this.oscillator.frequency.value = freq;
    }

    setVolume(vol) {
        this.volume = vol;
    }

    async playToneFor(durationMs) {
        await this.startTone();
        return new Promise(resolve => setTimeout(() => {
            this.stopTone();
            resolve();
        }, durationMs));
    }
}