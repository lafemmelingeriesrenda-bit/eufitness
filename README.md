# Eu Fitness

App de treino e dieta para personais, nutricionistas e alunos. O agente monta o plano a partir da anamnese e os profissionais aprovam antes de o aluno receber.

Stack: Nuxt 4 + Tailwind 4 + Supabase (Auth, Postgres com RLS). Hospedagem na Vercel.

## Como funciona (fase 1)

- **Personal** cria a conta em `/cadastro`, dá nome à assessoria e vira administrador dela.
- O personal gera **links de convite** (válidos por 7 dias, uso único) para alunos e para o nutricionista parceiro, e manda pelo WhatsApp.
- **Nutricionista** e **aluno** abrem o link, criam a conta e entram na assessoria. O aluno fica vinculado a quem convidou.
- No painel, o personal vincula o nutri a cada aluno. Cada um só enxerga o que deve: alunos não veem outros alunos, e ninguém vê outra assessoria.

Telas: `/login`, `/cadastro`, `/convite/[código]`, `/onboarding`, `/personal`, `/nutri`, `/aluno`, `/conta`.

## Fase 2: anamnese

- O **aluno** responde a anamnese em `/aluno/anamnese`, em 6 passos: objetivo, corpo, rotina de treino, saúde, alimentação e dia a dia. O app salva a cada passo, então dá para parar e continuar depois. Depois de enviar, o aluno ainda pode revisar as respostas.
- O **personal** e o **nutri** veem no painel quem já respondeu e abrem a ficha do aluno em `/alunos/[id]`, com peso, altura, IMC, objetivo, cuidados (dores, condições, remédios e restrições) e o resto das respostas.
- Só veem a anamnese o próprio aluno, os profissionais com vínculo ativo com ele e o administrador da assessoria.

## Fase 3: treino e dieta com o agente

- Na ficha do aluno, **Treino** e **Dieta** abrem a tela de revisão. O botão **Gerar rascunho** chama `/api/planos/gerar`, que manda a anamnese (sem nome nem contatos) ao Claude (`claude-opus-5-5`) com saída estruturada: a API garante o formato de `shared/utils/planos.ts`. O prompt do treino fica em `server/utils/prompts/treino.ts`.
- O personal edita e aprova o **treino**; a nutri edita e aprova a **dieta**. O outro profissional só lê. O agente também deixa avisos "Confira antes de aprovar", que o aluno não vê.
- Aprovar copia o rascunho para a versão publicada. O aluno vê só essa versão, em `/aluno/plano/treino` e `/aluno/plano/dieta`; editar depois não muda nada para ele até aprovar de novo.
- **Configuração:** na Vercel, em Settings → Environment Variables, crie `ANTHROPIC_API_KEY` com uma chave de https://console.anthropic.com e faça um novo deploy. Sem ela, o botão avisa que o agente não está configurado (montar à mão continua funcionando).

## Catálogo de exercícios

- Base global com 876 exercícios do [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (domínio público, Unlicense), com até 2 fotos cada (hospedadas no GitHub do projeto). Fica na tabela `exercises` (`organization_id` vazio).
- Tradução: no painel **Plataforma**, o dono clica em **Traduzir com o agente**; o Claude traduz nome e instruções com os nomes usados nas academias brasileiras (`/api/admin/catalogo/traduzir`).
- Em **Exercícios** (menu do personal), a assessoria busca e filtra por músculo e equipamento, liga e desliga exercícios para o agente, dá um nome próprio, cola o link do vídeo do YouTube e cria exercícios próprios (tabela `organization_exercises` e exercícios com `organization_id`).
- O agente só monta treinos com exercícios ligados que combinem com o local de treino do aluno (academia, casa ou ao ar livre) e devolve o `exercicio_id` de cada um. O servidor descarta ids inventados e padroniza o nome.
- O aluno vê a foto e o vídeo de cada exercício no treino e no treino em andamento. No editor, o nome do exercício tem sugestões do catálogo.

## Instruções do agente

- Em **Agente** (menu lateral, ou o botão "Configurar instruções do agente" no painel), cada profissional escreve o próprio jeito de montar planos: o personal para os treinos, a nutricionista para as dietas. Há sugestões prontas para tocar e adicionar.
- As instruções ficam na tabela `agent_instructions`, uma por profissional e tipo, e só o dono vê. O agente recebe essas instruções junto com a anamnese em todo rascunho que esse profissional gerar.
- Na revisão do plano, o campo **"Algo específico para [aluno]?"** manda um pedido só para aquela geração. Ele tem prioridade sobre as instruções gerais. As regras de segurança (dores, alergias, condições) sempre vêm primeiro; se houver conflito, o agente avisa em "Confira antes de aprovar".

## Treino em andamento

- Em **Seu treino**, o aluno escolhe o dia (o app sugere o seguinte ao último feito) e toca em **Começar**. A tela `/aluno/treino/[dia]` mostra um exercício por vez: o aluno marca as séries, ajusta repetições e carga, e o descanso começa sozinho, com vibração no fim.
- O app salva enquanto o aluno treina (tabela `workout_logs`). Fechar e abrir de novo em até 12 horas continua de onde parou. A próxima vez que fizer o mesmo dia, as cargas já vêm preenchidas.
- Ao concluir, aparece o resumo (minutos, séries e dias seguidos). O personal vê os últimos treinos na ficha do aluno, com séries e volume (carga × repetições).

## Gestão do personal

Alunos, cobrança, agenda e financeiro, para o personal não precisar de planilha.

- **Painel** (`/personal`): aulas de hoje (com WhatsApp e **Desmarcar**, que tira só a aula daquele dia, com Desfazer), **Cobrar hoje** e quem vence nos próximos 5 dias. **Cobrar** abre o WhatsApp com a mensagem pronta; **Recebi** registra o pagamento já preenchido (hoje, valor e forma do plano). A cor do aluno mostra a situação: verde em dia, laranja vence em breve, vermelho vencido.
- **Ficha do aluno**: bloco **Plano e pagamento** com o plano (Mensal, Trimestral…), valor, barra até o vencimento, horários da semana e os pagamentos (toque para editar ou excluir).
- **Agenda** (`/agenda`): a semana com os horários fixos de cada aluno. Dá para desmarcar um dia só, marcar **reposição** ou **aula avulsa** num dia e editar ou remover o horário fixo.
- **Financeiro** (`/financeiro`): recebido do mês contra o previsto (atrasado e a vencer), lucro, comparação com o mês anterior até o mesmo dia, gráfico do ano, custos (custo fixo proporcional aos dias no mês atual, para não mostrar prejuízo falso) e gastos variáveis. **Exportar** baixa uma planilha CSV que abre no Excel.
- **Ajustes da cobrança** (só o administrador, no Financeiro): chave Pix, mensagem de cobrança com `{nome}`, `{vencimento}`, `{valor}`, `{pix}` e `{meu_nome}`, custo fixo por mês e os planos com o prazo em dias (0 = avulso).
- **Aluno**: no início vê quando o plano vence, o valor e a chave Pix para copiar, e as aulas dos próximos 7 dias, com **Não vou** para avisar o personal.
- Regra do vencimento: último pagamento (até hoje) + dias do plano; "vence em breve" nos 5 dias antes. Pagamento com data no futuro não é aceito.
- Permissões: o personal com vínculo ativo (ou o admin) cuida do plano, dos pagamentos e dos horários do aluno; gastos e ajustes são só do admin; o nutricionista não vê a cobrança. Tabelas: `billing_settings`, `billing_plans`, `student_billing`, `payments`, `expenses`, `schedule_slots`, `slot_exceptions`, `extra_sessions`.

## Modelos de treino

Treinos prontos para o personal não montar do zero.

- Na tela de treino do aluno: **Começar de um modelo pronto** (ou **Trocar por um modelo** depois). A lista mostra no topo os que **combinam** com a anamnese (objetivo, nível, dias por semana e local) e o resto abaixo, com filtro **Eu Fitness / Da assessoria** e busca.
- **Usar este modelo** copia o treino para o rascunho; o aluno só recebe depois de **Aprovar e enviar**, como sempre. Marcado **Pedir à IA para adaptar**, o agente ajusta o modelo à anamnese (dores, tempo, nível) e mantém a estrutura.
- **Salvar como modelo** guarda o treino atual para a assessoria usar com outros alunos (sem os avisos para o profissional). Quem criou (ou o admin) pode apagar.
- O rascunho mostra **Do modelo …**; montar do zero com o agente tira essa marca.
- Os 8 modelos da plataforma são criados pela migração (gerada por `scripts/modelos_iniciais.py`). Os exercícios são ligados ao catálogo pelo nome quando o modelo é usado.
- Permissões: modelos da plataforma, todos os profissionais veem e só o dono da plataforma cria; modelos da assessoria, só os profissionais dela veem. Usar um modelo passa por `apply_template`, que confere se a pessoa pode montar o treino daquele aluno. Tabela: `plan_templates`; coluna nova `plans.template_id`.

## Revisão do treino

O treino aprovado tem validade, para o personal lembrar de trocar na hora certa.

- **Aprovar e enviar** (treino) abre uma janela com **Começa** (hoje ou segunda) e **Revisar em** 3, 4, 6 ou 8 semanas (4 marcado, ou o mesmo prazo da vez anterior). A dieta continua aprovando direto.
- **Painel:** o número **Treinos a revisar** e o bloco **Revisar treino**, com quem passou da data ou revisa nos próximos 7 dias (**+1 sem** adia, com Desfazer) e quem tem anamnese pronta e ainda não tem treino. Na lista de alunos, o selo mostra a situação do treino (Em dia, Revisar em X dias, Revisar, Sem treino).
- **Página do treino:** cartão **Treino atual** com "Semana X de Y", a data da revisão, **Mais 1 semana** e o resumo do ciclo (treinos feitos, cargas que subiram e paradas, tirados dos treinos registrados). **Preparar treino novo** pede à IA a próxima fase com esse resumo; **Revisar agora** escreve o mesmo pedido no "Pedir à IA" para editar antes.
- **Aluno:** vê "Semana X de Y" e "Fulano revisa seu treino em dd/mm".
- Planos aprovados antes desta versão ficam **sem data** até a próxima aprovação.
- Banco: colunas `plans.starts_on` e `plans.review_on`; `approve_plan(student, k, starts, review)` (as datas são opcionais); `my_plans()` devolve as duas datas. Quem gerencia o plano só pode mudar `review_on` pelo app.

## Treino parecido como base

Em vez de pedir à IA um treino do zero toda vez, o personal começa de um treino que ele mesmo já aprovou para um aluno parecido.

- **Treino vazio:** o cartão **Parecido com quem você já treina** mostra o mais parecido (nota de 0 a 100%), o que é igual (verde) e o que é diferente (laranja), inclusive a dor ou condição do aluno. **Ver o próximo parecido** troca a sugestão; **Ver todos** abre a lista (Todos, Seus alunos, Modelos).
- **Usar como está** copia o treino para o rascunho, sem IA. **Usar e ajustar** copia e pede à IA **só as mudanças** para este aluno.
- A nota é calculada no app, sem IA: objetivo (peso maior), nível, dias por semana, local e tempo por treino. Só aparece a partir de 70%; objetivo diferente nunca passa. Entram os treinos aprovados pelo próprio personal (de alunos que continuam na assessoria) e os modelos.
- **Ajuste por mudanças:** a IA devolve só o que muda (trocar, remover, adicionar ou ajustar um exercício, com o motivo), e o servidor aplica no treino. A resposta fica de 1 a 2 mil tokens em vez de uns 8 mil. O cartão **A IA ajustou N coisas** mostra cada mudança com **Desfazer**/**Refazer**. Vale também para **Ajustar este treino** e **Adaptar modelo**. **Preparar treino novo** (revisão) continua reescrevendo o treino inteiro.
- O rascunho mostra **Base: treino de Fulano**. O aluno nunca vê de onde veio a base.

### Aprender com as trocas

- Na aprovação, o app compara o rascunho como saiu da IA, do modelo ou da base com o treino enviado. Exercício trocado no mesmo lugar do mesmo dia é registrado (`exercise_swaps`).
- Se a mesma troca aparece no treino de **3 alunos ou mais nos últimos 90 dias**, a tela pergunta uma vez: **Sim, sempre usar X** vira uma regra; **Foi caso a caso** faz o app não perguntar mais; **Agora não** só fecha.
- Em **Agente**, o bloco **Aprendido com suas trocas** lista as regras, com liga/desliga e **Apagar** (com Desfazer). A IA recebe as regras ligadas junto com as instruções, em todo treino desse personal. Ninguém mais vê.
- Banco: colunas `plans.base_student_id`, `plans.draft_origin` e `plans.agent_changes`; RPC `treinos_parecidos(student)`; tabelas `exercise_swaps` e `agent_rules`. Código: `shared/utils/parecido.ts`, `aplicarMudancas`/`alternarMudanca`/`trocasFeitas` em `shared/utils/planos.ts`, `gerarMudancas` em `server/utils/agente.ts`.

## Dono da plataforma

- Quem está na tabela `platform_admins` (por e-mail) vê o painel `/admin` com todas as assessorias e pessoas. Por enquanto é só leitura.
- O e-mail precisa estar confirmado. Quem não tem assessoria cai direto em `/admin` ao entrar; quem também é personal vê um atalho com escudo no topo do painel.
- Para incluir outra pessoa, rode no SQL Editor: `insert into public.platform_admins (email) values ('email@exemplo.com');`

## Logo e ícone

- A marca é um anel de progresso limão com o ponto violeta da IA (`app/components/AppLogo.vue`; `claro` para fundo claro).
- Ícones em `public/`: `favicon.ico` e `favicon.svg` (aba do navegador), `apple-touch-icon.png` (iPhone, "Adicionar à Tela de Início"), `icon-192.png`, `icon-512.png` e `icon-maskable-512.png` (Android), listados em `manifest.webmanifest`.

## Banco de dados

O esquema está em `supabase/migrations/`. Para aplicar, abra o projeto no Supabase, vá em **SQL Editor**, cole o conteúdo de cada arquivo, na ordem, e clique em **Run**.

## Rodar no computador

```bash
cp .env.example .env   # preencha a URL e a anon key
npm install
npm run dev            # http://localhost:3000
```

## Publicar na Vercel

Importe este repositório na Vercel (framework: Nuxt) e defina as variáveis `NUXT_PUBLIC_SUPABASE_URL` e `NUXT_PUBLIC_SUPABASE_KEY`. No Supabase, em **Authentication > URL Configuration**, coloque o endereço da Vercel em **Site URL** e `https://SEU-ENDERECO/confirm` em **Redirect URLs**.

## Protótipo das telas

O protótipo navegável continua em `docs/index.html` (publicado em https://eufitness.vercel.app/ por upload manual).
