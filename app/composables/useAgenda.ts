import type { Database } from '~/types/database.types'

export type Aula = {
  /** Horário fixo (slot) ou aula extra (extra). */
  tipo: 'fixo' | 'extra'
  id: string
  data: string
  hora: string
  alunoId: string
  desmarcada: boolean
  motivo: string | null
  extraKind: 'reposicao' | 'avulsa' | null
}

/** Segunda-feira da semana de uma data. */
export function inicioDaSemana(iso: string) {
  const d = isoParaData(iso)
  const dow = d.getDay()
  return somaDias(iso, dow === 0 ? -6 : 1 - dow)
}

/**
 * Agenda do personal logado entre duas datas: horários fixos que caem nesses
 * dias, menos as desmarcações, mais as aulas extras (reposição ou avulsa).
 */
export function useAgenda() {
  const supabase = useSupabaseClient<Database>()
  const { me } = useMe()

  async function carregar(de: string, ate: string) {
    const uid = me.value!.profile.id
    const [slots, extras] = await Promise.all([
      supabase.from('schedule_slots').select('*').eq('professional_id', uid).order('starts_at'),
      supabase.from('extra_sessions').select('*').eq('professional_id', uid).gte('on_date', de).lte('on_date', ate),
    ])
    if (slots.error) throw slots.error
    if (extras.error) throw extras.error
    const ids = (slots.data ?? []).map((s) => s.id)
    const exc = ids.length
      ? await supabase.from('slot_exceptions').select('slot_id, on_date, reason').in('slot_id', ids).gte('on_date', de).lte('on_date', ate)
      : { data: [] as { slot_id: string; on_date: string; reason: string | null }[], error: null }
    if (exc.error) throw exc.error

    const aulas: Aula[] = []
    for (let dia = de; dia <= ate; dia = somaDias(dia, 1)) {
      const dow = isoParaData(dia).getDay()
      for (const s of slots.data ?? []) {
        if (s.weekday !== dow) continue
        const e = exc.data?.find((x) => x.slot_id === s.id && x.on_date === dia)
        aulas.push({ tipo: 'fixo', id: s.id, data: dia, hora: hora(s.starts_at), alunoId: s.student_id, desmarcada: !!e, motivo: e?.reason ?? null, extraKind: null })
      }
    }
    for (const x of extras.data ?? []) {
      aulas.push({ tipo: 'extra', id: x.id, data: x.on_date, hora: hora(x.starts_at), alunoId: x.student_id, desmarcada: false, motivo: null, extraKind: x.kind as 'reposicao' | 'avulsa' })
    }
    aulas.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora))
    return { aulas, slots: slots.data ?? [] }
  }

  /** Desmarca só a aula daquele dia; o horário continua nas outras semanas. */
  async function desmarcar(aula: Aula, motivo?: string) {
    if (aula.tipo === 'extra') {
      const { data: x } = await supabase.from('extra_sessions').select('*').eq('id', aula.id).single()
      const { error } = await supabase.from('extra_sessions').delete().eq('id', aula.id)
      if (error) throw error
      return async () => {
        if (x) await supabase.from('extra_sessions').insert({
          organization_id: x.organization_id, professional_id: x.professional_id, student_id: x.student_id,
          on_date: x.on_date, starts_at: x.starts_at, kind: x.kind,
        })
      }
    }
    const { error } = await supabase.from('slot_exceptions').insert({ slot_id: aula.id, on_date: aula.data, reason: motivo ?? null })
    if (error) throw error
    return () => remarcar(aula)
  }

  async function remarcar(aula: Aula) {
    const { error } = await supabase.from('slot_exceptions').delete().eq('slot_id', aula.id).eq('on_date', aula.data)
    if (error) throw error
  }

  return { carregar, desmarcar, remarcar }
}
