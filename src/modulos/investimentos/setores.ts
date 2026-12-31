import type { Banco } from '../../dados'
import type { Ativo } from './contas'
// Em que área cada ativo fica. Ordem: o que a pessoa escolheu, a lista da bolsa guardada no banco (inv_empresas) e a reserva daqui.

/** Linha da tabela pública inv_empresas (pode não existir ainda neste aparelho, ou vir vazia). */
type Empresa = { codigo: string; nome?: string | null; setor?: string | null; subsetor?: string | null; segmento?: string | null }
export const SEM_SETOR = 'Outros setores', SEM_SEGMENTO = 'Outros segmentos'
const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Classificação da bolsa (segmento, subsetor, setor) para um nome de gente. A primeira regra que bate vale. */
const REGRAS: [RegExp, string][] = [
  [/bolsa|servicos financeiros diversos|gestao de recursos/, 'Bolsa e serviços financeiros'], [/^bancos?$|intermediarios financeiros|\bbancos\b/, 'Bancos'], [/segur|previdencia/, 'Seguros'],
  [/telecom/, 'Telecomunicações'], [/energia eletrica/, 'Energia elétrica'], [/agua e saneamento|saneamento/, 'Saneamento'], [/^gas$|\bgas\b(?!oso)(?!.*petroleo)(?!.*biocombust)/, 'Gás'],
  [/petroleo|biocombust/, 'Petróleo, gás e combustíveis'], [/mineracao|minerais/, 'Mineração'], [/siderurg|metalurg/, 'Siderurgia e metalurgia'], [/papel|celulose|madeira/, 'Papel e celulose'], [/quimic|petroquimic|fertiliz/, 'Química'],
  [/programas|servicos de informatica|tecnologia da informacao|computadores/, 'Tecnologia'], [/saude|medic|hospital|farmac|laborator/, 'Saúde'],
  [/incorporac|construcao civil/, 'Construção civil'], [/shopping|exploracao de imoveis|imovel/, 'Imóveis e shoppings'],
  [/rodoviar|ferroviar|aere|hidroviar|transporte|logistic|rodovias|portos/, 'Transporte e logística'], [/aluguel de carros|locac/, 'Locação de veículos e máquinas'],
  [/carnes|alimento|acucar|bebida|cerveja|agropecuaria|agricultura/, 'Alimentos e bebidas'], [/comercio|varej|tecidos, vestuario|eletrodomesticos/, 'Varejo'], [/calcad|vestuario|texteis|joia/, 'Vestuário e calçados'], [/educac/, 'Educação'], [/viagen|turismo|hotel|lazer|bicicleta|restaurante/, 'Lazer e turismo'],
  [/maquinas|motores|material de transporte|material aeronautico|armas|bens industriais|equipamento/, 'Máquinas e equipamentos'], [/higiene|limpeza|uso pessoal|consumo nao ciclico/, 'Consumo do dia a dia'], [/consumo ciclico/, 'Consumo'], [/holding/, 'Empresas de participação'], [/financeiro/, 'Bolsa e serviços financeiros'], [/materiais basicos/, 'Materiais básicos'], [/utilidade publica/, 'Energia elétrica']]
export function nomeDoSetor(e: Pick<Empresa, 'setor' | 'subsetor' | 'segmento'>): string | null {
  for (const t of [e.segmento, e.subsetor, e.setor]) { if (!t) continue; const x = REGRAS.find(r => r[0].test(limpo(t))); if (x) return x[1] }
  return e.segmento || e.subsetor || e.setor || null
}
/** Reserva: empresas mais negociadas da bolsa brasileira, pelas 4 letras do código (fato público). */
const EMPRESAS: Record<string, string> = {
  'Bancos': 'ITUB BBDC BBAS SANB BPAC ITSA ABCB BRSR BMGB BPAN BMEB INBR ROXO BAZA BNBR BEES BSLI BIDI PINE', 'Seguros': 'BBSE PSSA CXSE IRBR WIZC SULA', 'Bolsa e serviços financeiros': 'B3SA CIEL XPBR STNE PAGS CASH GETT',
  'Telecomunicações': 'VIVT TIMS OIBR FIQE DESK BRIT BRST TELB', 'Energia elétrica': 'ELET AXIA EGIE CPFE CMIG CPLE TAEE TRPL ISAE ALUP ENGI EQTL NEOE ENEV AURE CESP LIGT AESB TIET ENBR COCE CLSC MEGA SRNA RNEW GEPA EQPA CEEB AFLT EKTR', 'Saneamento': 'SBSP SAPR CSMG AMBP ORVR CASN', 'Gás': 'CEGR PASS',
  'Petróleo, gás e combustíveis': 'PETR PRIO RECV RRRP BRAV ENAT UGPA VBBR BRDT CSAN RAIZ OPCT LUPA RPMG', 'Mineração': 'VALE CMIN BRAP CBAV AURA MMXM', 'Siderurgia e metalurgia': 'GGBR GOAU CSNA USIM FESA TUPY EUCA PATI', 'Papel e celulose': 'SUZB KLBN RANI DXCO DTEX MSPA NEMO FIBR', 'Química': 'BRKM UNIP DEXP CRPG VITT NUTR FHER',
  'Tecnologia': 'TOTS LWSA POSI INTB CSUD MLAS IFCM BMOB NGRD VLID TRAD PDTC ELMD', 'Saúde': 'RDOR HAPV FLRY RADL HYPE QUAL ODPV GNDI BLAU MATD ONCO PNVL DMVF AALR PARD DASA PGMN BIOM OFSA KRSA VVEO PFRM',
  'Construção civil': 'CYRE MRVE EZTC DIRR TEND CURY EVEN PLPL LAVV MDNE JHSF TRIS HBOR TCSA GFSA VIVR MTRE RDNI HELB ALPK', 'Imóveis e shoppings': 'MULT IGTI ALOS ALSO BRML BRPR LOGG SYNE CCPR SCAR HBRE LPSB',
  'Transporte e logística': 'RAIL CCRO MOTV ECOR STBP HBSA GOLL AZUL JSLG TGMA LOGN PORT SEQL', 'Locação de veículos e máquinas': 'RENT MOVI VAMO LCAM MILS ARML SIMH', 'Máquinas e equipamentos': 'WEGE EMBR EMBJ KEPL ROMI POMO RAPT LEVE MYPK FRAS TASA RCSL SHUL AERI MGEL PTBL',
  'Alimentos e bebidas': 'ABEV JBSS BRFS MRFG MBRF BEEF SMTO MDIA CAML SLCE AGRO TTEN SOJA JALL MNPR LAND', 'Varejo': 'MGLU LREN BHIA VIIA VVAR AMER LAME PCAR ASAI CRFB GMAT CEAB AMAR GUAR SBFG PETZ AUAU LJQQ ESPA WEST AZZA SOMA ARZZ', 'Vestuário e calçados': 'ALPA GRND VULC VIVA HGTX CAMB TECN SGPS CTKA CTNM', 'Educação': 'COGN YDUQ SEER ANIM CSED VTRU BAHI', 'Lazer e turismo': 'CVCB SMFT ZAMP BKBR MEAL HOOT', 'Consumo do dia a dia': 'NTCO NATU' }
const FUNDOS: Record<string, string> = {
  'Logística e galpões': 'HGLG BTLG XPLG VILG BRCO GGRC LVBI GARE TRBL SDIL RBRL GTLG HSLG', 'Shoppings': 'XPML VISC HGBS MALL PMLL HSML VSHO BPML', 'Escritórios': 'HGRE BRCR JSRE PVBI RCRB VINO TEPP GTWR RBRP CXCO', 'Renda urbana': 'HGRU TRXF ALZR TVRI BBPO CXAG', 'Títulos de crédito (papel)': 'KNCR KNIP KNSC KNHY MXRF CPTS RECR HGCR IRDM VGIR VGIP CVBI RBRR RBRY HCTR DEVA URPR VRTA AFHI BTCI MCCI VCJR HABT OUJP RZAK XPCI PLCR SNCI CPSH', 'Fundo de fundos': 'BCFF RBRF HFOF KFOF XPSF BPFF KISU RFOF SNFF RBFF MGFF', 'Vários tipos de imóvel': 'KNRI RBVA GALG BTHF XPIN RBRX', 'Desenvolvimento': 'TGAR MFII KNRE', 'Agronegócio (Fiagro)': 'SNAG KNCA VGIA RZAG FGAA XPCA RURA CPTR DCRA BBGO JGPX', 'Terras e campo': 'RZTR BTRA QAGR SNFZ', 'Infraestrutura': 'KDIF BDIF CPTI JURO IFRA XPID BODB IFRI RBIF CDII KNDI', 'Hospitais e educação': 'HCRI NSLU RBED FAED' }
const virar = (o: Record<string, string>) => new Map(Object.entries(o).flatMap(([k, v]) => v.split(' ').map(x => [x, k] as const)))
/** Empresas de fora que se compram aqui por BDR, pelo que cada uma faz (informação pública). */
const BDRS: Record<string, string> = { 'Tecnologia': 'NVDC MSFT TSMC AAPL', 'Saúde': 'JNJB LILY', 'Consumo': 'COCA PGCO WALM COWC MCDC', 'Finanças': 'VISA JPMC BERK MSCD', 'Indústria': 'CATP DEEC', 'Comunicação': 'GOGL M1TA NFLX DISB', 'Energia': 'EXXO CHVX NEXT' }
export const SETORES_BDR = Object.keys(BDRS)
/** Os recibos da lista de um setor, com o final que se negocia aqui. */
export const bdrsDe = (setor: string) => (BDRS[setor] || '').split(' ').filter(Boolean).map(c => c + '34')
export const ehBdr = (t: string | null | undefined) => /^[A-Z][A-Z0-9]{3}3[1-9]$/.test((t || '').trim().toUpperCase())
/** Recibo de uma empresa. Os de final 39 são, quase todos, de ETF de fora: não têm balanço. */
export const ehEmpresaDeFora = (t: string | null | undefined) => ehBdr(t) && !/39$/.test((t || '').trim())
const DA_BOLSA = virar(EMPRESAS), DO_FUNDO = virar(FUNDOS), DO_BDR = virar(BDRS)
/** O setor daqui levado para um dos sete de fora: vale para empresa brasileira negociada por BDR. */
const PARA_BDR: [RegExp, string][] = [[/^(Bancos|Seguros|Bolsa)/, 'Finanças'], [/^Tecnologia/, 'Tecnologia'], [/^Saúde/, 'Saúde'], [/^(Alimentos|Varejo|Vestuário|Consumo|Lazer|Educação)/, 'Consumo'], [/^(Máquinas|Transporte|Locação|Construção)/, 'Indústria'], [/^Telecom/, 'Comunicação'], [/^(Energia|Petróleo|Gás)/, 'Energia']]
/** Área de um BDR nas metas: um dos sete setores, ou "Outros setores". */
export function areaDoBdr(b: Banco, a: Ativo): string { const s = setorDe(b, a); return SETORES_BDR.includes(s) ? s : PARA_BDR.find(x => x[0].test(s))?.[1] || s }
const mapas = new WeakMap<object, Map<string, Empresa>>()
const empresas = (b: Banco) => { const l = (b as { inv_empresas?: Empresa[] }).inv_empresas; if (!Array.isArray(l) || !l.length) return null; let m = mapas.get(l); if (!m) { m = new Map(l.filter(e => e?.codigo).map(e => [e.codigo.toUpperCase(), e])); for (const e of l) if (e?.codigo && !m.has(e.codigo.slice(0, 4).toUpperCase())) m.set(e.codigo.slice(0, 4).toUpperCase(), e); mapas.set(l, m) } return m }
const porCodigo = (t: string | null) => { const c = (t || '').trim().toUpperCase(); return /^[A-Z][A-Z0-9]{3}\d{1,2}B?$/.test(c) ? c : null }
/** Setor da ação ou segmento do fundo imobiliário. */
export function setorDe(b: Banco, a: Ativo): string {
  if (a.setor) return a.setor
  const c = porCodigo(a.ticker), fii = a.classe === 'fii', r = c && c.slice(0, 4)
  if (!c || !r) return fii ? SEM_SEGMENTO : SEM_SETOR
  // a lista daqui já fala com gente; a da bolsa cobre todas as outras (para fundo, a bolsa só diz que é fundo)
  if (!fii && ehBdr(c) && DO_BDR.has(r)) return DO_BDR.get(r)!
  const e = empresas(b), x = e?.get(c) || e?.get(r), da = x && !fii ? nomeDoSetor(x) : null
  return fii ? DO_FUNDO.get(r) || SEM_SEGMENTO : da || DA_BOLSA.get(r) || SEM_SETOR
}
export const opcoesDeSetor = (fii: boolean, bdr = false) => Object.keys(fii ? FUNDOS : bdr ? BDRS : EMPRESAS).sort((a, b) => a.localeCompare(b))

const TIPOS: [RegExp, string][] = [[/^cdb\b/, 'CDB'], [/^rdb\b/, 'RDB'], [/^lci\b/, 'LCI'], [/^lca\b/, 'LCA'], [/^lcd\b/, 'LCD'], [/^lig\b/, 'LIG'], [/^cra\b/, 'CRA'], [/^cri\b/, 'CRI'], [/^(deb\b|debenture)/, 'Debêntures'], [/^(lf|letra financeira)\b/, 'Letra financeira'], [/^(coe)\b/, 'COE'], [/tesouro|^(ltn|lft|ntn)/, 'Tesouro Direto']]
export const TIPOS_RF = [...TIPOS.map(t => t[1]), 'Outros títulos']
/** Tipo do título de renda fixa, pelo nome. */
export const tipoRF = (a: Ativo) => a.classe === 'tesouro' ? 'Tesouro Direto' : a.setor || TIPOS.find(t => t[0].test(limpo(a.nome.trim())))?.[1] || 'Outros títulos'

export type Porta = 'rv' | 'rf' | 'ot'
export const PORTAS: Record<Porta, string> = { rv: 'Renda variável', rf: 'Renda fixa', ot: 'Fundos, previdência e caixa' }
export const portaDe = (a: Ativo): Porta => ['renda_fixa', 'tesouro'].includes(a.classe) ? 'rf' : ['fundos', 'previdencia', 'caixa'].includes(a.classe) ? 'ot' : ['acoes', 'fii', 'etf', 'cripto'].includes(a.classe) || a.controle === 'cotas' ? 'rv' : 'ot'
