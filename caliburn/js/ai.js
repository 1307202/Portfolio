// Pipeline de tratamento de foto do produto.
//
// Etapa 1 — Remoção de fundo (LOCAL, gratuita): roda no próprio navegador com
//           @imgly/background-removal. Remove fundo, cabide, parede, chão.
// Etapa 2 — Manequim invisível (IA GENERATIVA, opcional): envia a foto para um
//           servidor que pede a um modelo de
//           edição de imagem para remover manequim/pessoa e reconstruir a parte
//           interna da gola. Roda na Edge Function do Supabase
//           (supabase/functions/ghost-mannequin) — a chave nunca vai ao navegador.
// Etapa 3 — Composição de estúdio (LOCAL): recorta, centraliza em 1:1, aplica
//           fundo neutro e sombra suave, padronizando todas as fotos da loja.

import { invokeFunction } from './store.js';
import { GHOST_FUNCTION } from './config.js';

const BG_REMOVAL_URL = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm';
let bgLib = null;

export async function fileToDataURL(file, maxSide = 1600) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * scale);
  c.height = Math.round(bitmap.height * scale);
  c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.92);
}

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Falha ao carregar imagem'));
    img.src = src;
  });
}

const blobToDataURL = (blob) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });

export async function removeBackground(dataURL, onProgress = () => {}) {
  if (!bgLib) {
    onProgress('Baixando modelo de IA (só na primeira vez, ~40 MB)…');
    try {
      bgLib = await import(/* @vite-ignore */ BG_REMOVAL_URL);
    } catch (e) {
      throw new Error('Não foi possível carregar o módulo de IA. Verifique a internet e tente de novo.');
    }
  }
  const blob = await bgLib.removeBackground(dataURL, {
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      if (total) onProgress(`Preparando IA: ${Math.round((current / total) * 100)}%`);
    },
  });
  return blobToDataURL(blob);
}

export async function ghostMannequin(dataURL, onProgress = () => {}) {
  onProgress('IA criando o manequim invisível (10–30 s)…');
  const { image } = await invokeFunction(GHOST_FUNCTION, { image: dataURL });
  if (!image) throw new Error('A IA não devolveu imagem.');
  return image;
}

// Encontra a caixa dos pixels não transparentes para recortar sobras.
function alphaBBox(ctx, w, h) {
  const { data } = ctx.getImageData(0, 0, w, h);
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  return maxX < 0 ? { x: 0, y: 0, w, h } : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

export async function composeStudio(cutoutDataURL, { bg = '#f3f1ec', size = 1200, padding = 0.1, shadow = true } = {}) {
  const img = await loadImg(cutoutDataURL);
  const src = document.createElement('canvas');
  src.width = img.naturalWidth; src.height = img.naturalHeight;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0);
  const box = alphaBBox(sctx, src.width, src.height);

  const out = document.createElement('canvas');
  out.width = out.height = size;
  const ctx = out.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const avail = size * (1 - padding * 2);
  const scale = Math.min(avail / box.w, avail / box.h);
  const dw = box.w * scale, dh = box.h * scale;
  const dx = (size - dw) / 2, dy = (size - dh) / 2;

  if (shadow) {
    const g = ctx.createRadialGradient(size / 2, dy + dh, 0, size / 2, dy + dh, dw * 0.55);
    g.addColorStop(0, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(0, dy + dh);
    ctx.scale(1, 0.12);
    ctx.translate(0, -(dy + dh));
    ctx.fillStyle = g;
    ctx.fillRect(0, dy + dh - dw * 0.55, size, dw * 1.1);
    ctx.restore();
    ctx.shadowColor = 'rgba(0,0,0,0.12)';
    ctx.shadowBlur = size * 0.02;
    ctx.shadowOffsetY = size * 0.008;
  }
  ctx.drawImage(src, box.x, box.y, box.w, box.h, dx, dy, dw, dh);
  return out.toDataURL('image/webp', 0.9);
}

// Fluxo completo usado pelo painel. Retorna { cutout, image, mode, warning }.
// mode 'ghost' tenta a IA generativa; se ela falhar, cai para 'studio' e avisa.
export async function processPhoto(dataURL, { mode = 'studio', bg, onProgress = () => {} } = {}) {
  let src = dataURL, used = mode, warning = '';
  if (mode === 'ghost') {
    try { src = await ghostMannequin(dataURL, onProgress); }
    catch (e) { used = 'studio'; warning = `Manequim invisível indisponível (${e.message}). Usei a foto de estúdio.`; }
  }
  onProgress('Removendo fundo…');
  const cutout = await removeBackground(src, onProgress);
  onProgress('Montando foto de estúdio…');
  return { cutout, image: await composeStudio(cutout, { bg }), mode: used, warning };
}
