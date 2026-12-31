# APP OBRA

Aplicativo pessoal para controlar a construção da casa (financiamento CAIXA) pelo iPhone.
Substitui a planilha "Controle de Projeto 2.11" sem perder dados e com volta ao Excel quando quiser.

## Regras do projeto (definidas pelo dono)

- **O valor do lote não aparece nem fica guardado em lugar nenhum.** Também não guardamos o valor
  total do contrato nem o saldo devedor inicial, que permitiriam calculá-lo.
- Cada gasto é lançado **uma vez só**; as parcelas são criadas sozinhas.
- **Dados privados nunca vão para o GitHub.** Ficam só no iPhone (e no backup protegido por senha).
- Custo mensal zero.

## Como está organizado

| Pasta | O que tem |
|---|---|
| `src/dominio/` | O "motor": todas as contas da planilha (sem telas). |
| `src/app/` | O app em si: telas, armazenamento no aparelho e a tela inicial. |
| `src/importacao/` | Leitura do .xlsx e importação da planilha 2.x, com relatório "entrou tudo?". |
| `src/exportacao/` | Geração da planilha .xlsx no formato 2.x, com fórmulas, para voltar ao Excel. |
| `tests/` | Testes com **dados inventados** — podem ser públicos. |
| `dados-privados/` | Planilha real, protótipo e a **prova real**. **Ignorada pelo Git**, nunca sai desta máquina. |

Arquivos do motor:

- `dinheiro.ts` — valores em centavos (sem erro de arredondamento), parcelas, formatação em R$.
- `datas.ts` — datas como "AAAA-MM-DD", sem fuso horário (vencimento nunca "pula" de dia).
- `tipos.ts` — o modelo de dados (lançamento, parcela, entrada, etapa da CAIXA…).
- `caixa.ts` — liberações por medição (PLS), TAO de 1,5%, juros de obra estimados, contas automáticas.
- `contas.ts` — status (pago/pendente/atrasado), prazos, lançamento parcelado, validação, aviso de duplicidade.
- `operacoes.ts` — lançar, pagar (com dia, banco e origem), desfazer e excluir; sempre devolvem um projeto novo.
- `caixa-operacoes.ts` — registrar medição (PLS), crédito da liberação, data prevista e checklist da vistoria.
- `resumo.ts` — o painel: saldos, alertas, gasto por categoria/etapa/origem/mês, quadro de caixa, comparação com a PLS.

Arquivos da importação:

- `xlsx.ts` — leitor próprio de .xlsx (só lê; não executa fórmulas nem macros).
- `agrupar.ts` — junta parcelas que estavam em linhas separadas numa compra só (só quando tem certeza).
- `planilha211.ts` — lê cada aba, ignora as células do lote, descarta o saldo devedor depois do cálculo e confere os totais com o Resumo da planilha.

Arquivos de segurança (Etapa 7), em `src/app/`:

- `cofre.ts` — criptografia (Web Crypto do próprio iPhone, sem biblioteca): AES-GCM 256, senha com PBKDF2-SHA256 (600 mil rodadas), backup.
- `faceid.ts` — Face ID por chave-senha (passkey/WebAuthn) com a extensão PRF, sem servidor.
- `sessao.ts` — mantém a chave na memória só enquanto o app está aberto; senha, Face ID, backup e restauração.
- `armazenamento.ts` — grava os dados cifrados e o "cofre" (chave trancada) na mesma transação.
- `public/sw.js` — permite abrir o app sem internet (guarda só os arquivos do app, nunca os dados).

Arquivos da Etapa 8:

- `src/dominio/edicao.ts` — editar um gasto já lançado (mantém os pagamentos), registrar/editar/excluir entradas de dinheiro e acertar o saldo com o banco (a diferença vira uma entrada "Ajuste de saldo").
- `src/dominio/saude.ts` — Saúde da obra: compara o gasto de construção com o andamento medido pela CAIXA. O teto é o valor da obra na PLS. Indicadores: gasto × andamento por categoria, custo por R$ 1,00 de obra, custo final projetado (só confiável a partir de 30% de obra), prazo, fôlego do caixa e ritmo de gasto.
- `src/app/telas-etapa8.ts` — telas Saúde da obra, Dinheiro que entrou e Editar gasto.

Arquivos da exportação:

- `xlsx-escrita.ts` — gerador próprio de .xlsx (sem biblioteca): estilos de dinheiro, data e %, ZIP com CRC32.
- `planilha.ts` — monta as abas Resumo, Contas a Pagar, Controle de Caixa, Cronograma, Juros de Obra, Orçamento e Listas. Cada fórmula leva junto o resultado calculado pelo app; o Excel recalcula ao abrir.

## Decisões técnicas

| Decisão | Por quê |
|---|---|
| Dinheiro em centavos inteiros | Somas exatas; arredondamento igual ao ARRED do Excel. |
| Datas como texto "AAAA-MM-DD" | Evita o erro de fuso que muda o dia do vencimento. |
| Motor separado das telas | Pode ser testado sozinho e reaproveitado. |
| TAO e juros gerados pelo cronograma | Na planilha eram linhas fixas ligadas por fórmula: inserir ou ordenar linhas quebrava a conta sem aviso. |
| Juros guardam só "taxa mensal" e "encargo base" | É o necessário para o cálculo sem registrar a dívida total (que revelaria o lote). |
| "Quem paga" pode ficar **A definir** | A origem (recurso próprio × parcela CAIXA) é decidida na hora de pagar, conforme o caixa. |
| Leitor de .xlsx próprio, sem biblioteca | A biblioteca ExcelJS foi avaliada e descartada: sem manutenção desde 2024 e com 8 falhas de segurança conhecidas em dependências (2 graves). O leitor próprio usa a descompactação nativa do iPhone/navegador. |
| Dados guardados no banco do próprio navegador (IndexedDB), sem biblioteca | O projeto inteiro é um registro só: poucas centenas de lançamentos, gravação atômica (nunca fica pela metade). Dispensou a biblioteca Dexie prevista no plano. |
| Telas em TypeScript puro, sem framework | Cerca de 90 KB no total; menos dependências para manter. Todo texto dos dados é escapado antes de ir para a tela. |
| Política de segurança da página (CSP) | O app só carrega arquivos dele mesmo: nenhum script, estilo ou conexão externa. |
| Gravar só depois de dar certo | Cada alteração gera uma cópia nova do projeto; a tela só muda depois que a cópia foi gravada no aparelho. |
| Pagar exige banco e "de onde saiu" | É o que o dono pediu para registrar; "A definir" não é aceito na hora de pagar. TAO e juros pedem o valor cobrado, que substitui a estimativa. |
| Medição digitada como % ACUMULADO da PLS | É o número que aparece na PLS da CAIXA. O app guarda quanto a etapa acrescentou (acumulado − já medido), como a planilha fazia. |
| Exportação com fórmulas **e** valores | A planilha abre certa mesmo em leitores que não recalculam (pré-visualização do iPhone) e continua "viva" no Excel. Validado recalculando no LibreOffice: as 523 fórmulas dão o mesmo resultado que o app. |
| Exportação sem lote, total do contrato e saldo devedor | Os juros vão como "encargo base" + taxa sobre o financiamento liberado; o saldo de referência (Juros B4) vai como 0. |
| Valores reais digitados sem fórmula | Na exportação, crédito recebido, TAO cobrada e juros cobrados vão como número fixo; ao importar, número sem fórmula é lido como valor real. |
| Compras parceladas exportadas como "Descrição – parc. X/N" | Uma linha por parcela, como a planilha; o app junta de novo ao importar. |
| Dados cifrados no aparelho | Uma "chave dos dados" sorteada cifra tudo. Ela fica guardada trancada pela senha e, se ligado, pelo Face ID. Sem senha e sem Face ID ninguém lê os dados. |
| Face ID só com PRF (iOS 18+) | O Face ID devolve um segredo que destranca a chave. Sem PRF o app não liga o Face ID, para não dar falsa sensação de proteção (fica a senha). |
| Backup abre só com a senha | O arquivo leva os dados cifrados + a chave trancada pela senha. Fazer backup não pede senha (1 toque); restaurar pede. Funciona em outro iPhone, sem o Face ID. |
| Bloqueio automático | Depois de 5 minutos em segundo plano o app tranca e pede Face ID ou senha. |
| Lembrete de backup | A tela inicial avisa quando nunca houve backup ou o último tem 7 dias ou mais. |
| Funciona sem internet | O service worker guarda os arquivos do app; a página tenta a internet por 3 s (para pegar versões novas) e senão usa a cópia. |
| Repositório público só com código | O GitHub Pages gratuito exige repositório público. Ele recebe só o código atual, montado por `publicacao/montar.sh` (que recusa planilhas, backups e `dados-privados/`), sem o histórico do laboratório. |
| Agrupar parcelas só com certeza | "Parte 1..N" e "parc. X/N" só viram uma compra se a numeração estiver completa e os valores iguais; semanas de mão de obra com valores diferentes continuam separadas. O usuário pode recusar cada agrupamento. |

## Como rodar os testes

Requisito: Node.js 20 ou mais novo.

```bash
cd projects/app-obra
npm install
npm run check     # verifica os tipos e roda todos os testes
npm run dev       # abre o app no navegador para desenvolvimento
npm run build     # gera o app pronto em dist/ (não vai para o Git)
```

Se a pasta `dados-privados/` existir com a planilha, roda também a **prova real**: o motor precisa chegar
aos mesmos números que o Excel calculou (pago, a pagar, saldos, liberações, TAO, juros, quadro mensal…).
Para atualizar a prova real com uma planilha nova:

```bash
python3 -I dados-privados/extrair_fixture.py <planilha.xlsx> dados-privados/fixture-planilha.json
```

Ferramentas de desenvolvimento (não vão para o celular): TypeScript (Apache-2.0) e Vitest (MIT). Custo: zero.
Vite (MIT) empacota o app. O app em si não usa nenhuma biblioteca externa até aqui.

## Andamento

| Etapa | Situação |
|---|---|
| 1. Motor de cálculo + testes | ✅ concluída — 43 testes (33 públicos + 10 da prova real) |
| 2. Importar a planilha (sem o lote) | ✅ concluída — 62 testes no total (48 públicos + 14 da prova real) |
| 3. Tela inicial | ✅ concluída — 70 testes + teste de ponta a ponta no iPhone simulado |
| 4. Lançar e pagar | ✅ concluída — 104 testes + teste de ponta a ponta (pagar, desfazer, lançar, repetido, buscar, excluir) |
| 5. CAIXA (medições, liberações, juros) | ✅ concluída — 124 testes + teste de ponta a ponta (medição, crédito, desfazer, checklist) |
| 6. Exportar para Excel no formato 2.11 | ✅ concluída — 135 testes (118 públicos + 17 da prova real), ida e volta app → Excel → app, recálculo no LibreOffice e teste de ponta a ponta |
| 7. Backup com senha, Face ID e instalação no iPhone | 🔧 código pronto — 148 testes + teste de ponta a ponta (senha, Face ID virtual com PRF, backup, iPhone novo, sem internet, bloqueio automático, trocar senha). Falta: repositório público, publicação e o teste no iPhone de verdade |
| 8. Entradas de dinheiro, acerto de saldo, editar gasto e Saúde da obra | ✅ concluída — 178 testes (com a TAO no dia da liberação e o valor líquido) + teste de ponta a ponta (saúde, acertar saldo, entrada, editar, excluir, editar gasto, reabrir) |

Não exportado: o checklist da vistoria (fica só no app).

## Regra da TAO (atualizada em 2026-12-21)

A CAIXA desconta a TAO **no mesmo dia** da liberação (confirmado pelo dono com o gerente). No app:

- a conta da TAO vence no dia da liberação, sai do dinheiro liberado (origem "Parcela CAIXA") e, depois do crédito, já conta como paga;
- a aba CAIXA mostra, por etapa, liberação − TAO = **líquido**, e os totais líquidos;
- ao registrar o crédito, informa-se o valor liberado **antes** do desconto;
- se o extrato mostrar outro valor de TAO, dá para corrigir no painel da conta.

A planilha 2.11 usava a regra antiga (TAO no encargo do dia 10 seguinte). A importação confere os totais com a regra da planilha e avisa a diferença no saldo. A regra antiga continua disponível no motor (`taoNoDiaDaLiberacao: false`), usada só na prova real.

## Planilha 2.12 (2026-12-21)

A importação reconhece o formato 2.12, além do 2.11:

- **TAO só sobre a parte do financiamento** (sem o FGTS): `taoSobreFinanciamento`, detectado pela fórmula do Cronograma (coluna M) ou pelo título da coluna.
- **TAO digitada do extrato** em Contas a Pagar (valor fixo em vez da fórmula): continua sendo a TAO automática da etapa, com o valor real; não vira gasto em dobro.
- **Juros de Obra 2 estimado** numa linha própria da aba Juros (antes da linha 10): entra como conta normal com o valor da planilha; o app avisa para editar quando o boleto chegar.
- **Etapa futura (fora da Caixa)** → **gaveta da Etapa 2** (`etapasForaDoOrcamento`, decisão do dono em 2026-12-22, opção A).
  Adiantamento da próxima etapa pago com recurso próprio por fora. Fica fora de TODOS os valores da obra atual
  (saldo, totais, a pagar, orçamento, recurso próprio do contrato, PLS, Saúde, lista de contas, tela inicial).
  Aparece em Mais → "Etapa 2 (adiantado)". O botão "Incorporar à obra" leva os gastos para uma etapa da obra e
  lança o que já foi pago como aporte de recurso próprio, para o saldo não mudar.
  Importação: a planilha 2.12 soma essa etapa no caixa; a conferência usa a regra da planilha
  (`calcularResumo(..., { incluirForaDaObra: true })`) e o relatório explica a diferença de saldo.
  Exportação: a gaveta sai na aba própria "Etapa 2 (adiantado)", fora de todas as fórmulas; ao importar, ela volta para a gaveta.

Prova real (privada): Resumo (categorias, etapas, origem, meses, alertas), Orçamento, TAO do Cronograma e juros batem centavo por centavo; ida e volta app → Excel → app igual; 540 fórmulas recalculadas no LibreOffice sem diferença.

## Senha e tentativas (2026-12-22)

- Senha: mínimo 8 caracteres e 1 letra maiúscula (caractere especial é opcional, escolha do dono).
- Senha errada na entrada: 1º erro só avisa; 2º espera 30 s; 3º em diante espera 1 min e abre "Esqueci a senha".
  A contagem fica no aparelho (`src/app/tentativas.ts`), então fechar o app não zera a espera.
- Esqueci a senha: entrar com o Face ID e criar uma senha nova (a chave dos dados não muda).
- Sem e-mail: o app não tem servidor. Na próxima entrada certa, a tela inicial avisa quantas senhas erradas houve e quando.
- A publicação usa as ações do GitHub travadas pelo SHA exato da versão (`publicacao/.github/workflows/pages.yml`).
- A aba Mais avisa que o Excel exportado sai sem senha.

## Diferenças em relação à planilha (melhorias da Etapa 1)

- O quadro mensal não tem mais limite de 15 meses: a parcela de out/2027 que ficava "fora do período" agora aparece no mês certo.
- Sem limite de linhas (a planilha ia até 534 lançamentos e 50 entradas).
- O resumo separa o que já saiu do **recurso próprio** do que ainda está **a definir**.

## Instalar no iPhone

1. Abra o endereço do app no **Safari** do iPhone.
2. Toque em **Compartilhar** → **Adicionar à Tela de Início**.
3. Abra o app **pelo ícone** (não pela aba do Safari: são armazenamentos separados) e importe a planilha.
4. Crie a senha, ligue o Face ID e faça o primeiro backup (Mais → Fazer backup agora → Salvar em Arquivos → iCloud Drive).

## Tela de entrada nova (2026-12-23)

- Nome visível do app: **Obra** (tela de entrada, aba do navegador, manifesto). Os identificadores internos ("APP OBRA" no cofre, no backup e na chave do Face ID) **não mudaram**, para não invalidar dados, backups e o Face ID já cadastrados.
- Frase "Sua construção na palma da mão." numa linha; "🔒 Os dados estão protegidos." abaixo de "Esqueci a senha".
- Desenho próprio da casa com jardim (`src/app/casa.ts`, SVG sem estilo embutido, compatível com a CSP). Animações no `estilo.css`; param com "Reduzir movimento".
- Ícones (`public/*.png`) gerados a partir do mesmo desenho, parado, com fundo de céu.
- **Face ID só no toque (decisão do dono, 2026-12-23):** testamos chamar o Face ID sozinho ao abrir, mas a janela do iPhone ("Iniciar Sessão… Usar Chave-senha") cobria a tela de entrada logo na abertura. O dono preferiu que o Face ID comece só ao tocar em "Entrar com Face ID". A janela do iPhone não pode ser removida.
- Chave-senha registrada com o nome **"Obra"** (antes "APP OBRA"). Vale para Face ID ligado a partir desta versão; quem já tinha ligado precisa desligar e ligar de novo em Mais → Segurança e backup. O nome não participa da cifra: os dados não mudam.
- Teste de ponta a ponta privado: `dados-privados/e2e-entrada.cjs` (11 verificações).

## Alertas de acompanhamento (2026-12-23)

Pedido do dono: itens 1 a 5 (o checklist de documentos já estava resolvido fora do app). Regras em `src/dominio/alertas.ts`:

1. **Falta dinheiro para as contas da semana:** contas atrasadas + as que vencem em 7 dias passam do saldo de hoje (vermelho, abre Contas).
2. **Saldo negativo previsto:** primeiro mês negativo nos próximos 6 (vermelho se faltar menos de 4 semanas; abre a Saúde da obra).
3. **Valor fora do padrão:** ao salvar um gasto novo, se o total for ≥ 4× a mediana da categoria (com ≥ 5 compras) e > R$ 3.000. Botões "Corrigir o valor" e "Está certo, salvar". Ainda não vale para a edição de um gasto já lançado.
4. **Liberação em risco:** campo "Andamento da obra" na aba CAIXA (estimativa acumulada, como na PLS; não aceita menos que o medido). O ritmo entre os dois últimos pontos (medição ou estimativa) projeta o andamento na data da próxima medição. Sem estimativa nos últimos 14 dias e com a medição a ≤ 30 dias, o app pede a estimativa.
5. **Mão de obra à frente da obra:** pago da categoria "Mão de Obra" ÷ orçado supera o andamento (estimativa mais nova ou medição) em 10 pontos ou mais, com a tendência de 4 semanas.

As estimativas ficam no projeto (cifradas e no backup), mas **não vão para o Excel exportado** (como o checklist da vistoria); importar uma planilha as apaga. Teste privado: `dados-privados/e2e-alertas.cjs` (19 verificações).

## Guia da obra (2026-12-29)

Pedido do dono (opção A): checklists de conferência para 13 fases, de fundação a entrega/habite-se. Conteúdo em `src/guia/conteudo.ts`; desenhos SVG próprios em `src/guia/desenhos.ts`; telas em `src/app/telas-guia.ts`; operações em `src/dominio/guia.ts`.

- Cada item marcado grava a data; cada item aceita uma nota (até 500 letras). Os ids dos itens não devem mudar.
- A fase atual começa na **laje** (fundação e alvenaria aparecem como "Passou"), que era a situação da obra em 29/12/2026. O dono muda em "A obra está nesta fase agora".
- Laje treliçada com EPS: corte explicativo e "certo × errado" em escoras, isopor e malha. As outras fases têm a lista, os alertas e as perguntas; os desenhos delas ficam para um lote seguinte.
- "Ver fotos reais no Safari" é um link para a busca de imagens; o app não faz nenhuma conexão.
- As marcações ficam no projeto (cifradas e no backup), **não vão para o Excel** e se perdem se uma planilha for importada.
- Teste privado: `dados-privados/e2e-guia.cjs` (10 verificações).

## Auditoria e correções (2026-12-29)

- **Reimportar a planilha** mantém o que só existe no app: Guia da obra, andamento estimado e checklist da vistoria (`src/dominio/preservar.ts`). Gastos, entradas e CAIXA continuam vindo da planilha.
- O app pede ao iPhone **armazenamento permanente** (`navigator.storage.persist()`), para diminuir o risco de o sistema apagar os dados.
- O aviso de **valor fora do padrão** vale também ao editar um gasto (pergunta antes de salvar e mantém o que foi digitado).
- No guia, o "certo × errado" aberto continua aberto depois de marcar outro item.
- Testes privados: `e2e-guia.cjs` (16 verificações) e `auditoria.test.ts` (todas as telas em 7 datas, com dados antigos e com o guia todo marcado). O `e2e-etapa4.cjs` agora usa data fixa.
- **Desenhos das 13 fases do guia (2026-12-29):** `src/guia/desenhos-fases.ts` (cortes explicativos, fora de escala, sem estilo embutido). Os rótulos têm contorno branco (`estilo.css`) para ler por cima das cores. Teste privado: `e2e-desenhos.cjs`.
- **Certo × errado em todas as fases (2026-12-29):** 16 itens novos, desenhos em `src/guia/desenhos-ce.ts` (setas desenhadas, sem marcadores, para aparecerem dentro de `<details>`).
- **Telhado metálico com telha sanduíche (2026-12-29):** a fase Telhado foi reescrita para a obra real (ids antigos mantidos; novos: tel-soldas, tel-parafusos, tel-sobreposicao, tel-limalha).
- **Mão de obra da semana (2026-12-31):** na categoria de mão de obra, o novo gasto preenche emissão na segunda, vencimento na sexta (recua se for feriado nacional, `src/dominio/semana.ts`) e descrição "Semana dd/mm a dd/mm", com botões Esta semana / Semana passada. O campo Emissão passou a aparecer em todo gasto novo. Teste privado: `e2e-semana.cjs`.

## Desenho da casa (cartão "Sua casa")

- O dono importa uma vez, em **Mais → Desenho da casa**, um arquivo `.json` com as peças do desenho da fachada e, se quiser, a imagem do projeto. O arquivo é gerado fora do código público (pasta privada) e fica só no aparelho, cifrado, e no backup.
- O código público não tem nada da casa: `src/dominio/desenho-casa.ts` confere cada peça (só formas `rect/polygon/path/circle/line/ellipse`, atributos de medida e cor de uma lista fechada, preenchimentos só dos padrões do app, imagem só `data:image/jpeg|png|webp`) e `src/app/telas-casa.ts` pinta conforme a fase do Guia da obra.
- Linha do tempo: da fase atual até a casa pronta, com as datas espalhadas até a última etapa da CAIXA. No fim, o desenho vira a imagem do projeto; botão "Noite" acende as luzes. O tracejado do projetado é opcional e a escolha fica lembrada.
- Importar a planilha de novo mantém o desenho. Testes: `tests/desenho-casa.test.ts`.

### Outros lados da casa

- O mesmo arquivo pode trazer `vistas` (até 6): cada uma com `nome` e `formas`, conferidas com as mesmas regras da fachada. Sem `vistas`, o cartão funciona como antes.
- O cartão mostra um botão por lado e lembra o último escolhido. A imagem do projeto só aparece na Fachada.

## Soma por categoria (aba Contas)

- O seletor **Categoria** filtra a lista e abre um cartão com **Já pago**, **A pagar** e **Total**. A soma não depende do filtro A pagar/Pagas/Todas e também aparece na busca.
