// Camada de dados compartilhada entre a vitrine (index.html) e o painel (admin.html).
//
// Dois modos, escolhidos por js/config.js:
//  • ONLINE (Supabase configurado): produtos no banco, fotos no Storage, login real.
//    O que o admin publica aparece na hora para qualquer cliente.
//  • DEMONSTRAÇÃO (config vazia): tudo no IndexedDB deste navegador. Serve só
//    para testar a interface — os clientes NÃO veem o que for cadastrado.

import { SUPABASE_URL, SUPABASE_ANON_KEY, STORAGE_BUCKET } from './config.js';

export const REMOTE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const CATEGORIES = ['Polos', 'Camisas', 'Calças', 'Jeans', 'Bermudas', 'Acessórios'];
export const SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XG', '36', '38', '40', '42', '44', '46', '48'];
export const DEFAULT_SETTINGS = { whatsapp: '', adminPin: '1234', bgColor: '#f3f1ec' };

export const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// UUID v4. crypto.randomUUID só existe em HTTPS/localhost; o fallback cobre HTTP comum.
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const blank = () => ({
  name: '', category: CATEGORIES[0], price: 0, promoPrice: null, description: '',
  sizes: [], colors: [], stock: 0, images: [], active: true, pinned: false,
});

// =====================================================================
// Backend ONLINE — Supabase
// =====================================================================
let sb = null;
function client() {
  if (!sb) {
    if (!window.supabase) throw new Error('Biblioteca do Supabase não carregou (vendor/supabase.js).');
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return sb;
}
const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

const fromRow = (r) => ({
  id: r.id, createdAt: Date.parse(r.created_at), updatedAt: Date.parse(r.updated_at),
  name: r.name, category: r.category, price: Number(r.price),
  promoPrice: r.promo_price == null ? null : Number(r.promo_price),
  description: r.description, sizes: r.sizes, colors: r.colors, stock: r.stock,
  images: r.images, active: r.active, pinned: r.pinned,
});
const toRow = (p) => ({
  id: p.id, name: p.name, category: p.category, price: p.price, promo_price: p.promoPrice,
  description: p.description, sizes: p.sizes, colors: p.colors, stock: p.stock,
  images: p.images, active: p.active, pinned: p.pinned,
});

const publicPrefix = () => `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/`;
const storagePath = (url) => (url.startsWith(publicPrefix()) ? url.slice(publicPrefix().length) : null);

async function uploadDataURL(dataURL, productId) {
  const blob = await (await fetch(dataURL)).blob();
  const ext = { 'image/webp': 'webp', 'image/png': 'png' }[blob.type] || 'jpg';
  const path = `${productId}/${uuid()}.${ext}`;
  check(await client().storage.from(STORAGE_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return publicPrefix() + path;
}

const remote = {
  async listProducts({ all = false } = {}) {
    let q = client().from('products').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false });
    if (!all) q = q.eq('active', true);
    return check(await q).map(fromRow);
  },
  async getProduct(id) {
    const r = check(await client().from('products').select('*').eq('id', id).maybeSingle());
    return r && fromRow(r);
  },
  async saveProduct(input, onProgress = () => {}) {
    const p = { ...blank(), ...input, id: input.id || uuid() };
    const before = input.id ? await remote.getProduct(input.id) : null;
    const pending = p.images.filter((s) => s.startsWith('data:')).length;
    let sent = 0;
    const images = [];
    for (const src of p.images) {
      if (src.startsWith('data:')) { onProgress(`Enviando foto ${++sent} de ${pending}…`); images.push(await uploadDataURL(src, p.id)); }
      else images.push(src);
    }
    p.images = images;
    onProgress('Publicando…');
    const saved = fromRow(check(await client().from('products').upsert(toRow(p)).select().single()));
    // Apaga do Storage as fotos que saíram do produto.
    const orphans = (before?.images || []).filter((u) => !images.includes(u)).map(storagePath).filter(Boolean);
    if (orphans.length) await client().storage.from(STORAGE_BUCKET).remove(orphans);
    return saved;
  },
  async deleteProduct(id) {
    const p = await remote.getProduct(id);
    check(await client().from('products').delete().eq('id', id));
    const paths = (p?.images || []).map(storagePath).filter(Boolean);
    if (paths.length) await client().storage.from(STORAGE_BUCKET).remove(paths);
  },
  async getSettings() {
    const rows = check(await client().from('settings').select('key,value'));
    const s = { ...DEFAULT_SETTINGS };
    rows.forEach((r) => (s[r.key] = r.value));
    return s;
  },
  async saveSettings(partial) {
    const { adminPin, ...rest } = partial; // no modo online o acesso é por e-mail/senha
    const rows = Object.entries(rest).map(([key, value]) => ({ key, value }));
    if (rows.length) check(await client().from('settings').upsert(rows));
  },
  async signIn(email, password) {
    check(await client().auth.signInWithPassword({ email, password }));
    if (!(await remote.isAdmin())) { await client().auth.signOut(); throw new Error('Este usuário não é administrador.'); }
  },
  async signOut() { await client().auth.signOut(); },
  async isAdmin() {
    const { data: { session } } = await client().auth.getSession();
    if (!session) return false;
    const { data } = await client().rpc('is_admin');
    return data === true;
  },
  async invokeFunction(name, body) {
    const { data, error } = await client().functions.invoke(name, { body });
    if (error) {
      let msg = error.message;
      try { msg = (await error.context.json()).error || msg; } catch { /* resposta sem JSON */ }
      throw new Error(msg);
    }
    return data;
  },
};

// =====================================================================
// Backend DEMONSTRAÇÃO — IndexedDB local
// =====================================================================
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('caliburn', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('products')) db.createObjectStore('products', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(store, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const out = fn(t.objectStore(store));
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : out);
    t.onerror = () => reject(t.error);
  });
}

const local = {
  async listProducts({ all = false } = {}) {
    const ps = await tx('products', 'readonly', (s) => s.getAll());
    return ps.filter((p) => all || p.active).sort((a, b) => (b.pinned - a.pinned) || (b.createdAt - a.createdAt));
  },
  getProduct: (id) => tx('products', 'readonly', (s) => s.get(id)),
  async saveProduct(input, onProgress = () => {}) {
    onProgress('Salvando…');
    const now = Date.now();
    const p = { ...blank(), createdAt: now, ...input, id: input.id || uuid(), updatedAt: now };
    await tx('products', 'readwrite', (s) => s.put(p));
    return p;
  },
  deleteProduct: (id) => tx('products', 'readwrite', (s) => s.delete(id)),
  async getSettings() {
    const rows = await tx('settings', 'readonly', (s) => s.getAll());
    const s = { ...DEFAULT_SETTINGS };
    rows.forEach((r) => (s[r.key] = r.value));
    return s;
  },
  saveSettings: (partial) => tx('settings', 'readwrite', (s) => Object.entries(partial).forEach(([key, value]) => s.put({ key, value }))),
  async signIn(_email, pin) {
    if (pin !== String((await local.getSettings()).adminPin)) throw new Error('PIN incorreto.');
    sessionStorage.setItem('cal_admin', '1');
  },
  async signOut() { sessionStorage.removeItem('cal_admin'); },
  async isAdmin() { return sessionStorage.getItem('cal_admin') === '1'; },
  async invokeFunction() {
    throw new Error('Manequim invisível só funciona com o Supabase configurado (modo online).');
  },
};

const api = REMOTE ? remote : local;
export const { listProducts, getProduct, saveProduct, deleteProduct, getSettings, saveSettings, signIn, signOut, isAdmin, invokeFunction } = api;

// ---------- Backup ----------
export async function exportAll() {
  return { version: 2, exportedAt: new Date().toISOString(), settings: await getSettings(), products: await listProducts({ all: true }) };
}
export async function importAll(data) {
  if (!data || !Array.isArray(data.products)) throw new Error('Arquivo inválido');
  for (const p of data.products) await saveProduct(p);
  if (data.settings) { const { adminPin, ...rest } = data.settings; await saveSettings(rest); }
}

// ---------- Produtos de exemplo (somente modo demonstração) ----------
function garmentSVG(kind, color) {
  const shapes = {
    polo: `<path d="M70 40 L100 28 Q120 44 140 28 L170 40 L200 70 L180 92 L165 82 L165 200 L75 200 L75 82 L60 92 L40 70 Z" fill="${color}"/><path d="M108 32 L120 64 L132 32" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3"/><circle cx="120" cy="74" r="2.5" fill="rgba(255,255,255,.5)"/><circle cx="120" cy="86" r="2.5" fill="rgba(255,255,255,.5)"/>`,
    camisa: `<path d="M70 40 L100 28 L120 50 L140 28 L170 40 L205 120 L185 128 L165 90 L165 205 L75 205 L75 90 L55 128 L35 120 Z" fill="${color}"/><path d="M120 50 L120 205" stroke="rgba(0,0,0,.15)" stroke-width="2"/><path d="M100 28 L112 52 L120 50 L128 52 L140 28" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="3"/>`,
    calca: `<path d="M80 30 L160 30 L168 210 L132 210 L120 90 L108 210 L72 210 Z" fill="${color}"/><path d="M80 44 L160 44" stroke="rgba(0,0,0,.2)" stroke-width="3"/>`,
    bermuda: `<path d="M75 50 L165 50 L178 150 L132 158 L120 100 L108 158 L62 150 Z" fill="${color}"/><path d="M75 64 L165 64" stroke="rgba(0,0,0,.2)" stroke-width="3"/>`,
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" fill="#f3f1ec"/><ellipse cx="120" cy="218" rx="70" ry="8" fill="rgba(0,0,0,.08)"/>${shapes[kind]}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export async function seedIfEmpty() {
  if (REMOTE) return;
  if ((await local.listProducts({ all: true })).length) return;
  const demo = [
    ['Polo Piquet Essencial', 'Polos', 159.9, null, 'polo', '#1b1d22', ['P', 'M', 'G', 'GG'], ['Preto']],
    ['Polo Piquet Essencial', 'Polos', 159.9, 139.9, 'polo', '#c8262c', ['P', 'M', 'G', 'GG'], ['Vermelho']],
    ['Camisa Linho Manga Curta', 'Camisas', 219.9, null, 'camisa', '#d8c7a6', ['M', 'G', 'GG'], ['Areia']],
    ['Camisa Social Slim', 'Camisas', 189.9, null, 'camisa', '#5d7fa8', ['P', 'M', 'G'], ['Azul']],
    ['Calça Sarja Chino', 'Calças', 249.9, null, 'calca', '#b89c74', ['38', '40', '42', '44', '46'], ['Cáqui']],
    ['Calça Jeans Slim Escura', 'Jeans', 269.9, 229.9, 'calca', '#24324a', ['38', '40', '42', '44'], ['Azul escuro']],
    ['Bermuda Sarja Clean', 'Bermudas', 149.9, null, 'bermuda', '#c9d8e4', ['38', '40', '42', '44'], ['Azul claro']],
    ['Bermuda Jeans Destroyed', 'Bermudas', 169.9, null, 'bermuda', '#4a6385', ['38', '40', '42'], ['Jeans']],
  ];
  for (const [i, [name, category, price, promoPrice, kind, color, sizes, colors]] of demo.entries()) {
    await local.saveProduct({
      name, category, price, promoPrice, sizes, colors, stock: 10,
      description: 'Produto de exemplo — edite ou exclua no painel.',
      images: [garmentSVG(kind, color)], demo: true, createdAt: Date.now() - i * 1000,
    });
  }
}
