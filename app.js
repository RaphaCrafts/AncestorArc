const seedPeople = [
  { id: 'p1', name: 'Eleanor Harrington', year: '1889', relation: 'great-grandparent', private: false },
  { id: 'p2', name: 'Thomas Harrington', year: '1892', relation: 'great-grandparent', private: false },
  { id: 'p3', name: 'Margaret Doyle', year: '1921', relation: 'grandparent', private: false },
  { id: 'p4', name: 'Arthur Harrington', year: '1918', relation: 'grandparent', private: false },
  { id: 'p5', name: 'June Harrington', year: '1952', relation: 'parent', private: true },
  { id: 'p6', name: 'You', year: '1991', relation: 'self', private: true }
];

const state = { people: JSON.parse(localStorage.getItem('ancestorarc-people') || 'null') || seedPeople, query: '' };
const tree = document.querySelector('#familyTree');
const count = document.querySelector('#peopleCount');
const empty = document.querySelector('#emptyState');
const toast = document.querySelector('#toast');

function save() { localStorage.setItem('ancestorarc-people', JSON.stringify(state.people)); }
function initials(name) { return name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase(); }
function render() {
  const visible = state.people.filter(person => person.name.toLowerCase().includes(state.query.toLowerCase()));
  count.textContent = `${state.people.length} ${state.people.length === 1 ? 'person' : 'people'}`;
  tree.innerHTML = visible.map((person, index) => `<article class="person-card"><span class="person-index">${String(index + 1).padStart(2, '0')} / ${initials(person.name)}</span><h3>${escapeHtml(person.name)}</h3><div class="person-meta"><span>${person.year ? `b. ${person.year}` : 'Date unknown'}</span>${person.private ? '<span class="private-tag">Private</span>' : ''}</div></article>`).join('');
  empty.hidden = visible.length > 0;
}
function escapeHtml(value) { return value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character])); }
function showToast(message) { toast.textContent = message; toast.classList.add('show'); window.setTimeout(() => toast.classList.remove('show'), 2600); }

document.querySelector('#searchInput').addEventListener('input', event => { state.query = event.target.value; render(); });
const dialog = document.querySelector('#personDialog');
document.querySelector('#addButton').addEventListener('click', () => { document.querySelector('#personForm').reset(); document.querySelector('#personPrivate').checked = true; dialog.showModal(); });
document.querySelector('#storyButton').addEventListener('click', () => showToast('Story notes are next in the archive roadmap.'));
document.querySelector('#personForm').addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const name = String(form.get('name')).trim();
  if (!name) return;
  state.people.push({ id: crypto.randomUUID(), name, year: String(form.get('year') || ''), relation: String(form.get('relation')), private: document.querySelector('#personPrivate').checked });
  save(); render(); dialog.close(); showToast(`${name} added to the family line.`);
});
document.querySelector('#exportButton').addEventListener('click', () => {
  const lines = ['0 HEAD', '1 SOUR AncestorArc', '1 GEDC', '2 VERS 5.5.1', ...state.people.flatMap(person => [`0 @${person.id.toUpperCase()}@ INDI`, `1 NAME ${person.name}`, ...(person.year ? [`1 BIRT`, `2 DATE ${person.year}`] : []), `1 NOTE ${person.private ? 'Private person' : 'Family archive entry'}`]), '0 TRLR'];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'ancestorarc-family-tree.ged' });
  link.click(); URL.revokeObjectURL(link.href); showToast('GEDCOM export downloaded.');
});
render();
