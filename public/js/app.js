document.addEventListener('DOMContentLoaded', () => {
    // 1. Inicializar Motor de Audio y Tiempos
    const audioEngine = new AudioEngine();
    const timing = new MorseTiming(20); // WPM inicial

    // 2. Inicializar Módulos
    const keyModule = new StraightKeyModule(audioEngine, timing);
    const playerModule = new PlayerModule(audioEngine, timing);

    // 3. Lógica de Tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
        });
    });

    // 4. Lógica de Settings
    const settingsPanel = document.getElementById('settings-panel');
    const btnSettings = document.getElementById('btn-settings');
    const btnCloseSettings = document.getElementById('close-settings');

    btnSettings.addEventListener('click', () => settingsPanel.classList.toggle('hidden'));
    btnCloseSettings.addEventListener('click', () => settingsPanel.classList.add('hidden'));

    // Sliders
    const wpmSlider = document.getElementById('wpm-slider');
    const freqSlider = document.getElementById('freq-slider');
    const volSlider = document.getElementById('vol-slider');

    wpmSlider.addEventListener('input', (e) => {
        const wpm = parseInt(e.target.value);
        document.getElementById('wpm-val').textContent = wpm;
        timing.setWPM(wpm);
    });

    freqSlider.addEventListener('input', (e) => {
        const freq = parseInt(e.target.value);
        document.getElementById('freq-val').textContent = freq;
        audioEngine.setFrequency(freq);
    });

    volSlider.addEventListener('input', (e) => {
        const vol = parseInt(e.target.value);
        document.getElementById('vol-val').textContent = vol;
        audioEngine.setVolume(vol / 100);
    });
    
    // Desbloquear audio en el primer interaction (Política de Autoplay de navegadores)
    const unlockAudio = () => {
        audioEngine.init();
        document.removeEventListener('pointerdown', unlockAudio);
        document.removeEventListener('keydown', unlockAudio);
    };
    document.addEventListener('pointerdown', unlockAudio);
    document.addEventListener('keydown', unlockAudio);
});

// Esperamos a que TODO (HTML, CSS, JS, imágenes) esté cargado
window.addEventListener('load', () => {
    const splash = document.getElementById('splash-screen');
    const app = document.getElementById('app-content');

    // 1. Ocultamos el splash con animación
    splash.classList.add('fade-out');
    
    // 2. Mostramos la app
    app.classList.remove('hidden');
    app.classList.add('ready');

    // 3. Eliminamos el splash del DOM tras la animación para liberar memoria
    setTimeout(() => splash.remove(), 400); 
});