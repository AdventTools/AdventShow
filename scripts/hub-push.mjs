#!/usr/bin/env node
/**
 * hub-push — uploads build artifacts to the hangar.it4all.ro update hub.
 * Zero dependencies, Node 18+.
 *
 *   HUB_TOKEN=hub_xxx node hub-push.mjs --project reelblox --version 0.6.0 dist/*.exe dist/*.dmg
 *
 * Uploads are chunked and resumable: rerun the same command after a failure and it
 * picks up where it stopped. Everything lands as "staging" until you promote it in
 * the admin UI (or pass --state beta with a token that may promote).
 *
 * Keep a reviewed copy of this file in the repo of the app and run that one; do not download
 * it at release time (docs/RELEASE-AGENT.md).
 *
 * Exit codes: 0 = everything uploaded; 1 = an error, a rerun may get past it; 2 = wrong usage;
 * 120 = refused, and the same command would be refused again.
 */

import { createReadStream, statSync, openSync, readSync, closeSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename } from 'node:path';

const DEFAULT_URL = 'https://hangar.it4all.ro/hub/upload.php';

const argv = process.argv.slice(2);
const opts = { url: DEFAULT_URL, token: process.env.HUB_TOKEN || '' };
const files = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const [, k, v] = /^--([^=]*)(?:=(.*))?$/s.exec(a);
    opts[k] = v !== undefined ? v : (argv[i + 1]?.startsWith('--') ? '1' : argv[++i] ?? '1');
  } else files.push(a);
}

if (!opts.project || !opts.version || files.length === 0) {
  console.error(`hub-push --project <slug> --version <x.y.z> [--state staging|beta|stable|forced]
                 [--notes "..."] [--url ${DEFAULT_URL}] <file...>
token: env HUB_TOKEN`);
  process.exit(2);
}
opts.token = opts.token.trim();
if (!opts.token) {
  console.error('lipseste HUB_TOKEN');
  process.exit(2);
}
// Checked here: fetch would refuse it too, but with the token written in the error.
if (/[^A-Za-z0-9._~+/=-]/.test(opts.token)) {
  console.error('HUB_TOKEN contine caractere nepermise');
  process.exit(2);
}

const api = async (query, { method = 'POST', body, raw } = {}) => {
  const res = await fetch(`${opts.url}?${query}`, {
    method,
    headers: {
      Authorization: `Bearer ${opts.token}`,
      ...(raw ? { 'Content-Type': 'application/octet-stream' } : body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = null; }
  if (json === null || typeof json !== 'object') json = { ok: false, error: text.slice(0, 200) };
  return { status: res.status, json };
};

const EXIT_REFUSED = 120;
const failed = (code = 1) => { if (process.exitCode !== EXIT_REFUSED) process.exitCode = code; };

// The answer of the server is text to show, never something the terminal should act on.
const reason = (r) => String(r.json.error || `HTTP ${r.status}`).replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');

/**
 * Prints why the hub said no and sets the exit code. During a session, "not found" and
 * "conflict" only mean that the session is gone, and a rerun opens another one.
 */
const refused = (prefix, r, session = false) => {
  const status = r.json.status;
  console.log(`${prefix}: ${reason(r)}`);
  if (!session && status === 409) {
    console.log('  De facut: numar nou de versiune, build din nou, apoi urcarea sub numarul nou.');
  }
  if (status === 401 || status === 403 || (!session && [400, 404, 405, 409].includes(status))) {
    console.log(`  Refuz definitiv: aceeasi comanda, rulata din nou, e refuzata la fel (cod de iesire ${EXIT_REFUSED}).`);
    failed(EXIT_REFUSED);
  } else {
    failed();
  }
};

/** A number from the server, or an error: positions and sizes are never taken on trust. */
const number = (name, value, min, max) => {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`raspuns neasteptat de la server, ${name} nu e un numar intre ${min} si ${max}`);
  }
  return value;
};

const sha512b64 = (path) => new Promise((resolve, reject) => {
  const h = createHash('sha512');
  createReadStream(path).on('data', (d) => h.update(d)).on('error', reject)
    .on('end', () => resolve(h.digest('base64')));
});

const human = (n) => n > 1 << 20 ? `${(n / (1 << 20)).toFixed(1)} MB` : `${(n / 1024).toFixed(0)} KB`;

const info = await api('action=info', { method: 'GET' });
let chunkSize = 0;
if (info.status !== 200) {
  refused('EROARE', info);
} else {
  try {
    chunkSize = Math.min(1000000, number('chunk_size', info.json.chunk_size ?? 786432, 65536, Number.MAX_SAFE_INTEGER));
  } catch (e) {
    console.log(`EROARE: ${e.message}`);
    failed();
  }
}

// Without a chunk size nothing is sent. No process.exit() here: on Windows it can crash while
// fetch still closes its connection, and the exit code would be lost.
for (const path of chunkSize ? files : []) {
  let st;
  try { st = statSync(path); } catch { console.error(`  ! lipseste ${path}`); failed(); continue; }
  if (!st.isFile()) { console.error(`  - sar peste ${path}: nu e fisier`); continue; }

  const filename = basename(path);
  process.stdout.write(`${filename.padEnd(42)} ${human(st.size).padStart(9)}  `);

  const sha = await sha512b64(path);
  const init = await api('action=init', {
    body: {
      project: opts.project, version: opts.version, filename, size: st.size, sha512: sha,
      platform: opts.platform, arch: opts.arch, kind: opts.kind, release_notes: opts.notes,
      primary: opts.primary === '1' || opts.primary === 'true',
    },
  });
  if (init.status !== 200 || !init.json.ok) {
    refused('EROARE', init);
    continue;
  }

  const id = String(init.json.id ?? '');
  let offset;
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('raspuns neasteptat de la server, lipseste sesiunea');
    offset = number('received', init.json.received ?? 0, 0, st.size);
  } catch (e) {
    console.log(`EROARE: ${e.message}`);
    failed();
    continue;
  }
  if (offset) process.stdout.write(`(reiau de la ${human(offset)}) `);

  const fd = openSync(path, 'r');
  let lastPct = -1;
  let stuck = 0;
  let refusal = null;
  try {
    while (offset < st.size) {
      const want = Math.min(chunkSize, st.size - offset);
      const buf = Buffer.allocUnsafe(want);
      // readSync may return short; sending the untouched tail would upload garbage.
      let got = 0;
      while (got < want) {
        const n = readSync(fd, buf, got, want - got, offset + got);
        if (n === 0) throw new Error('fisierul s-a scurtat in timpul upload-ului');
        got += n;
      }

      const r = await api(`action=chunk&id=${id}&offset=${offset}`, { method: 'PUT', raw: buf });

      if (r.status === 413) {                       // proxy or nginx refused this size
        if (chunkSize <= 65536) throw new Error('serverul refuza chiar si un chunk de 64 KB');
        chunkSize = Math.max(65536, Math.floor(chunkSize / 2));
        continue;
      }
      if (r.status === 409) {
        // The server reports where it really is; without a figure we cannot resync.
        if (r.json.received === undefined || ++stuck > 5) { refusal = r; break; }
        offset = number('received', r.json.received, 0, st.size);
        continue;
      }
      stuck = 0;
      if (r.status !== 200 || !r.json.ok) { refusal = r; break; }

      offset = number('received', r.json.received, offset + 1, st.size);
      const pct = Math.floor(offset / st.size * 100);
      if (pct !== lastPct && pct % 10 === 0) { process.stdout.write('.'); lastPct = pct; }
    }
  } catch (e) {
    console.log(` EROARE: ${e.message}`);
    failed();
    closeSync(fd);
    continue;
  }
  closeSync(fd);
  if (refusal) {
    refused(' EROARE', refusal, true);
    continue;
  }

  const fin = await api(`action=finish&id=${id}`);
  if (fin.status !== 200 || !fin.json.ok) {
    refused(' EROARE', fin, true);
    continue;
  }
  console.log(` ok ${fin.json.platform}/${fin.json.arch}`);
}

if (opts.state && opts.state !== 'staging') {
  if (process.exitCode) {
    console.error('nu promovez: nu au ajuns toate fisierele');
  } else {
    const r = await api('action=promote', { body: { project: opts.project, version: opts.version, state: opts.state } });
    if (r.status === 200 && r.json.ok) console.log(`promovat la ${opts.state}`);
    else refused('promovare esuata', r);
  }
}
