// Formato dos planos de treino e dieta. O mesmo esquema serve para o agente
// (saída estruturada do Claude, que segue estes esquemas), para a tela de revisão e para a tela do aluno.
import { z } from 'zod'
import { chaveNome as chave } from './modelos'

export const exercicioSchema = z.object({
  exercicio_id: z.string().default('').describe('Id do exercício no catálogo da assessoria; vazio se não estiver no catálogo'),
  nome: z.string().describe('Nome do exercício em português, como os alunos conhecem. Ex.: "Supino reto com barra"'),
  series: z.number().int().describe('Número de séries'),
  repeticoes: z.string().describe('Repetições ou tempo. Ex.: "8 a 12", "15", "40 s"'),
  descanso_seg: z.number().int().describe('Descanso entre séries, em segundos'),
  observacao: z.string().describe('Dica curta de execução ou cuidado; vazio se não houver'),
})

export const treinoSchema = z.object({
  resumo: z.string().describe('Duas ou três frases para o aluno explicando a lógica do treino'),
  dias: z.array(z.object({
    nome: z.string().describe('Ex.: "Treino A"'),
    foco: z.string().describe('Grupos trabalhados. Ex.: "Peito, ombro e tríceps"'),
    exercicios: z.array(exercicioSchema),
  })).describe('Uma divisão por dia de treino da semana'),
  orientacoes: z.array(z.string()).describe('Orientações gerais para o aluno: aquecimento, progressão, cardio'),
  alertas_para_profissional: z.array(z.string()).describe('Pontos que o personal deve conferir antes de aprovar (dores, condições, dúvidas da anamnese). Não aparece para o aluno.'),
})

export const dietaSchema = z.object({
  resumo: z.string().describe('Duas ou três frases para o aluno explicando a estratégia da dieta'),
  calorias_kcal: z.number().int().describe('Meta diária de calorias'),
  proteina_g: z.number().int(),
  carboidrato_g: z.number().int(),
  gordura_g: z.number().int(),
  refeicoes: z.array(z.object({
    nome: z.string().describe('Ex.: "Café da manhã"'),
    horario: z.string().describe('Horário sugerido no formato HH:MM'),
    itens: z.array(z.object({
      alimento: z.string(),
      quantidade: z.string().describe('Medida caseira e gramas. Ex.: "2 colheres de sopa (30 g)"'),
    })),
    observacao: z.string().describe('Substituições ou dica; vazio se não houver'),
  })),
  orientacoes: z.array(z.string()).describe('Orientações gerais: água, temperos, como substituir'),
  alertas_para_profissional: z.array(z.string()).describe('Pontos que o nutricionista deve conferir antes de aprovar (alergias, condições, remédios, dúvidas). Não aparece para o aluno.'),
})

export type Treino = z.infer<typeof treinoSchema>
export type Dieta = z.infer<typeof dietaSchema>
export type PlanKind = 'treino' | 'dieta'
export type PlanContent = Treino | Dieta

export const planLabel: Record<PlanKind, string> = { treino: 'Treino', dieta: 'Dieta' }

export function emptyTreino(): Treino {
  return { resumo: '', dias: [{ nome: 'Treino A', foco: '', exercicios: [] }], orientacoes: [], alertas_para_profissional: [] }
}

export function emptyDieta(): Dieta {
  return {
    resumo: '', calorias_kcal: 0, proteina_g: 0, carboidrato_g: 0, gordura_g: 0,
    refeicoes: [], orientacoes: [], alertas_para_profissional: [],
  }
}

// Ajuste por mudanças: em vez de reescrever o treino inteiro, a IA devolve só o
// que muda. Sai bem mais barato (a resposta é a parte cara) e o personal vê
// cada mudança com o motivo, podendo desfazer uma por uma.

export const mudancaSchema = z.object({
  dia: z.string().describe('Nome do dia exatamente como está no treino atual. Ex.: "Treino C"'),
  tipo: z.enum(['trocar', 'remover', 'adicionar', 'ajustar']).describe(
    'trocar = outro exercício no lugar; remover = tirar; adicionar = incluir um novo no fim do dia; ajustar = mesmo exercício com séries, repetições, descanso ou observação diferentes',
  ),
  exercicio_atual: z.string().describe('Nome do exercício exatamente como está no treino atual; vazio quando tipo = adicionar'),
  novo: exercicioSchema.nullable().describe('O exercício completo como deve ficar; null quando tipo = remover'),
  motivo: z.string().describe('Uma frase curta para o personal explicando a mudança. Ex.: "Dor no joelho direito: menos carga no joelho"'),
})

export const respostaMudancasSchema = z.object({
  mudancas: z.array(mudancaSchema).describe('Só o que muda. Lista vazia se o treino já serve como está.'),
  novo_resumo: z.string().describe('Resumo para o aluno, se precisar mudar por causa dos ajustes; vazio para manter o atual'),
  alertas_para_profissional: z.array(z.string()).describe('Pontos que o personal deve conferir antes de aprovar. Não aparece para o aluno.'),
})

export type Exercicio = z.infer<typeof exercicioSchema>
export type Mudanca = z.infer<typeof mudancaSchema>
export type RespostaMudancas = z.infer<typeof respostaMudancasSchema>

/** Mudança já aplicada no rascunho, como fica salva em plans.agent_changes. */
export type MudancaAplicada = {
  dia: string
  tipo: Mudanca['tipo']
  /** Posição do exercício no dia (para desfazer uma remoção no mesmo lugar). */
  posicao: number
  antes: Exercicio | null
  depois: Exercicio | null
  motivo: string
  desfeita?: boolean
}


function acharDia(t: Treino, nome: string) {
  return t.dias.find((d) => chave(d.nome) === chave(nome))
}

function acharExercicio(lista: Exercicio[], nome: string) {
  const k = chave(nome)
  return lista.findIndex((e) => chave(e.nome) === k)
}

/**
 * Aplica as mudanças da IA numa cópia do treino. Mudança que não bate com o
 * treino (dia ou exercício que não existe) é ignorada e volta em `ignoradas`.
 */
export function aplicarMudancas(atual: Treino, mudancas: Mudanca[]) {
  const treino: Treino = JSON.parse(JSON.stringify(atual))
  const aplicadas: MudancaAplicada[] = []
  const ignoradas: string[] = []
  for (const m of mudancas) {
    const dia = acharDia(treino, m.dia)
    if (!dia) {
      ignoradas.push(`${m.exercicio_atual || m.novo?.nome || 'exercício'} (${m.dia})`)
      continue
    }
    if (m.tipo === 'adicionar') {
      if (!m.novo) continue
      dia.exercicios.push(m.novo)
      aplicadas.push({ dia: dia.nome, tipo: m.tipo, posicao: dia.exercicios.length - 1, antes: null, depois: m.novo, motivo: m.motivo })
      continue
    }
    const i = acharExercicio(dia.exercicios, m.exercicio_atual)
    if (i < 0 || (m.tipo !== 'remover' && !m.novo)) {
      ignoradas.push(`${m.exercicio_atual} (${dia.nome})`)
      continue
    }
    const antes = dia.exercicios[i]!
    if (m.tipo === 'remover') {
      dia.exercicios.splice(i, 1)
      aplicadas.push({ dia: dia.nome, tipo: m.tipo, posicao: i, antes, depois: null, motivo: m.motivo })
    } else {
      dia.exercicios[i] = m.novo!
      aplicadas.push({ dia: dia.nome, tipo: m.tipo, posicao: i, antes, depois: m.novo, motivo: m.motivo })
    }
  }
  return { treino, aplicadas, ignoradas }
}

/**
 * Desfaz (ou refaz, com `refazer`) uma mudança no rascunho. Devolve false se o
 * rascunho já foi editado de um jeito que não deixa achar o exercício.
 */
export function alternarMudanca(t: Treino, m: MudancaAplicada, refazer = false) {
  const dia = acharDia(t, m.dia)
  if (!dia) return false
  const tirar = refazer ? m.antes : m.depois
  const por = refazer ? m.depois : m.antes
  if (tirar) {
    const i = acharExercicio(dia.exercicios, tirar.nome)
    if (i < 0) return false
    if (por) dia.exercicios[i] = por
    else dia.exercicios.splice(i, 1)
  } else if (por) {
    dia.exercicios.splice(Math.min(m.posicao, dia.exercicios.length), 0, por)
  }
  return true
}

/** Texto curto da mudança: "Agachamento livre → Leg press 45°". */
export function textoMudanca(m: MudancaAplicada) {
  if (m.tipo === 'adicionar') return { de: '', para: m.depois?.nome ?? '' }
  if (m.tipo === 'remover') return { de: m.antes?.nome ?? '', para: 'Removido' }
  if (m.tipo === 'ajustar' && m.antes && m.depois) {
    const a = `${m.antes.series} × ${m.antes.repeticoes}`
    const d = `${m.depois.series} × ${m.depois.repeticoes}`
    return { de: `${m.antes.nome}: ${a}`, para: a === d ? 'ajustado' : d }
  }
  return { de: m.antes?.nome ?? '', para: m.depois?.nome ?? '' }
}

/**
 * Trocas que o personal fez entre a origem do rascunho (IA, modelo ou base) e o
 * treino enviado: no mesmo dia e na mesma posição, um exercício saiu e outro entrou.
 */
export function trocasFeitas(origem: Treino, enviado: Treino) {
  const trocas: { de: string; para: string }[] = []
  for (const dia of enviado.dias) {
    const antes = acharDia(origem, dia.nome)
    if (!antes) continue
    const nomesAntes = new Set(antes.exercicios.map((e) => chave(e.nome)))
    const nomesDepois = new Set(dia.exercicios.map((e) => chave(e.nome)))
    const n = Math.min(antes.exercicios.length, dia.exercicios.length)
    for (let i = 0; i < n; i++) {
      const a = antes.exercicios[i]!
      const d = dia.exercicios[i]!
      // Só conta se o antigo sumiu do dia e o novo não estava lá (não é só reordenar).
      if (chave(a.nome) !== chave(d.nome) && !nomesDepois.has(chave(a.nome)) && !nomesAntes.has(chave(d.nome))) {
        trocas.push({ de: a.nome.trim(), para: d.nome.trim() })
      }
    }
  }
  return trocas
}
