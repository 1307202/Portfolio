# Caliburn Jeans GO — vitrine + painel com IA de foto

Protótipo funcional, 100% estático (HTML/CSS/JS, sem build). Roda no GitHub Pages em `/caliburn/`.

| Arquivo | O que é |
|---|---|
| `index.html` | Vitrine: coleção com filtro/busca, página do produto com tamanho, pedido pelo WhatsApp, lojas, franquia |
| `admin.html` | Painel: login por PIN, visão geral, CRUD de produtos, câmera + Estúdio IA, configurações, backup |
| `js/store.js` | Camada de dados (IndexedDB). **Único arquivo a trocar** para plugar um backend |
| `js/ai.js` | Pipeline de foto: remoção de fundo local → (opcional) manequim invisível generativo → composição de estúdio |
| `worker/ghost-mannequin.js` | Cloudflare Worker que guarda a chave da API e chama o modelo de edição de imagem |

## Estúdio IA — dois modos

1. **Foto de estúdio (grátis, local):** `@imgly/background-removal` roda no navegador, remove fundo/cabide/parede; depois recorta, centraliza em 1:1, aplica fundo padrão e sombra. Funciona com a peça no manequim ou no cabide.
2. **Manequim invisível (generativo, pago por foto):** envia a foto para o worker, que pede ao modelo para remover manequim/pessoa e reconstruir a parte interna da gola. Depois passa pela etapa 1 para padronizar o fundo.

Deploy do worker: ver comentário no topo de `worker/ghost-mannequin.js`, depois colar a URL em Painel → Configurações.

## Limitações conhecidas (leia antes de usar com clientes)

- **Dados ficam no navegador de quem cadastrou.** O cliente não vê os produtos cadastrados no celular do lojista. Para produção: Supabase (Postgres + Storage + Auth) reimplementando as funções de `js/store.js`.
- **O PIN não é segurança real**: está no IndexedDB do próprio aparelho. Com backend, use autenticação de verdade.
- **Na IA generativa, revise toda foto antes de publicar**: ela pode alterar logo, botões ou textura. Isso vira problema de produto anunciado diferente do entregue.
- Primeira remoção de fundo baixa ~40 MB de modelo (fica em cache depois).
