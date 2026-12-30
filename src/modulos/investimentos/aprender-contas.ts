// Continhas de mexer da parte Aprender. Só contas, sem tela.
/** Imposto de renda da renda fixa sobre o ganho, pelo tempo do dinheiro aplicado. */
export const aliquota = (dias: number) => dias <= 180 ? 22.5 : dias <= 360 ? 20 : dias <= 720 ? 17.5 : 15
export const calculos = {
  /** [valor, taxa ao ano em %, dias corridos] */
  renda: ([v, taxa, dias]: number[]) => { const bruto = v * (1 + taxa / 100) ** (dias / 365), ir = aliquota(dias); return { bruto, ir, liquido: bruto - (bruto - v) * ir / 100 } },
  /** [CDB em % do CDI, dias] → quanto um título isento precisa pagar para empatar */
  isento: ([cdb, dias]: number[]) => cdb * (1 - aliquota(dias) / 100),
  /** [taxa da compra, taxa de agora, anos que faltam] → quanto o preço mudou, em % */
  marcacao: ([de, para, anos]: number[]) => (((1 + de / 100) / (1 + para / 100)) ** anos - 1) * 100,
  /** [pago por ano por ação, preço, meta em %] */
  seis: ([pago, preco, meta]: number[]) => ({ pct: preco ? pago / preco * 100 : 0, teto: meta ? pago / (meta / 100) : 0 }),
  /** [preço, lucro por ação, patrimônio por ação] */
  empresa: ([preco, lpa, vpa]: number[]) => ({ pl: lpa > 0 ? preco / lpa : null, pvp: vpa > 0 ? preco / vpa : null, roe: vpa > 0 ? lpa / vpa * 100 : null }),
  /** [quanto caiu, em %] → quanto precisa subir para voltar */
  queda: ([q]: number[]) => q >= 100 ? Infinity : (1 / (1 - q / 100) - 1) * 100,
}
export type Continha = keyof typeof calculos
