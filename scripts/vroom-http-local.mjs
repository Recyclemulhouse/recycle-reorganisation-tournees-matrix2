// Petit équivalent local de vroom-express, pour développer sans Docker.
// Usage : VROOM_BIN=/chemin/vroom OSRM_HOST=localhost OSRM_PORT=5000 node scripts/vroom-http-local.mjs
// Écoute sur le port 3002 (VROOM_PORT) et renvoie la réponse JSON de VROOM.
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const bin = process.env.VROOM_BIN ?? 'vroom';
const osrmHost = process.env.OSRM_HOST ?? 'localhost';
const osrmPort = process.env.OSRM_PORT ?? '5000';
const port = Number(process.env.VROOM_PORT ?? 3002);

createServer((req, res) => {
  if (req.method !== 'POST') { res.writeHead(405).end(); return; }
  let corps = '';
  req.on('data', (c) => { corps += c; });
  req.on('end', () => {
    const dossier = mkdtempSync(join(tmpdir(), 'vroom-'));
    const fichier = join(dossier, 'entree.json');
    writeFileSync(fichier, corps);
    let options = {};
    try { options = JSON.parse(corps).options ?? {}; } catch { /* VROOM signalera l'erreur */ }
    const args = ['-r', 'osrm', '-a', `car:${osrmHost}`, '-p', `car:${osrmPort}`, '-x', '5', '-i', fichier];
    if (options.g) args.push('-g'); // comme vroom-express : calcule géométrie et distances
    execFile(bin, args,
      { maxBuffer: 50 * 1024 * 1024 },
      (err, stdout, stderr) => {
        rmSync(dossier, { recursive: true, force: true });
        if (err && !stdout) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ code: 1, error: stderr || err.message }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(stdout);
      });
  });
}).listen(port, () => console.log(`VROOM local sur http://localhost:${port}`));
