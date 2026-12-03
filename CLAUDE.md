# Eu Fitness: instruções para o Claude Code

App de treino e dieta com agente de IA para personais (SaaS multi-assessoria). Dono: Thiago. **Responda sempre em português do Brasil**, curto e com passo a passo clicável quando o usuário precisar mexer em algum painel (GitHub, Vercel, Supabase).

## Como trabalhamos

- O Claude escreve o código e explica; o usuário revisa e faz o merge.
- Cada mudança em um **branch novo** a partir da `main`, com PR. Não faça push direto na `main`.
- Antes de publicar algo em lugar público, avise onde vai ficar.
- Nunca coloque no código ou no chat a `service_role` do Supabase nem chaves de API. Elas ficam só nas variáveis da Vercel.
- Senhas e códigos de login são digitados pelo usuário.

## Onde as coisas estão

- **Repositório que publica:** `lafemmelingeriesrenda-bit/eufitness` (cópia de `euthiagosilveira-hue/eufitness`). Merge na `main` dele → deploy automático na Vercel.
- **App no ar:** https://eufitness-beta.vercel.app
- **Vercel:** conta "Thiago", projeto `thiago-80fe/eufitness`. Variáveis `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_KEY`, `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY` estão só em **Production**, por isso o preview dos PRs dá erro 500. Para testar no preview, marcar **Preview** nas duas `NUXT_PUBLIC_*` e fazer Redeploy.
- **Supabase:** projeto `ublmnybcognkqcnpqpnz`. As migrações **não** rodam sozinhas: o usuário cola cada arquivo novo de `supabase/migrations/` no **SQL Editor** e clica em **Run**, antes do merge do código que depende dele.

## Stack

Nuxt 4 + Vue + Tailwind 4 + TypeScript (PWA), Supabase (Postgres, Auth, RLS), Claude API em `server/api`. Sem kit de componentes: Tailwind puro.

- `shared/utils/*` e `app/composables/*` são auto-importados (inclusive os tipos).
- `app/types/database.types.ts` é escrito **à mão**: ao criar tabela, coluna ou RPC, atualize esse arquivo.
- **Design system: `docs/design-system.md`** (cores, textos, espaços, componentes, logo e regras). Siga-o em toda tela nova. Resumo: visual escuro aprovado, fundo `ink`, acento limão `#C6F432`, violeta `#8B7CFF` para tudo que é do agente, fontes Unbounded + Inter. Tokens em `app/assets/css/main.css`. Janelas que sobem de baixo usam `BottomSheet`; avisos rápidos usam `useAviso().mostrar()`. A logo é o componente `AppLogo`.
- Datas do servidor no fuso `America/Sao_Paulo` (a Vercel roda em UTC): use `hojeIso()` / `agoraHM()` de `shared/utils/gestao.ts`.
- Textos da interface curtos, em português simples, sem jargão.

## Banco e permissões

- Perfis: `personal` (admin da assessoria), `nutri`, `aluno` em `memberships`; vínculo profissional–aluno em `coach_students`.
- Toda tabela tem RLS. Funções auxiliares: `is_member`, `is_admin`, `is_professional`, `can_see_student`, `can_manage_plan(org, aluno, tipo)`, `can_manage_billing`, `is_student_of`, `is_platform_admin`.
- Planos: tabela `plans` com `draft` (rascunho) e `published` (o que o aluno vê); aprovar = RPC `approve_plan`. O agente só escreve rascunho. Formato em `shared/utils/planos.ts` (zod).
- **Teste toda migração nova** num Postgres local com todas as migrações em ordem, simulando personal, nutri, aluno e outra assessoria. Como rodar e os testes existentes: `supabase/tests/README.md`. Crie um arquivo de teste novo para cada módulo.

## Módulos prontos

Fase 1 perfis e convites; anamnese; planos com o agente; catálogo de exercícios; instruções do agente; treino em andamento (modo foco); painel do dono da plataforma (`/admin`); Gestão do personal (PR #14: cobrança, agenda, financeiro); modelos de treino (PR #15). Detalhes no `README.md`.

## Em andamento

- **Treino parecido como base** (branch `treino-parecido`, migração `20261205000000_treino_parecido.sql`): sugestão de treino aprovado parecido no treino vazio, `BasesSheet`, IA devolvendo só as mudanças (`operacao: 'mudancas'`, `MudancasIA` com Desfazer), registro das trocas na aprovação, pergunta de troca repetida (`TrocaRepetidaCard`) e regras no Agente. Falta: rodar a migração no SQL Editor, merge e testar logado.

- **Logo do app** (branch `logo-do-app`): componente `AppLogo`, favicon, ícones do iPhone e do Android, `manifest.webmanifest` e a logo no menu lateral, no login e na tela de entrada. Sem migração. Falta: merge e conferir o ícone no celular ("Adicionar à Tela de Início").
- Revisão do treino (PR #16: `plans.starts_on`/`review_on`, `AprovarTreinoSheet`, `SemanasTreino`, `shared/utils/revisao.ts`, bloco "Revisar treino" no painel) e Modelos de treino (PR #15) foram publicados em 03/12; nenhum dos dois foi testado logado ainda.

## Pendências conhecidas

- Ninguém testou logado as telas da Gestão (plano, pagamento, agenda, financeiro, tela do aluno).
- Em aberto: a nutricionista também cobra pelo app? Aprovação dupla (cada um aprova só a sua parte, hoje) está confirmada?
- Dados de teste na conta do Ficha Digital (concorrente) foram deixados lá; não são deste app.
- Decisões, concorrentes analisados e a lista do que fazer a seguir: `docs/contexto.md`.
- **Pasta `contexto-privado/`** (fora do Git, o repositório é público): leia o `LEIA-ME.md` dela. Tem o histórico das conversas no claude.ai, as decisões, as análises completas dos concorrentes, as telas desenhadas e aprovadas (`telas/*.dc.html`, use como referência visual) e vídeos. Nunca faça commit dela.
