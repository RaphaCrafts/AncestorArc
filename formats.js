globalThis.ArcFiles = (() => {
  'use strict';
  const A = globalThis.Arc;
  const events = { BIRT: 'Birth', DEAT: 'Death', MARR: 'Marriage', DIV: 'Divorce', BURI: 'Burial', RESI: 'Residence', EVEN: 'Event' };
  const linked = { NOTE: 'notes', SOUR: 'sources', OBJE: 'media' };
  const fields = (row, tag) => row.children.filter(r => r.tag === tag);
  const first = (row, tag) => fields(row, tag)[0]?.value || '';
  const plainName = value => value.replaceAll('/', '').replace(/\s+/g, ' ').trim();
  const keyOf = value => value.match(/^@([A-Za-z0-9_.:-]+)@$/)?.[1];

  function parse(text) {
    const roots = [], stack = [];
    for (const [i, line] of text.replace(/^\uFEFF/, '').split(/\r\n?|\n/).entries()) {
      if (!line.trim()) continue;
      // Only the first space after the tag is a delimiter. A continuation
      // may begin with a word separator or intentional indentation.
      const match = /^(\d+) +(?:(@[^@ ]+@) +)?([\w-]+)(?: (.*))?$/.exec(line);
      if (!match || +match[1] > stack.length) throw new Error('Invalid GEDCOM structure at line ' + (i + 1));
      const [, level, ref, tag, value = ''] = match;
      const node = { tag, id: ref && keyOf(ref), value: value.replaceAll('@@', '@'), children: [] };
      if (ref && !node.id) throw new Error('Unsupported identifier at line ' + (i + 1));
      stack.length = +level;
      const parent = stack.at(-1);
      if (parent && ['CONT', 'CONC'].includes(tag)) {
        parent.value += (tag === 'CONT' ? '\n' : '') + node.value;
      } else {
        (parent ? parent.children : roots).push(node);
      }
      stack.push(node);
    }
    return roots;
  }

  function readGedcom(text, title) {
    const roots = parse(text);
    const head = roots.find(r => r.tag === 'HEAD');
    const version = head && first(fields(head, 'GEDC')[0] || { children: [] }, 'VERS');
    if (!['5.5.1', '5.5'].includes(version) && !version?.startsWith('7.')) {
      throw new Error('Expected a GEDCOM 5.5, 5.5.1 or 7.x header.');
    }
    const tree = A.empty(title);
    const warnings = new Set(['All imported people start private. Name separators are removed. Check dates and evidence before sharing.']);
    const skipped = new Set(), records = new Map();
    const skip = row => skipped.add(row.tag);
    for (const row of roots) {
      if (row.id) {
        if (records.has(row.id)) throw new Error('Duplicate GEDCOM identifier ' + row.id);
        records.set(row.id, row);
      }
      if (!['HEAD', 'TRLR', 'INDI', 'FAM', 'SOUR', 'NOTE', 'OBJE', 'SNOTE'].includes(row.tag)) skip(row);
    }
    if (!roots.some(r => r.tag === 'INDI')) throw new Error('No individual records found.');
    if (roots.at(-1)?.tag !== 'TRLR') warnings.add('Missing end marker. This file may be incomplete.');
    const used = new Set();
    function evidence(owner, row) {
      const key = keyOf(row.value);
      const target = key ? records.get(key) : row;
      if (!target) {
        warnings.add('Missing evidence references were skipped.');
        return;
      }
      used.add(target);
      const text = [key ? target.value : row.value, first(target, 'TITL'), first(target, 'FILE'), first(row, 'PAGE')]
        .filter(Boolean).join(' — ');
      if (text) tree[linked[row.tag] || 'notes'].push({ id: A.id(), owner, text });
      else skip(row);
      for (const item of new Set([row, target])) {
        for (const child of item.children) {
          if (!['TITL', 'FILE', 'PAGE'].includes(child.tag)) skip(child);
          child.children.forEach(skip);
        }
      }
      warnings.add('Citations, notes and media are kept as text references. Linked files and shared record structure are omitted.');
    }
    for (const row of roots.filter(r => ['INDI', 'FAM'].includes(r.tag))) {
      if (!row.id) throw new Error('A person or family has no identifier.');
      const names = fields(row, 'NAME').map(n => plainName(n.value)).filter(Boolean);
      let p;
      if (row.tag === 'INDI') {
        p = A.person(tree, names.shift() || 'Unknown', row.id);
        p.aliases = names;
        if (p.name === 'Unknown') warnings.add('Some people have no name.');
      } else {
        const partners = row.children.filter(n => ['HUSB', 'WIFE', '_PARTNER'].includes(n.tag));
        tree.families.push({ id: row.id, partners: partners.map(n => keyOf(n.value)),
          roles: partners.map(n => n.tag), children: fields(row, 'CHIL').map(n => keyOf(n.value)) });
      }
      for (const item of row.children) {
        const tag = item.tag;
        if (Object.hasOwn(events, tag)) {
          const date = first(item, 'DATE');
          const status = first(item, '_STATUS');
          A.event(tree, row.id, events[tag], date, first(item, 'PLAC'),
            A.assessments.includes(status) ? status : /^ABT /i.test(date) ? 'Approximate' : 'Needs review');
          if (item.value && item.value !== 'Y') warnings.add('Event descriptions outside DATE and PLAC were omitted.');
          const seen = new Set();
          for (const child of item.children) {
            if (!['DATE', 'PLAC', '_STATUS'].includes(child.tag) || seen.has(child.tag)) skip(child);
            seen.add(child.tag);
            child.children.forEach(skip);
          }
        } else if (p && tag === 'NOTE' && first(item, '_BIO') === 'Y') {
          p.biography = [p.biography, item.value].filter(Boolean).join('\n\n');
          item.children.filter(c => c.tag !== '_BIO').forEach(skip);
        } else if (Object.hasOwn(linked, tag) || tag === 'SNOTE') evidence(row.id, item);
        else {
          const handled = row.tag === 'INDI' ? ['NAME', 'FAMS', 'FAMC'] : ['HUSB', 'WIFE', '_PARTNER', 'CHIL'];
          if (!handled.includes(tag)) skip(item);
          if (['FAMS', 'FAMC'].includes(tag)) {
            const family = records.get(keyOf(item.value));
            const tags = tag === 'FAMC' ? ['CHIL'] : ['HUSB', 'WIFE', '_PARTNER'];
            if (!family?.children.some(c => tags.includes(c.tag) && keyOf(c.value) === row.id)) {
              warnings.add('Unmatched individual links were skipped. Relationships come from family records.');
            }
          }
          item.children.forEach(skip);
        }
      }
    }
    for (const row of roots) {
      if (['SOUR', 'OBJE', 'NOTE', 'SNOTE'].includes(row.tag) && !used.has(row)) skip(row);
    }
    if (skipped.size) warnings.add('Omitted or partially read tags — ' + [...skipped].join(', '));
    A.layout(tree);
    return { tree: A.validate(tree), warnings: [...warnings], format: 'GEDCOM ' + version };
  }

  function review(text, filename) {
    const input = text.trimStart();
    if (input.startsWith('{')) {
      return { tree: A.validate(JSON.parse(input)), format: 'AncestorArc JSON', warnings: [] };
    }
    if (text.includes('\uFFFD') || text.includes('\0')) throw new Error('Please use a UTF-8 GEDCOM file.');
    return readGedcom(input, filename.replace(/\.[^.]+$/, '') || 'Imported tree');
  }

  function duplicates(tree) {
    const seen = new Map(), matches = new Set();
    for (const p of tree.people) {
      const normalized = p.name.trim().toLowerCase().replace(/\s+/g, ' ');
      if (seen.has(normalized)) {
        matches.add(seen.get(normalized));
        matches.add(p);
      }
      seen.set(normalized, p);
    }
    return [...matches];
  }

  function gedcom(tree, includePrivate = false, includeBiographies = true) {
    const people = tree.people.filter(p => includePrivate || !p.private);
    const ids = new Set(people.map(p => p.id));
    const families = tree.families.filter(f => [...f.partners, ...f.children].every(k => ids.has(k)));
    const keys = new Set([...ids, ...families.map(f => f.id)]);
    const refs = new Map();
    let sequence = 0;
    for (const key of keys) {
      let ref = key;
      if (key.length > 20 || key === 'SUBMITTER') {
        do { ref = 'R' + ++sequence; } while (keys.has(ref));
      }
      refs.set(key, '@' + ref + '@');
    }
    const lines = ['0 HEAD', '1 SOUR AncestorArc', '1 SUBM @SUBMITTER@', '1 GEDC', '2 VERS 5.5.1',
      '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8', '0 @SUBMITTER@ SUBM', '1 NAME AncestorArc'];
    function field(tag, value) {
      if (!value) return;
      const level = Number(tag[0]) + 1;
      let prefix = tag;
      for (const line of value.split(/\r\n?|\n/)) {
        let content = '';
        for (const character of line) {
          if (content.length >= 220) {
            lines.push(prefix + ' ' + content);
            prefix = level + ' CONC';
            content = '';
          }
          content += character === '@' ? '@@' : character;
        }
        lines.push(prefix + (content ? ' ' + content : ''));
        prefix = level + ' CONT';
      }
    }
    function details(owner) {
      for (const e of tree.events.filter(e => e.owner === owner)) {
        const tag = Object.keys(events).find(k => events[k] === e.type) || 'EVEN';
        lines.push('1 ' + tag);
        field('2 DATE', e.date);
        field('2 PLAC', tree.places.find(p => p.id === e.place)?.name);
        field('2 _STATUS', e.status);
      }
      for (const [tag, collection] of Object.entries(linked)) {
        for (const r of tree[collection].filter(r => r.owner === owner)) {
          if (tag === 'OBJE') field('1 NOTE', 'Media reference — ' + r.text);
          else field('1 ' + tag, r.text);
        }
      }
    }
    for (const p of people) {
      lines.push('0 ' + refs.get(p.id) + ' INDI');
      if (p.private) lines.push('1 RESN privacy');
      for (const name of [p.name, ...p.aliases]) field('1 NAME', name);
      if (includeBiographies && p.biography) {
        field('1 NOTE', p.biography);
        lines.push('2 _BIO Y');
      }
      details(p.id);
      for (const f of families) {
        if (f.partners.includes(p.id)) lines.push('1 FAMS ' + refs.get(f.id));
        if (f.children.includes(p.id)) lines.push('1 FAMC ' + refs.get(f.id));
      }
    }
    for (const f of families) {
      lines.push('0 ' + refs.get(f.id) + ' FAM');
      f.partners.forEach((k, i) => lines.push('1 ' + (f.roles?.[i] || '_PARTNER') + ' ' + refs.get(k)));
      f.children.forEach(k => lines.push('1 CHIL ' + refs.get(k)));
      details(f.id);
    }
    return [...lines, '0 TRLR', ''].join('\r\n');
  }
  return { review, duplicates, gedcom };
})();
