/* Carga inicial LOCAL de lomeli-api:
   1. Crea backend/.dev.vars con el usuario y contraseña del panel (si no existe).
   2. Aplica las migraciones de D1 (local).
   3. Sube las fotos del catálogo (assets/catalogo/*.jpg) a R2 (local) como fotos/catalogo/...
   4. Carga los 24 autos de data.js en D1 (no pisa cambios hechos en el panel; con --reset sí).
   5. Crea o actualiza el usuario principal (administrador, activo).
   Uso: npm run seed   ·   npm run seed:reset (borra el inventario y lo vuelve a cargar de data.js)
   En línea (Cloudflare): npm run seed:remote — usa backend/.prod.vars (se crea con contraseña fuerte) */
import {readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync} from 'node:fs';
import {randomBytes, pbkdf2Sync} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const here = path.dirname(fileURLToPath(import.meta.url)), backend = path.resolve(here, '..'), root = path.resolve(backend, '..');
const reset = process.argv.includes('--reset');
const remote = process.argv.includes('--remote'), where = remote ? '--remote' : '--local';
const wrangler = (...args) => execFileSync(path.join(backend, 'node_modules/.bin/wrangler'), args, {cwd: backend, stdio: ['ignore', 'pipe', 'inherit'], env: {...process.env, WRANGLER_SEND_METRICS: 'false'}}).toString();
const q = v => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;

/* 1. Credenciales de desarrollo */
const varsFile = path.join(backend, remote ? '.prod.vars' : '.dev.vars');
if (!existsSync(varsFile)) {
  const pass = randomBytes(remote ? 15 : 9).toString('base64url');
  writeFileSync(varsFile, `# ${remote ? 'Producción (Cloudflare)' : 'Solo para desarrollo local'}. No se sube a git.\nADMIN_USER=lomeli\nADMIN_PASSWORD=${pass}\n`);
  console.log(`Se creó backend/${path.basename(varsFile)}`+' con el usuario y la contraseña del panel.');
}
const vars = Object.fromEntries(readFileSync(varsFile, 'utf8').split('\n').filter(l => /^\w+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
if (!vars.ADMIN_USER || !vars.ADMIN_PASSWORD) throw new Error('Faltan ADMIN_USER o ADMIN_PASSWORD en backend/' + path.basename(varsFile));

/* 2. Migraciones */
console.log(`Aplicando migraciones de D1 (${where})…`);
wrangler('d1', 'migrations', 'apply', 'lomeli', where);

/* 3. Fotos del catálogo a R2 */
const photoDir = path.join(root, 'assets/catalogo');
const files = readdirSync(photoDir).filter(f => /\.(jpe?g|png|webp)$/i.test(f));
console.log(`Subiendo ${files.length} fotos a R2 (${where})…`);
for (const f of files) {
  const type = f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  wrangler('r2', 'object', 'put', `lomeli-fotos/catalogo/${f}`, '--file', path.join(photoDir, f), '--content-type', type, where);
}

/* 4. Inventario de data.js */
const ctx = {window: {}}; vm.createContext(ctx);
vm.runInContext(readFileSync(path.join(root, 'data.js'), 'utf8'), ctx);
const vehicles = ctx.window.LOMELI_DATA.vehicles.map(c => ({...c, photos: (c.photos || []).map(p => p.replace(/^assets\/catalogo\//, 'fotos/catalogo/'))}));
const pass = vars.ADMIN_PASSWORD, salt = randomBytes(16), iter = 100000;
const hash = `pbkdf2$${iter}$${salt.toString('base64')}$${pbkdf2Sync(pass, salt, iter, 32, 'sha256').toString('base64')}`;
const sql = [
  ...(reset ? ['DELETE FROM vehicles;'] : []),
  ...vehicles.map((c, i) => `INSERT OR IGNORE INTO vehicles (id, state, sort, data) VALUES (${q(c.id)}, ${q(c.state)}, ${c.order ?? i}, ${q(JSON.stringify(c))});`),
  /* 5. Usuario principal del panel: siempre administrador y activo */
  `INSERT INTO users (username, pass_hash, name, role, status) VALUES (${q(vars.ADMIN_USER.toLowerCase())}, ${q(hash)}, 'Lomelí', 'admin', 'activo') ON CONFLICT(username) DO UPDATE SET pass_hash = excluded.pass_hash, role = 'admin', status = 'activo', name = CASE WHEN users.name = '' THEN excluded.name ELSE users.name END;`
].join('\n');
mkdirSync(path.join(backend, '.wrangler'), {recursive: true});
const sqlFile = path.join(backend, '.wrangler/seed.sql');
writeFileSync(sqlFile, sql);
console.log(`Cargando ${vehicles.length} autos${reset ? ' (reiniciando inventario)' : ''} y el usuario del panel…`);
wrangler('d1', 'execute', 'lomeli', where, ...(remote ? ['-y'] : []), '--file', sqlFile);
console.log(remote ? 'Listo en línea. Publica con: npx wrangler deploy' : 'Listo. Arranca con: npm run dev  →  http://127.0.0.1:8788');
