const MorseDict = {
    'A': '.-', 'B': '-...', 'C': '-.-.', 'D': '-..', 'E': '.', 'F': '..-.',
    'G': '--.', 'H': '....', 'I': '..', 'J': '.---', 'K': '-.-', 'L': '.-..',
    'M': '--', 'N': '-.', 'O': '---', 'P': '.--.', 'Q': '--.-', 'R': '.-.',
    'S': '...', 'T': '-', 'U': '..-', 'V': '...-', 'W': '.--', 'X': '-..-',
    'Y': '-.--', 'Z': '--..', '0': '-----', '1': '.----', '2': '..---',
    '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...',
    '8': '---..', '9': '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..',
    '/': '-..-.', '@': '.--.-.'
};

// Invertir diccionario para decodificación
const ReverseMorseDict = Object.entries(MorseDict).reduce((acc, [key, val]) => {
    acc[val] = key; return acc;
}, {});

class MorseTiming {
    constructor(wpm = 20) {
        this.setWPM(wpm);
    }

    // Fórmula estándar PARIS: 1 palabra = 50 unidades.
    // 1 minuto = 60,000 ms. 
    // 1 unidad (dit) = 60000 / (WPM * 50) = 1200 / WPM
    setWPM(wpm) {
        this.wpm = wpm;
        this.unit = 1200 / wpm; // Duración de 1 punto en ms
        this.dot = this.unit;
        this.dash = this.unit * 3;
        this.intraSpace = this.unit;      // Espacio entre puntos/rayas
        this.charSpace = this.unit * 3;   // Espacio entre letras
        this.wordSpace = this.unit * 7;   // Espacio entre palabras
    }
}