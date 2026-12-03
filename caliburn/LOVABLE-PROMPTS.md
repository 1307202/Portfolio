# Caliburn Jeans no Lovable: prompts para colar

Como usar: em lovable.dev, crie um projeto novo e cole **um prompt por vez**, na ordem.
Espere o Lovable terminar e confira o resultado antes de mandar o próximo.
Os prompts 1 e 2 funcionam sem Supabase. Os prompts 3 e 4 são para quando você conectar o Supabase
(botão "Supabase" no topo do editor do Lovable).

---

## Prompt 1: Vitrine (site do cliente)

```
Crie o site da loja de moda masculina "Caliburn Jeans GO", em português do Brasil, mobile-first.

Identidade visual:
- Azul marinho #1d3557 (principal), azul escuro #12233b, fundo areia #f3f1ec, branco, detalhe dourado #b8925a.
- Títulos em caixa alta com a fonte Oswald; textos com Inter.
- Visual limpo, de loja de roupa premium. Botões de WhatsApp em verde #1fa855.

Página inicial com:
1. Cabeçalho fixo: logo em texto "CALIBURN" + "JEANS · GO" pequeno ao lado; links Produtos, Lojas, Seja um franqueado; botão verde "WhatsApp".
2. Hero azul marinho: título "Moda masculina de fabricação própria", subtítulo "Polos, camisas, calças e bermudas feitas por nós. Do corte ao acabamento, sem intermediário — por isso o preço é justo.", botões "Ver coleção" e "Como chegar". Ao lado, 3 cartões: "GO·MT·MG / Presença em 3 estados", "2 / Lojas em Goiânia", "8h–18h / Segunda a sábado".
3. Seção "Coleção": filtro por categoria em chips (Todos, Polos, Camisas, Calças, Jeans, Bermudas, Acessórios — mostrar só as que têm produto), campo de busca por nome e grade de produtos (2 colunas no celular, 4 no computador). Cada cartão: foto quadrada com fundo areia, categoria pequena em caixa alta, nome + primeira cor, preço em R$. Se houver preço promocional menor que o preço: selo "OFERTA", preço antigo riscado e preço novo.
4. Ao clicar no produto, abrir uma janela centralizada com: galeria de fotos (miniaturas se houver mais de uma), categoria, nome, preço, descrição, botões de tamanho (selecionar um), cores, estoque ("Últimas N unidades" se ≤3, "Em estoque", ou "Sob encomenda" se 0) e botão "Pedir pelo WhatsApp". Esse botão exige escolher o tamanho e abre https://wa.me/NUMERO?text= com a mensagem "Olá! Quero o produto: NOME (COR), tamanho X — R$ PREÇO."
5. Faixa areia com 3 itens: "✂️ Fabricação própria", "📍 Atendimento no atacado e varejo — Shopping Mega Moda e Shopping 18, região da 44", "💬 Pedido pelo WhatsApp".
6. Seção "Nossas lojas" com 2 cartões, cada um com botão "Abrir no mapa" (link do Google Maps):
   - Shopping Mega Moda — Via Tulipa, piso 01 — Goiânia, GO — Segunda a sábado, 8h às 18h
   - Shopping 18 — Entrada 4 — Goiânia, GO — Segunda a sábado, 8h às 18h
7. Bloco azul escuro "Seja um franqueado" com botão de WhatsApp "Quero saber mais".
8. Rodapé com "© ANO Caliburn Jeans GO" e link discreto "Área do administrador" para /admin.

Por enquanto use 8 produtos de exemplo (polos, camisas, calças, jeans, bermudas) com imagens placeholder.
O número de WhatsApp deve vir de uma configuração (deixe um valor de exemplo).
```

---

## Prompt 2: Painel do lojista

```
Crie a área /admin para o lojista, pensada para ser usada no CELULAR.

Navegação: no celular, barra fixa no topo com "📸 Fotografar", "Produtos", "Resumo", "Ajustes". No computador, menu lateral azul escuro com o botão "📸 Fotografar peça" em destaque, mais um link "Ver site ↗" e "Sair".

Tela "Fotografar peça" (é a tela inicial do painel):
- Seletor com duas opções: "👻 Manequim invisível" e "🖼️ Só tirar o fundo".
- Botão grande azul "📷 Tirar foto da peça — A IA trata a foto automaticamente". Ele usa <input type="file" accept="image/*" capture="environment">, que abre a câmera traseira do celular. Abaixo, o link "ou escolher da galeria" (várias fotos).
- Assim que a foto é tirada, ela aparece numa grade com um indicador de carregamento por cima e o texto do passo atual ("Removendo fundo…"). Ao terminar, mostra a foto tratada com o selo "✨ Fundo removido" ou "👻 Manequim invisível". A primeira foto recebe o selo "CAPA"; as outras têm o botão "★ Capa", e todas têm 🗑 para remover.
- Tocar numa foto tratada abre o comparativo "antes × depois" com um controle deslizante, a troca de cor de fundo (areia, branco, cinza azulado, azul marinho) e os botões "Usar foto original" e "Usar tratada".
- Caixa de dicas: "Peça vestida no manequim, de frente, inteira no quadro. Fundo liso e contrastante; luz de frente. Compare com a original antes de publicar — a IA pode alterar logo, botão ou textura."
- Formulário: Nome da peça*, Preço*, Preço promocional, Categoria, Estoque, Tamanhos (chips PP P M G GG XG 36 38 40 42 44 46 48, seleção múltipla), Cores (separadas por vírgula), Descrição, "Mostrar no site" (ligado por padrão), "Fixar no topo 📌".
- Barra fixa embaixo: à esquerda o status ("IA tratando 1 foto…" / "Falta: foto, nome, preço" / "✅ Pronto para publicar"); à direita o botão "🚀 Publicar no site", desativado enquanto alguma foto estiver sendo processada.
- Depois de publicar: tela com a foto, "✅ Publicado! A peça já aparece no site para os clientes." e os botões "📸 Fotografar próxima peça" e "Ver no site ↗".

Tratamento da foto, "Só tirar o fundo" (roda no navegador, de graça):
1. Reduzir a foto para no máximo 1600 px no maior lado.
2. Remover o fundo com a biblioteca @imgly/background-removal (no navegador).
3. Recortar a área transparente, centralizar a peça num quadrado de 1200×1200 com 10% de margem, preencher com a cor de fundo escolhida (padrão #f3f1ec) e colocar uma sombra suave e elíptica embaixo da peça.
4. Exportar em WebP com qualidade 0.9.

"Manequim invisível" ainda não deve funcionar: mostre a opção desativada, com a explicação "Disponível após conectar o Supabase".

Outras telas:
- Produtos: tabela com miniatura, nome, preço, status clicável "No site"/"Oculto", Editar (abre a mesma tela de fotografar já preenchida) e 🗑 Excluir (pede confirmação).
- Resumo: cartões com total de produtos, quantos estão no site, em promoção e sem estoque; lista de estoque baixo (≤3); alerta se o WhatsApp não estiver configurado.
- Ajustes: WhatsApp da loja (só números, com DDI e DDD, ex.: 5562999999999) e cor de fundo padrão das fotos.

Por enquanto pode salvar os dados localmente; no próximo passo vamos ligar no Supabase.
```

---

## Prompt 3: Ligar no Supabase (depois de conectar o Supabase no Lovable)

```
Agora conecte tudo ao Supabase, para que o que o lojista publicar apareça na hora para qualquer cliente.

Banco:
- Tabela products: id uuid, created_at, updated_at, name, category, price numeric(10,2) > 0, promo_price numeric(10,2) nulo, description, sizes text[], colors text[], stock int >= 0, images text[] (URLs públicas), active boolean (padrão true), pinned boolean.
- Tabela settings (key text primary key, value jsonb) para o WhatsApp e a cor de fundo.
- Tabela admins (user_id uuid referenciando auth.users) e a função is_admin().

Segurança (RLS):
- Visitante sem login só lê produtos com active = true e lê settings.
- Somente usuários que estão em admins podem inserir, editar e excluir produtos e settings.
- Bucket de Storage "produtos" público para leitura; upload e exclusão só para admins; limite de 5 MB; apenas webp, jpeg e png.

Login do /admin: e-mail e senha pelo Supabase Auth, sem cadastro público. Se o usuário logado não estiver em admins, deslogue e mostre "Este usuário não é administrador."

Publicar: enviar cada foto tratada para o Storage em produtos/{id_do_produto}/{uuid}.webp, salvar as URLs em images e gravar o produto.
Ao editar e remover uma foto, ou ao excluir um produto, apagar também os arquivos do Storage.
A vitrine passa a ler os produtos do Supabase (fixados primeiro, depois os mais recentes) e remova os produtos de exemplo.
```

Depois do prompt 3, no Supabase: em Authentication → Users → Add user, crie o usuário do lojista. Depois peça ao Lovable: "adicione o usuário EMAIL na tabela admins".

---

## Prompt 4: Manequim invisível com IA (opcional, pago por foto)

```
Ative a opção "👻 Manequim invisível".

Crie uma Edge Function "ghost-mannequin" que:
- Só aceita chamadas de usuários logados que sejam admins (verificar com is_admin()); caso contrário, retornar 403.
- Recebe { image: dataURL } e recusa imagens acima de ~6 MB.
- Envia a imagem para um modelo de edição de imagem com o prompt abaixo e devolve { image: dataURL }.
- A chave da API fica nos secrets do Supabase, nunca no navegador.

Prompt para o modelo:
"You are a professional e-commerce photo retoucher. Create a ghost mannequin (invisible mannequin) product photo from this image: remove any person, mannequin, hanger, hands and body parts completely. Keep the garment exactly as it is: same color, fabric texture, stitching, buttons, logos, prints and proportions — do not invent or change details. Where the neck/body was, show the inside back of the garment (inner collar), as in a real ghost mannequin shot. Keep the natural 3D worn shape, front view, centered. Plain pure white background, no shadow, no text."

No painel, com essa opção marcada: primeiro chamar a função e depois aplicar o mesmo tratamento de "Só tirar o fundo" (remover fundo, centralizar, fundo padrão, sombra).
Se a função falhar, usar automaticamente só a remoção de fundo e avisar: "Manequim invisível falhou. Usei só a remoção de fundo."
```
