class StraightKeyModule {
    constructor(audioEngine, timing) {
        this.audio = audioEngine;
        this.timing = timing;

        this.keyBtn = document.getElementById('telegraph-key');
        this.bufferEl = document.getElementById('key-buffer');
        this.decodedEl = document.getElementById('decoded-text');

        this.currentBuffer = '';
        this.decodedText = '';
        this.isPressed = false;
        this.pressStartTime = 0;

        this.letterTimer = null;
        this.wordTimer = null;

        this.bindEvents();
    }

bindEvents() {
    // === TOUCH (iOS/Android) → PRIORIDAD ALTA ===
    // { passive: false } es OBLIGATORIO para que preventDefault() funcione
    this.keyBtn.addEventListener('touchstart', (e) => {
        e.preventDefault(); // ← Esto mata la lupa antes de que nazca
        this.keyDown();
    }, { passive: false });

    this.keyBtn.addEventListener('touchend', (e) => {
        e.preventDefault();
        this.keyUp();
    }, { passive: false });

    this.keyBtn.addEventListener('touchcancel', () => {
        if (this.isPressed) this.keyUp();
    });

    // === POINTER (Desktop / Fallback) ===
    this.keyBtn.addEventListener('pointerdown', (e) => {
        // Evitar duplicados si ya se manejó por touch
        if (e.pointerType === 'touch') return;
        e.preventDefault();
        this.keyDown();
    });

    this.keyBtn.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'touch') return;
        e.preventDefault();
        this.keyUp();
    });

    this.keyBtn.addEventListener('pointerleave', () => {
        if (this.isPressed) this.keyUp();
    });

    // === TECLADO (Barra Espaciadora) ===
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && document.getElementById('tab-key').classList.contains('active')) {
            e.preventDefault();
            if (!this.isPressed) this.keyDown();
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            e.preventDefault();
            if (this.isPressed) this.keyUp();
        }
    });

    // === BOTÓN LIMPIAR ===
    const btnClear = document.getElementById('btn-clear-key');
    if (btnClear) {
        btnClear.addEventListener('click', () => this.clear());
    }
}


    keyDown() {
        this.isPressed = true;
        this.pressStartTime = Date.now();
        this.keyBtn.classList.add('active');
        this.audio.startTone();

        // Cancelar timers de silencio si se vuelve a presionar
        clearTimeout(this.letterTimer);
        clearTimeout(this.wordTimer);
    }

    keyUp() {
        if (!this.isPressed) return;
        this.isPressed = false;
        this.keyBtn.classList.remove('active');
        this.audio.stopTone();

        const pressDuration = Date.now() - this.pressStartTime;

        // Lógica de decodificación de punto/raya
        // Umbral: 2.5 unidades. Si es menor, es punto. Si es mayor, es raya.
        const symbol = (pressDuration < this.timing.unit * 2.5) ? '.' : '-';
        this.currentBuffer += symbol;
        this.bufferEl.textContent = this.currentBuffer;

        // Iniciar timers de silencio
        this.startSilenceTimers();
    }

    startSilenceTimers() {
        // Timer de Espacio de Letra (3 unidades)
        this.letterTimer = setTimeout(() => {
            this.processLetter();

            // Timer de Espacio de Palabra (7 unidades totales. 
            // Como ya pasaron 3, faltan 4 unidades para llegar a 7)
            this.wordTimer = setTimeout(() => {
                this.processWord();
            }, this.timing.unit * 4);

        }, this.timing.charSpace);
    }

    processLetter() {
        if (this.currentBuffer === '') return;

        // Manejo de errores: Si no es válido, se descarta limpiamente
        if (ReverseMorseDict[this.currentBuffer]) {
            this.decodedText += ReverseMorseDict[this.currentBuffer];
            this.decodedEl.textContent = this.decodedText;
        }

        this.currentBuffer = '';
        this.bufferEl.textContent = '';
    }

    processWord() {
        this.decodedText += ' ';
        this.decodedEl.textContent = this.decodedText;
    }

    clear() {
        this.currentBuffer = '';
        this.decodedText = '';
        this.bufferEl.textContent = '';
        this.decodedEl.textContent = '';
        clearTimeout(this.letterTimer);
        clearTimeout(this.wordTimer);
    }
}