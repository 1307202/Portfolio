# Caliburn Jeans GO — vitrine + painel do lojista com IA de foto

Site estático (HTML/CSS/JS, sem build) + Supabase como servidor (banco, fotos, login e IA).

## Fluxo do lojista

1. Abre `admin.html` no celular e entra com e-mail e senha.
2. Toca em **📸 Fotografar peça**: a câmera abre.
3. A foto é tratada **automaticamente**:
   - **👻 Manequim invisível** (padrão): a IA generativa remove manequim/pessoa e reconstrói a gola por dentro, depois o fundo é padronizado.
   - **🖼️ Só tirar o fundo**: remove fundo/parede/cabide no próprio celular, sem custo.
   - Se a IA generativa falhar, o painel cai sozinho para "só tirar o fundo" e avisa.
4. Preenche nome, preço e tamanhos → **🚀 Publicar no site**.
5. A foto sobe para o Storage, o produto é gravado no banco e **aparece na vitrine para qualquer cliente**.

Tocar na foto tratada abre o comparativo antes × depois, com troca de cor de fundo e opção de usar a original.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Vitrine pública: coleção, filtro, busca, página do produto, pedido pelo WhatsApp, lojas, franquia |
| `admin.html` | Painel: fotografar e publicar, lista de produtos, resumo, configurações |
| `js/config.js` | **Única configuração**: URL e chave pública do Supabase |
| `js/store.js` | Dados: Supabase (online) ou IndexedDB (modo demonstração) |
| `js/ai.js` | Tratamento de foto: remoção de fundo local, manequim invisível, composição de estúdio |
| `supabase/schema.sql` | Tabelas, regras de acesso e bucket de fotos |
| `supabase/functions/ghost-mannequin/` | Função de IA (a chave da API fica só no servidor) |
| `vendor/supabase.js` | Biblioteca do Supabase (v2.120.0), local para não depender de CDN |

## Colocar no ar (≈20 min)

1. Crie um projeto em supabase.com (plano grátis serve para começar).
2. **SQL Editor** → cole `supabase/schema.sql` → Run.
3. **Authentication → Providers → Email**: desative "Allow new users to sign up".
4. **Authentication → Users → Add user**: crie o usuário do lojista. Copie o UUID dele e rode no SQL Editor:
   `insert into public.admins (user_id) values ('UUID-AQUI');`
5. **Project Settings → API**: copie *Project URL* e *anon public key* para `js/config.js`.
6. IA de manequim invisível (opcional, paga por foto):
   ```
   supabase secrets set GEMINI_API_KEY=sua-chave
   supabase functions deploy ghost-mannequin
   ```
   Confira na documentação do Google o nome atual do modelo de edição de imagem (variável `GEMINI_MODEL`).
7. Publique (GitHub Pages já serve esta pasta em `/caliburn/`).
8. No painel → Ajustes, cadastre o WhatsApp da loja.

Sem os passos 1–5 o site roda em **modo demonstração**: dados só no aparelho e os clientes não veem nada. O painel mostra um aviso amarelo nesse caso.

## Segurança

- A chave `anon` em `config.js` é pública por design. Quem protege os dados são as regras RLS do `schema.sql`: visitante só lê produtos ativos, e só quem está na tabela `admins` grava, apaga ou envia fotos.
- A chave da IA fica nos *secrets* do Supabase. A função recusa quem não é admin, para ninguém gastar seus créditos.
- Nunca coloque a `service_role key` no site.

## Limitações

- **Revise toda foto gerada pela IA antes de publicar**: ela pode alterar logo, botões ou textura.
- A primeira remoção de fundo baixa ~40 MB de modelo no celular (fica em cache depois).
- Não há pagamento online: o pedido vai pelo WhatsApp.
