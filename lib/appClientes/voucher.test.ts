import { describe, expect, it } from 'vitest'
import { lerPedidoVoucher, respostaVoucherPronto, resumoPedidoVoucher } from './pedidos'

describe('pedido de voucher da app', () => {
  it('lê o pedido completo', () => {
    const v = lerPedidoVoucher(JSON.stringify({ s: 'Pilates', p: '  Rui  Silva ', m: 'Parabéns!', pg: 'MB Way' }))
    expect(v).toEqual({ servico: 'Pilates', para: 'Rui Silva', mensagem: 'Parabéns!', pagamento: 'MB Way' })
    expect(resumoPedidoVoucher(v!)).toBe('Pilates a Rui Silva · paga por MB Way')
  })

  it('sem serviço ou sem destinatário não serve', () => {
    expect(lerPedidoVoucher(JSON.stringify({ s: 'Pilates', p: ' ' }))).toBeNull()
    expect(lerPedidoVoucher(JSON.stringify({ p: 'Rui' }))).toBeNull()
    expect(lerPedidoVoucher('não é json')).toBeNull()
    expect(lerPedidoVoucher(null)).toBeNull()
  })

  it('pagamento desconhecido fica no estúdio e corta textos longos', () => {
    const v = lerPedidoVoucher(JSON.stringify({ s: 'Sugestão da equipa', p: 'x'.repeat(90), pg: 'outro' }))!
    expect(v.pagamento).toBe('No estúdio')
    expect(v.para).toHaveLength(60)
    expect(v.mensagem).toBeNull()
    expect(resumoPedidoVoucher(v)).toContain('a equipa sugere o serviço')
  })

  it('resposta ao cliente com o código', () => {
    expect(respostaVoucherPronto('V26-0002', 'Rui')).toBe('O voucher V26-0002 para Rui está pronto. Pode levantá-lo no estúdio.')
    expect(respostaVoucherPronto('V26-0002', null)).toBe('O voucher V26-0002 está pronto. Pode levantá-lo no estúdio.')
  })
})
