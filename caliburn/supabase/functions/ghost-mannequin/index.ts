// Supabase Edge Function — "manequim invisível" por IA generativa.
//
// Só administradores logados conseguem chamar (verifica o JWT + tabela admins),
// e a chave da API fica como segredo do Supabase, nunca no navegador.
//
// Deploy:
//   supabase secrets set GEMINI_API_KEY=xxxxx
//   supabase secrets set GEMINI_MODEL=gemini-2.5-flash-image   (opcional; confira o nome atual na doc do Google)
//   supabase functions deploy ghost-mannequin

import { createClient } from 'npm:@supabase/supabase-js@2';

const PROMPT = `You are a professional e-commerce photo retoucher.
Create a "ghost mannequin" (invisible mannequin) product photo from this image:
- Remove any person, mannequin, hanger, hands and body parts completely.
- Keep the garment exactly as it is: same color, fabric texture, stitching, buttons, logos, prints and proportions. Do not invent or change details.
- Where the neck/body was, show the inside back of the garment (inner collar and inner fabric), as in a real ghost mannequin shot.
- Keep the garment's natural 3D worn shape, front view, centered.
- Plain pure white background, no shadow, no text.`;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: isAdmin, error: authErr } = await supabase.rpc('is_admin');
  if (authErr || !isAdmin) return json({ error: 'Acesso restrito a administradores' }, 403);

  const { image } = await req.json().catch(() => ({}));
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(image ?? '');
  if (!m) return json({ error: 'Envie { image: dataURL }' }, 400);
  if (m[2].length > 8_000_000) return json({ error: 'Imagem muito grande' }, 413);

  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash-image';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY') ?? '' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inlineData: { mimeType: m[1], data: m[2] } }] }],
      generationConfig: { responseModalities: ['IMAGE'] },
    }),
  });
  if (!r.ok) return json({ error: `Provedor de IA respondeu ${r.status}`, detail: (await r.text()).slice(0, 500) }, 502);

  const out = await r.json();
  const part = out?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: unknown }) => p.inlineData);
  if (!part) return json({ error: 'A IA não devolveu imagem (pode ter recusado a foto). Tente outra foto.' }, 502);
  return json({ image: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}` });
});
