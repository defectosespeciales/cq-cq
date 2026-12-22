class PlayerModule {
    constructor(audioEngine, timing) {
        this.audio = audioEngine;
        this.timing = timing;
        
        this.textInput = document.getElementById('text-input');
        this.btnPlay = document.getElementById('btn-play');
        this.btnStop = document.getElementById('btn-stop');
        this.visualizer = document.getElementById('player-visualizer');
        
        this.isPlaying = false;
        this.abortController = null;

        this.bindEvents();
    }

    bindEvents() {
        this.btnPlay.addEventListener('click', () => this.startPlayback());
        this.btnStop.addEventListener('click', () => this.stopPlayback());
    const btnDownload = document.getElementById('btn-download');
    if (btnDownload) {
        btnDownload.addEventListener('click', () => this.downloadAudio());
    }

    const btnClearText = document.getElementById('btn-clear-text');
    if (btnClearText) {
        btnClearText.addEventListener('click', () => {
            this.textInput.value = '';
            this.textInput.focus();
        });
    }

}


 

    async startPlayback() {
        if (this.isPlaying) return;
        
        const text = this.textInput.value.toUpperCase().trim();
        if (!text) return;

        this.isPlaying = true;
        this.btnPlay.disabled = true;
        this.btnStop.disabled = false;
        this.abortController = new AbortController();

        try {
            await this.playMessage(text, this.abortController.signal);
        } catch (e) {
            if (e.name !== 'AbortError') console.error(e);
        } finally {
            this.finishPlayback();
        }
    }

    stopPlayback() {
        if (this.abortController) {
            this.abortController.abort();
        }
        this.audio.stopTone();
    }

    finishPlayback() {
        this.isPlaying = false;
        this.btnPlay.disabled = false;
        this.btnStop.disabled = true;
        this.visualizer.textContent = '';
        this.audio.stopTone();
    }

    async playMessage(text, signal) {
        for (let i = 0; i < text.length; i++) {
            if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

            const char = text[i];

            if (char === ' ') {
                this.visualizer.textContent = '';
                await this.sleep(this.timing.wordSpace, signal);
                continue;
            }

            const morse = MorseDict[char];
            if (!morse) continue; // Ignorar caracteres no soportados

            // Visualizador progresivo
            for (let j = 0; j < morse.length; j++) {
                if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
                
                const symbol = morse[j];
                this.visualizer.textContent = morse.substring(0, j + 1);

                if (symbol === '.') {
                    await this.audio.playToneFor(this.timing.dot);
                } else {
                    await this.audio.playToneFor(this.timing.dash);
                }

                // Espacio intra-carácter (si no es el último símbolo)
                if (j < morse.length - 1) {
                    await this.sleep(this.timing.intraSpace, signal);
                }
            }
            
            // Limpiar visualizador al terminar el carácter
            this.visualizer.textContent = '';
            
            // Espacio inter-carácter
            if (i < text.length - 1 && text[i+1] !== ' ') {
                await this.sleep(this.timing.charSpace, signal);
            }
        }
    }

    sleep(ms, signal) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, ms);
            if (signal) {
                signal.addEventListener('abort', () => {
                    clearTimeout(timer);
                    reject(new DOMException('Aborted', 'AbortError'));
                });
            }
        });
    }

async downloadAudio() {
    const text = this.textInput.value.toUpperCase().trim();
    if (!text) {
        alert('Escribe un mensaje primero.');
        return;
    }

    const sampleRate = 44100;

    // 1. Calcular la duración total necesaria para el buffer
    let totalDurationSec = 0;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === ' ') {
            totalDurationSec += this.timing.wordSpace / 1000;
            continue;
        }
        const morse = MorseDict[char];
        if (!morse) continue;
        for (let j = 0; j < morse.length; j++) {
            totalDurationSec += (morse[j] === '.' ? this.timing.dot : this.timing.dash) / 1000;
            if (j < morse.length - 1) totalDurationSec += this.timing.intraSpace / 1000;
        }
        if (i < text.length - 1 && text[i + 1] !== ' ') {
            totalDurationSec += this.timing.charSpace / 1000;
        }
    }
    
    // Añadimos 1 segundo extra de margen por seguridad
    const bufferLength = Math.ceil((totalDurationSec + 1) * sampleRate); 
    const offlineCtx = new OfflineAudioContext(1, bufferLength, sampleRate);

    // 2. Renderizar el mensaje en el contexto offline
    let currentTime = 0;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === ' ') {
            currentTime += this.timing.wordSpace / 1000;
            continue;
        }
        const morse = MorseDict[char];
        if (!morse) continue;
        for (let j = 0; j < morse.length; j++) {
            const symbol = morse[j];
            const duration = (symbol === '.') ? this.timing.dot : this.timing.dash;
            
            const osc = offlineCtx.createOscillator();
            const gain = offlineCtx.createGain();
            osc.type = 'sine';
            osc.frequency.value = this.audio.frequency;
            gain.gain.value = 0;
            
            // Rampa de entrada y salida para evitar "clics" en el WAV
            gain.gain.setValueAtTime(0, currentTime);
            gain.gain.linearRampToValueAtTime(this.audio.volume, currentTime + 0.005);
            gain.gain.setValueAtTime(this.audio.volume, currentTime + (duration / 1000) - 0.005);
            gain.gain.linearRampToValueAtTime(0, currentTime + (duration / 1000));
            
            osc.connect(gain);
            gain.connect(offlineCtx.destination);
            osc.start(currentTime);
            osc.stop(currentTime + (duration / 1000));
            
            currentTime += duration / 1000;
            if (j < morse.length - 1) {
                currentTime += this.timing.intraSpace / 1000;
            }
        }
        if (i < text.length - 1 && text[i + 1] !== ' ') {
            currentTime += this.timing.charSpace / 1000;
        }
    }

    // 3. Renderizar y convertir a WAV
    try {
        const renderedBuffer = await offlineCtx.startRendering();
        const wavBlob = this.audioBufferToWav(renderedBuffer);
        const url = URL.createObjectURL(wavBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `morse_${Date.now()}.wav`;
        a.click();
        URL.revokeObjectURL(url);
    } catch (e) {
        console.error('Error al generar audio:', e);
        alert('Error al generar el archivo de audio.');
    }
}

    audioBufferToWav(buffer) {
        const numChannels = buffer.numberOfChannels;
        const sampleRate = buffer.sampleRate;
        const format = 1; // PCM
        const bitDepth = 16;
        
        const bytesPerSample = bitDepth / 8;
        const blockAlign = numChannels * bytesPerSample;
        
        const data = buffer.getChannelData(0);
        const dataLength = data.length * bytesPerSample;
        const headerLength = 44;
        const totalLength = headerLength + dataLength;
        
        const arrayBuffer = new ArrayBuffer(totalLength);
        const view = new DataView(arrayBuffer);
        
        // RIFF header
        this.writeString(view, 0, 'RIFF');
        view.setUint32(4, totalLength - 8, true);
        this.writeString(view, 8, 'WAVE');
        
        // fmt chunk
        this.writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, format, true);
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * blockAlign, true);
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, bitDepth, true);
        
        // data chunk
        this.writeString(view, 36, 'data');
        view.setUint32(40, dataLength, true);
        
        // Samples PCM
        let offset = 44;
        for (let i = 0; i < data.length; i++) {
            const sample = Math.max(-1, Math.min(1, data[i]));
            const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
            view.setInt16(offset, intSample, true);
            offset += 2;
        }
        
        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }

    writeString(view, offset, string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

}

