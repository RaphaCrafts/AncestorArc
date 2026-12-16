globalThis.createCanvas = function createCanvas(callbacks) {
  'use strict';
  const { current, select, commitMove, saveView } = callbacks;
  const $ = id => document.getElementById(id);
  const canvas = $('canvas');
  const A = globalThis.Arc;
  const center = { x: 0, y: 0 };
  const pointers = new Map();
  let drag, hand = false, space = false;
  const nodes = new Map();

  function svg(parent, tag, attrs, content) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    if (content !== undefined) element.textContent = content;
    parent.append(element);
    return element;
  }

  function transform() {
    const { x, y, zoom } = current().view;
    const tx = canvas.clientWidth / 2 - x * zoom;
    const ty = canvas.clientHeight / 2 - y * zoom;
    $('world').setAttribute('transform', `translate(${tx} ${ty}) scale(${zoom})`);
    const step = 28 * zoom / 2 ** Math.floor(Math.log2(zoom) + .5);
    for (const [attr, value] of Object.entries({ x: tx % step, y: ty % step, width: step, height: step })) {
      $('grid').setAttribute(attr, value);
    }
    $('reset').textContent = (zoom < .01 ? '<1' : Math.round(zoom * 100)) + '%';
    canvas.classList.toggle('overview', zoom < .68);
    canvas.classList.toggle('closeup', zoom >= 1.35);
    $('zoomIn').disabled = zoom >= 4;
    $('zoomOut').disabled = zoom <= .0001;
  }

  function changeView(next) {
    current().view = next;
    transform();
    saveView();
  }
  function fit() { changeView(A.fit(current(), canvas.clientWidth, canvas.clientHeight)); }
  function reveal(key) {
    const { view, positions } = current();
    const p = positions[key];
    if (!p) return;
    const dx = (p.x - view.x) * view.zoom;
    const dy = (p.y - view.y) * view.zoom;
    if (Math.abs(dx) + 116 * view.zoom > canvas.clientWidth / 2 ||
        Math.abs(dy) + 44 * view.zoom > canvas.clientHeight / 2) {
      changeView({ ...view, x: p.x, y: p.y });
    }
  }
  function focus(key) {
    const p = current().positions[key];
    if (p) changeView({ ...p, zoom: Math.min(1.5, canvas.clientWidth / 260) });
  }
  function zoom(factor, point = center) {
    changeView(A.zoomAt(current().view, factor, point));
  }
  function pan(dx, dy) {
    const v = current().view;
    changeView({ ...v, x: v.x - dx / v.zoom, y: v.y - dy / v.zoom });
  }

  function paths() {
    const layer = $('paths');
    layer.replaceChildren();
    const { families, positions } = current();
    const line = d => svg(layer, 'path', { d });
    for (const family of families) {
      const parents = family.partners.map(id => positions[id]);
      const children = family.children.map(id => positions[id]);
      if (!parents.length && children.length < 2) continue;
      let origin = parents[0];
      if (parents.length === 2) {
        const [a, b] = parents;
        origin = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        line(`M${a.x},${a.y} H${origin.x} V${b.y} H${b.x}`);
      }
      if (children.length) {
        const xs = children.map(c => c.x);
        const top = Math.min(...children.map(c => c.y));
        const bus = origin ? (origin.y + top) / 2 : top - 84;
        if (origin) {
          line(`M${origin.x},${origin.y} V${bus}`);
          xs.push(origin.x);
        }
        line(`M${Math.min(...xs)},${bus} H${Math.max(...xs)}`);
        for (const c of children) line(`M${c.x},${bus} V${c.y}`);
      }
      if (parents.length === 2) svg(layer, 'circle', { cx: origin.x, cy: origin.y, r: 4 });
    }
  }
  function position(key) {
    const {x, y} = current().positions[key];
    nodes.get(key).setAttribute('transform', `translate(${x} ${y})`);
  }

  function draw(selected) {
    const tree = current();
    $('nodes').replaceChildren();
    nodes.clear();
    paths();
    const evidence = new Map();
    for (const list of ['events', 'sources', 'notes', 'media']) {
      for (const r of tree[list]) {
        if (!evidence.has(r.owner)) evidence.set(r.owner, {});
        (evidence.get(r.owner)[list] ??= []).push(r);
      }
    }
    const labels = [];
    for (const p of tree.people) {
      const info = evidence.get(p.id) || {};
      const date = type => {
        const e = info.events?.find(e => e.type === type);
        if (!e?.date) return '';
        const mark = ['Conflicting', 'Needs review', 'Unknown'].includes(e.status) ? ' ?' : '';
        const approx = ['Approximate', 'Inferred'].includes(e.status) && !/^ABT /i.test(e.date);
        return (approx ? '≈ ' : '') + e.date + mark;
      };
      const birth = date('Birth'), death = date('Death');
      const dates = birth && death ? birth + ' – ' + death : birth ? 'b. ' + birth : death ? 'd. ' + death : 'Dates unknown';
      const label = [p.name, dates, p.private ? 'Private' : ''].filter(Boolean).join(', ');
      const node = svg($('nodes'), 'g', { 'data-id': p.id, tabindex: 0, role: 'button',
        'aria-label': label, class: p.id === selected ? 'selected' : '' });
      nodes.set(p.id, node);
      position(p.id);
      svg(node, 'title', {}, label);
      svg(node, 'rect', { x: -116, y: -44, width: 232, height: 88 });
      const title = svg(node, 'text', { class: 'name', y: -6 }, p.name);
      labels.push({ title, width: p.private ? 180 : 205 });
      if (p.private) svg(node, 'use', { href: '#lock', x: 94, y: -20, width: 15, height: 15, class: 'privacy' });
      svg(node, 'line', { x1: -86, x2: 86, y1: 5, y2: 5, class: 'rule' });
      const subtitle = svg(node, 'text', { class: 'date', y: 26 }, dates);
      if (dates.length > 28) {
        subtitle.setAttribute('textLength', 210);
        subtitle.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
      const detail = ['sources', 'notes', 'media'].filter(k => info[k]).map(k =>
        info[k].length + ' ' + (info[k].length === 1 && k !== 'media' ? k.slice(0,-1) : k)).join(' · ');
      if (detail) svg(node, 'text', { class: 'detail', y: 41 }, detail);
    }
    transform();
    // Batch text measurements so each record does not cause a layout pass.
    const widths = labels.map(({ title }) => title.getComputedTextLength());
    labels.forEach(({ title, width }, i) => {
      if (widths[i] > width) {
        title.setAttribute('textLength', width);
        title.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    });
  }

  function mode(next) {
    hand = next;
    canvas.classList.toggle('pan', hand || space);
    $('pointer').setAttribute('aria-pressed', !hand);
    $('hand').setAttribute('aria-pressed', hand);
  }
  function relative(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
  }
  function pinch() {
    const [a, b] = pointers.values();
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 500 : 1);
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(delta)) pan(-(e.deltaX || delta), 0);
    else zoom(Math.exp(-delta * (e.ctrlKey ? .009 : .002)), relative(e));
  }, { passive: false });
  canvas.addEventListener('pointerdown', e => {
    if (e.button > 1 || pointers.size >= 2) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    const start = relative(e);
    pointers.set(e.pointerId, start);
    if (pointers.size === 2) {
      if (drag.key) current().positions[drag.key] = drag.before;
      drag = { moved: true };
      drawCurrentPositions();
      return;
    }
    const key = !(hand || space || e.button) && e.target.closest('[data-id]')?.dataset.id;
    drag = { start, key, before: current().positions[key], moved: false, panOnly: hand || space || e.button };
  });
  function drawCurrentPositions() {
    for (const key of nodes.keys()) position(key);
    paths();
  }
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const previous = pointers.get(e.pointerId);
    const next = relative(e);
    if (pointers.size === 2) {
      const from = pinch();
      pointers.set(e.pointerId, next);
      const to = pinch();
      changeView(A.zoomAt(current().view, to.distance / from.distance, from.mid, to.mid));
      return;
    }
    const dx = next.x - drag.start.x, dy = next.y - drag.start.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    canvas.classList.add('dragging');
    if (drag.key) {
      const scale = current().view.zoom;
      current().positions[drag.key] = { x: drag.before.x + dx / scale, y: drag.before.y + dy / scale };
      position(drag.key);
      paths();
    } else pan(next.x - previous.x, next.y - previous.y);
    pointers.set(e.pointerId, next);
  });
  function release(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) {
      drag = { start: pointers.values().next().value, moved: true };
      return;
    }
    canvas.classList.remove('dragging');
    if (drag.key && drag.moved) {
      const end = current().positions[drag.key];
      current().positions[drag.key] = drag.before;
      if (e.type === 'pointerup') commitMove(drag.key, end);
      else drawCurrentPositions();
    } else if (!drag.moved && !drag.panOnly && e.type === 'pointerup') select(drag.key || null);
    drag = null;
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, release);
  canvas.addEventListener('keydown', e => {
    const key = e.target.dataset.id;
    if (key && ['Enter',' '].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      select(key);
      focus(key);
    }
  });
  $('pointer').onclick = () => mode(false);
  $('hand').onclick = () => mode(true);
  $('zoomIn').onclick = () => zoom(1.2);
  $('zoomOut').onclick = () => zoom(1 / 1.2);
  $('reset').onclick = () => changeView(A.origin());
  $('fitTree').onclick = fit;
  new ResizeObserver(transform).observe(canvas);
  return { draw, focus, reveal, fit, mode, pan, busy: () => pointers.size > 0,
    space(value) { space = value; mode(hand); } };
};
