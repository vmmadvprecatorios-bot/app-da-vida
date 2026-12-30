// Continhas de mexer da parte Aprender. Só contas, sem tela.
/** Imposto de renda da renda fixa sobre o ganho, pelo tempo do dinheiro aplicado. */
export const aliquota = (dias: number) => dias <= 180 ? 22.5 : dias <= 360 ? 20 : dias <= 720 ? 17.5 : 15
const renda = ([v, taxa, dias]: number[]) => { const bruto = v * (1 + taxa / 100) ** (dias / 365), ir = aliquota(dias); return { bruto, ir, liquido: bruto - (bruto - v) * ir / 100 } }
export const calculos = {
  /** [valor, taxa ao ano em %, dias corridos] */
  renda,
  /** [CDB em % do CDI, dias] → quanto um título isento precisa pagar para empatar */
  isento: ([cdb, dias]: number[]) => cdb * (1 - aliquota(dias) / 100),
  /** [valor, CDI ao ano em %, CDB em % do CDI, TR ao ano em %, dias] → poupança (sem imposto, só meses completos) contra o CDB já sem o imposto.
      Regra da poupança: com a Selic acima de 8,5% ao ano, 0,5% ao mês mais a TR; até 8,5%, 70% da Selic mais a TR (a Selic é tratada como igual ao CDI). */
  poupanca: ([v, cdi, cdb, tr, dias]: number[]): { poup: number; cdb: number } => { const mes = cdi > 8.5 ? .005 : (1 + cdi * .7 / 100) ** (1 / 12) - 1, meses = Math.floor(dias / 365 * 12 + 1e-9), poup = v * ((1 + mes) * (1 + tr / 100) ** (1 / 12)) ** meses; return { poup, cdb: renda([v, cdi * cdb / 100, dias]).liquido } },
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
