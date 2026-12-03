// Treino parecido como base: o app procura, sem IA, treinos que o personal já
// aprovou para alunos com perfil parecido (e os modelos), para começar dali.
import { localLabel, nivelModeloLabel, objetivoLabel } from './modelos'
import type { Local, Modelo, Nivel, Objetivo } from './modelos'
import type { Treino } from './planos'

/** Respostas da anamnese que entram na comparação. */
export type PerfilParecido = {
  goal: Objetivo | null
  experience: Nivel | null
  training_days: number | null
  training_place: Local | null
  session_minutes: number | null
}

export type BaseParecida = {
  /** 'aluno' = treino aprovado para outro aluno; 'modelo' = modelo de treino. */
  tipo: 'aluno' | 'modelo'
  /** Id do aluno da base ou do modelo. */
  id: string
  /** "Treino da Bia Lima" ou "Modelo: Hipertrofia ABCD". */
  titulo: string
  /** "Aprovado por você em 12/10" ou "Modelo da sua assessoria". */
  origem: string
  treino: Treino
  modelo?: Modelo
  nota: number
  iguais: string[]
  diferentes: string[]
}

/** Só sugere a partir desta nota. */
export const NOTA_MINIMA_PARECIDO = 70

// O objetivo pesa mais: um treino de emagrecimento não serve de base para ganhar massa.
const PESOS = { goal: 40, experience: 20, days: 20, place: 15, minutes: 5 }

const dias = (n: number) => `${n}x por semana`

/**
 * Quanto a base parece com o aluno, de 0 a 100, e o que é igual e diferente.
 * Sem objetivo dos dois lados não dá para comparar: devolve null.
 */
export function notaParecido(aluno: PerfilParecido, base: PerfilParecido) {
  if (!aluno.goal || !base.goal) return null
  let total = 0
  let pontos = 0
  const iguais: string[] = []
  const diferentes: string[] = []
  const conta = (peso: number, ok: boolean, igual: string, diferente: string) => {
    total += peso
    if (ok) {
      pontos += peso
      iguais.push(igual)
    } else {
      diferentes.push(diferente)
    }
  }

  conta(PESOS.goal, aluno.goal === base.goal, objetivoLabel[base.goal], `para ${objetivoLabel[base.goal].toLowerCase()}`)
  if (aluno.experience && base.experience) {
    // Treino de intermediário serve para quem é avançado; o contrário não.
    const ok = aluno.experience === base.experience || (base.experience === 'intermediario' && aluno.experience === 'avancado')
    conta(PESOS.experience, ok, nivelModeloLabel[base.experience], `nível ${nivelModeloLabel[base.experience].toLowerCase()}`)
  }
  if (aluno.training_days && base.training_days) {
    const ok = base.training_days <= aluno.training_days && base.training_days >= aluno.training_days - 1
    conta(PESOS.days, ok, dias(base.training_days), dias(base.training_days))
  }
  if (aluno.training_place && base.training_place) {
    conta(PESOS.place, aluno.training_place === base.training_place, localLabel[base.training_place], localLabel[base.training_place].toLowerCase())
  }
  if (aluno.session_minutes && base.session_minutes) {
    const ok = Math.abs(aluno.session_minutes - base.session_minutes) <= 15
    conta(PESOS.minutes, ok, `${base.session_minutes} min`, `${base.session_minutes} min por treino`)
  }
  return { nota: Math.round((pontos / total) * 100), iguais, diferentes }
}

/** Perfil do modelo no mesmo formato da anamnese (modelo não tem tempo de treino). */
export function perfilDoModelo(m: Modelo): PerfilParecido {
  return { goal: m.goal, experience: m.experience, training_days: m.days_per_week, training_place: m.place, session_minutes: null }
}

/**
 * Pedido para a IA ajustar a base ao aluno. Vai no modo "só as mudanças":
 * ela mantém a estrutura e troca só o que a anamnese pede.
 */
export function pedidoAjustarBase(base: BaseParecida, primeiroNome: string) {
  const de = base.tipo === 'modelo' ? `do modelo "${base.modelo?.name ?? base.titulo}"` : 'do treino de outro aluno com perfil parecido'
  const dif = base.diferentes.length ? ` A base é diferente de ${primeiroNome} em: ${base.diferentes.join('; ')}.` : ''
  return `Este treino veio ${de}. Ajuste à anamnese de ${primeiroNome}: respeite dores, lesões, condições de saúde, tempo de sessão, nível e local de treino.${dif} `
    + 'Mantenha a estrutura (divisão e ordem dos dias) e mude só o necessário.'
}
