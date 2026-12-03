// Revisão do treino: o plano aprovado vale de starts_on até review_on.
// Datas em 'AAAA-MM-DD' no fuso de Brasília (hojeIso de gestao.ts).
import type { ExercicioFeito } from './registro'
import { DIAS_SEMANA, dataCurta, diferencaDias, hojeIso, isoParaData, somaDias, type SituacaoKey } from './gestao'

/** Prazo marcado quando o personal não escolhe outro. */
export const REVISAO_SEMANAS_PADRAO = 4
/** Opções de "Revisar em" na aprovação. */
export const OPCOES_REVISAO_SEMANAS = [3, 4, 6, 8] as const
/** Dias antes da data em que o treino entra em "Revisar treino" no painel. */
export const AVISO_REVISAO_DIAS = 7

export type SituacaoTreino = {
  /** Mesmas chaves e cores da cobrança; 'sem_plano' = sem treino ou sem data. */
  key: SituacaoKey
  /** Texto curto do selo: "Em dia", "Revisar hoje", "Sem treino". */
  selo: string
  /** Frase para a lista: "Revisão passou há 9 dias", "Revisão em 31/12". */
  detalhe: string
  /** Dias até a revisão (negativo = passou). null sem data. */
  dias: number | null
  /** Entra no bloco "Revisar treino" do painel. */
  aRevisar: boolean
}

type PlanoComDatas = { published_at: string | null; starts_on: string | null; review_on: string | null }

const plural = (n: number, palavra: string) => `${n} ${palavra}${n === 1 ? '' : 's'}`

/** Situação do treino aprovado de um aluno. */
export function situacaoTreino(plano: PlanoComDatas | null | undefined, hoje = hojeIso()): SituacaoTreino {
  if (!plano?.published_at) return { key: 'sem_plano', selo: 'Sem treino', detalhe: 'Ainda sem treino aprovado', dias: null, aRevisar: false }
  if (!plano.review_on) return { key: 'sem_plano', selo: 'Sem revisão', detalhe: 'Sem data de revisão', dias: null, aRevisar: false }
  const dias = diferencaDias(plano.review_on, hoje)
  if (dias < 0) return { key: 'bad', selo: 'Revisar', detalhe: dias === -1 ? 'Revisão passou ontem' : `Revisão passou há ${plural(-dias, 'dia')}`, dias, aRevisar: true }
  if (dias === 0) return { key: 'warn', selo: 'Revisar hoje', detalhe: 'Revisar hoje', dias, aRevisar: true }
  if (dias <= AVISO_REVISAO_DIAS) return { key: 'warn', selo: `Revisar em ${plural(dias, 'dia')}`, detalhe: `Revisão ${dias === 1 ? 'amanhã' : `em ${dataCurta(plano.review_on)}`}`, dias, aRevisar: true }
  return { key: 'ok', selo: 'Em dia', detalhe: `Revisão em ${dataCurta(plano.review_on)}`, dias, aRevisar: false }
}

/** Semana atual e total do plano ("Semana 2 de 4"). null sem datas. */
export function semanasDoPlano(startsOn: string | null, reviewOn: string | null, hoje = hojeIso()) {
  if (!startsOn || !reviewOn) return null
  const total = Math.max(1, Math.round(diferencaDias(reviewOn, startsOn) / 7))
  const passados = diferencaDias(hoje, startsOn)
  const atual = passados < 0 ? 0 : Math.min(total, Math.floor(passados / 7) + 1)
  return { atual, total, comecou: passados >= 0 }
}

/** Próxima segunda-feira depois de hoje. */
export function proximaSegunda(hoje = hojeIso()) {
  const dia = isoParaData(hoje).getDay()
  return somaDias(hoje, ((8 - dia) % 7) || 7)
}

/** "quinta, 31/12" */
export function diaEData(iso: string) {
  return `${DIAS_SEMANA[isoParaData(iso).getDay()]!.toLowerCase()}, ${dataCurta(iso)}`
}

/** Quantas semanas o plano aprovado durou (para sugerir o mesmo prazo na próxima aprovação). */
export function semanasEntre(startsOn: string | null | undefined, reviewOn: string | null | undefined) {
  if (!startsOn || !reviewOn) return null
  return Math.max(1, Math.round(diferencaDias(reviewOn, startsOn) / 7))
}

export type ResumoCiclo = {
  feitos: number
  /** Treinos esperados até hoje (dias do plano por semana × semanas que passaram, com fração). */
  esperados: number
  /** Exercícios em que a maior carga subiu do primeiro ao último registro. */
  subiram: string[]
  /** Feitos 3 vezes ou mais sem a carga subir. */
  parados: string[]
}

/**
 * Como foi o treino desde o início: treinos feitos e evolução das cargas.
 * logs em ordem do mais antigo para o mais novo, só os concluídos.
 */
export function resumoCiclo(logs: { exercises: ExercicioFeito[] }[], diasPorSemana: number, semanasPassadas: number): ResumoCiclo {
  const cargas = new Map<string, number[]>()
  for (const log of logs) {
    for (const ex of log.exercises ?? []) {
      const max = Math.max(0, ...ex.series.filter((s) => s.feita).map((s) => Number(s.carga_kg) || 0))
      if (max > 0) cargas.set(ex.exercicio, [...(cargas.get(ex.exercicio) ?? []), max])
    }
  }
  const subiram: string[] = []
  const parados: string[] = []
  for (const [nome, lista] of cargas) {
    if (lista.length < 2) continue
    if (lista.at(-1)! > lista[0]!) subiram.push(nome)
    else if (lista.length >= 3) parados.push(nome)
  }
  return { feitos: logs.length, esperados: Math.max(0, Math.round(diasPorSemana * semanasPassadas)), subiram, parados }
}

/** Pedido para a IA preparar o treino novo a partir do resumo. */
export function pedidoRevisao(primeiroNome: string, semanas: number | null, r: ResumoCiclo | null) {
  const partes = [`Revisão do treino de ${primeiroNome}${semanas ? ` depois de ${plural(semanas, 'semana')}` : ''}: monte a próxima fase a partir do treino atual, com progressão.`]
  if (r) {
    partes.push(`Fez ${r.feitos} de ${r.esperados || r.feitos} treinos previstos.`)
    const lista = (nomes: string[]) => nomes.slice(0, 6).join(', ') + (nomes.length > 6 ? ` e mais ${nomes.length - 6}` : '')
    if (r.subiram.length) partes.push(`Carga subiu em: ${lista(r.subiram)}.`)
    if (r.parados.length) partes.push(`Carga parada em: ${lista(r.parados)}; troque o estímulo desses.`)
  }
  // O servidor aceita até 1000 caracteres no pedido.
  return partes.join(' ').slice(0, 1000)
}
