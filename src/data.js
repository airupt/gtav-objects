import { joaat, signed, hex } from './joaat.js';

export const DATA_URL = import.meta.env.VITE_DATA_URL ?? 'https://cdn.airupt.dev/gtav/objects/v1/';

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

export async function loadProps() {
  const index = await fetchJson(`${DATA_URL}index.json?t=${Date.now()}`);
  const data = await fetchJson(DATA_URL + index.props);
  return data.rows
    .filter(([name]) => index[`models/${name}`])
    .map(([name, triangles, width, depth, height, ytyp]) => {
      const h = joaat(name);
      return { name, triangles, width, depth, height, ytyp, hash: h, hex: hex(h), signed: signed(h), url: DATA_URL + index[`models/${name}`] };
    });
}
