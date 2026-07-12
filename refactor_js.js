const fs = require('fs');
const path = require('path');

const gameJsPath = path.join(__dirname, 'game.js');
const jsDir = path.join(__dirname, 'js');

if (!fs.existsSync(jsDir)) {
    fs.mkdirSync(jsDir);
}

let content = fs.readFileSync(gameJsPath, 'utf-8');
const lines = content.split('\n');

const audioSystemStart = lines.findIndex(l => l.includes('class AudioSystem {'));
const audioSystemEnd = lines.findIndex((l, i) => i > audioSystemStart && l.startsWith('const audioSystem = new AudioSystem();'));

if (audioSystemStart !== -1 && audioSystemEnd !== -1) {
    const audioLines = lines.slice(audioSystemStart - 4, audioSystemEnd + 1);
    
    let audioJsContent = `import * as THREE from 'three';\n\n` + audioLines.join('\n') + `\n\nexport { audioSystem };\n`;
    fs.writeFileSync(path.join(jsDir, 'audio.js'), audioJsContent);
    
    lines.splice(audioSystemStart - 4, audioLines.length, `import { audioSystem } from './js/audio.js';`);
}

fs.writeFileSync(gameJsPath, lines.join('\n'));
console.log('game.js refactored partially.');
