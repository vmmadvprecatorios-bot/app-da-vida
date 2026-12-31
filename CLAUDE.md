# App da Vida: instruções para o Claude

Aplicativo pessoal do dono deste repositório, separado do sistema do escritório. Escreva em português do Brasil, simples, sem termo técnico, **um passo por vez**. O tratamento e os dados pessoais estão só na página de continuidade, que é privada.

## Ao começar uma conversa
1. Leia a página de continuidade (ferramenta Artifact, `action: "read"`, ou `read_artifact`): https://claude.ai/artifact/AT1Jct2Sf9sb1pLCbsjmJB
   Comece pelo quadro **"Estado agora"** e por **"Próximos passos"**. O histórico detalhado fica fechado, no fim.
2. Leia `GUIA_MODULOS.md` antes de mexer em qualquer tela.
3. Diga onde paramos e qual é o próximo passo, e siga.

## Ao fim de cada etapa, e quando ele disser "vou encerrar" ou parecido
- Leia a versão no ar da página e atualize: "Estado agora" (curto, troque o que mudou), "Próximos passos" e uma linha no "Registro de sessões". Detalhe técnico vai para o histórico.
- Mudou uma regra do projeto? Atualize também este arquivo.

## Regras que valem sempre
- **Repositório PÚBLICO:** nunca pôr nome de pessoa, e-mail, saldo, carteira, treino, saúde, chave ou senha. Dado de teste é sempre inventado.
- **O sistema do escritório (`saga-adv-web`) é referência de estética, SÓ LEITURA.** Nunca gravar no banco dele nem mexer no repositório dele.
- Banco: só o projeto pessoal (o endereço está em `.env.production`). Toda tabela com RLS só do dono; anon sem acesso; segredo só no cofre do banco. O CSP não se afrouxa: quem busca dado de fora é o banco, não o navegador.
- Nada pago sem o OK do dono. O app nunca executa ordem de investimento.
- Senha, código e login de banco nunca passam pela conversa. Tudo que precisar entrar num site: entregar um prompt pronto para a extensão do navegador, um por vez; o login é ele quem faz.
- Dados do ciclo são só de quem registra: não consultar nem mostrar.
- Trabalho em partes: use ajudantes em paralelo, cada um num worktree e num ramo `mod/<nome>` (regras em `ferramentas/REGRAS_AJUDANTES.md`). O principal confere, junta, publica e só então avisa.

## Estética e movimento
- Tudo o que abre e recolhe tem animação nos dois sentidos, em qualquer aparelho: `<details>` já ganha sozinho (`src/recolher.tsx`); o que abre por botão usa `<Recolhe aberto={...}>`. Nunca só por CSS (o Safari do iPhone não anima altura automática). O teste `recolhe` confere.
- Tudo no app deve poder ser editado pela pessoa: acrescentar, remover, mudar o nome.
- Tudo igual ao sistema do escritório: menu, barra, janelas, botões, letras, movimento. Simetria e alinhamento em todas as telas; menus suspensos quando há muitas opções; nada de faixa ou bloco cheio de cor (só o quadro da frente e o item escolhido).
- **Camadas, a mesma hierarquia em toda aba** (30/12, aprovada pelo dono; `src/progresso.tsx` e `src/camadas.css`): 1ª, o quadro da frente (`Frente`), cheio na cor do tema, no centro, com o número que mais importa e o anel; 2ª, o que se usa agora (`.segunda`); 3ª, os resumos dos lados (`Palco esq dir`); 4ª, o resto, sem sombra e com título menor. Nenhum quadro fica por cima do outro: a profundidade vem da cor, da luz e da sombra. Cabeçalho da tela no centro. Listas, tabelas e formulários continuam à esquerda. Na tela Hoje todos os itens do dia valem igual.
- **Quadro da frente na cor do tema** (31/12, escolha do dono): cor viva no claro, a mesma cor funda com anel e número vivos no escuro; Preto e branco e Ônix em cinzas; os outros quadros seguem os Tons (abaixo). As cores saem de `node ferramentas/cores.mjs` (`src/central-cores.css`, não editar à mão), as regras ficam em `src/central.css` (só cor, luz e sombra) e o teste é `quadro-central`; trocar a cor do tema passa por `trocarCor`.
- **Tons e cor de apoio** (31/12, escolha do dono; `src/tons.css`): um protagonista (o quadro da frente), dois ou três coadjuvantes em outros tons da mesma cor (os resumos dos lados, o item escolhido do menu e das abas, barras, o feito, o dia de hoje) e o resto neutro. Mais UMA cor de apoio por tema, sempre no mesmo papel: o segundo resumo (`dir` do `Palco`), o segundo dado do gráfico, os selos e o que falta fazer. Subiu, caiu, vencido e erro ficam nas cores de aviso (`.bom`, `.perigo`, `.sobe`, `.cai`), nunca na de apoio. Preto e branco só com cinzas; Multiesporte e Triatlo, a cor do assunto. As cores e os contrastes saem do gerador (`src/tons-cores.css`, não editar à mão). Tela nova usa as peças comuns (`Palco`, `Frente`, `Escolha`, `.card`, `.segunda`, `.trilho`, `.tag`) e já nasce com os tons, sem cor própria. Teste: `tons`.
- **Progresso enche** ao abrir a tela e anda quando algo muda (`Anel`, `Porcento`, `Progresso`, `useEnche`; elemento que enche leva `data-enche`). Anel de linha contínua, nunca em pedaços. Com os efeitos desligados, aparece pronto.
- Quadros lado a lado têm a mesma altura e a mesma largura; o que tem mais informação rola por dentro.
- F5, troca de tela, de período ou de filtro: menu e barra parados, só a informação muda, sem piscar. A única coisa que cresce ao abrir é o progresso (`data-enche`).
- Textos do app neutros (mais de uma pessoa usa), sem travessão. Erro sempre à vista, com o motivo.

## Como trabalhar
- `npm install`, `npm run build` (confere os tipos e grava em `docs/`). Um teste: `node testes/<nome>.cjs`. Bateria inteira: `bash ferramentas/testes.sh` (4 a 5 minutos; rode em segundo plano).
- Banco: `cd ferramentas && python3 -c "from banco import sql; print(sql('select 1'))"`. A chave de acesso é posta pelo ambiente da conversa; não fica aqui. Migração nova: ensaiar com `begin; ... rollback;`, aplicar numa transação e só depois publicar o app que a usa.
- Publicar: `npm run build`, bateria certa, commit em português na `main` (com `docs/`), push, e conferir no site se o nome do arquivo `index-*.js` é o novo.
- INVESTIMENTOS, ESTRATÉGIA (31/12/2026, decisões do dono; migrations 0062 a 0064 e 0066): BESST exige sempre no mínimo 6% de dividendos na média de 5 anos e nunca entra no segmento Crescimento; P/VP aparece em toda ação ("só para ver" onde não decide o sinal); fundo cai sozinho na área fina quando ela existe no plano (logistica, shoppings, papel, urbana, lajes, agro, hibridos); teto do mesmo inquilino só para de sugerir compra, nunca vira venda; Plano de aportes: no máximo o prazo escolhido, acelera quando há mais coisa em Hora de comprar; no Plano o alvo é parte × subdivisão × área × ativo e o que é de lugar vazio fica guardado para ele ("Falta escolher"; o código que a pessoa escolhe para ele fica em inv_aporte_escolhas pelo id do lugar, entra em Comprar mesmo sem sinal, espera com sinal de venda ou no teto, e para de contar quando o ativo entra na carteira), enquanto em Sugestões vai para os vizinhos; fundo de índice do mundo e dos Estados Unidos entra todo mês sem esperar sinal, menos com sinal de venda; o app só informa, nunca envia ordem. Poupança usa a série 195 do Banco Central: um número por mês de aniversário, os dias nunca se somam.
- DIVIDENDO E JCP (31/12/2026, decisão do dono): sinal, teto, meta de 6%, Plano e preço das Opções contam SÓ DIVIDENDOS (o JCP é eventual); nada sugere trocar isso. O JCP só se mostra ao lado, pela peça comum DividendosJcp (jcp.ts e jcp-tela.tsx), nunca com outro texto. Quem só chega à meta com ele ganha o selo e o grupo recolhido "Boas também pelo JCP", que nunca entra em Hora de comprar, no dinheiro ou no passo do Plano nem no sino. Teste: `node testes/jcp.cjs`.
- RISCO (31/12/2026, Evolução > Risco; `risco.ts`, `risco-partes.ts`, `risco-dados.ts`): a carteira de hoje (ou a do Plano completo) posta no passado, semana a semana, com as funções que já existem (`mer_serie`, `inv_passado`). Menos de 60% do que oscila com preço: não mostra número. Sem dado não é zero: carteira inteira, linha, tabela e índices começam juntos, quando há essa cobertura. A mesma queda tem um tamanho só em toda a tela (`quedaNaJanela`). Dividendos nas crises por partes (`dividendosEm`): fundos, ações separadas e, só como observação, dividendo e JCP juntos quando a fonte não separa; `si`/`si_dias` separam o ano quando existem. Papéis da mesma empresa contam uma vez em "quem cai junto". Número principal só com dividendos; JCP à parte. Os preços públicos ficam no aparelho por 3 dias (IndexedDB `vida-risco`, apagado ao sair). Limites do FGC em `FGC`, com a data em que foram conferidos. Teste: `node testes/risco.cjs`.
