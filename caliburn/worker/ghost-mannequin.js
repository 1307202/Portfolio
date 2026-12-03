// Cloudflare Worker — proxy para IA generativa de "manequim invisível".
//
// Por que existe: a chave da API NÃO pode ficar no navegador (qualquer pessoa
// que abrir o painel conseguiria copiá-la). O painel envia a foto para cá; este
// worker chama o modelo de edição de imagem e devolve o resultado.
//
// Deploy:
//   npm i -g wrangler
//   wrangler secret put GEMINI_API_KEY
//   wrangler secret put ALLOWED_ORIGIN     (ex.: https://1307202.github.io)
//   wrangler deploy worker/ghost-mannequin.js --name caliburn-ghost
// Depois cole a URL do worker em Painel → Configurações → Endpoint de IA.
//
// O modelo é configurável por variável GEMINI_MODEL (padrão abaixo). Verifique
// na documentação do Google qual modelo de edição de imagem está disponível
// na sua conta — nomes mudam com frequência.

const DEFAULT_MODEL = 'gemini-2.5-flash-image';

const PROMPT = `You are a professional e-commerce photo retoucher.
Create a "ghost mannequin" (invisible mannequin) product photo from this image:
- Remove any person, mannequin, hanger, hands and body parts completely.
- Keep the garment exactly as it is: same color, fabric texture, stitching, buttons, logos, prints and proportions. Do not invent or change details.
- Where the neck/body was, show the inside back of the garment (inner collar and inner fabric), as in a real ghost mannequin shot.
- Keep the garment's natural 3D worn shape, front view, centered.
- Plain pure white background, no shadow, no text.`;

function cors(origin, allowed) {
  const ok = !allowed || origin === allowed;
  return {
    'Access-Control-Allow-Origin': ok ? origin || '*' : 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const headers = cors(origin, env.ALLOWED_ORIGIN);
    if (req.method === 'OPTIONS') return new Response(null, { headers });
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers });
    if (env.ALLOWED_ORIGIN && origin !== env.ALLOWED_ORIGIN) return new Response('Forbidden', { status: 403, headers });

    const { image } = await req.json();
    const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(image || '');
    if (!m) return new Response('Envie { image: dataURL }', { status: 400, headers });
    if (m[2].length > 8_000_000) return new Response('Imagem muito grande', { status: 413, headers });

    const model = env.GEMINI_MODEL || DEFAULT_MODEL;
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inlineData: { mimeType: m[1], data: m[2] } }] }],
        generationConfig: { responseModalities: ['IMAGE'] },
      }),
    });
    if (!r.ok) return new Response(`Erro do provedor: ${r.status} ${await r.text()}`, { status: 502, headers });

    const json = await r.json();
    const part = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!part) return new Response('Modelo não retornou imagem', { status: 502, headers });

    const out = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    return new Response(JSON.stringify({ image: out }), { headers: { ...headers, 'Content-Type': 'application/json' } });
  },
};
