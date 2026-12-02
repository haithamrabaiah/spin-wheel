// ينسخ ملفات التطبيق من ride-app إلى www داخل مشروع Capacitor (rider أو captain)
const fs = require('fs'), path = require('path');
const app = process.argv[2];
if (!['rider', 'captain'].includes(app)) { console.error('usage: node build-web.js rider|captain'); process.exit(1); }
const SRC = path.join(__dirname, '..', 'ride-app'), OUT = path.join(__dirname, app, 'www');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const d of ['js', 'vendor', 'icons']) fs.cpSync(path.join(SRC, d), path.join(OUT, d), { recursive: true });
fs.copyFileSync(path.join(SRC, 'app.css'), path.join(OUT, 'app.css'));
let html = fs.readFileSync(path.join(SRC, app + '.html'), 'utf8');
html = html.replace('<script src="js/main.js"></script>', '<script src="js/native.js"></script>\n<script src="js/main.js"></script>')
  .replace(/<link rel="manifest"[^>]*>\n?/, '');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.copyFileSync(path.join(__dirname, 'native.js'), path.join(OUT, 'js', 'native.js'));
console.log('web assets ready:', path.relative(process.cwd(), OUT));
