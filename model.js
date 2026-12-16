// Plain scripts keep the workspace usable directly from file:// as well as localhost.
globalThis.Arc = (() => {
  'use strict';
  const id = () => crypto.randomUUID();
  const origin = () => ({ x: 0, y: 0, zoom: 1 });
  const assessments = ['Unknown', 'Known', 'Approximate', 'Inferred', 'Needs review', 'Conflicting'];
  const collections = ['people', 'families', 'events', 'places', 'notes', 'sources', 'media'];
  function empty(title = 'Untitled tree') {
    return { version: 1, title, people: [], families: [], events: [], places: [],
      notes: [], sources: [], media: [], positions: {}, view: origin() };
  }

  function person(tree, name, key = id()) {
    const record = { id: key, name: name.trim(), aliases: [], biography: '', private: true };
    tree.people.push(record);
    return record;
  }

  function event(tree, owner, type, date, location, status = 'Unknown') {
    let place = tree.places.find(p => p.name === location);
    if (location && !place) {
      place = { id: id(), name: location };
      tree.places.push(place);
    }
    const record = { id: id(), owner, type, date, place: place?.id || '', status };
    tree.events.push(record);
    return record;
  }

  function migrate(rows) {
    const tree = empty('Starter tree');
    rows.forEach((row, index) => {
      const p = person(tree, row.name, row.id);
      p.private = row.private !== false;
      if (row.year) event(tree, p.id, 'Birth', String(row.year), '', 'Needs review');
      if (row.relation) tree.notes.push({ id: id(), owner: p.id, text: 'Starter relationship label — ' + row.relation });
      tree.positions[p.id] = { x: (index % 3 - 1) * 280, y: Math.floor(index / 3) * 170 };
    });
    return validate(tree);
  }

  function check(condition, message = 'This file contains an invalid or incomplete tree.') {
    if (!condition) throw new Error(message);
  }
  const point = p => p && [p.x, p.y].every(n => Number.isFinite(n) && Math.abs(n) <= 1e10);
  const string = v => typeof v === 'string';
  const validKey = key => string(key) && /^[a-zA-Z0-9_.:-]+$/.test(key) && !(key in Object.prototype);
  function validate(tree) {
    check(tree?.version === 1 && string(tree.title) && tree.title.trim(), 'Expected an AncestorArc version 1 backup.');
    check(point(tree.view) && Number.isFinite(tree.view.zoom) && tree.view.zoom > 0 && tree.view.zoom <= 4);
    check(tree.positions && typeof tree.positions === 'object' && !Array.isArray(tree.positions));
    const keys = new Set();
    for (const name of collections) {
      check(Array.isArray(tree[name]));
      for (const record of tree[name]) {
        check(record && validKey(record.id) && !keys.has(record.id), 'Missing, invalid or duplicate record identifier.');
        keys.add(record.id);
      }
    }
    const people = new Set(tree.people.map(p => p.id));
    for (const p of tree.people) {
      check(string(p.name) && p.name.trim() && Array.isArray(p.aliases) && p.aliases.every(string));
      // Older version 1 backups have no biography field.
      check(p.biography === undefined || string(p.biography), 'A biography must be plain text.');
      check(typeof p.private === 'boolean' && point(tree.positions[p.id]));
    }
    const owners = new Set(people);
    for (const f of tree.families) {
      check(Array.isArray(f.partners) && f.partners.length <= 2 && Array.isArray(f.children));
      const members = [...f.partners, ...f.children];
      check(members.every(k => people.has(k)) && members.length === new Set(members).size,
        'A family has a missing or repeated person.');
      if (f.roles) check(Array.isArray(f.roles) && f.roles.every(r => ['HUSB', 'WIFE', '_PARTNER'].includes(r)));
      owners.add(f.id);
    }
    generations(tree);
    const places = new Set(tree.places.map(p => p.id));
    for (const p of tree.places) check(string(p.name));
    for (const e of tree.events) {
      check(owners.has(e.owner) && string(e.type) && string(e.date) && (e.place === '' || places.has(e.place))
        && assessments.includes(e.status));
    }
    for (const name of ['notes', 'sources', 'media']) {
      for (const r of tree[name]) check(owners.has(r.owner) && string(r.text));
    }
    if (tree.archive) check(string(tree.archive.name) && string(tree.archive.text));
    return tree;
  }

  // Only ancestry edges constrain the graph. Partners need not be peers.
  function generations(tree, minimum = new Map()) {
    const children = new Map(tree.people.map(p => [p.id, []]));
    const remaining = new Map(tree.people.map(p => [p.id, 0]));
    for (const family of tree.families) {
      for (const parent of family.partners) {
        for (const child of family.children) {
          children.get(parent).push(child);
          remaining.set(child, remaining.get(child) + 1);
        }
      }
    }
    const queue = [...remaining.keys()].filter(k => !remaining.get(k));
    const depth = new Map(queue.map(k => [k, minimum.get(k) || 0]));
    for (const parent of queue) {
      for (const child of children.get(parent)) {
        depth.set(child, Math.max(depth.get(child) || 0, depth.get(parent) + 1));
        remaining.set(child, remaining.get(child) - 1);
        if (!remaining.get(child)) queue.push(child);
      }
    }
    check(queue.length === tree.people.length, 'This would make a person their own ancestor.');
    return depth;
  }

  function layout(tree) {
    // An unconnected spouse would otherwise land among the oldest ancestors.
    // Apply this hint only on import, never after manual placement.
    const ancestry = generations(tree);
    const minimum = new Map();
    for (const { partners } of tree.families) {
      if (partners.length !== 2) continue;
      const [a,b] = partners;
      if (!ancestry.get(a)) minimum.set(a, ancestry.get(b));
      if (!ancestry.get(b)) minimum.set(b, ancestry.get(a));
    }
    const depth = generations(tree, minimum);
    const rows = new Map();
    const placed = new Set();
    function place(key) {
      if (placed.has(key)) return;
      const y = depth.get(key);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(key);
      placed.add(key);
    }
    for (const f of tree.families) f.partners.forEach(place);
    for (const f of tree.families) f.children.forEach(place);
    for (const p of tree.people) place(p.id);
    for (const [y, row] of rows) {
      row.forEach((key, i) => {
        tree.positions[key] = { x: (i - (row.length - 1) / 2) * 280, y: y * 190 };
      });
    }
  }

  function vacant(tree, {x, y}) {
    const positions = Object.values(tree.positions);
    for (let i = 0; ; i++) {
      const candidate = x + Math.ceil(i / 2) * (i % 2 ? 280 : -280);
      if (!positions.some(p => Math.abs(p.x - candidate) < 248 && Math.abs(p.y - y) < 120)) {
        return { x: candidate, y };
      }
    }
  }

  // Mutate only a draft. Invalid relationships must not leave a partial edit.
  function connect(tree, base, other, relation, familyId) {
    check(base !== other, 'Choose two different people.');
    const group = tree.families.find(f => f.id === familyId);
    const partner = relation === 'partner';
    const parent = relation === 'parent' ? other : base;
    const child = relation === 'parent' ? base : other;
    const existing = tree.families.some(f => f.partners.includes(parent) &&
      (partner ? f.partners.includes(child) : f.children.includes(child)));
    check(!existing, 'That relationship is already recorded.');
    const family = group || { id: id(), partners: [], children: [] };
    if (!group) tree.families.push(family);
    if (!family.partners.includes(parent)) family.partners.push(parent);
    const list = partner ? family.partners : family.children;
    if (!list.includes(child)) list.push(child);
    check(family.partners.length <= 2, 'Choose a separate family for this relationship.');
    if (!tree.positions[other]) {
      const { x, y } = tree.positions[base];
      const offset = { partner: 280, parent: 0, child: 0 }[relation];
      const second = family.partners.find(k => k !== base && tree.positions[k]);
      const targetX = relation === 'child' && second ? (x + tree.positions[second].x) / 2 : x + offset;
      tree.positions[other] = vacant(tree, { x: targetX, y: y + ({parent: -190, partner: 0, child: 190})[relation] });
    }
    validate(tree);
    return family;
  }

  function zoomAt(view, factor, offset, next = offset) {
    const zoom = Math.max(0.0001, Math.min(4, view.zoom * factor));
    return { x: view.x + offset.x / view.zoom - next.x / zoom,
      y: view.y + offset.y / view.zoom - next.y / zoom, zoom };
  }
  function fit(tree, width, height) {
    if (!tree.people.length) return origin();
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const {id} of tree.people) {
      const p = tree.positions[id];
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
    }
    return { x: (left + right) / 2, y: (top + bottom) / 2,
      zoom: Math.min(1.25, Math.max(100, width - 70) / (right - left + 240),
        Math.max(100, height - 110) / (bottom - top + 128)) };
  }
  return { id, empty, origin, person, event, assessments, migrate, validate, layout, vacant, connect, fit, zoomAt };
})();
