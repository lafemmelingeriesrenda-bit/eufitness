// Aviso rápido no rodapé ("Pagamento registrado"), com um botão opcional
// de desfazer. Fica no layout (AppAviso) e some sozinho.
type Aviso = { texto: string; desfazer?: () => void | Promise<void>; id: number }

export function useAviso() {
  const aviso = useState<Aviso | null>('aviso', () => null)
  let timer: ReturnType<typeof setTimeout> | undefined

  function mostrar(texto: string, desfazer?: Aviso['desfazer']) {
    const id = Date.now()
    aviso.value = { texto, desfazer, id }
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (aviso.value?.id === id) aviso.value = null
    }, desfazer ? 6000 : 2600)
  }

  async function desfazer() {
    const a = aviso.value
    aviso.value = null
    await a?.desfazer?.()
  }

  return { aviso, mostrar, desfazer, fechar: () => (aviso.value = null) }
}
