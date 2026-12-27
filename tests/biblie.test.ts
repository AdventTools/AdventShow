import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { getBibleBooks, getDb, initBibleTables, initDB, searchBible, seedBibleFromJson } from '../electron/db.ts';
import { matchBibleBook, parseBibleReference } from '../src/bibleReference.ts';
import type { BibleBook } from '../src/vite-env';

interface Rezultat { book_name: string; chapter: number; verse: number; text: string }

let ro: BibleBook[];
let en: BibleBook[];

// Biblia adevărată, pusă în bază cu același cod ca la prima pornire a aplicației.
before(() => {
  initDB();
  initBibleTables();
  seedBibleFromJson();
  ro = getBibleBooks();
  en = getBibleBooks('web');
});
after(() => getDb().close());

const cauta = (...args: Parameters<typeof searchBible>) => searchBible(...args) as Rezultat[];
const loc = (r?: Rezultat) => r && `${r.book_name} ${r.chapter}:${r.verse}`;

test('ambele traduceri au 66 de cărți', () => {
  assert.equal(ro.length, 66);
  assert.equal(en.length, 66);
});

test('trimiterile scrise pe scurt duc la cartea, capitolul și versetul bun', () => {
  const cazuri: [string, string, number?, number?, number?][] = [
    // exemplele din README
    ['gen 1', 'Geneza', 1],
    ['ps 23', 'Psalmii', 23],
    ['ioa 3 16', 'Ioan', 3, 16],
    ['1cor 13 4-7', '1 Corinteni', 13, 4, 7],
    ['deu 6 4', 'Deuteronomul', 6, 4],
    // alte feluri de a scrie
    ['  Ioan   3:16 ', 'Ioan', 3, 16],
    ['ioan 3 : 16', 'Ioan', 3, 16],
    ['gen 1:3-5', 'Geneza', 1, 3, 5],
    ['gen 1:3–5', 'Geneza', 1, 3, 5],
    ['Geneza 1-2', 'Geneza', 1, 2],
    ['1 ioan 4 8', '1 Ioan', 4, 8],
    ['1 imp 18', '1 Împărați', 18],
    ['2IMPARATI 2', '2 Împărați', 2],
    ['tefania 3 17', 'Țefania', 3, 17],
    ['ţefania 3 17', 'Țefania', 3, 17],
    ['cantarea cantarilor 8 6', 'Cântarea Cântărilor', 8, 6],
    ['faptele apostolilor 2', 'Faptele Apostolilor', 2],
    ['rut', 'Rut'],
    ['1 petru', '1 Petru'],
  ];
  for (const [scris, carte, chapter, verse, endVerse] of cazuri) {
    const ref = parseBibleReference(scris);
    assert.ok(ref, scris);
    assert.deepEqual(
      [matchBibleBook(ref.bookQuery, ro)?.name, ref.chapter, ref.verse, ref.endVerse],
      [carte, chapter, verse, endVerse],
      scris,
    );
  }
});

test('fiecare carte se găsește după numele întreg și după prescurtare', () => {
  for (const carti of [ro, en]) {
    for (const carte of carti) {
      assert.equal(matchBibleBook(carte.name, carti)?.name, carte.name);
      assert.equal(matchBibleBook(carte.abbreviation, carti)?.name, carte.name, carte.abbreviation);
    }
  }
});

test('ce nu e o trimitere nu nimerește nicio carte', () => {
  assert.equal(parseBibleReference('   '), null);
  assert.equal(matchBibleBook('', ro), null);
  assert.equal(matchBibleBook('xyz', ro), null);
});

test('căutarea după cuvinte nu ține cont de diacritice, punctuație și ordine', () => {
  for (const scris of ['fiindca atat de mult a iubit Dumnezeu lumea ca a dat', 'lumea iubit fiindca mult dat atat']) {
    assert.ok(cauta(scris).some(r => loc(r) === 'Ioan 3:16'), scris);
  }
  assert.equal(loc(cauta('for god so loved the world', undefined, undefined, 'web')[0]), 'John 3:16');
});

test('fraza exactă apare înaintea cuvintelor împrăștiate', () => {
  const rezultate = cauta('Domnul este Pastorul meu');
  assert.equal(loc(rezultate[0]), 'Psalmii 23:1');
});

test('cuvintele se potrivesc de la început, nu din mijloc', () => {
  const ioan = ro.find(b => b.name === 'Ioan')!;
  const rezultate = cauta('ubit', ioan.id);
  assert.deepEqual(rezultate, []);
  assert.ok(cauta('iubit', ioan.id).length > 0);
});

test('căutarea se poate restrânge la o carte și un capitol', () => {
  const ioan = ro.find(b => b.name === 'Ioan')!;
  const rezultate = cauta('dumnezeu', ioan.id, 3);
  assert.ok(rezultate.length > 0);
  assert.ok(rezultate.every(r => r.book_name === 'Ioan' && r.chapter === 3));
});

test('semnele fără litere nu întorc toată Biblia', () => {
  assert.deepEqual(cauta(' %_., '), []);
});
