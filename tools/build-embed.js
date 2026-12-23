// Прави assets/embed.js: копие на ресурсите, за да се отваря index.html и с двоен клик (file://).
// Сайтът онлайн не го ползва. Пускане: node tools/build-embed.js
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'assets');
const files = fs.readdirSync(dir).filter(f => f !== 'embed.js').filter((f, i, l) => !(/_m\.webp$/.test(f) && l.includes(f.replace('_m.', '.')))); // без намалените копия за телефон
const out = 'window.ZEMBED={' + files.map(f => JSON.stringify(f) + ':"' + fs.readFileSync(path.join(dir, f)).toString('base64') + '"').join(',\n') + '};\n';
fs.writeFileSync(path.join(dir, 'embed.js'), out); console.log(files.length + ' файла, ' + (out.length / 1048576).toFixed(1) + ' MB');
