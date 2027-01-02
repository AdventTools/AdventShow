import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import * as CFB from 'cfb';
import JSZip from 'jszip';
import { getDb, getHymnWithSections, initDB } from '../electron/db.ts';
import { importPresentationFiles, parsePresentationToHymn } from '../electron/import.ts';

const exemplu = (nume: string) => path.join(import.meta.dirname, '../pptx-example', nume);

let dir: string;
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adventshow-ppt-'));
  initDB();
});
after(() => {
  getDb().close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const scrie = (nume: string, continut: Buffer) => {
  const fisier = path.join(dir, nume);
  fs.writeFileSync(fisier, continut);
  return fisier;
};

/** Un .pptx cât citește importul: fiecare slide e o casetă cu rândurile date, plus subsolul. */
async function pptx(nume: string, slides: string[][], subsol = '') {
  const caseta = (randuri: string[]) => `<p:sp><p:txBody>${
    randuri.map(r => `<a:p><a:r><a:t>${r}</a:t></a:r></a:p>`).join('')
  }</p:txBody></p:sp>`;
  const zip = new JSZip();
  slides.forEach((randuri, i) => zip.file(`ppt/slides/slide${i + 1}.xml`,
    `<p:sld xmlns:p="p" xmlns:a="a"><p:cSld><p:spTree>${
      caseta(randuri)}${caseta([subsol])}</p:spTree></p:cSld></p:sld>`));
  return scrie(nume, await zip.generateAsync({ type: 'nodebuffer' }));
}

/** O înregistrare din formatul binar .ppt: 8 octeți de antet, apoi conținutul. */
function rec(tip: number, continut: Buffer, container = false) {
  const antet = Buffer.alloc(8);
  antet.writeUInt16LE(container ? 0x0f : 0, 0);
  antet.writeUInt16LE(tip, 2);
  antet.writeUInt32LE(continut.length, 4);
  return Buffer.concat([antet, continut]);
}

/** Un .ppt vechi (97–2003): primul slide e titlul (tip 0), restul au corp de text (tip 1). */
function ppt(nume: string, slides: string[], fel: 'lista' | 'containere') {
  const texte = slides.map((text, i) => {
    const tip = Buffer.alloc(4);
    tip.writeUInt32LE(i === 0 ? 0 : 1);
    return Buffer.concat([rec(3999, tip), rec(4000, Buffer.from(text, 'utf16le'))]);
  });
  const document = fel === 'lista'
    ? rec(4080, Buffer.concat(texte.flatMap(t => [rec(1011, Buffer.alloc(20)), t])), true)
    : Buffer.concat(texte.map(t => rec(1006, t, true)));
  const cfb = CFB.utils.cfb_new();
  CFB.utils.cfb_add(cfb, '/PowerPoint Document', document);
  return scrie(nume, CFB.write(cfb, { type: 'buffer' }) as Buffer);
}

test('prezentările reale: numărul, titlul și ordinea strofelor', async () => {
  const cazuri: [string, string, string, string][] = [
    ['405.pptx', '405', 'Este soare azi în viaţa mea', 'SRSRSRSR'],
    ['416.pptx', '416', 'Fructe, legume (canon)', 'S'],
    ['429.pptx', '429', 'Iubirea lui Hristos ne-a adunat', 'SRSRSRSRSR'],
    ['478.pptx', '478', 'Mai sus de-albastre zări', 'SSS'],
  ];
  for (const [fisier, numar, titlu, forma] of cazuri) {
    const imn = await parsePresentationToHymn(exemplu(fisier));
    assert.deepEqual(
      [imn.number, imn.title, imn.sections.map(s => (s.type === 'refren' ? 'R' : 'S')).join('')],
      [numar, titlu, forma],
      fisier,
    );
  }
});

test('textul iese fără numărul strofei, fără „R.” și fără subsolul slide-ului', async () => {
  const { sections } = await parsePresentationToHymn(exemplu('405.pptx'));
  assert.equal(sections[0].text,
    'Este soare azi în viaţa mea,\nSoare fără de apus,\nMinunată-i strălucirea sa\nDe când am pe Isus…');
  assert.equal(sections[1].text,
    'Este soare, numai soare,\nFericite clipe-acum trăiesc;\nCând Isus Hristos Şi-arată faţa Sa\nEste soare-n viaţa mea!');
});

test('subsolul se recunoaște după text, oriunde ar sta pe slide', async () => {
  for (const subsol of ['IMNURI CREȘTINE 2013', 'Imnuri Creştine', '405/920']) {
    const imn = await parsePresentationToHymn(await pptx('6.pptx', [['Imnul 6'], ['Vers']], subsol));
    assert.deepEqual(imn.sections, [{ type: 'strofa', text: 'Vers' }], subsol);
  }
});

test('toate felurile de a scrie refrenul și numărul strofei', async () => {
  for (const [strofa, refren] of [
    [['1. Vers'], ['R. Cor']],
    [['1.', 'Vers'], ['R', 'Cor']],
    [['Strofa 1', 'Vers'], ['Refren:', 'Cor']],
    [['Vers'], ['REFREN : Cor']],
    [['Vers'], ['r.', 'Cor']],
  ]) {
    const imn = await parsePresentationToHymn(await pptx('7.pptx', [['Imnul 7'], [...strofa, ...refren]]));
    assert.deepEqual(imn.sections, [{ type: 'strofa', text: 'Vers' }, { type: 'refren', text: 'Cor' }],
      [...strofa, ...refren].join(' | '));
  }
});

test('două versuri lipite cu spații se despart, iar slide-ul repetat intră o dată', async () => {
  const slide = ['Primul vers   Al doilea vers'];
  const imn = await parsePresentationToHymn(await pptx('8.pptx', [['Imnul 8'], slide, slide]));
  assert.deepEqual(imn.sections, [{ type: 'strofa', text: 'Primul vers\nAl doilea vers' }]);
});

test('slide-urile se citesc în ordinea numerelor: 2 înainte de 10', async () => {
  const strofe = Array.from({ length: 11 }, (_, i) => `Strofa cu numele ${String.fromCharCode(65 + i)}`);
  const imn = await parsePresentationToHymn(await pptx('9.pptx', [['Imnul 9'], ...strofe.map(s => [s])]));
  assert.deepEqual(imn.sections.map(s => s.text), strofe);
});

test('numărul și titlul lipsă se iau din numele fișierului', async () => {
  const imn = await parsePresentationToHymn(await pptx('12 Titlu.pptx', [[''], ['Vers']]));
  assert.deepEqual([imn.number, imn.title], ['12', '12 Titlu']);
});

for (const fel of ['lista', 'containere'] as const) {
  test(`.ppt vechi, cu textul în ${fel}`, async () => {
    const imn = await parsePresentationToHymn(ppt(`${fel}.ppt`, [
      '15. Slavă Ție',
      '1. Întâiul vers\rAl doilea vers\rR. Refrenul țării',
      '2. Altă strofă',
    ], fel));
    assert.deepEqual([imn.number, imn.title], ['15', 'Slavă Ție']);
    assert.deepEqual(imn.sections, [
      { type: 'strofa', text: 'Întâiul vers\nAl doilea vers' },
      { type: 'refren', text: 'Refrenul țării' },
      { type: 'strofa', text: 'Altă strofă' },
    ]);
  });
}

test('un fișier stricat nu le oprește pe celelalte', async t => {
  t.mock.method(console, 'error', () => {}); // eroarea e așteptată; importul o scrie și în jurnal
  const rezultat = await importPresentationFiles([
    scrie('stricat.pptx', Buffer.from('nu e un zip')),
    exemplu('478.pptx'),
    'note.txt',
  ]);
  assert.deepEqual([rezultat.success, rezultat.failed, rezultat.ids.length], [1, 1, 1]);
  assert.match(rezultat.errors[0], /^stricat\.pptx: /);
  const imn = getHymnWithSections(rezultat.ids[0]);
  assert.equal(imn.sections.length, 3);
});

test('fără niciun PowerPoint, importul spune asta', async () => {
  const rezultat = await importPresentationFiles(['note.txt']);
  assert.equal(rezultat.success, 0);
  assert.equal(rezultat.errors.length, 1);
});
