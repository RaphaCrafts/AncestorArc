(() => {
  'use strict';
  const A = globalThis.Arc, files = globalThis.ArcFiles;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
  const option = (value, title, selected) => `<option value="${esc(value)}" ${selected ? 'selected' : ''}>${esc(title)}</option>`;
  const lookup = key => tree.people.find(p => p.id === key);
  const prefix = 'ancestorarc-tree:';
  const active = 'ancestorarc-active';
  let tree = A.empty(), key = prefix + A.id(), selected = null;
  let undo = [], redo = [], saveTimer, messageTimer, dirty = false;
  let storage;
  const canvas = createCanvas({
    current: () => tree, select, saveView: () => {
      if (!tree.people.length) return;
      dirty = true;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, 180);
    },
    commitMove: (person, point) => change(t => { t.positions[person] = point; })
  });

  function tell(message) {
    $('notice').textContent = message;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => { $('notice').textContent = ''; }, 4500);
  }
  function status(message, failed = false) {
    $('status').textContent = message;
    $('status').classList.toggle('failed', failed);
  }
  function save() {
    clearTimeout(saveTimer);
    try {
      storage.setItem(key, JSON.stringify(tree));
      storage.setItem(active, key);
      dirty = false;
      status('Saved locally');
      return true;
    } catch {
      dirty = true;
      status('Unsaved');
      tell('Local save failed. Export a JSON backup before leaving.');
      return false;
    }
  }
  function load() {
    try {
      storage = localStorage;
      const previous = storage.getItem(active);
      if (previous?.startsWith(prefix)) {
        tree = A.validate(JSON.parse(storage.getItem(previous)));
        key = previous;
        status('Saved locally');
      } else if (storage.getItem('ancestorarc-people')) {
        tree = A.migrate(JSON.parse(storage.getItem('ancestorarc-people')));
        canvas.fit();
        save();
      }
    } catch {
      status('Local tree unavailable', true);
      tell('Could not read local data. Existing records were left untouched.');
    }
    render();
  }
  function switchTree(next, destination = prefix + A.id(), arrange = false) {
    if (dirty && !save()) throw new Error('Export your unsaved tree before switching. Local storage is unavailable or full.');
    tree = next;
    key = destination;
    selected = null;
    undo = [];
    redo = [];
    render();
    if (arrange) canvas.fit();
    save();
  }
  window.addEventListener('pagehide', () => { if (dirty) save(); });
  window.addEventListener('beforeunload', e => {
    if (dirty && !save()) { e.preventDefault(); e.returnValue = true; }
  });

  function change(edit, next = selected) {
    const draft = structuredClone(tree);
    edit(draft);
    A.validate(draft);
    undo.push(tree);
    if (undo.length > 30) undo.shift();
    redo = [];
    tree = draft;
    selected = next;
    save();
    render();
  }
  function restore(from, to) {
    if (!from.length) return;
    to.push(tree);
    const view = tree.view;
    tree = from.pop();
    tree.view = view;
    if (!lookup(selected)) selected = null;
    save();
    render();
  }
  $('undoEdit').onclick = () => restore(undo, redo);
  $('redoEdit').onclick = () => restore(redo, undo);

  const dialog = $('dialog');
  function modal(title, html, action, submit) {
    $('heading').textContent = title;
    $('content').innerHTML = html;
    $('error').textContent = '';
    $('submit').textContent = action || '';
    $('submit').parentElement.hidden = !action;
    $('form').onsubmit = e => {
      e.preventDefault();
      if (!submit) return;
      try {
        if (submit(new FormData($('form'))) !== false) dialog.close();
      } catch (err) { $('error').textContent = err.message; }
    };
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $('content').querySelector('[autofocus],input:not([type=hidden]),select,button')?.focus();
  }
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => dialog.close());
  dialog.addEventListener('close', () => {
    $('content').replaceChildren();
    $('form').onsubmit = null;
  });
  $('theme').onclick = () => {
    const root = document.documentElement;
    const original = { theme: root.dataset.theme, style: root.dataset.style };
    const choices = [['light','Light'], ['dark','Dark'], ['system','Use system setting']];
    const styles = [
      ['jade', 'Jade', 'Bahnschrift', 'Cambria'],
      ['cobalt', 'Cobalt', 'Bahnschrift', 'Cambria'],
      ['violet', 'Violet', 'Calibri', 'Sitka Text']
    ];
    const modes = choices.map(([value, label]) =>
      `<label class="choice"><span class="sample ${value}"></span>${label}
        <input type="radio" name="theme" value="${value}" ${value === original.theme ? 'checked' : ''}></label>`).join('');
    const presets = styles.map(([value, label, ui, serif]) =>
      `<label class="choice preset" data-style="${value}">
        <span class="typeSample" aria-hidden="true">Aa</span>
        <span>${label}<small>${ui} · ${serif}</small></span>
        <input type="radio" name="style" value="${value}" ${value === original.style ? 'checked' : ''}></label>`).join('');
    modal('Appearance', `<fieldset><legend>Mode</legend>${modes}</fieldset>
      <fieldset><legend>Fonts and accent</legend>${presets}</fieldset>`, 'Apply', () => {
      dialog.removeEventListener('close', revert);
      try {
        storage.setItem('ancestorarc-theme', root.dataset.theme);
        storage.setItem('ancestorarc-style', root.dataset.style);
      }
      catch { tell('Appearance changed for this session only.'); }
    });
    function revert() {
      Object.assign(root.dataset, original);
      canvas.draw(selected);
    }
    dialog.addEventListener('close', revert, { once: true });
    $('content').querySelectorAll('input').forEach(i => i.onchange = () => {
      root.dataset[i.name] = i.value;
      if (i.name === 'style') canvas.draw(selected);
    });
  };

  function render() {
    const count = tree.people.length;
    $('title').textContent = tree.title;
    $('start').hidden = !!count;
    $('count').textContent = count ? count + (count === 1 ? ' person' : ' people') : '';
    for (const id of ['find','link','fitTree','exportButton']) $(id).disabled = !count;
    $('undoEdit').disabled = !undo.length;
    $('redoEdit').disabled = !redo.length;
    $('focusPerson').disabled = !selected;
    $('inspector').hidden = !selected;
    if (selected) inspect(lookup(selected));
    canvas.draw(selected);
  }
  function select(id) {
    selected = id;
    render();
    if (id) canvas.reveal(id);
  }
  function dismissPerson() {
    if (!selected) return;
    select(null);
    $('canvas').focus({ preventScroll: true });
  }
  function visit(id) {
    dialog.close();
    select(id);
    canvas.focus(id);
  }
  $('focusPerson').onclick = () => canvas.focus(selected);

  function facts(owner) {
    const events = tree.events.filter(e => e.owner === owner).map(e => {
      const place = tree.places.find(p => p.id === e.place)?.name;
      return `<div class="fact">${esc(e.type)} · ${esc(e.date || 'Date unknown')}
        <p>${esc([place, e.status === 'Unknown' ? 'Evidence unknown' : e.status].filter(Boolean).join(' · '))}</p></div>`;
    });
    for (const [list, label] of [['sources','Source'], ['notes','Research note'], ['media','Media reference']]) {
      for (const r of tree[list].filter(r => r.owner === owner)) {
        events.push(`<div class="fact">${label}<p>${esc(r.text)}</p></div>`);
      }
    }
    return events.join('');
  }
  function biographySection(p) {
    const text = p.biography || '';
    const long = text.length > 300 || text.split('\n').length > 5;
    const preview = Array.from(text.split('\n', 4).join('\n')).slice(0, 240).join('').trimEnd();
    const excerpt = /[.!?…]$/.test(preview) ? preview : preview + '…';
    return `<section class="biography" aria-labelledby="bioTitle">
      <h3 id="bioTitle">Biography</h3>
      ${text ? `<p id="bioText">${esc(long ? excerpt : text)}</p>` : ''}
      ${long ? '<button class="secondary" id="readBio" aria-expanded="false" aria-controls="bioText">Read more</button>' : ''}
      <button class="secondary" id="writeBio">${text ? 'Edit biography' : '+ Add biography'}</button>
    </section>`;
  }

  function editBiography(p) {
    modal('Biography', `<label for="bioEditor">${esc(p.name)}</label>
      <textarea id="bioEditor" name="biography" rows="12" autofocus></textarea>
      <p class="hint">${p.private ? 'This person is private and excluded from GEDCOM by default.' :
        'This text is included in GEDCOM unless you turn off biographies at export.'}</p>`,
    'Save biography', data => {
      const text = data.get('biography').trim();
      if (text !== (p.biography || '')) {
        change(t => { t.people.find(person => person.id === p.id).biography = text; });
      }
    });
    $('bioEditor').value = p.biography || '';
  }

  function inspect(p) {
    const relations = [];
    for (const f of tree.families) {
      const adult = f.partners.includes(p.id);
      if (!adult && !f.children.includes(p.id)) continue;
      for (const id of [...f.partners, ...f.children]) {
        if (id === p.id) continue;
        const type = f.partners.includes(id) ? (adult ? 'Partner' : 'Parent') : (adult ? 'Child' : 'Sibling');
        relations.push(`<button class="row" data-visit="${esc(id)}"><span>${esc(lookup(id).name)}<small>${type}</small></span>${icon('arrow')}</button>`);
      }
      const familyFacts = facts(f.id);
      if (familyFacts) relations.push('<h3>Family evidence</h3>' + familyFacts);
    }
    const inspector = $('inspector');
    inspector.innerHTML = `
      <div class="heading"><span>${p.private ? icon('lock') + ' Private' : 'Included in GEDCOM exports'}</span>
        <button id="dismiss" aria-label="Close person details">${icon('close')}</button></div>
      <h2>${esc(p.name)}</h2><p>${esc(p.aliases.join(' · '))}</p>
      <div class="bar"><button id="editPerson">Edit person</button>
        <button class="action" id="addRelative">Add relationship</button></div>
      ${biographySection(p)}
      <h3>Relationships</h3>${relations.join('') || '<p>No relationships recorded.</p>'}
      <h3>Events and evidence</h3>${facts(p.id) || '<p>No events or sources recorded.</p>'}
      <button class="secondary" id="addFact">+ Add an event or evidence</button>`;
    inspector.scrollTop = 0;
    $('dismiss').onclick = dismissPerson;
    $('editPerson').onclick = () => editPerson(p);
    $('writeBio').onclick = () => editBiography(p);
    if ($('readBio')) {
      const button = $('readBio');
      const excerpt = $('bioText').textContent;
      button.onclick = () => {
        const expand = button.getAttribute('aria-expanded') === 'false';
        button.setAttribute('aria-expanded', String(expand));
        button.textContent = expand ? 'Show less' : 'Read more';
        $('bioText').textContent = expand ? p.biography : excerpt;
        if (!expand) $('bioTitle').scrollIntoView({ block: 'nearest' });
      };
    }
    $('addRelative').onclick = relationship;
    $('addFact').onclick = () => editPerson(p, true);
    inspector.querySelectorAll('[data-visit]').forEach(b => b.onclick = () => visit(b.dataset.visit));
  }

  function nameFields(p) {
    return `<label>Full name<input name="name" required pattern=".*\\S.*" autofocus value="${esc(p?.name)}"></label>
      <label class="check"><input name="private" type="checkbox" ${p?.private !== false ? 'checked' : ''}>Keep this person private</label>`;
  }
  function eventFields(e = {}) {
    const place = tree.places.find(p => p.id === e.place)?.name;
    return `<div class="event">
      <div class="pair"><label>Event<select name="type">
        ${['Birth','Death','Marriage','Divorce','Residence','Burial','Event'].map(v => option(v,v,v === e.type)).join('')}
      </select></label><label>Evidence<select name="assessment">
        ${A.assessments.map(v => option(v,v,v === e.status)).join('')}
      </select></label></div>
      <div class="pair"><label>Date or year<input name="date" value="${esc(e.date)}"></label>
        <label>Place<input name="place" value="${esc(place)}"></label></div>
      <input type="hidden" name="record" value="${esc(e.id)}">
      <button type="button" class="secondary" data-remove>Remove event</button></div>`;
  }
  function editPerson(p, expanded = false) {
    const owned = name => p ? tree[name].filter(r => r.owner === p.id) : [];
    const events = owned('events');
    const refs = [['sources','Source or citation'],['notes','Research note or story'],['media','Media reference']];
    const reference = (list, label, r) => `<div><label>${label}
      <textarea name="${list}" rows="2" data-key="${esc(r?.id)}">${esc(r?.text)}</textarea></label></div>`;
    modal(p ? 'Edit person' : 'Add person', nameFields(p) + `
      <details><summary>Biography</summary>
        <textarea name="biography" aria-label="Biography" rows="5">${esc(p?.biography)}</textarea>
      </details>
      <details ${expanded || p ? 'open' : ''}><summary>Names and events</summary>
        <label>Other names, one per line<textarea name="aliases" rows="2">${esc(p?.aliases.join('\n'))}</textarea></label>
        <div id="events">${events.length ? events.map(eventFields).join('') : eventFields()}</div>
        <button type="button" class="secondary" id="anotherEvent">+ Add event</button>
      </details>
      <details ${expanded ? 'open' : ''}><summary>Sources, notes and media</summary>
        ${refs.map(([list,label]) => owned(list).map(r => reference(list,label,r)).join('') + reference(list,label)).join('')}
        <p class="hint">Use a file name or path for media. Files stay on your device. Clear a field to remove its text.</p>
      </details>`, p ? 'Save changes' : 'Add person', data => {
      const id = p?.id || A.id();
      change(t => {
        const target = p ? t.people.find(r => r.id === id) : A.person(t, data.get('name'), id);
        target.name = data.get('name').trim();
        target.private = data.has('private');
        target.biography = data.get('biography').trim();
        target.aliases = data.get('aliases').split('\n').map(v => v.trim()).filter(Boolean);
        if (!p) t.positions[id] = A.vacant(t, t.view);
        t.events = t.events.filter(e => e.owner !== id);
        data.getAll('type').forEach((type, i) => {
          const read = name => data.getAll(name)[i].trim();
          const date = read('date'), place = read('place'), existing = read('record');
          if (!date && !place && !existing && read('assessment') === 'Unknown') return;
          const e = A.event(t, id, type, date, place, read('assessment'));
          if (existing) e.id = existing;
        });
        t.places = t.places.filter(place => t.events.some(e => e.place === place.id));
        for (const [list] of refs) {
          t[list] = t[list].filter(r => r.owner !== id);
          for (const input of $('form').querySelectorAll('textarea[name=' + list + ']')) {
            if (input.value.trim()) t[list].push({ id: input.dataset.key || A.id(), owner: id, text: input.value.trim() });
          }
        }
      }, id);
      if (!p) canvas.focus(id);
    });
    $('anotherEvent').onclick = () => $('events').insertAdjacentHTML('beforeend', eventFields({ type: 'Death' }));
    $('events').onclick = e => { if (e.target.hasAttribute('data-remove')) e.target.closest('.event').remove(); };
  }
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => editPerson());

  function relationship() {
    if (!selected) return search(true);
    modal('Add relationship', `
      <p>Connect someone to ${esc(lookup(selected).name)}.</p>
      <label>Relationship to this person<select name="relation" id="relationType">
        <option value="parent">Parent</option><option value="partner">Partner</option><option value="child">Child</option>
      </select></label>
      <label id="familyLabel">Family<select id="family" name="family"></select></label>
      <label>Person<select name="who" id="who"><option value="">New person</option>
        ${tree.people.filter(p => p.id !== selected).map(p => option(p.id,p.name + ' · ' + p.id.slice(0,8))).join('')}</select></label>
      <fieldset id="newPerson">${nameFields()}</fieldset>`, 'Add relationship', data => {
      const other = data.get('who') || A.id();
      change(t => {
        if (!data.get('who')) A.person(t, data.get('name'), other).private = data.has('private');
        A.connect(t, selected, other, data.get('relation'), data.get('family'));
      });
      canvas.fit();
    });
    $('who').onchange = () => { $('newPerson').disabled = $('newPerson').hidden = !!$('who').value; };
    $('relationType').onchange = () => {
      const type = $('relationType').value;
      const groups = tree.families.filter(f => type === 'parent' ?
        f.children.includes(selected) && f.partners.length < 2 :
        f.partners.includes(selected) && (type === 'child' || f.partners.length < 2));
      $('family').innerHTML = groups.map(f => option(f.id,
        [...f.partners,...f.children].map(k => lookup(k).name).join(' · '))).join('') + option('', 'Separate family');
      $('familyLabel').hidden = !groups.length;
    };
    $('relationType').onchange();
  }
  $('link').onclick = relationship;

  function search(connect = false) {
    modal(connect ? 'Choose a person to connect' : 'Find a person',
      '<input type="search" id="query" aria-label="Search names" placeholder="Search names" autofocus><div id="results"></div>');
    $('query').oninput = () => {
      const q = $('query').value.toLowerCase().trim();
      const matches = tree.people.filter(p => [p.name,...p.aliases].some(n => n.toLowerCase().includes(q)));
      $('results').innerHTML = matches.map(p => {
        const birth = tree.events.find(e => e.owner === p.id && e.type === 'Birth');
        return `<button type="button" class="row" data-id="${esc(p.id)}"><span>${esc(p.name)}
          <small>${esc(birth?.date || 'Birth date unknown')} · ${esc(p.id.slice(0,8))}</small></span>${icon('arrow')}</button>`;
      }).join('') || '<p class="hint">No matching names.</p>';
    };
    $('query').oninput();
    $('results').onclick = e => {
      const id = e.target.closest('button')?.dataset.id;
      if (!id) return;
      if (connect) { select(id); relationship(); }
      else visit(id);
    };
    $('query').onkeydown = e => {
      if (e.key === 'Enter') { e.preventDefault(); $('results').querySelector('button')?.click(); }
    };
  }
  $('find').onclick = () => search();

  function openLocal() {
    const saved = [];
    if (storage) {
      for (let i = 0; i < storage.length; i++) {
        const destination = storage.key(i);
        if (!destination?.startsWith(prefix)) continue;
        try {
          const record = A.validate(JSON.parse(storage.getItem(destination)));
          saved.push({ destination, title: record.title, count: record.people.length });
        } catch { tell('An unreadable local tree was skipped.'); }
      }
    }
    modal('Open a local tree', `
      <button type="button" class="row" id="backup">${icon('folder')} Open a JSON backup ${icon('arrow')}</button>
      <p class="hint">Trees saved in this browser</p>
      ${saved.map(({destination,title,count},i) => `<button type="button" class="row" data-index="${i}">
        <span>${esc(title)}<small>${count} ${count === 1 ? 'person' : 'people'}</small></span>
        ${destination === key ? 'Current' : icon('arrow')}</button>`).join('') || '<p>No local trees yet.</p>'}`);
    $('backup').onclick = () => chooseFile('.json');
    $('content').querySelectorAll('[data-index]').forEach(b => b.onclick = () => {
      try {
        const destination = saved[b.dataset.index].destination;
        if (destination !== key) switchTree(A.validate(JSON.parse(storage.getItem(destination))), destination);
        dialog.close();
      } catch (err) { $('error').textContent = err.message; }
    });
  }
  $('open').onclick = openLocal;
  $('treeMenu').onclick = () => {
    modal('Tree options', `<label>Tree name<input name="title" value="${esc(tree.title)}" required autofocus></label>
      <hr><button type="button" id="newTree" class="row">Start a new tree ${icon('plus')}</button>
      <button type="button" id="localTrees" class="row">Open a local tree ${icon('folder')}</button>
      <p class="hint">Trees are stored in this browser. Export a JSON backup before clearing browser data.</p>`,
    'Rename', data => change(t => { t.title = data.get('title').trim(); }));
    $('localTrees').onclick = openLocal;
    $('newTree').onclick = () => modal('New tree',
      '<label>Tree name<input name="title" required autofocus value="Untitled tree"></label>',
      'Create tree', data => switchTree(A.validate(A.empty(data.get('title').trim()))));
  };
  function chooseFile(accept) {
    $('file').accept = accept;
    $('file').value = '';
    $('file').click();
  }
  document.querySelectorAll('[data-import]').forEach(b => b.onclick = () => chooseFile('.ged,.gedcom,.json'));
  $('file').onchange = async () => {
    const file = $('file').files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { tree: incoming, format, warnings } = files.review(text, file.name);
      const ged = format.startsWith('GEDCOM');
      const duplicates = files.duplicates(incoming);
      const counts = ['people','families','events','sources','notes','media'].map((name,i) =>
        `<dt>${['People','Families','Events','Sources','Notes','Media references'][i]}</dt><dd>${incoming[name].length}</dd>`);
      counts.push(`<dt>Biographies</dt><dd>${incoming.people.filter(p => p.biography).length}</dd>`);
      modal('Review import', `<p>${esc(file.name)} · ${esc(format)}</p><dl>${counts.join('')}</dl>
        <p>This opens a separate tree. Your current tree stays in this browser.</p>
        ${warnings.map(w => `<p class="hint">${esc(w)}</p>`).join('')}
        ${duplicates.length ? `<details open><summary>Matching names need review</summary>
          ${duplicates.map(p => `<p class="hint">${esc(p.name)} · ${esc(p.id)} · ${esc(incoming.events.filter(e => e.owner === p.id).map(e => e.type + ' ' + e.date).join(', '))}</p>`).join('')}
          <label class="check"><input type="checkbox" required>Keep these people separate</label></details>` : ''}
        <label>Tree name<input name="title" value="${esc(incoming.title)}" required></label>
        ${ged ? '<label class="check"><input type="checkbox" name="archive">Keep the original GEDCOM text locally</label>' : ''}`,
      'Open as new tree', data => {
        incoming.title = data.get('title').trim();
        if (ged && data.has('archive')) incoming.archive = { name: file.name, text };
        switchTree(A.validate(incoming), undefined, ged);
      });
    } catch (err) {
      modal('Cannot open this file', '<p>' + esc(err.message) + '</p><p class="hint">Choose a UTF-8 GEDCOM file or an AncestorArc JSON backup.</p>');
    }
  };
  function download(text, name, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  $('exportButton').onclick = () => {
    modal('Export a copy', `
      <label>File format<select name="format" id="format">
        <option value="ged">GEDCOM 5.5.1</option><option value="json">AncestorArc JSON backup</option>
        ${tree.archive ? '<option value="archive">Original GEDCOM text</option>' : ''}
      </select></label>
      <div id="gedOptions">
        <label class="check"><input type="checkbox" name="private">Include private people</label>
        <label class="check"><input type="checkbox" name="biographies" checked>Include biographies as notes</label>
        <p class="hint">By default, private people and families containing them are excluded. Review free text for private details before sharing.</p>
        <p class="hint">Layout is omitted. Media references become notes. Unspecified partner roles and evidence assessments use custom tags that other programs may skip.</p>
      </div>
      <p id="fullWarning" class="hint" hidden>This file includes private information. Keep it somewhere safe.</p>`,
    'Export a copy', data => {
      const format = data.get('format');
      const name = tree.title.replace(/[^\p{L}\d_ -]/gu,'_');
      if (format === 'json') download(JSON.stringify(tree,null,2), name + '.json', 'application/json');
      else if (format === 'archive') download(tree.archive.text, name + '-original.ged', 'text/plain');
      else {
        if (!data.has('private') && tree.people.every(p => p.private)) {
          throw new Error('Everyone is private. Choose a JSON backup or explicitly include private people.');
        }
        download(files.gedcom(tree, data.has('private'), data.has('biographies')), name + '.ged', 'text/plain');
      }
    });
    $('format').onchange = () => {
      $('gedOptions').hidden = $('format').value !== 'ged';
      $('fullWarning').hidden = !$('gedOptions').hidden;
    };
  };
  $('shortcuts').onclick = () => modal('Canvas controls', `
    <p>Drag a name to move a person. Drag open space to pan. Scroll or pinch to zoom around the pointer.</p>
    <dl><dt>Select / pan</dt><dd>V / H</dd><dt>Temporary pan</dt><dd>Hold Space</dd>
    <dt>Pan</dt><dd>Arrow keys</dd><dt>Zoom</dt><dd>+ / −</dd>
    <dt>Fit to tree / reset view</dt><dd>F / 0</dd><dt>Focus on selection</dt><dd>.</dd>
    <dt>Add person / relationship</dt><dd>N / R</dd><dt>Find a person</dt><dd>Ctrl + K</dd>
    <dt>Undo / redo</dt><dd>Ctrl + Z / Ctrl + Y</dd><dt>Close details</dt><dd>Esc</dd></dl>`);
  document.addEventListener('keydown', e => {
    if (dialog.open || canvas.busy() || e.altKey) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (!['k','z','y'].includes(k)) return;
      e.preventDefault();
      $(k === 'k' ? 'find' : e.shiftKey || k === 'y' ? 'redoEdit' : 'undoEdit').click();
      return;
    }
    if (k === ' ' && !e.target.closest('button')) {
      e.preventDefault();
      canvas.space(true);
      return;
    }
    const buttons = { v:'pointer', h:'hand', r:'link', f:'fitTree', '.':'focusPerson',
      '0':'reset', '+':'zoomIn', '=':'zoomIn', '-':'zoomOut', '?':'shortcuts' };
    if (k === 'n') editPerson();
    else if (k === 'escape') dismissPerson();
    else if (Object.hasOwn(buttons,k)) $(buttons[k]).click();
    else if (/^arrow(left|right|up|down)$/.test(k)) {
      canvas.pan(k === 'arrowleft' ? 60 : k === 'arrowright' ? -60 : 0,
        k === 'arrowup' ? 60 : k === 'arrowdown' ? -60 : 0);
    } else return;
    e.preventDefault();
  });
  document.addEventListener('keyup', e => { if (e.key === ' ') canvas.space(false); });
  window.addEventListener('blur', () => canvas.space(false));
  load();
})();
