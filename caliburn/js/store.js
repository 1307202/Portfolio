// Camada de dados compartilhada entre a vitrine (index.html) e o painel (admin.html).
// Protótipo: grava no IndexedDB do navegador. Para produção, troque as funções
// deste arquivo por chamadas a um backend (ex.: Supabase) mantendo a mesma interface.

const DB_NAME = 'caliburn';
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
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
    const s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : out);
    t.onerror = () => reject(t.error);
  });
}

// crypto.randomUUID só existe em HTTPS/localhost; fallback para HTTP comum (ex.: IP da rede local).
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

export const CATEGORIES = ['Polos', 'Camisas', 'Calças', 'Jeans', 'Bermudas', 'Acessórios'];
export const SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XG', '36', '38', '40', '42', '44', '46', '48'];

export const DEFAULT_SETTINGS = {
  storeName: 'Caliburn Jeans',
  whatsapp: '',            // somente dígitos, com DDI+DDD. Ex.: 5562999999999
  adminPin: '1234',
  aiEndpoint: '',          // URL do worker de manequim invisível (opcional)
  bgColor: '#f3f1ec',
};

export async function getSettings() {
  const rows = await tx('settings', 'readonly', (s) => s.getAll());
  const obj = { ...DEFAULT_SETTINGS };
  rows.forEach((r) => (obj[r.key] = r.value));
  return obj;
}

export async function saveSettings(partial) {
  await tx('settings', 'readwrite', (s) => {
    Object.entries(partial).forEach(([key, value]) => s.put({ key, value }));
  });
}

export async function listProducts() {
  const all = await tx('products', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => (b.pinned - a.pinned) || (b.createdAt - a.createdAt));
}

export async function getProduct(id) {
  return tx('products', 'readonly', (s) => s.get(id));
}

export async function saveProduct(p) {
  const now = Date.now();
  const product = {
    id: p.id || uid(),
    createdAt: p.createdAt || now,
    updatedAt: now,
    name: '', category: CATEGORIES[0], price: 0, promoPrice: null,
    description: '', sizes: [], colors: [], stock: 0,
    images: [], active: true, pinned: false,
    ...p,
  };
  await tx('products', 'readwrite', (s) => s.put(product));
  return product;
}

export async function deleteProduct(id) {
  await tx('products', 'readwrite', (s) => s.delete(id));
}

export async function exportAll() {
  return { version: 1, exportedAt: new Date().toISOString(), settings: await getSettings(), products: await listProducts() };
}

export async function importAll(data) {
  if (!data || !Array.isArray(data.products)) throw new Error('Arquivo inválido');
  await tx('products', 'readwrite', (s) => data.products.forEach((p) => s.put(p)));
  if (data.settings) {
    const { adminPin, ...rest } = data.settings; // não sobrescreve o PIN local
    await saveSettings(rest);
  }
}

export const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Produtos de exemplo, com ilustrações SVG (sem fotos reais), só para a vitrine não abrir vazia.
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
  const existing = await listProducts();
  if (existing.length) return;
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
    await saveProduct({
      name, category, price, promoPrice, sizes, colors, stock: 10,
      description: 'Produto de exemplo — fabricação própria. Edite ou exclua no painel.',
      images: [garmentSVG(kind, color)], demo: true, createdAt: Date.now() - i * 1000,
    });
  }
}
