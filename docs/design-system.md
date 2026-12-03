# Eu Fitness: design system

> Cópia em texto do design system "Eu Fitness" do claude.ai (https://claude.ai/artifact/StcbpgFFTTMneVrUNV26Pe), de 03/12/2026. No código, os tokens de cor e fonte estão em `app/assets/css/main.css` (Tailwind: `bg-ink`, `text-lime`, `border-line`…); as classes `.ef-*` citadas abaixo existem só no design system, no app use as equivalentes do Tailwind e `.field`, `.btn-primary`, `.btn-ghost`, `.chip`.

App de treino e dieta para personais e seus alunos, com um agente de IA que monta rascunhos que o profissional aprova. Escuro, rápido e com cara de app fitness premium: números grandes, limão neon no que importa e violeta em tudo que vem da IA.

Este design system foi tirado do código do app (`app/assets/css/main.css`, componentes em `app/components/`, repositório `lafemmelingeriesrenda-bit/eufitness`, commit `3792835`) e das telas desenhadas e aprovadas (Gestão do personal e Modelos de treino). No app, os estilos são escritos em Tailwind 4 com estes mesmos tokens (`bg-ink`, `text-lime`, `border-line`…); os exemplos daqui usam as classes `.ef-*` de `components/bundle.css`, que reproduzem o mesmo visual em CSS puro.

## Princípios

1. **O que importa brilha, o resto some.** Fundo `ink` quase preto, cartões `card` um tom acima, bordas `line` finas. A cor forte (`lime`) aparece só no botão principal, no que está selecionado e no que está em dia.
2. **Violeta é a IA, e só ela.** Todo bloco, ícone ou selo que vem do agente usa `violet` / `violet-soft` sobre `violet-deep`, com borda `violet-line`. Quem olha a tela sabe na hora o que foi a máquina que sugeriu.
3. **1 ou 2 toques.** Ações do dia a dia (registrar pagamento, cobrar, desmarcar aula) abrem uma janela de baixo com tudo já preenchido, ou acontecem direto, com aviso rápido e **Desfazer**. Não pergunte "tem certeza?" para o que dá para desfazer.
4. **Nada chega ao aluno sem aprovação.** O app sempre mostra o estado: "Rascunho do agente", "Ainda não enviado ao aluno", "Enviado em 03/12".
5. **Celular primeiro.** Telas de até 480px, margem lateral `space-5`, botão principal da largura toda e fixo embaixo quando é a ação da tela. No computador o conteúdo fica centralizado (até 880px) e as janelas viram caixas no centro.

## Voz e textos

- Português do Brasil, curto e direto, falando com "você". Sem jargão técnico: "Aprovar e enviar", não "Publicar versão".
- Use o primeiro nome do aluno: "Rascunho pronto. Marina só recebe depois da sua aprovação."
- Botões dizem o que acontece: **Recebi**, **Cobrar**, **Usar este modelo**, **Salvar como modelo**.
- Rótulos de seção em MAIÚSCULAS pequenas (estilo `rotulo`): "COBRAR HOJE", "COMBINAM COM MARINA".
- Erros dizem o que fazer: "Escreva o que a IA deve ajustar.", não "Campo inválido".
- Datas no formato 03/12/2026 e horas 06:00; dinheiro R$ 220,00.
- Emoji raramente, e só em comemoração do aluno ("Treino concluído! 💪"). Nunca em botões ou rótulos.

## Cores

Um tema só, escuro. Fundo sempre `ink`; superfícies em degraus: `ink` → `card` → `raised` (janelas). Separe com borda `line`, não com sombra.

| Papel | Token | Uso |
|---|---|---|
| Destaque | `lime` | Botão principal (texto `ink`), filtro selecionado, situação em dia, progresso |
| Agente | `violet`, `violet-soft`, `violet-deep`, `violet-line` | Só o que é da IA |
| Atenção | `orange`, `orange-soft`, `orange-tint`, `orange-line` | Vence em breve, alterações não enviadas, avisos para o profissional |
| Erro | `danger` | Vencido, erro, apagar |
| Texto | `text`, `muted`, `faint` | Principal, apoio, dica |

Situação do aluno (avatar e selos): **em dia** `lime`, **vence em breve** `orange`, **vencido** `danger`. Sempre com texto junto ("Vence em 3 dias"), nunca só a cor.

`faint` fica abaixo de 4,5:1 sobre `card` e `raised`: use só em dica, placeholder e rótulos em negrito, nunca em informação importante.

## Tipografia

- **Unbounded** (`--font-display`, pesos 500–700) para títulos e números grandes: `numero-grande` 32px, `titulo-tela` 26px, `titulo` 22px, `titulo-secao` 20px, `titulo-janela` 18px.
- **Inter** (`--font-sans`, 400–800) para todo o resto. O mais usado é `corpo-sm` (14px); `legenda` (12px) para notas; `botao` (17px, 800) no botão principal.
- As duas vêm do Google Fonts (`Inter:wght@400;500;600;700;800`, `Unbounded:wght@500;600;700`).

## Espaço e forma

- Margem lateral `space-5` (20px); entre seções da tela `space-tela` (22px); dentro de cartão `space-3`/`space-4`.
- Tudo é bem arredondado: campos e botão principal `radius-campo` (18px), cartões `radius-cartao` (20px), bloco do agente `radius-destaque` (26px), janela `radius-janela` (28px), selos e chips `radius-pilula`.
- Alvos de toque com pelo menos 40px de altura (`.ef-btn-ghost`); o botão principal tem 58px.
- Sem sombras, exceto `sombra-aviso` no aviso rápido.

## Logo

A marca é **um anel de progresso** quase fechado em `lime`, com **o ponto da IA** em `violet` no espaço que falta: o progresso do aluno com a IA acompanhando. Escolhida em 03/12/2026 (opção B do canvas "Eu Fitness — Logo").

- **Marca** (`public/logo.svg` no app; componente `AppLogo`): anel `lime`, ponto `violet`, sobre fundo `ink`, `card` ou `deep`. Sobre fundo claro use `marca-fundo-claro.svg` (anel `ink`, ponto `violet`): limão sobre branco não aparece.
- **Logo com o nome** (`logo-horizontal.svg`): marca + "Eu Fitness" em Unbounded 600, texto `text`. O espaço entre marca e nome é cerca de 1/5 da altura da marca.
- **Ícone do app** (`icone-app.svg`, `icone-app-1024.png`): fundo `ink`, marca a 72% do lado. No app, `public/` tem o favicon, o ícone do iPhone e os do Android; o componente é `AppLogo`.
- Tamanho mínimo da marca: 16px (aba do navegador). Abaixo de 24px, sem o nome ao lado.
- Não mude as cores, não gire o anel, não tire o ponto. Os três anéis da tela de login são só decoração, nunca a logo.

## Ícones

Ícones de traço simples, 24×24, traço 2.2 com pontas redondas, cor do texto ao redor (`currentColor` no app). Tamanhos: 20px padrão, 16–18px dentro de botões e selos, 22px no botão voltar. Os 29 ícones estão em **Assets → Icones**. O `sparkle` (brilho) é o ícone do agente e aparece sempre em violeta.

## Desenho das telas

- **Topo:** botão redondo de voltar (44px, borda `line`) + subtítulo em `muted` 13px + título `titulo` em Unbounded.
- **Listas:** cartões `.ef-item` empilhados com `space-2`; o que combina ou pede ação ganha borda limão translúcida.
- **Estados vazios** dizem o próximo passo e têm o botão para ele ("Nenhum modelo da assessoria ainda. Monte um treino e toque em Salvar como modelo").
- **Rodapé de ação** fixo embaixo, com o botão principal e uma linha de legenda explicando a consequência ("Ao aprovar, você assina este plano como personal de Marina.").

## Não faça

- Tema claro, degradês azul-roxo, sombras pesadas, cartões com borda colorida só de um lado.
- Violeta em algo que não é da IA; limão em mais de uma ação por tela.
- Confirmações "tem certeza?" para o que dá para desfazer.
- Textos longos em botões ou rótulos técnicos.

## Tokens

### Cores

| Token | Valor | Uso |
|---|---|---|
| `ink` | `#0b0d10` | Fundo de todas as telas. O app só tem tema escuro. |
| `deep` | `#050607` | Fundo mais fundo: atrás de janelas e áreas de destaque. |
| `card` | `#15181d` | Cartões, campos e botões contornados sobre ink. |
| `raised` | `#1a1e24` | Janelas que sobem de baixo (BottomSheet) e o que fica por cima de um cartão. |
| `line` | `#262b33` | Bordas de cartões, campos e divisórias, sempre 1px. |
| `text` | `#f3f5f7` | Texto principal sobre ink, card e raised (17,8:1 sobre ink). Também é o fundo do aviso rápido. |
| `muted` | `#9aa3ae` | Texto de apoio: legendas, subtítulos, descrições (7,6:1 sobre ink, 6,6:1 sobre raised). |
| `faint` | `#6f7883` | Só para dicas e rótulos secundários grandes ou em negrito. ATENÇÃO: 4,35:1 sobre ink e 3,7:1 sobre raised, abaixo de 4,5:1 para texto pequeno; não use em informação importante. |
| `lime` | `#c6f432` | Destaque principal: botão principal, item selecionado, o que está em dia, números de progresso. Texto sobre lime é sempre ink (15:1). |
| `lime-soft` | `#e2ff8a` | Limão claro para brilhos e detalhes sobre fundos limão. |
| `lime-tint` | `rgba(198, 244, 50, 0.14)` | Fundo de selos positivos (Enviado, Em dia), com texto lime. |
| `violet` | `#8b7cff` | Tudo que é do agente de IA: ícones, anel, destaque. Nunca use violeta para outra coisa. |
| `violet-soft` | `#c9c1ff` | Texto e rótulos do agente sobre violet-deep (10:1). |
| `violet-deep` | `#1a1630` | Fundo dos blocos do agente (Agente, Pedir à IA, Rascunho do agente). |
| `violet-line` | `#3b3370` | Borda dos blocos do agente. |
| `orange` | `#ff8a3d` | Atenção: vence em breve, alterações não enviadas, avisos para o profissional. |
| `orange-soft` | `#ffb98a` | Texto laranja sobre fundos escuros e sobre orange-tint (10:1). |
| `orange-tint` | `rgba(255, 138, 61, 0.16)` | Fundo de selos e blocos de atenção. |
| `orange-line` | `rgba(255, 138, 61, 0.35)` | Borda dos blocos de atenção (Confira antes de aprovar). |
| `danger` | `#ff5c5c` | Erro, vencido, apagar. Sempre junto de texto, nunca só a cor (6,4:1 sobre ink). |

### Texto

| Estilo | Fonte | Tamanho / linha | Peso | Uso |
|---|---|---|---|---|
| `numero-grande` | display | 32px / 36px | 600 | Números de destaque no painel e no financeiro. |
| `titulo-tela` | display | 26px / 30px | 600 | Saudação e título principal da tela. |
| `titulo` | display | 22px / 28px | 600 | Título de página. |
| `titulo-secao` | display | 20px / 26px | 600 | Título de página interna e chamadas do agente. |
| `titulo-janela` | display | 18px / 24px | 600 | Título de janela (BottomSheet) e de cartão grande. |
| `botao` | sans | 17px / 22px | 800 | Botão principal. |
| `corpo` | sans | 15px / 22px | 400 | Texto corrido e campos. |
| `corpo-sm` | sans | 14px / 20px | 400 | O tamanho mais usado: listas, descrições, botões contornados. |
| `forte-sm` | sans | 14px / 20px | 600 | Nome em listas e rótulos de campo. |
| `legenda` | sans | 12px / 16px | 400 | Notas de rodapé e detalhes. |
| `rotulo` | sans | 12px / 16px | 700 | Rótulo de seção em MAIÚSCULAS, em muted, faint ou lime. |
| `selo` | sans | 11px / 14px | 600 | Selos pequenos dentro de listas. |

### Espaços

| Token | Valor | Uso |
|---|---|---|
| `space-0-5` | `2px` | Entre título e subtítulo colados. |
| `space-1` | `4px` | Entre ícone e texto pequeno. |
| `space-1-5` | `6px` | Entre rótulo e campo. |
| `space-2` | `8px` | Entre itens de uma lista e botões lado a lado. |
| `space-3` | `12px` | Entre elementos dentro de um cartão. |
| `space-3-5` | `14px` | Padding de cartão de lista (p-3.5). |
| `space-4` | `16px` | Padding de cartão e entre blocos de um formulário. |
| `space-5` | `20px` | Margem lateral das telas no celular (px-5) e padding de blocos grandes. |
| `space-tela` | `22px` | Espaço entre as seções de uma tela. |
| `space-6` | `24px` | Topo das telas e padding de janela no computador. |

### Cantos

| Token | Valor | Uso |
|---|---|---|
| `radius-sm` | `12px` | Botão pequeno dentro do aviso rápido. |
| `radius-chip` | `14px` | Itens pequenos e miniaturas. |
| `radius-opcao` | `16px` | Botões de opção em grade (escolher plano). |
| `radius-campo` | `18px` | Campos, botão principal, cartões de lista e aviso rápido. |
| `radius-cartao` | `20px` | Cartões e blocos de conteúdo (o mais usado). |
| `radius-bloco` | `22px` | Blocos de dia de treino e Pedir à IA. |
| `radius-destaque` | `26px` | Bloco grande do agente. |
| `radius-janela` | `28px` | Janela que sobe de baixo (cantos de cima). |
| `radius-pilula` | `9999px` | Selos, chips de filtro, botões contornados e avatares. |

### Sombra

| Token | Valor | Uso |
|---|---|---|
| `sombra-aviso` | `0 25px 50px -12px rgba(0, 0, 0, 0.6)` | Só no aviso rápido que flutua sobre a tela. O resto do app não usa sombra: separa com borda line. |

## Componentes

### Botão

Três níveis de botão: principal (limão, um por tela), contornado (ações secundárias) e link (a saída menos importante).

- **Principal** (`.btn-primary` no app, `.ef-btn-primary` aqui): fundo `lime`, texto `ink` 17px peso 800, 58px de altura, largura toda, `radius-campo`. Use para a ação que conclui a tela ("Aprovar e enviar", "Salvar", "Usar este modelo"). Só um por tela; desabilitado fica com 50% de opacidade e o texto muda para o que está acontecendo ("Enviando…").
- **Contornado** (`.btn-ghost` / `.ef-btn-ghost`): fundo `card`, borda `line`, pílula, 40px no mínimo, 14px peso 600. Pode levar um ícone de 16–18px antes do texto.
- **Link**: texto `muted` sublinhado, para a alternativa ("Prefiro montar à mão", "Trocar por um modelo").
- Ao tocar, o botão encolhe levemente (`active:scale-[.98]`).
- Ação perigosa (apagar): link ou contornado com texto `danger` e ícone `trash`, nunca o botão limão.
- O texto do botão diz o que acontece, com verbo: **Recebi**, **Cobrar**, **Salvar modelo**.

### Campo

Campo de texto do app: 56px de altura, fundo `card`, borda `line` que fica `lime` ao focar, cantos `radius-campo`.

- Classe `.field` no app (`.ef-field` aqui). Texto 16px para o iPhone não dar zoom.
- Rótulo acima, 14px peso 600 em `muted`; "(opcional)" em `faint` peso normal.
- Placeholder em `faint` começando com "Ex.:" e um exemplo real ("Ex.: foco em glúteos; ela só tem 40 minutos às terças").
- Texto longo: o mesmo campo como `textarea` com `h-auto py-3`. Dentro de bloco do agente, o fundo do campo é `ink`.
- Erro aparece embaixo do formulário em `danger` 14px, com `role="alert"`, dizendo o que fazer.
- Escolhas curtas viram botões-pílula (ver Selo, filtro) ou uma grade de opções `radius-opcao`, em vez de lista suspensa.

### Selo

Selos-pílula mostram o estado de algo; chips de filtro escolhem o que a lista mostra.

- **Selos** (12px peso 600, `radius-pilula`, 4×10px): `lime` sobre `lime-tint` para positivo (Enviado, Em dia); `orange-soft` sobre `orange-tint` para atenção (Alterações não enviadas, Vence em breve); `violet-soft` sobre `violet-deep` com ícone `sparkle` para o que é do agente; borda `line` e texto `muted` para informação neutra (Do modelo X).
- **Filtros** (14px peso 600): selecionado em `lime` com texto `ink`, os outros em `card` com borda `line`. Use `aria-pressed`. Quando ajudar, mostre a contagem ("Pagos 9").
- **Chip** (`.chip`): limão cheio, MAIÚSCULAS 12px, para marcar uma tela ou seção especial. Raro.
- Selo nunca é botão: se dá para tocar, é filtro ou botão contornado.

### Cartão

Superfície padrão de conteúdo: fundo `card`, borda `line` de 1px, sem sombra.

- **Cartão de conteúdo** (`radius-cartao`, padding `space-4`): blocos de informação, dia de treino (`radius-bloco`), ficha do aluno.
- **Item de lista** (`radius-campo`, padding `space-3-5`): nome em peso 600, linha de detalhe em `legenda`/`muted` com os dados separados por " · ". Itens empilham com `space-2`; o item inteiro é tocável.
- **Destaque**: o que combina ou pede ação ganha borda limão translúcida (`rgba(198,244,50,.35)`) e um número em `lime` à direita ("4 de 4").
- Seções de lista começam com um rótulo em MAIÚSCULAS (`rotulo`): `lime` quando é a seção recomendada, `faint` para o resto.
- Nunca borda colorida de um lado só.

### Bloco do agente

Bloco violeta de tudo que vem da IA: gerar rascunho, pedir ajuste, adaptar um modelo.

- Fundo `violet-deep`, borda `violet-line`, `radius-destaque` (26px) no bloco grande e `radius-bloco` (22px) no "Pedir à IA".
- Rótulo "AGENTE" ou "PEDIR À IA" em `violet-soft`, MAIÚSCULAS 12px com `tracking .08em`, com o ícone `sparkle`.
- Título em Unbounded 20px; texto de apoio em `muted` lembrando que o aluno só recebe depois da aprovação.
- Campos dentro do bloco têm fundo `ink`. O botão de ação continua limão: a cor da IA marca a origem, o limão marca a ação.
- Esperando a IA: um anel girando (`border-t-violet`), "Montando o treino de Marina…" e "Leva de 30 segundos a 2 minutos. Não feche esta tela."
- **Avisos para o profissional** (o que a IA quer que ele confira) vão num bloco de atenção laranja (`orange-line`, fundo laranja 8%, título `orange-soft`, ícone `alert`) com a nota "O aluno não vê estes avisos."

### Janela de baixo

Janela que sobe de baixo no celular e aparece centralizada no computador (`BottomSheet` no app) para ações rápidas sem sair da tela.

- Fundo `raised`, cantos de cima `radius-janela` (28px), borda `line` no topo, fundo da tela escurecido a 60%. No computador: caixa de até 480px no centro, todos os cantos arredondados.
- Título em Unbounded 18px, subtítulo em `muted` (de quem é: "Diego Alves"), "Fechar" à direita. Fecha também tocando fora e com Esc.
- Campos **já preenchidos** com o mais provável (data de hoje, valor do plano, forma de pagamento), para a ação levar 2 toques.
- Termina com o botão principal; depois de salvar, fecha e mostra o Aviso.
- Altura máxima 92% da tela, com rolagem dentro. Pode ter duas etapas (lista → detalhe) com um "‹ Todos os modelos" para voltar.

### Aviso

Aviso rápido que sobe no rodapé depois de uma ação, com **Desfazer** quando dá (`AppAviso` + `useAviso().mostrar()` no app).

- O único elemento claro do app: fundo `text`, texto `ink` 14px peso 700, `radius-campo`, `sombra-aviso`. Fica acima da barra de abas e some sozinho.
- Texto curto no passado: "Pagamento de Diego registrado", "Aula desmarcada", "Modelo salvo".
- **Desfazer** em botão `ink` com texto `lime`. Prefira Desfazer a perguntar "tem certeza?" antes.
- Erros não usam o aviso: aparecem junto do formulário ou do rodapé, em `danger`.

### Avatar

Círculo com as iniciais do aluno, colorido pela situação do pagamento, para o personal ler a lista inteira só pelas cores.

- 40px, `radius-pilula`, iniciais em `ink` 14px peso 700.
- `lime` = em dia, `orange` = vence em breve (até 5 dias), `danger` = vencido. Pausado ou sem cobrança: fundo `raised` com texto `muted`.
- Sempre acompanhado do texto da situação ("Vence em 3 dias"), nunca só a cor.

### Ícones

Os 29 ícones de traço do app (`app/components/AppIcon.vue`): 24×24, traço 2.2, pontas e junções redondas, sem preenchimento.

No app eles usam `currentColor` e herdam a cor do texto ao redor; aqui estão desenhados em `text` (#F3F5F7) para aparecerem sobre o fundo escuro. `sparkle` é o ícone do agente (sempre em `violet`/`violet-soft`); `whatsapp` vai nos botões de conversar ou cobrar; `alert` nos avisos laranja; `trash` só em ações de apagar, com texto `danger`.
