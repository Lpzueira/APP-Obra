/**
 * Guia da obra: o que conferir em cada fase (pedido do dono em 2026-12-29).
 * Orientações gerais para quem constrói pela primeira vez. Medidas e prazos de verdade
 * são sempre os do projeto, do fabricante e do engenheiro responsável.
 * Os ids dos itens não devem mudar: as marcações do dono ficam gravadas por id.
 */

export interface CertoErrado {
  /** Chave do desenho em DESENHOS (guia/desenhos.ts). */
  certo: string;
  errado: string;
  legendaCerto: string;
  legendaErrado: string;
}

export interface ItemGuia {
  id: string;
  texto: string;
  dica?: string;
  certoErrado?: CertoErrado;
}

export interface GrupoGuia {
  titulo: string;
  itens: ItemGuia[];
}

export interface FaseGuia {
  id: string;
  nome: string;
  icone: string;
  como: string;
  /** Chave do desenho em DESENHOS, mostrado no topo da fase. */
  desenho?: string;
  /** Texto da busca de fotos reais no Safari. */
  busca: string;
  grupos: GrupoGuia[];
  alertas: string[];
  normal?: string;
  perguntas: string[];
}

export const FASES: FaseGuia[] = [
  {
    id: 'fundacao',
    nome: 'Fundação',
    icone: '⛏️',
    como:
      'A fundação leva o peso da casa até o solo. Em casas é comum usar estacas ou sapatas ligadas por vigas baldrame, ou um radier (uma laje de concreto no chão). O tipo depende da sondagem do terreno e do projeto.',
    desenho: 'fundacao-corte',
    busca: 'fundação casa sapata viga baldrame',
    grupos: [
      {
        titulo: 'Antes de concretar',
        itens: [
          { id: 'fun-locacao', texto: 'Locação da casa no terreno conferida com o projeto', dica: 'Medidas, esquadro dos cantos e recuos até as divisas.' },
          { id: 'fun-projeto', texto: 'Existe projeto de fundação (e sondagem do terreno, se o engenheiro pediu)' },
          { id: 'fun-cavas', texto: 'Valas e buracos na profundidade e no tamanho do projeto, com fundo firme e limpo', dica: 'Sem lama, entulho ou terra solta no fundo.' },
          { id: 'fun-lastro', texto: 'Camada de concreto magro (lastro) no fundo antes da ferragem' },
          {
            id: 'fun-ferragem',
            texto: 'Ferragem igual ao projeto, afastada da terra e da forma por espaçadores',
            certoErrado: { certo: 'fun-ferro-certo', errado: 'fun-ferro-errado', legendaCerto: 'Ferro afastado da terra por espaçadores', legendaErrado: 'Ferro encostado na terra: enferruja' },
          },
          { id: 'fun-formas', texto: 'Formas firmes, alinhadas e no nível' },
          { id: 'fun-esperas', texto: 'Ferros de espera dos pilares no lugar certo do projeto' },
          { id: 'fun-tubos', texto: 'Passagens de esgoto e água pela fundação já previstas' },
        ],
      },
      {
        titulo: 'No dia da concretagem',
        itens: [
          { id: 'fun-nf', texto: 'Nota fiscal do concreto com a resistência (fck) do projeto' },
          { id: 'fun-agua', texto: 'Sem água a mais no concreto e com vibrador sendo usado' },
        ],
      },
      {
        titulo: 'Depois',
        itens: [
          {
            id: 'fun-imper',
            texto: 'Viga baldrame impermeabilizada antes de subir as paredes',
            dica: 'Evita a umidade que sobe do chão e mancha a parede por anos.',
            certoErrado: { certo: 'fun-imper-certo', errado: 'fun-imper-errado', legendaCerto: 'Manta no topo e nas laterais: parede seca', legendaErrado: 'Sem manta: a umidade sobe e mancha' },
          },
          { id: 'fun-cura', texto: 'Concreto molhado nos primeiros dias (cura)' },
          { id: 'fun-aterro', texto: 'Aterro interno compactado em camadas, não jogado de uma vez' },
          { id: 'fun-nivel', texto: 'Topo do baldrame no nível do projeto' },
        ],
      },
    ],
    alertas: [
      'água brotando no fundo das valas;',
      'solo muito mole, com entulho ou diferente do esperado;',
      'trincas no concreto da fundação;',
      'baldrame desnivelado ou fora do alinhamento.',
    ],
    perguntas: [
      'Qual é o tipo de fundação e por que foi escolhido?',
      'Foi feita sondagem do terreno?',
      'Como o baldrame vai ser impermeabilizado?',
    ],
  },
  {
    id: 'alvenaria',
    nome: 'Alvenaria e vigas',
    icone: '🧱',
    como:
      'Pilares e vigas de concreto armado formam o esqueleto da casa, e as paredes de tijolo ou bloco fecham os espaços. Em cima das portas e janelas vão vergas, e embaixo das janelas, contravergas, para evitar trincas nos cantos.',
    desenho: 'alvenaria-corte',
    busca: 'alvenaria tijolo verga contraverga amarração pilar',
    grupos: [
      {
        titulo: 'Paredes',
        itens: [
          { id: 'alv-marcacao', texto: 'Primeira fiada nivelada e na posição do projeto' },
          { id: 'alv-prumo', texto: 'Paredes no prumo e alinhadas', dica: 'Confira com prumo de pedreiro ou nível em vários pontos.' },
          {
            id: 'alv-juntas',
            texto: 'Juntas de argamassa cheias, com cerca de 1 cm, e tijolos desencontrados (amarrados)',
            certoErrado: { certo: 'alv-juntas-certo', errado: 'alv-juntas-errado', legendaCerto: 'Tijolos desencontrados (amarrados)', legendaErrado: 'Juntas alinhadas: a parede racha fácil' },
          },
          { id: 'alv-pilar', texto: 'Parede presa ao pilar com ferro ou tela a cada algumas fiadas' },
          {
            id: 'alv-vergas',
            texto: 'Vergas sobre portas e janelas e contravergas sob janelas',
            dica: 'Devem passar das laterais da abertura, em geral cerca de 30 cm para cada lado.',
            certoErrado: { certo: 'alv-verga-certo', errado: 'alv-verga-errado', legendaCerto: 'Verga e contraverga passando dos lados', legendaErrado: 'Sem verga: trinca no canto da janela' },
          },
          { id: 'alv-vaos', texto: 'Vãos de portas e janelas nas medidas do projeto' },
          { id: 'alv-tijolo', texto: 'Tijolos ou blocos de boa qualidade, sem quebrados e com medidas iguais' },
          { id: 'alv-encunhamento', texto: 'Aperto da parede contra a viga de cima (encunhamento) feito só depois, no prazo do engenheiro' },
        ],
      },
      {
        titulo: 'Pilares e vigas',
        itens: [
          { id: 'alv-formas', texto: 'Formas no prumo, travadas e sem frestas' },
          { id: 'alv-ferragem', texto: 'Ferragem igual ao projeto, com espaçadores' },
          { id: 'alv-concreto', texto: 'Concreto vibrado, sem buracos ("bicheiras") depois de tirar a forma' },
          { id: 'alv-cinta', texto: 'Viga de amarração (cinta) no topo das paredes, conforme o projeto' },
        ],
      },
    ],
    alertas: [
      'parede torta ou fora do prumo;',
      'trinca inclinada nos cantos de portas e janelas;',
      'ferro aparecendo ou buracos no concreto dos pilares;',
      'pilares desalinhados entre si.',
    ],
    perguntas: [
      'Onde vão as vergas e contravergas, e de que tamanho?',
      'Quando vai ser feito o encunhamento?',
      'Como a parede é presa aos pilares?',
    ],
  },
  {
    id: 'laje',
    nome: 'Laje treliçada',
    icone: '🏗️',
    desenho: 'laje-corte',
    como:
      'Vigotas de concreto com uma treliça de ferro em cima são apoiadas nas vigas, com blocos de isopor (EPS) entre elas. Por baixo, escoras seguram tudo. Em cima vão uma malha de ferro e uma capa de concreto, que unem tudo numa peça só. As escoras só saem quando o concreto ganha resistência.',
    busca: 'laje treliçada EPS escoramento',
    grupos: [
      {
        titulo: 'Antes de concretar',
        itens: [
          {
            id: 'laje-escoras',
            texto: 'Escoras retas, firmes, sobre tábua ou calço (nunca na terra fofa) e travadas',
            certoErrado: { certo: 'escora-certo', errado: 'escora-errado', legendaCerto: 'Reta, travada e sobre tábua', legendaErrado: 'Torta e enterrada na terra fofa' },
          },
          { id: 'laje-linhas', texto: 'Linhas de escora atravessadas às vigotas, no espaçamento do fabricante', dica: 'Em geral, uma linha a cada 1 m mais ou menos. Confirme no projeto da laje.' },
          { id: 'laje-vigotas', texto: 'Vigotas apoiadas sobre as vigas nas duas pontas, na posição do projeto' },
          {
            id: 'laje-eps',
            texto: 'Isopor inteiro e bem encaixado, sem frestas por onde o concreto vaze',
            certoErrado: { certo: 'eps-certo', errado: 'eps-errado', legendaCerto: 'Blocos inteiros e encostados', legendaErrado: 'Bloco quebrado e fresta aberta' },
          },
          {
            id: 'laje-ferragem',
            texto: 'Ferros de reforço sobre as vigas e malha sobre o isopor, como no projeto estrutural',
            dica: 'A malha fica no meio da capa, levantada por espaçadores, não deitada no isopor.',
            certoErrado: { certo: 'malha-certo', errado: 'malha-errado', legendaCerto: 'Malha no meio da capa', legendaErrado: 'Malha deitada no isopor' },
          },
          { id: 'laje-nervura', texto: 'Nervura de travamento (faixa de concreto atravessada) se o projeto pedir', dica: 'Costuma aparecer em vãos maiores.' },
          { id: 'laje-instalacoes', texto: 'Conduítes, caixas de luz e canos colocados, e fotos tiradas de tudo', dica: 'Depois de concretar, mudar vira quebra-quebra. As fotos mostram onde passa cada cano e fio.' },
          { id: 'laje-passarelas', texto: 'Ninguém pisando no isopor: passarelas de tábua para andar' },
          { id: 'laje-liberacao', texto: 'Engenheiro liberou a concretagem' },
        ],
      },
      {
        titulo: 'No dia da concretagem',
        itens: [
          { id: 'laje-nf', texto: 'Nota fiscal do concreto com a resistência (fck) do projeto e horário de saída da usina', dica: 'O concreto deve ser usado em até cerca de 2h30 depois de sair da usina.' },
          { id: 'laje-agua', texto: 'Sem água a mais colocada no caminhão' },
          { id: 'laje-vibrador', texto: 'Vibrador sendo usado e capa na espessura do projeto' },
          { id: 'laje-cp', texto: 'Corpos de prova do concreto retirados', dica: 'Amostras para o laboratório provar a resistência que foi paga.' },
          { id: 'laje-espalhar', texto: 'Vigotas molhadas antes e concreto espalhado sem amontoar num ponto só' },
        ],
      },
      {
        titulo: 'Depois de concretar',
        itens: [
          { id: 'laje-cura', texto: 'Cura: laje molhada várias vezes ao dia por pelo menos 7 dias' },
          { id: 'laje-peso', texto: 'Sem pilhas de tijolo ou material em cima nos primeiros dias' },
          { id: 'laje-desforma', texto: 'Escoras retiradas só quando o engenheiro mandar', dica: 'Em geral, não antes de cerca de 3 semanas.' },
          { id: 'laje-inspecao', texto: 'Olhar por baixo depois das escoras e guardar a nota do concreto e o laudo dos corpos de prova' },
        ],
      },
    ],
    alertas: [
      'alguma vigota estiver trincada ou quebrada;',
      'aparecer ferro ou buraco no concreto ("bicheira");',
      'a laje fizer "barriga" no meio;',
      'surgir trinca aberta ou que aumenta;',
      'aparecer mancha de umidade.',
    ],
    normal: 'Fissuras bem finas na superfície e o isopor aparecendo por baixo. Ele recebe chapisco antes do reboco.',
    perguntas: [
      'Qual é a espessura da capa e o fck do concreto?',
      'Precisa de contraflecha (levantar um pouco o meio)?',
      'Quando posso tirar as escoras?',
      'Vão tirar corpos de prova?',
    ],
  },
  {
    id: 'telhado',
    nome: 'Telhado',
    icone: '🏠',
    como:
      'A estrutura metálica (perfis de aço galvanizado ou pintado) é presa na laje ou nas vigas. Sobre as terças metálicas vão as telhas sanduíche (duas chapas de aço com isolante no meio), presas com parafusos que têm arruela de vedação. Cumeeira, rufos e calhas levam a água da chuva para fora sem molhar as paredes.',
    desenho: 'telhado-corte',
    busca: 'estrutura metálica telhado telha sanduíche instalação parafuso rufo calha',
    grupos: [
      {
        titulo: 'Estrutura metálica',
        itens: [
          { id: 'tel-madeira', texto: 'Perfis metálicos nas medidas do projeto, galvanizados ou com pintura contra ferrugem', dica: 'Onde houve corte ou solda, a proteção contra ferrugem precisa ser refeita.' },
          { id: 'tel-soldas', texto: 'Soldas contínuas e limpas, sem furos nem respingos soltos' },
          { id: 'tel-fixacao', texto: 'Estrutura bem chumbada ou parafusada na laje ou nas vigas, para aguentar o vento', dica: 'A telha sanduíche é leve: o vento tende a levantar o telhado, por isso a fixação é tão importante.' },
          { id: 'tel-inclinacao', texto: 'Inclinação igual ou maior que a mínima do fabricante da telha sanduíche', dica: 'Costuma ser bem menor que a de telha cerâmica. Confirme no catálogo da telha escolhida.' },
          { id: 'tel-ripas', texto: 'Terças alinhadas e no espaçamento que o fabricante da telha pede' },
          { id: 'tel-caixa', texto: 'Caixa d\'água sobre base própria, no lugar previsto no projeto', dica: 'Cheia, ela pesa muito: o apoio precisa ter sido calculado.' },
        ],
      },
      {
        titulo: 'Telhas sanduíche e acabamentos',
        itens: [
          { id: 'tel-telhas', texto: 'Telhas sem amassados, riscos ou pintura descascada, guardadas deitadas e protegidas até a montagem' },
          {
            id: 'tel-parafusos',
            texto: 'Parafusos com arruela de vedação, na quantidade do fabricante, apertados sem amassar a telha',
            dica: 'Aperto demais amassa a chapa; aperto de menos deixa a arruela sem vedar. Nos dois casos entra água.',
            certoErrado: { certo: 'tel-parafuso-certo', errado: 'tel-parafuso-errado', legendaCerto: 'Reto, arruela vedando, chapa lisa', legendaErrado: 'Torto e apertado demais: amassa e vaza' },
          },
          { id: 'tel-sobreposicao', texto: 'Sobreposição entre telhas do tamanho do fabricante, com vedação nas emendas quando pedido' },
          { id: 'tel-cumeeira', texto: 'Cumeeira e arremates fixados e vedados' },
          { id: 'tel-rufos', texto: 'Rufos onde o telhado encontra paredes' },
          {
            id: 'tel-calhas',
            texto: 'Calhas com caimento até a descida, sem água parada',
            certoErrado: { certo: 'tel-calha-certo', errado: 'tel-calha-errado', legendaCerto: 'Calha inclinada até a descida', legendaErrado: 'Calha com barriga: água parada' },
          },
          { id: 'tel-limalha', texto: 'Telhado limpo depois da montagem, sem restos de metal da furação em cima', dica: 'Esses restinhos enferrujam e mancham a telha.' },
          { id: 'tel-manta', texto: 'Forro e isolamento como no projeto (a telha sanduíche já tem isolante no meio)' },
          { id: 'tel-teste', texto: 'Teste com mangueira ou depois de uma chuva forte, sem goteiras' },
        ],
      },
    ],
    alertas: [
      'goteira ou mancha no forro;',
      'ferrugem na estrutura, nos parafusos ou na telha;',
      'parafuso solto, torto ou com a arruela ressecada;',
      'telha amassada ou emenda abrindo;',
      'estrutura cedendo ("barriga") ou água empoçando na calha.',
    ],
    perguntas: [
      'Qual é a inclinação mínima da telha sanduíche escolhida?',
      'A estrutura é galvanizada ou pintada? Qual a garantia contra ferrugem?',
      'Qual a espessura do isolante da telha?',
      'A laje foi calculada para o peso da caixa d\'água?',
    ],
  },
  {
    id: 'instalacoes',
    nome: 'Elétrica e hidráulica',
    icone: '⚡',
    como:
      'Fios, canos e esgoto passam por dentro das paredes, do piso e da laje antes do reboco. Depois de fechado, consertar é caro: por isso o teste e as fotos antes de fechar são tão importantes.',
    desenho: 'instalacoes-corte',
    busca: 'instalação elétrica residencial conduíte quadro disjuntor DR',
    grupos: [
      {
        titulo: 'Elétrica',
        itens: [
          { id: 'ins-conduites', texto: 'Conduítes sem amassados e caixas na altura do projeto' },
          { id: 'ins-quadro', texto: 'Quadro com um disjuntor por circuito, DR e protetor contra surtos (DPS)', dica: 'O DR protege contra choque e é exigido em banheiro, cozinha e área de serviço.' },
          { id: 'ins-circuitos', texto: 'Circuitos separados para chuveiro, ar-condicionado e cozinha' },
          { id: 'ins-bitola', texto: 'Fios na espessura (bitola) do projeto, principalmente do chuveiro' },
          {
            id: 'ins-terra',
            texto: 'Fio terra em todas as tomadas',
            certoErrado: { certo: 'ins-terra-certo', errado: 'ins-terra-errado', legendaCerto: 'Três fios: fase, neutro e terra (verde)', legendaErrado: 'Sem o fio terra' },
          },
          { id: 'ins-cores', texto: 'Fios separados por cor (neutro azul, terra verde ou verde e amarelo)' },
        ],
      },
      {
        titulo: 'Água e esgoto',
        itens: [
          { id: 'ins-quente', texto: 'Cano de água quente do material certo (nunca PVC comum)' },
          { id: 'ins-teste-agua', texto: 'Canos de água testados sob pressão antes de fechar a parede, sem vazamento' },
          {
            id: 'ins-caimento',
            texto: 'Esgoto com caimento constante (em geral 1% a 2%, conforme o diâmetro)',
            certoErrado: { certo: 'ins-caimento-certo', errado: 'ins-caimento-errado', legendaCerto: 'Cano reto, sempre descendo', legendaErrado: 'Cano com barriga: entope' },
          },
          { id: 'ins-caixas', texto: 'Caixas de inspeção e de gordura nos lugares do projeto' },
          { id: 'ins-ralos', texto: 'Ralos sifonados e tubo de ventilação do esgoto, para não voltar cheiro' },
          { id: 'ins-fotos', texto: 'Fotos e medidas de todas as paredes antes do reboco', dica: 'Assim ninguém fura um cano ao pendurar um quadro.' },
        ],
      },
    ],
    alertas: [
      'vazamento no teste de pressão;',
      'cheiro de esgoto;',
      'disjuntor que desarma sozinho;',
      'fio, tomada ou disjuntor esquentando.',
    ],
    perguntas: [
      'Existe projeto elétrico e hidráulico?',
      'Quantos circuitos o quadro vai ter? Terá DR e DPS?',
      'Qual é o material dos canos de água quente?',
    ],
  },
  {
    id: 'impermeabilizacao',
    nome: 'Impermeabilização',
    icone: '💧',
    como:
      'Uma camada de manta ou produto impermeável impede que a água atravesse piso, parede ou laje. Vai em banheiros, área de serviço, varandas descobertas, lajes expostas e floreiras.',
    desenho: 'impermeabilizacao-corte',
    busca: 'impermeabilização banheiro manta teste lâmina d\'água',
    grupos: [
      {
        titulo: 'Preparação e aplicação',
        itens: [
          { id: 'imp-base', texto: 'Superfície limpa, lisa e com cantos arredondados' },
          { id: 'imp-produto', texto: 'Produto certo para cada área, conforme projeto ou fabricante' },
          { id: 'imp-demaos', texto: 'Número de demãos do fabricante, cruzadas, respeitando o tempo de secagem' },
          {
            id: 'imp-rodape',
            texto: 'Impermeabilização subindo pela parede (em geral uns 30 cm, e mais alto no box)',
            certoErrado: { certo: 'imp-rodape-certo', errado: 'imp-rodape-errado', legendaCerto: 'Manta sobe pela parede', legendaErrado: 'Manta só no chão: infiltra na parede' },
          },
          { id: 'imp-ralos', texto: 'Reforço em volta de ralos e canos que atravessam' },
        ],
      },
      {
        titulo: 'Antes do piso',
        itens: [
          { id: 'imp-teste', texto: 'Teste com água parada por cerca de 72 horas, sem aparecer umidade embaixo', dica: 'Tampe o ralo e deixe uma lâmina de água. Olhe o teto do cômodo de baixo ou a parede ao lado.' },
          { id: 'imp-protecao', texto: 'Camada de proteção sobre a impermeabilização antes do contrapiso' },
        ],
      },
    ],
    alertas: [
      'umidade ou mancha durante o teste;',
      'bolhas ou furos na manta;',
      'impermeabilização rasgada por ferramenta ou entulho.',
    ],
    perguntas: [
      'Quais áreas vão ser impermeabilizadas e com qual produto?',
      'Até que altura sobe no box?',
      'Quando vai ser feito o teste com água?',
    ],
  },
  {
    id: 'reboco',
    nome: 'Reboco',
    icone: '🪣',
    como:
      'O chapisco prende a argamassa na parede, e o reboco deixa a superfície reta, pronta para massa e pintura. Mestras e taliscas servem de guia para a espessura e o prumo.',
    desenho: 'reboco-corte',
    busca: 'reboco parede chapisco taliscas mestras',
    grupos: [
      {
        titulo: 'Antes',
        itens: [
          { id: 'reb-instalacoes', texto: 'Instalações testadas e fotografadas antes de rebocar' },
          { id: 'reb-chapisco', texto: 'Chapisco em concreto, teto e isopor, esperando secar antes do reboco' },
          { id: 'reb-tela', texto: 'Tela nos encontros de parede com pilar e viga, para evitar trinca' },
        ],
      },
      {
        titulo: 'Durante e depois',
        itens: [
          { id: 'reb-mestras', texto: 'Taliscas e mestras usadas para espessura e prumo' },
          { id: 'reb-espessura', texto: 'Espessura do reboco sem exagero (pergunte a medida ao engenheiro)' },
          {
            id: 'reb-regua',
            texto: 'Régua de 2 m encostada na parede sem mostrar ondulações',
            certoErrado: { certo: 'reb-regua-certo', errado: 'reb-regua-errado', legendaCerto: 'Régua encosta em toda a parede', legendaErrado: 'Frestas embaixo da régua: parede ondulada' },
          },
          { id: 'reb-quinas', texto: 'Quinas retas e cantos no esquadro' },
          { id: 'reb-oco', texto: 'Batendo com o cabo da ferramenta, sem som oco' },
          { id: 'reb-cura', texto: 'Reboco externo molhado nos primeiros dias' },
          { id: 'reb-secagem', texto: 'Tempo de secagem respeitado antes da pintura (em geral cerca de 28 dias)' },
        ],
      },
    ],
    alertas: [
      'som oco ao bater (reboco descolado);',
      'trincas em forma de mapa;',
      'reboco esfarelando ao passar a mão.',
    ],
    perguntas: ['Qual é a espessura prevista do reboco?', 'Onde vai tela nos encontros?', 'Quanto tempo esperar antes da pintura?'],
  },
  {
    id: 'contrapiso',
    nome: 'Contrapiso',
    icone: '📏',
    como:
      'O contrapiso é a camada de argamassa que nivela o chão antes do piso. Nas áreas molhadas, ele já faz o caimento da água para o ralo.',
    desenho: 'contrapiso-corte',
    busca: 'contrapiso nivelado caimento ralo taliscas',
    grupos: [
      {
        titulo: 'Conferir',
        itens: [
          { id: 'con-base', texto: 'Base limpa e molhada antes da argamassa' },
          { id: 'con-nivel', texto: 'Nível feito com taliscas e conferido' },
          {
            id: 'con-caimento',
            texto: 'Caimento para o ralo em banheiro, área de serviço e varanda',
            dica: 'Jogue um balde de água: ela deve correr toda para o ralo.',
            certoErrado: { certo: 'con-caimento-certo', errado: 'con-caimento-errado', legendaCerto: 'A água corre toda para o ralo', legendaErrado: 'A água empoça longe do ralo' },
          },
          { id: 'con-espessura', texto: 'Espessura do projeto' },
          { id: 'con-niveis', texto: 'Diferença de altura entre cômodos planejada já contando o piso' },
          { id: 'con-oco', texto: 'Sem som oco e sem trincas' },
          { id: 'con-cura', texto: 'Cura e secagem antes de assentar o piso' },
        ],
      },
    ],
    alertas: ['água parada depois do teste do balde;', 'som oco;', 'trincas no contrapiso.'],
    perguntas: ['Qual é o caimento nas áreas molhadas?', 'Quanto tempo esperar antes do piso?'],
  },
  {
    id: 'revestimentos',
    nome: 'Pisos e revestimentos',
    icone: '🔲',
    como:
      'Pisos e azulejos são colados com argamassa colante sobre o contrapiso ou o reboco. As juntas e o rejunte absorvem pequenos movimentos e vedam a água.',
    desenho: 'revestimentos-corte',
    busca: 'assentamento porcelanato dupla colagem juntas',
    grupos: [
      {
        titulo: 'Conferir',
        itens: [
          { id: 'rev-lote', texto: 'Caixas do mesmo lote e tonalidade (veja o código na caixa)' },
          { id: 'rev-argamassa', texto: 'Argamassa colante certa para o lugar (interna, externa ou porcelanato)' },
          {
            id: 'rev-dupla',
            texto: 'Dupla colagem em peças grandes: argamassa na peça e no chão',
            certoErrado: { certo: 'rev-dupla-certo', errado: 'rev-dupla-errado', legendaCerto: 'Argamassa cobrindo toda a peça', legendaErrado: 'Bolotas de argamassa: fica oco e solta' },
          },
          {
            id: 'rev-juntas',
            texto: 'Juntas iguais e alinhadas, com espaçadores',
            certoErrado: { certo: 'rev-juntas-certo', errado: 'rev-juntas-errado', legendaCerto: 'Juntas iguais e alinhadas', legendaErrado: 'Juntas tortas e de larguras diferentes' },
          },
          { id: 'rev-dilatacao', texto: 'Juntas de movimentação nas bordas e em áreas grandes, conforme o fabricante' },
          { id: 'rev-dente', texto: 'Sem "dente" entre as peças (passe a mão)' },
          { id: 'rev-oco', texto: 'Sem som oco ao bater de leve com o cabo de uma ferramenta' },
          { id: 'rev-caimento', texto: 'Caimento para o ralo mantido nas áreas molhadas' },
          { id: 'rev-rejunte', texto: 'Rejunte certo para áreas molhadas e bem preenchido' },
          { id: 'rev-sobras', texto: 'Sobra de peças guardada para trocas futuras' },
        ],
      },
    ],
    alertas: ['peças com som oco;', 'peças desniveladas ou trincadas;', 'água parada no piso.'],
    perguntas: ['Qual argamassa vai ser usada em cada área?', 'Onde ficam as juntas de movimentação?'],
  },
  {
    id: 'esquadrias',
    nome: 'Portas e janelas',
    icone: '🚪',
    como: 'Batentes, portas e janelas são instalados nos vãos já rebocados. A vedação em volta das janelas impede que a chuva entre pela parede.',
    desenho: 'esquadrias-corte',
    busca: 'instalação janela alumínio vedação peitoril pingadeira',
    grupos: [
      {
        titulo: 'Conferir',
        itens: [
          { id: 'esq-medidas', texto: 'Medidas dos vãos conferidas antes de comprar ou mandar fazer' },
          { id: 'esq-prumo', texto: 'Batentes no prumo, no nível e no esquadro' },
          { id: 'esq-portas', texto: 'Portas abrindo e fechando sem raspar, com folga igual em volta' },
          { id: 'esq-ferragens', texto: 'Fechaduras e dobradiças firmes' },
          { id: 'esq-vedacao', texto: 'Janelas vedadas por fora, sem frestas' },
          {
            id: 'esq-peitoril',
            texto: 'Peitoril com caimento para fora e pingadeira',
            certoErrado: { certo: 'esq-peitoril-certo', errado: 'esq-peitoril-errado', legendaCerto: 'Caimento para fora e pingadeira', legendaErrado: 'Peitoril reto: a água mancha a parede' },
          },
          { id: 'esq-teste', texto: 'Teste com mangueira na janela fechada, sem entrar água' },
          { id: 'esq-vidros', texto: 'Vidros sem trincas e borrachas instaladas' },
        ],
      },
    ],
    alertas: ['água entrando pela janela no teste;', 'porta raspando ou batente torto;', 'trinca no vidro.'],
    perguntas: ['Que vedação vai em volta das janelas?', 'O peitoril terá pingadeira?'],
  },
  {
    id: 'loucas',
    nome: 'Louças e metais',
    icone: '🚿',
    como: 'Vasos, pias, torneiras, registros e chuveiros são instalados no fim da obra. O teste com água corrente mostra vazamentos antes de você mudar.',
    desenho: 'loucas-corte',
    busca: 'instalação vaso sanitário anel vedação sifão',
    grupos: [
      {
        titulo: 'Conferir',
        itens: [
          {
            id: 'lou-vaso',
            texto: 'Vaso firme, sem balançar, e descarga sem vazamento',
            certoErrado: { certo: 'lou-vaso-certo', errado: 'lou-vaso-errado', legendaCerto: 'Parafusos e anel de vedação: firme e seco', legendaErrado: 'Vaso solto e vazando no pé' },
          },
          { id: 'lou-pias', texto: 'Pias e tanque nivelados e sifões sem vazar' },
          { id: 'lou-registros', texto: 'Registros fechando bem' },
          { id: 'lou-chuveiro', texto: 'Chuveiro com fiação e disjuntor certos (ou pressão, se for a gás)' },
          { id: 'lou-quente', texto: 'Água quente e fria nos lados certos' },
          { id: 'lou-ralos', texto: 'Ralos escoando rápido e sem cheiro' },
          { id: 'lou-teste', texto: 'Cada torneira aberta por alguns minutos, olhando por baixo' },
        ],
      },
    ],
    alertas: ['vazamento embaixo de pia ou atrás do vaso;', 'cheiro de esgoto;', 'chuveiro desarmando o disjuntor.'],
    perguntas: ['Os registros têm acesso fácil para manutenção?'],
  },
  {
    id: 'pintura',
    nome: 'Pintura',
    icone: '🎨',
    como: 'Com o reboco seco, vem o selador, a massa (nas paredes internas) e as demãos de tinta. A luz de lado mostra os defeitos.',
    desenho: 'pintura-corte',
    busca: 'pintura parede selador massa corrida demãos',
    grupos: [
      {
        titulo: 'Conferir',
        itens: [
          { id: 'pin-seco', texto: 'Reboco seco e curado antes de começar' },
          { id: 'pin-selador', texto: 'Selador ou fundo preparador aplicado' },
          { id: 'pin-massa', texto: 'Massa certa: corrida só em áreas internas secas, acrílica em áreas úmidas' },
          { id: 'pin-lixa', texto: 'Lixamento entre as camadas, sem marcas' },
          { id: 'pin-demaos', texto: 'Número de demãos e intervalo do fabricante' },
          { id: 'pin-lata', texto: 'Tinta da marca e da linha combinadas (confira as latas)' },
          { id: 'pin-externa', texto: 'Tinta própria para área externa nas fachadas' },
          {
            id: 'pin-luz',
            texto: 'Parede conferida com lanterna de lado, sem manchas nem ondulações',
            certoErrado: { certo: 'pin-luz-certo', errado: 'pin-luz-errado', legendaCerto: 'Lanterna de lado: parede uniforme', legendaErrado: 'Lanterna de lado mostra ondas e manchas' },
          },
        ],
      },
    ],
    alertas: ['bolhas ou tinta descascando;', 'manchas de umidade ou fungo;', 'diferença de cor entre partes da parede.'],
    perguntas: ['Qual tinta e quantas demãos estão previstas?'],
  },
  {
    id: 'entrega',
    nome: 'Entrega e habite-se',
    icone: '🔑',
    como: 'Antes de receber a casa, faça uma vistoria cômodo a cômodo com o construtor e anote as pendências com prazo. Depois vêm o habite-se, a averbação e a vistoria final da CAIXA.',
    desenho: 'entrega-corte',
    busca: 'vistoria de entrega casa nova checklist',
    grupos: [
      {
        titulo: 'Vistoria',
        itens: [
          { id: 'ent-tomadas', texto: 'Todas as tomadas e interruptores testados' },
          { id: 'ent-dr', texto: 'Botão de teste do DR funcionando' },
          { id: 'ent-agua', texto: 'Torneiras, chuveiros, descargas e ralos testados' },
          {
            id: 'ent-caimento',
            texto: 'Caimentos conferidos com água nas áreas molhadas',
            certoErrado: { certo: 'con-caimento-certo', errado: 'con-caimento-errado', legendaCerto: 'A água corre toda para o ralo', legendaErrado: 'A água empoça: peça para corrigir antes de receber' },
          },
          { id: 'ent-esquadrias', texto: 'Portas e janelas abrindo, fechando e trancando' },
          { id: 'ent-pendencias', texto: 'Lista de pendências entregue ao construtor, com prazo' },
        ],
      },
      {
        titulo: 'Documentos',
        itens: [
          { id: 'ent-projetos', texto: 'Projetos atualizados com onde passam canos e fios' },
          { id: 'ent-garantias', texto: 'Notas fiscais e garantias de equipamentos e materiais guardadas' },
          { id: 'ent-ligacoes', texto: 'Ligações definitivas de água e luz' },
          { id: 'ent-habite', texto: 'Habite-se emitido pela prefeitura' },
          { id: 'ent-averbacao', texto: 'Construção averbada no cartório' },
          { id: 'ent-caixa', texto: 'Última medição e vistoria final da CAIXA' },
        ],
      },
    ],
    alertas: ['defeito que o construtor não aceita corrigir;', 'umidade ou trinca aparecendo nos primeiros meses.'],
    perguntas: ['Qual é o prazo de garantia de cada serviço?', 'Quais documentos o construtor entrega no fim?'],
  },
];

/** Fase em que a obra estava quando o guia foi criado (29/12/2026: laje em andamento). */
export const FASE_INICIAL = 'laje';

export function faseDoGuia(id: string): FaseGuia | undefined {
  return FASES.find((f) => f.id === id);
}

export function itensDaFase(f: FaseGuia): ItemGuia[] {
  return f.grupos.flatMap((g) => g.itens);
}
