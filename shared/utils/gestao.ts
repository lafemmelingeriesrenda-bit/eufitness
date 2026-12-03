// Regras da gestão do personal: vencimento, situação de pagamento,
// mensagem de cobrança e contas do financeiro. Datas sempre em 'AAAA-MM-DD'
// no fuso do aparelho.

export type SituacaoKey = 'ok' | 'warn' | 'bad' | 'avulso' | 'sem_plano'

export type Situacao = {
  key: SituacaoKey
  texto: string
  detalhe: string
  /** Dias até o vencimento (negativo = vencido). null quando não vence. */
  dias: number | null
  vencimento: string | null
  ultimo: string | null
}

/** Dias antes do vencimento em que o aluno passa para "vence em breve". */
export const AVISO_DIAS = 5

export const MENSAGEM_PADRAO =
  'Oi, {nome}! Só um lembrete amigo: seu plano {vencimento} ({valor}).\n{pix}\n— {meu_nome}'

export const FORMAS_PAGAMENTO = ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Boleto'] as const

export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const
export const DIAS_SEMANA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const
/** Ordem de exibição: segunda a domingo. */
export const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0] as const
/** "Toda segunda", "Todo sábado". */
export const todoDia = (weekday: number) => `${weekday === 0 || weekday === 6 ? 'Todo' : 'Toda'} ${DIAS_SEMANA[weekday]!.toLowerCase()}`
/** Posição do dia na semana que começa na segunda (domingo = 6). */
export const ordemDia = (weekday: number) => (weekday + 6) % 7
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'] as const

/** Fuso usado nas contas de data (o servidor da Vercel roda em UTC). */
export const FUSO = 'America/Sao_Paulo'

/** Data de hoje em 'AAAA-MM-DD' no fuso de Brasília. */
export function hojeIso() {
  return new Date().toLocaleDateString('en-CA', { timeZone: FUSO })
}

/** Hora agora em 'HH:MM' no fuso de Brasília. */
export function agoraHM() {
  return new Date().toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hour12: false })
}

/** Date (montada com isoParaData) → 'AAAA-MM-DD'. */
function isoDe(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function isoParaData(iso: string) {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a!, m! - 1, d!)
}

export function somaDias(iso: string, n: number) {
  const d = isoParaData(iso)
  d.setDate(d.getDate() + n)
  return isoDe(d)
}

export function diferencaDias(a: string, b: string) {
  return Math.round((isoParaData(a).getTime() - isoParaData(b).getTime()) / 86_400_000)
}

/** 2026-12-02 → 02/12/2026 */
export function dataBr(iso: string | null | undefined) {
  if (!iso) return '—'
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

/** 2026-12-02 → 02/12 */
export function dataCurta(iso: string) {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

export function brl(v: number | string | null | undefined, centavos = true) {
  const n = Number(v) || 0
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: centavos ? 2 : 0, maximumFractionDigits: centavos ? 2 : 0 })
}

/** '07:00:00' → '07:00' */
export function hora(t: string) {
  return t.slice(0, 5)
}

/**
 * Situação do aluno a partir do último pagamento (até hoje) e dos dias do plano.
 * planDias = 0 é avulso (não vence); null = ainda sem plano definido.
 */
export function situacao(ultimo: string | null, planDias: number | null, hoje = hojeIso()): Situacao {
  if (planDias === null) return { key: 'sem_plano', texto: 'Sem plano', detalhe: 'Defina o plano e o valor', dias: null, vencimento: null, ultimo }
  if (planDias === 0) return { key: 'avulso', texto: 'Avulso', detalhe: 'Sem vencimento', dias: null, vencimento: null, ultimo }
  if (!ultimo) return { key: 'bad', texto: 'Não pago', detalhe: 'Nenhum pagamento registrado', dias: null, vencimento: null, ultimo }
  const vencimento = somaDias(ultimo, planDias)
  const dias = diferencaDias(vencimento, hoje)
  const s = (n: number) => (n === 1 ? '' : 's')
  if (dias < 0) return { key: 'bad', texto: 'Não pago', detalhe: dias === -1 ? 'Venceu ontem' : `Venceu há ${-dias} dia${s(-dias)}`, dias, vencimento, ultimo }
  if (dias <= AVISO_DIAS) return { key: 'warn', texto: 'Vence em breve', detalhe: dias === 0 ? 'Vence hoje' : `Vence em ${dias} dia${s(dias)}`, dias, vencimento, ultimo }
  return { key: 'ok', texto: 'Em dia', detalhe: `Vence em ${dias} dias`, dias, vencimento, ultimo }
}

/** Cor da situação, igual em todas as telas. */
export const COR_SITUACAO: Record<SituacaoKey, string> = {
  ok: '#C6F432',
  warn: '#FF8A3D',
  bad: '#FF5C5C',
  avulso: '#9AA3AE',
  sem_plano: '#6F7883',
}

/** Classes do selo da situação. */
export const SELO_SITUACAO: Record<SituacaoKey, string> = {
  ok: 'bg-[rgba(198,244,50,0.14)] text-lime',
  warn: 'bg-[rgba(255,138,61,0.16)] text-[#FFB98A]',
  bad: 'bg-[rgba(255,92,92,0.16)] text-[#FF9A9A]',
  avulso: 'bg-raised text-muted',
  sem_plano: 'bg-raised text-muted',
}

/** Texto da cobrança com as variáveis trocadas pelos dados do aluno. */
export function mensagemCobranca(opts: {
  modelo: string | null | undefined
  nome: string
  situacao: Situacao
  valor: number
  pix: string | null | undefined
  meuNome: string
}) {
  const { situacao: s } = opts
  const verbo = s.key === 'bad' ? 'venceu' : 'vence'
  const venc = s.vencimento ? `${verbo} dia ${dataBr(s.vencimento)}` : verbo
  const pix = opts.pix ? `Chave Pix para pagamento: ${opts.pix}` : 'Se quiser, já te passo os dados de pagamento.'
  const texto = (opts.modelo?.trim() || MENSAGEM_PADRAO)
    .replaceAll('{nome}', opts.nome.trim().split(/\s+/)[0] ?? '')
    .replaceAll('{vencimento}', venc)
    .replaceAll('{valor}', brl(opts.valor))
    .replaceAll('{pix}', pix)
    .replaceAll('{meu_nome}', opts.meuNome)
  return texto
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() && l.trim() !== '—')
    .join('\n')
}

/** Link do WhatsApp com a mensagem pronta. null se o telefone estiver vazio. */
export function linkWhatsApp(telefone: string | null | undefined, mensagem?: string) {
  const d = (telefone ?? '').replace(/\D/g, '')
  if (!d) return null
  const numero = d.length <= 11 ? `55${d}` : d
  return `https://wa.me/${numero}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`
}

/**
 * Custo fixo que conta no mês. No mês corrente, só a parte proporcional aos
 * dias que já passaram, para o lucro não aparecer negativo no começo do mês.
 */
export function custoFixoDoMes(custoMensal: number, ano: number, mes: number, hoje = hojeIso()) {
  const [ha, hm, hd] = hoje.split('-').map(Number)
  if (ano > ha! || (ano === ha && mes > hm!)) return 0
  if (ano === ha && mes === hm) {
    const diasNoMes = new Date(ano, mes, 0).getDate()
    return Math.round((custoMensal * hd!) / diasNoMes * 100) / 100
  }
  return custoMensal
}

/** Planilha CSV (separada por ponto e vírgula, abre direto no Excel em português). */
export function csv(linhas: (string | number | null | undefined)[][]) {
  const cel = (v: string | number | null | undefined) => {
    const s = typeof v === 'number' ? String(v).replace('.', ',') : (v ?? '')
    return /[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
  }
  return '﻿' + linhas.map((l) => l.map(cel).join(';')).join('\r\n')
}
