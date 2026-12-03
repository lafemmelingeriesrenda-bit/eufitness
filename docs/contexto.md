# Eu Fitness: contexto e próximos passos

Resumo do que foi decidido e analisado nas conversas do claude.ai (Projeto "Eu Fitness"), para quem continuar pelo Claude Code. As análises completas dos concorrentes continuam no Projeto.

## Decisões já tomadas

- **Modelo:** SaaS para vários personais; cada um tem a sua assessoria, isolada pelo RLS. Personal cuida do treino (CREF); dieta é só da nutricionista (CRN), por lei.
- **Regra do agente:** o agente propõe, o profissional aprova. Nada chega ao aluno sem aprovação. Cada profissional aprova a sua parte (personal = treino, nutri = dieta).
- **WhatsApp:** só avisos. A cobrança usa link `wa.me` com mensagem pronta (grátis, sem API da Meta).
- **Gestão antes do agente** (02/12): cobrança, agenda e financeiro entraram no PR #14. Cobrança só do personal por enquanto.
- **Padrão de uso:** ações do dia a dia em 1–2 toques, campos já preenchidos, aviso rápido e **Desfazer** em vez de "tem certeza?".
- **Financeiro:** mês corrente mostrado como parcial e custo fixo proporcional aos dias, para não mostrar prejuízo falso.
- **Visual:** escuro premium (limão + violeta), nada de cara de formulário ou planilha.

## Concorrentes analisados (02/12/2026)

- **Gestão Personal** (gestaopersonal.online, R$ 29,90 vitalício): só gestão (alunos, agenda semanal, cobrar, financeiro). Dados só no celular, aluno não usa o app. Trouxemos: cobrança por `wa.me`, situação Pago / Vence em breve / Não pago, Recebi em 2 toques, desmarcar só hoje, financeiro com CSV.
- **Ficha Digital** (fichadigital.online, R$ 27, mesmo criador): personal monta a ficha em 1 minuto e manda por link, PDF ou texto; aluno abre sem conta. Trouxemos: **modelos de treino** (branch `modelos-de-treino`).

## Ideias que faltam (do Ficha Digital), em ordem

1. ~~**Revisão do treino:** data de início e "revisar em X semanas" no plano aprovado; aviso "Revisar" no painel junto de "Cobrar hoje".~~ Feito no branch `revisao-do-treino` (04/12).
2. **Restrições em destaque para o aluno** no topo do treino ("Atenção: dor no joelho"), vindas da anamnese.
3. **Copiar o treino atual** como ponto de partida de um novo.
4. **PDF do treino com a marca do personal:** logo, nome, CREF, contato, tabela por treino com coluna de carga em branco, orientações, QR code que abre o app, assinatura.
5. **Treino em texto para o WhatsApp**, com o link do app no fim.
6. **Perfil profissional:** logo, contato e orientações padrão (usados no PDF e na tela do aluno).
7. **Evolução das cargas em texto** ("Supino: 40 → 45 → 50 kg") até os gráficos chegarem.
8. Pensar antes: link de visualização sem conta (só leitura, convidando a criar conta).

Não copiar: dados só no aparelho, resultado que depende do aluno apertar "Enviar", ficha inteira dentro do link, loja como aba principal, botão flutuante cobrindo a lista.

## Ideias da Gestão para depois

- Cobrança automática: link Pix (Asaas ou Mercado Pago) com baixa automática.
- Cruzar dinheiro com aderência: aluno vencendo **e** sumido dos treinos = risco de cancelar; o agente sugere mensagem.
- Treino feito no app vira presença na agenda.
- Importar alunos de planilha; dados de exemplo para demonstração; passo a passo guiado no primeiro uso; janela de novidades por versão.

## Perguntas em aberto

- A nutricionista também cobra pelo app?
- Faixa de preço da assinatura.
- Login do aluno: manter e-mail + senha ou trocar por código no e-mail?
