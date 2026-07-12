const fs = require('fs');
const path = require('path');

const cssPath = path.join(__dirname, 'style.css');
const cssDir = path.join(__dirname, 'css');

if (!fs.existsSync(cssDir)) {
    fs.mkdirSync(cssDir);
}

const content = fs.readFileSync(cssPath, 'utf-8');
const lines = content.split('\n');

// Helper to get lines
function getLines(start, end) {
    return lines.slice(start - 1, end).join('\n') + '\n\n';
}

let baseCss = getLines(1, 30) + getLines(116, 162) + getLines(567, 613) + getLines(904, 1158) + getLines(1256, 1405);
let layoutCss = getLines(32, 114) + getLines(192, 284) + getLines(529, 566) + getLines(1406, 1494) + getLines(1613, 1678);
let componentsCss = getLines(164, 191) + getLines(285, 339) + getLines(341, 527) + getLines(660, 870) + getLines(1160, 1254) + getLines(1495, 1611);
let animationsCss = getLines(614, 659) + getLines(872, 903);

fs.writeFileSync(path.join(cssDir, 'base.css'), baseCss);
fs.writeFileSync(path.join(cssDir, 'layout.css'), layoutCss);
fs.writeFileSync(path.join(cssDir, 'components.css'), componentsCss);
fs.writeFileSync(path.join(cssDir, 'animations.css'), animationsCss);

console.log('CSS split successfully.');
