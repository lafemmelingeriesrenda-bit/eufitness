// Modelos de treino: treinos prontos (da plataforma ou da assessoria) que o
// personal usa como ponto de partida. O conteúdo tem o formato de treinoSchema.

export type Objetivo = 'emagrecer' | 'massa' | 'condicionamento' | 'saude'
export type Nivel = 'iniciante' | 'intermediario' | 'avancado'
export type Local = 'academia' | 'casa' | 'livre'

export type Modelo = {
  id: string
  organization_id: string | null
  name: string
  description: string | null
  goal: Objetivo | null
  experience: Nivel | null
  days_per_week: number | null
  place: Local | null
  content: Treino
  times_used: number
  created_by: string | null
}

export const objetivoLabel: Record<Objetivo, string> = {
  emagrecer: 'Emagrecer', massa: 'Ganhar massa', condicionamento: 'Condicionamento', saude: 'Saúde',
}
export const nivelModeloLabel: Record<Nivel, string> = {
  iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado',
}
export const localLabel: Record<Local, string> = { academia: 'Academia', casa: 'Em casa', livre: 'Ao ar livre' }

/** Respostas da anamnese que servem para escolher um modelo. */
export type PerfilAluno = {
  goal: Objetivo | null
  experience: Nivel | null
  training_days: number | null
  training_place: Local | null
}

/**
 * Quanto o modelo combina com o aluno: objetivo, nível, dias por semana e local.
 * Só conta o que o aluno respondeu e o modelo tem etiqueta.
 * Dias: combina se o modelo cabe na semana dele (até 1 dia a menos).
 */
export function combinacao(m: Modelo, a: PerfilAluno | null) {
  const itens: { label: string; ok: boolean }[] = []
  if (!a) return { acertos: 0, total: 0, itens }
  if (a.goal && m.goal) itens.push({ label: objetivoLabel[m.goal], ok: a.goal === m.goal })
  if (a.experience && m.experience) {
    // Modelo intermediário também serve para quem é avançado; o contrário não.
    const ok = a.experience === m.experience || (m.experience === 'intermediario' && a.experience === 'avancado')
    itens.push({ label: nivelModeloLabel[m.experience], ok })
  }
  if (a.training_days && m.days_per_week) {
    const ok = m.days_per_week <= a.training_days && m.days_per_week >= a.training_days - 1
    itens.push({ label: `${m.days_per_week}x por semana`, ok })
  }
  if (a.training_place && m.place) itens.push({ label: localLabel[m.place], ok: a.training_place === m.place })
  return { acertos: itens.filter((i) => i.ok).length, total: itens.length, itens }
}

/** Nome comparável: minúsculas, sem acento e sem espaços extras. */
export function chaveNome(nome: string) {
  return nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

/**
 * Liga os exercícios do modelo ao catálogo da assessoria pelo nome.
 * O que não for encontrado continua só com o nome (o aluno vê o texto).
 */
export function ligarAoCatalogo(t: Treino, catalogo: { id: string; nome: string; enabled: boolean }[]) {
  const porNome = new Map(catalogo.filter((e) => e.enabled).map((e) => [chaveNome(e.nome), e.id]))
  for (const dia of t.dias) {
    for (const ex of dia.exercicios) {
      if (!ex.exercicio_id) ex.exercicio_id = porNome.get(chaveNome(ex.nome)) ?? ''
    }
  }
  return t
}

/** Pedido automático para a IA adaptar o modelo à anamnese do aluno. */
export function pedidoAdaptarModelo(nomeModelo: string, primeiroNome: string) {
  return `Este treino veio do modelo "${nomeModelo}". Adapte à anamnese de ${primeiroNome}: `
    + 'respeite dores, condições de saúde, tempo de sessão, nível e local de treino. '
    + 'Mantenha a estrutura do modelo (divisão e ordem dos dias) e troque só o que for preciso. '
    + 'Liste em alertas para o profissional o que você mudou e por quê.'
}
