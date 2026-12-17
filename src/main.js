import './style.css';
import { loadProps } from './data.js';
import { createList } from './list.js';
import { createViewer } from './viewer.js';

const input = document.querySelector('#q');
const count = document.querySelector('#count');
const info = document.querySelector('#info');
const status = document.querySelector('#status');
const toast = document.querySelector('#toast');
const params = new URLSearchParams(location.search);
input.value = params.get('q') ?? '';

let toastTimer;
function copy(text) {
  navigator.clipboard?.writeText(text);
  toast.textContent = `Copied ${text}`;
  toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('on'), 1200);
}

function field(label, value, copyable) {
  const row = document.createElement('div');
  const dt = document.createElement('span');
  dt.className = 'label';
  dt.textContent = label;
  const dd = document.createElement(copyable ? 'button' : 'span');
  dd.className = 'value';
  dd.textContent = value;
  if (copyable) {
    dd.type = 'button';
    dd.title = 'Copy';
    dd.onclick = () => copy(value);
  }
  row.append(dt, dd);
  return row;
}

function parseHash(q) {
  if (/^0x[0-9a-f]{1,8}$/.test(q)) return parseInt(q, 16) >>> 0;
  if (/^-?\d{4,10}$/.test(q)) return Number(q) >>> 0;
  return null;
}

function main(props) {
  const byName = new Map(props.map((p) => [p.name, p]));
  const viewer = createViewer(document.querySelector('#view'));
  let selected = null;

  const list = createList(document.querySelector('#list'), { onSelect: (p) => select(p) });

  function sync() {
    const p = new URLSearchParams();
    if (input.value) p.set('q', input.value);
    if (selected) p.set('prop', selected.name);
    history.replaceState(null, '', p.size ? `?${p}` : location.pathname);
  }

  async function select(prop, reveal = false) {
    selected = prop;
    list.select(prop, reveal);
    document.body.classList.add('viewing');
    const m = (v) => `${v.toFixed(2)} m`;
    info.replaceChildren(
      field('Name', prop.name, true),
      field('Hash', prop.hex, true),
      field('Signed', String(prop.signed), true),
      field('Size', `${m(prop.width)} × ${m(prop.depth)} × ${m(prop.height)}`),
      field('Triangles', prop.triangles.toLocaleString('en')),
      field('ytyp', prop.ytyp || '–', !!prop.ytyp),
    );
    sync();
    status.textContent = 'Loading model';
    status.hidden = false;
    try {
      if (await viewer.show(prop.url)) status.hidden = true;
    } catch (err) {
      status.textContent = `Failed to load model: ${err.message}`;
    }
  }

  function render() {
    const q = input.value.trim().toLowerCase();
    const h = parseHash(q);
    const rows = !q ? props : props.filter((p) => p.name.includes(q) || p.ytyp.includes(q) || (h !== null && p.hash === h));
    if (h !== null) rows.sort((a, b) => (b.hash === h) - (a.hash === h));
    list.set(rows);
    if (selected) list.select(selected);
    count.textContent = `${rows.length.toLocaleString('en')} of ${props.length.toLocaleString('en')}`;
    sync();
  }

  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 80); });
  document.querySelector('#back').addEventListener('click', () => document.body.classList.remove('viewing'));
  render();
  const start = byName.get(params.get('prop')) ?? byName.get('prop_bench_01a') ?? props[0];
  select(start, true);
  if (!params.get('prop')) document.body.classList.remove('viewing');
}

loadProps().then(main).catch((err) => {
  count.textContent = `Failed to load data: ${err.message}`;
});
