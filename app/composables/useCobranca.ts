import type { Database, LinkStatus } from '~/types/database.types'

export type PlanoCobranca = Database['public']['Tables']['billing_plans']['Row']
export type Ajustes = Database['public']['Tables']['billing_settings']['Row']
export type Pagamento = Database['public']['Tables']['payments']['Row']

export type AlunoCobranca = {
  id: string
  nome: string
  telefone: string | null
  /** Vínculo do aluno com quem está logado (ou com alguém, para o admin). */
  status: LinkStatus
  planoId: string | null
  planoNome: string | null
  planoDias: number | null
  valor: number
  forma: string | null
  obs: string | null
  situacao: Situacao
}

/**
 * Tudo que o personal precisa para cobrar: planos, ajustes, alunos com a
 * situação de pagamento calculada e os pagamentos do ano (e do fim do ano
 * anterior, para achar o último pagamento de quem paga trimestral ou semestral).
 * O RLS já limita aos alunos que a pessoa pode ver.
 */
export function useCobranca() {
  const supabase = useSupabaseClient<Database>()
  const { me } = useMe()

  async function carregar() {
    const cur = me.value!.current!
    const org = cur.organization_id
    const uid = me.value!.profile.id
    const hoje = hojeIso()
    const desde = somaDias(hoje, -400)

    const [planos, ajustes, cobranca, pagamentos, membros, vinculos] = await Promise.all([
      supabase.from('billing_plans').select('*').eq('organization_id', org).order('days'),
      supabase.from('billing_settings').select('*').eq('organization_id', org).maybeSingle(),
      supabase.from('student_billing').select('*').eq('organization_id', org),
      supabase.from('payments').select('*').eq('organization_id', org).gte('paid_on', desde).order('paid_on', { ascending: false }),
      supabase.from('memberships').select('user_id, profile:profiles(full_name, phone)').eq('organization_id', org).eq('role', 'aluno'),
      supabase.from('coach_students').select('professional_id, student_id, status').eq('organization_id', org),
    ])
    const err = planos.error ?? cobranca.error ?? pagamentos.error ?? membros.error ?? vinculos.error
    if (err) throw err

    const listaPlanos = planos.data ?? []
    const listaPagamentos = pagamentos.data ?? []

    const alunos: AlunoCobranca[] = []
    for (const m of membros.data ?? []) {
      const meus = (vinculos.data ?? []).filter((v) => v.student_id === m.user_id && (cur.is_admin || v.professional_id === uid))
      if (!meus.length) continue
      const status: LinkStatus = meus.some((v) => v.status === 'ativo') ? 'ativo' : meus.some((v) => v.status === 'pausado') ? 'pausado' : 'encerrado'
      const b = (cobranca.data ?? []).find((x) => x.student_id === m.user_id)
      const plano = b?.plan_id ? listaPlanos.find((p) => p.id === b.plan_id) ?? null : null
      const ultimo = listaPagamentos.find((p) => p.student_id === m.user_id && p.paid_on <= hoje)?.paid_on ?? null
      alunos.push({
        id: m.user_id,
        nome: m.profile?.full_name || 'Sem nome',
        telefone: m.profile?.phone ?? null,
        status,
        planoId: plano?.id ?? null,
        planoNome: plano?.name ?? null,
        planoDias: plano ? plano.days : null,
        valor: Number(b?.amount ?? 0),
        forma: b?.method ?? null,
        obs: b?.notes ?? null,
        situacao: situacao(ultimo, plano ? plano.days : null, hoje),
      })
    }
    alunos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

    return { planos: listaPlanos, ajustes: ajustes.data ?? null, alunos, pagamentos: listaPagamentos }
  }

  /** Texto e link da cobrança no WhatsApp de um aluno. */
  function cobrar(a: AlunoCobranca, ajustes: Ajustes | null) {
    const msg = mensagemCobranca({
      modelo: ajustes?.charge_message,
      nome: a.nome,
      situacao: a.situacao,
      valor: a.valor,
      pix: ajustes?.pix_key,
      meuNome: me.value?.profile.full_name ?? '',
    })
    return { mensagem: msg, link: linkWhatsApp(a.telefone, msg) }
  }

  return { carregar, cobrar }
}
