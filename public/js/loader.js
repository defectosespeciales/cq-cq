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