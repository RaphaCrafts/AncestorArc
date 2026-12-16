import test from 'node:test';
import assert from 'node:assert/strict';
import './model.js';
import './formats.js';
const { Arc: A, ArcFiles: files } = globalThis;

test('a new tree is blank and all new people are private', () => {
  const t = A.empty();
  assert.deepEqual(t.people, []);
  assert.equal(A.person(t, 'Name').private, true);
});

test('starter migration preserves identifiers and labels without inventing family links', () => {
  const t = A.migrate([{id:'p1', name:'First', year:'1889', relation:'parent', private:false}]);
  assert.equal(t.people[0].id, 'p1');
  assert.equal(t.people[0].private, false);
  assert.equal(t.events[0].date,'1889');
  assert.match(t.notes[0].text,/parent/);
  assert.equal(t.families.length,0);
});

function group() {
  const t = A.empty();
  A.person(t, 'First','P1').private = false;
  t.positions.P1 = {x:-30,y:20};
  A.person(t, 'Second','P2');
  const f = A.connect(t,'P1','P2','partner');
  A.person(t, 'Third','P3').private = false;
  A.connect(t,'P1','P3','child',f.id);
  return t;
}
test('a second parent can join an existing child group without moving anyone', () => {
  const t = group();
  const before = structuredClone(t.positions);
  A.person(t,'Fourth','P4');
  const f = A.connect(t,'P1','P4','parent');
  A.person(t,'Fifth','P5');
  A.connect(t,'P1','P5','parent',f.id);
  assert.deepEqual(f.partners,['P4','P5']);
  for (const k in before) assert.deepEqual(t.positions[k],before[k]);
  assert.notDeepEqual(t.positions.P4,t.positions.P5);
});
test('rejects cycles, duplicates and malformed backup data', () => {
  const t = group();
  assert.throws(() => A.connect(structuredClone(t),'P3','P1','child'),/ancestor/);
  assert.throws(() => A.connect(structuredClone(t),'P2','P1','partner'),/already/);
  t.positions.P2.y = null;
  assert.throws(() => files.review(JSON.stringify(t),'bad.json'));
  assert.throws(() => files.review('0 HEAD\n1 GEDC\n2 VERS 5.5.1\n0 @I@ INDI\n0 @I@ INDI','bad.ged'),/Duplicate/);
});

test('zoom and moving pinch preserve the world point under the gesture', () => {
  const v = {x:83,y:-720,zoom:1.25};
  const a = {x:-101,y:112}, b = {x:120,y:7};
  for (const next of [a,b]) {
    for (const ratio of [.7,1.1,20]) {
      const after = A.zoomAt(v,ratio,a,next);
      for (const axis of ['x','y']) {
        assert.ok(Math.abs(v[axis]+a[axis]/v.zoom-after[axis]-next[axis]/after.zoom)<1e-8);
      }
    }
  }
});

test('fit encloses all nodes without changing positions', () => {
  const t = group();
  t.positions.P2.x = -8000;
  const v = A.fit(t,800,600);
  for (const p of Object.values(t.positions)) {
    assert.ok((Math.abs(p.x-v.x)+120)*v.zoom <= 400);
    assert.ok((Math.abs(p.y-v.y)+60)*v.zoom <= 300);
  }
  assert.equal(t.positions.P2.x,-8000);
});

test('private people, their evidence and mixed family records stay out of default GEDCOM', () => {
  const t = group();
  A.event(t,'P2','Birth','1980','Private birthplace');
  t.notes.push({id:A.id(),owner:t.families[0].id,text:'Family note'});
  const text = files.gedcom(t);
  assert.match(text,/First/);
  assert.doesNotMatch(text,/Second|P2|Family note|Private birthplace|FAM/);
  assert.match(files.gedcom(t,true),/Second/);
});

test('JSON backup preserves layout, private data, evidence, archive and view', () => {
  const t = group();
  t.view = {x:32,y:-74,zoom:.6};
  t.archive = {name:'tree.ged',text:'0 HEAD'};
  t.media.push({id:A.id(),owner:'P1',text:'photo.jpg'});
  A.event(t,'P1','Birth','1881','London','Conflicting');
  assert.deepEqual(files.review(JSON.stringify(t),'test.json').tree,t);
});

test('GEDCOM round-trip retains partners, text, aliases, dates and shared places', () => {
  const t = group();
  t.people[0].aliases = ['Alias'];
  const note = 'Text @ test\n' + 'x'.repeat(500);
  t.notes.push({id:A.id(),owner:'P1',text:note});
  A.event(t,'P1','Birth','1881','London','Conflicting');
  A.event(t,'P2','Birth','1882','London','Known');
  const copy = files.review(files.gedcom(t,true),'copy.ged').tree;
  assert.deepEqual(copy.families[0].partners,['P1','P2']);
  assert.deepEqual(copy.families[0].children,['P3']);
  assert.equal(copy.events[0].status,'Conflicting');
  assert.equal(copy.places.length,1);
  assert.equal(copy.notes[0].text,note);
  assert.deepEqual(copy.people[0].aliases,['Alias']);
  assert.ok(copy.people.every(p => p.private));
});

test('GEDCOM 7 review exposes unsupported tags and matching names, resolves source and family references', () => {
  const {tree, warnings} = files.review(`0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Test /One/
1 SOUR @S1@
2 PAGE 10
1 _CUSTOM missing
0 @I2@ INDI
1 NAME Test One
0 @F1@ FAM
1 WIFE @I1@
1 CHIL @I2@
0 @S1@ SOUR
1 TITL Archive
0 TRLR`, 'test.ged');
  assert.equal(files.duplicates(tree).length,2);
  assert.match(warnings.join(' '),/_CUSTOM/);
  assert.equal(tree.sources[0].text,'Archive — 10');
  assert.match(files.gedcom(tree,true),/1 WIFE @I1@/);
  assert.ok(tree.positions.I2.y > tree.positions.I1.y);
});

test('initial layout keeps a partner with unknown parents beside a descendant', () => {
  const t = group();
  A.person(t,'Fourth','P4');
  const f = A.connect(t,'P3','P4','partner');
  A.person(t,'Fifth','P5');
  A.connect(t,'P3','P5','child',f.id);
  A.layout(t);
  assert.equal(t.positions.P3.y,t.positions.P4.y);
  assert.ok(t.positions.P5.y > t.positions.P4.y);
});

test('dangling family links and malformed private flags cannot enter the workspace', () => {
  const t = group();
  t.families[0].children.push('MISSING');
  assert.throws(() => A.validate(t),/missing/);
  t.families[0].children.pop();
  delete t.people[0].private;
  assert.throws(() => A.validate(t));
});

test('biographies survive JSON and older trees still open without a biography', () => {
  const t = group();
  t.people[0].biography = 'À Nantes.\n\nDeuxième paragraphe.';
  delete t.people[1].biography;
  assert.deepEqual(files.review(JSON.stringify(t), 'tree.json').tree, t);
  t.people[2].biography = { text: 'invalid' };
  assert.throws(() => files.review(JSON.stringify(t), 'tree.json'), /biography/);
});

test('GEDCOM preserves paragraphs, accents and long biographies separately from research notes', () => {
  const t = group();
  const biography = 'Élise à Rouen.\n\n' + 'Été @ Dieppe. '.repeat(45) + '\n<Fin>';
  t.people[0].biography = biography;
  t.notes.push({ id: A.id(), owner: 'P1', text: 'Biography — verify date' });
  const ged = files.gedcom(t);
  assert.match(ged, /1 NOTE Élise/);
  const copy = files.review(ged, 'tree.ged').tree;
  assert.equal(copy.people[0].biography, biography);
  assert.deepEqual(copy.notes.map(note => note.text), ['Biography — verify date']);
  assert.equal(copy.people[1].biography, '');
});

test('GEDCOM filters biographies by person privacy and independent export preference', () => {
  const t = group();
  t.people[0].biography = 'Public story';
  t.people[1].biography = 'Private story';
  assert.match(files.gedcom(t), /Public story/);
  assert.doesNotMatch(files.gedcom(t), /Private story/);
  assert.match(files.gedcom(t, true), /Private story/);
  assert.doesNotMatch(files.gedcom(t, true, false), /story|_BIO/);
});
