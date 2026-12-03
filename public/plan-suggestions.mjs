// SPDX-License-Identifier: AGPL-3.0-or-later
// Propostas autorais para recomposição. A sequência de aulas pertence à escola.
export const planSources = [
  {id:'bncc', label:'MEC · Base Nacional Comum Curricular por etapa e área', url:'https://downloadbncc.mec.gov.br/'},
  {id:'rj', label:'SEEDUC-RJ · Orientações por componente para os anos finais e o ensino médio', url:'https://sites.google.com/educa.rj.gov.br/ementas2024/orienta%C3%A7%C3%B5es-curriculares/curr%C3%ADculos-seeduc-rj'},
  {id:'doc-rj', label:'SEEDUC-RJ e UNDIME-RJ · Documento de Orientação Curricular para a educação infantil e o ensino fundamental', url:'https://www.paraty.rj.gov.br/conteudo/downloads/conselho-municipal-de-educacao/leis/DOCUMENTO-DE-ORIENTACAO-CURRICULAR-DO-ESTADO-DO-RIO-DE-JANEIRO.pdf'}
];

// Cada linha reúne uma meta, a atividade orientada e a evidência a recolher.
const medio = {
  sociologia: [
    ['Distinguir explicação de senso comum e investigação sociológica.', 'Ler duas explicações para uma regra escolar e transformar uma delas em pergunta investigável.', 'Apresentar a pergunta, indicar quais dados ajudariam a respondê-la e explicar o que esses dados permitiriam concluir.'],
    ['Analisar como uma diferença cultural pode se transformar em desigualdade.', 'Comparar dois relatos fictícios sobre modos de falar e localizar um julgamento que hierarquize os falantes.', 'Explicar quem é favorecido ou prejudicado e sustentar a interpretação com uma passagem de cada relato.'],
    ['Relacionar participação coletiva, instituições e conquista de direitos.', 'Comparar uma reivindicação pública com a resposta de uma instituição e organizar atores, demandas e decisões.', 'Produzir uma síntese que identifique um conflito, o mecanismo de participação e um limite da evidência consultada.']
  ],
  sociologiaAplicada: [
    ['Formular uma pergunta sociológica sobre o uso de um espaço coletivo.', 'Observar um croqui da escola em dois horários fictícios. Anotar critérios para comparar usos do espaço.', 'Apresentar a pergunta, dois indícios observáveis e uma hipótese que ainda precisaria ser investigada.'],
    ['Interpretar dados sobre desigualdades sem confundir associação e causa.', 'Ler uma tabela fictícia sobre acesso a bens culturais. Comparar grupos e discutir o que a tabela deixa em aberto.', 'Entregar um gráfico legendado e explicar uma diferença observada e uma pergunta que os dados não respondem.'],
    ['Avaliar como uma proposta pública responde a uma reivindicação social.', 'Confrontar um documento público e um relato comunitário sobre o mesmo problema.', 'Redigir uma nota com a demanda, o grupo atingido, uma evidência e um indicador para acompanhar a proposta.']
  ],
  filosofia: [
    ['Distinguir tese, razão e exemplo em um argumento.', 'Ler um diálogo curto sobre o que torna uma afirmação confiável. Marcar a tese e reconstruir as razões oferecidas.', 'Reformular o argumento em três frases e explicar se o exemplo sustenta a conclusão.'],
    ['Comparar dois critérios para justificar uma decisão ética.', 'Examinar um dilema fictício de convivência. Reescrever a decisão a partir do dever e das consequências.', 'Defender uma decisão, formular uma objeção pertinente e responder à objeção.'],
    ['Examinar a legitimidade de uma regra a partir de duas concepções de justiça.', 'Ler dois excertos com posições divergentes e aplicá-los à distribuição de um bem público.', 'Escrever um argumento que explicite o princípio adotado, considere uma objeção e justifique a conclusão.']
  ],
  humanas: [
    ['Distinguir registro, interpretação e ponto de vista em duas fontes.', 'Ler um mapa e um relato sobre a transformação de uma praça. Localizar o que cada fonte permite afirmar.', 'Comparar as fontes e citar um indício de cada uma para sustentar a interpretação.'],
    ['Relacionar desigualdade, território e acesso a um serviço.', 'Cruzar um mapa de equipamentos públicos com uma tabela fictícia de população.', 'Explicar uma disparidade com dois dados e levantar uma hipótese a investigar.'],
    ['Avaliar propostas para um problema coletivo considerando interesses em disputa.', 'Comparar uma proposta comunitária e uma manifestação institucional sobre o uso de um espaço.', 'Escrever um parecer curto que identifique atores, evidências e um critério de decisão.']
  ],
  ancestralidade: [
    ['Relacionar objetos de memória às narrativas de um grupo.', 'Comparar duas legendas de acervos públicos sobre a história de um lugar.', 'Produzir uma legenda que situe a fonte e explique de quem é a perspectiva apresentada.'],
    ['Comparar formas de transmitir memórias entre gerações.', 'Contrastar um testemunho publicado e um registro escrito, considerando autoria e contexto.', 'Justificar uma aproximação e uma diferença com um indício de cada fonte.'],
    ['Examinar como a seleção de patrimônios dá visibilidade a certas memórias.', 'Confrontar a descrição pública de um monumento com outra narrativa sobre o mesmo território.', 'Propor uma legenda complementar que cite a fonte e explicite uma perspectiva antes ausente.']
  ],
  multiculturalidade: [
    ['Descrever uma prática cultural considerando seu contexto.', 'Ler dois textos de autoria identificada sobre uma celebração e localizar os sentidos atribuídos a ela.', 'Explicar uma diferença de perspectiva sem generalizar a experiência de todo um grupo.'],
    ['Relacionar representações culturais e estereótipos.', 'Confrontar uma peça de divulgação com o relato público de uma pessoa representada.', 'Reescrever uma legenda e justificar duas escolhas com elementos das fontes.'],
    ['Avaliar como diferentes grupos participam de decisões sobre o patrimônio.', 'Comparar propostas de uso de um espaço cultural e identificar os grupos que as elaboraram.', 'Defender uma forma de escuta das propostas, justificando os critérios de participação e representação.']
  ],
  portugues: [
    ['Reconhecer tese e argumentos em um texto de opinião.', 'Marcar a posição do autor e ligar cada argumento ao trecho que o sustenta.', 'Escrever uma síntese que apresente a tese e explique a função de um argumento.'],
    ['Interpretar vozes e efeitos de linguagem em um texto literário.', 'Comparar dois trechos narrativos e observar quem fala e como as escolhas de palavras orientam a leitura.', 'Sustentar uma interpretação com duas marcas do texto e revisar a explicação após a devolutiva.'],
    ['Articular argumentos e fontes em uma intervenção escrita.', 'Confrontar dois textos sobre uma questão pública e planejar a progressão dos parágrafos.', 'Entregar uma versão revisada com tese explícita, argumento sustentado e resposta a uma objeção.']
  ],
  matematica: [
    ['Relacionar uma taxa constante à expressão e ao gráfico de uma função afim.', 'Modelar o preço de um serviço com parcela fixa e valor por unidade, usando tabela e gráfico.', 'Explicar os dois coeficientes e testar a expressão com um valor fora da tabela.'],
    ['Comparar crescimento aditivo e multiplicativo.', 'Calcular dois planos fictícios de economia por seis períodos e representar os resultados.', 'Identificar qual modelo descreve cada plano e justificar a comparação com valores calculados.'],
    ['Avaliar a representatividade de conclusões estatísticas.', 'Analisar a amostra, a mediana e a dispersão em duas pesquisas fictícias sobre trajetos.', 'Escrever uma conclusão sustentada por duas medidas e indicar uma limitação da amostragem.']
  ],
  historia: [
    ['Comparar fontes sobre um acontecimento situando autoria e contexto.', 'Ler dois registros sobre o mesmo acontecimento e organizar uma ficha de origem para cada um.', 'Sustentar uma interpretação com uma passagem de cada fonte.'],
    ['Relacionar mudanças no trabalho e transformações na vida coletiva.', 'Cruzar uma imagem histórica e um depoimento sobre uma transformação produtiva.', 'Explicar uma mudança e uma permanência com indícios dos documentos.'],
    ['Analisar disputas de memória sobre direitos e participação política.', 'Contrastar dois relatos públicos sobre um processo de redemocratização e situá-los no tempo.', 'Escrever uma síntese que identifique a perspectiva das fontes e uma questão em aberto.']
  ],
  geografia: [
    ['Interpretar como escala e legenda influenciam uma leitura territorial.', 'Comparar mapas do mesmo território em duas escalas e localizar os elementos que ganham ou perdem detalhe.', 'Explicar qual mapa responde melhor a uma pergunta local e justificar com a legenda.'],
    ['Relacionar redes de produção, circulação e consumo.', 'Rastrear em um mapa as etapas de produção de um bem cotidiano.', 'Montar um esquema que identifique dois fluxos e uma consequência territorial.'],
    ['Analisar desigualdades territoriais com indicadores comparáveis.', 'Cruzar um mapa temático e uma tabela de acesso a um serviço público.', 'Interpretar um contraste regional considerando escala, unidade e limite dos dados.']
  ],
  biologia: [
    ['Relacionar o fluxo de energia às interações de uma teia alimentar.', 'Montar uma teia com fichas de organismos e simular a redução de uma população.', 'Explicar duas consequências prováveis e justificar cada uma pelas relações do modelo.'],
    ['Relacionar variação herdável e seleção natural em uma população.', 'Comparar frequências de uma característica em gerações simuladas sob duas condições ambientais.', 'Explicar a mudança de frequência distinguindo variação individual e transformação da população.'],
    ['Avaliar uma intervenção para conservar biodiversidade.', 'Comparar dados de riqueza de espécies e cobertura vegetal em áreas fictícias.', 'Propor uma ação, usar duas evidências e indicar um dado necessário para avaliar o resultado.']
  ],
  fisica: [
    ['Interpretar distância, tempo e velocidade em um gráfico de movimento.', 'Representar em gráfico os registros de posição de dois trajetos.', 'Explicar um trecho do gráfico, calcular uma velocidade média e conferir as unidades.'],
    ['Explicar o sentido de uma transferência de energia térmica.', 'Comparar curvas de temperatura e discutir o isolamento de recipientes usando dados fornecidos.', 'Justificar a escolha de um material com uma comparação entre curvas e uma limitação do ensaio.'],
    ['Relacionar potência, tempo de uso e consumo de energia elétrica.', 'Comparar etiquetas de equipamentos em uma tabela de uso doméstico fictícia.', 'Calcular o consumo em kWh e justificar uma mudança com base nos resultados.']
  ],
  quimica: [
    ['Distinguir mistura e substância ao justificar uma separação de materiais.', 'Examinar modelos de partículas e descrição de propriedades de uma mistura de água, areia e sal.', 'Ordenar os processos de separação e indicar a propriedade usada em cada etapa.'],
    ['Relacionar quantidade de soluto, volume e concentração.', 'Comparar rótulos e tabelas fictícias de soluções e representar uma diluição com um desenho de partículas.', 'Calcular a concentração antes e depois e explicar o que se conserva na diluição.'],
    ['Relacionar a composição de materiais ao seu uso e descarte.', 'Comparar fichas de dois polímeros de embalagens e os processos locais de triagem.', 'Justificar a escolha de um material com evidências e indicar uma limitação da destinação proposta.']
  ],
  ingles: [
    ['Localizar público e finalidade de uma mensagem em inglês.', 'Comparar dois avisos curtos usando títulos, verbos e recursos visuais.', 'Explicar a finalidade de cada aviso e localizar a expressão que sustenta a resposta.'],
    ['Interpretar marcas de posicionamento em textos em inglês.', 'Comparar duas resenhas sobre a mesma obra e sublinhar expressões de avaliação.', 'Justificar uma diferença de posição com uma expressão de cada resenha.'],
    ['Sustentar um ponto de vista em um gênero de circulação pública em inglês.', 'Examinar um modelo de carta de opinião e planejar um argumento para o público escolhido.', 'Produzir e revisar um texto curto, verificando clareza da tese, evidências e adequação ao destinatário.']
  ],
  arte: [
    ['Explorar como escolhas de composição produzem sentido.', 'Comparar duas obras e experimentar uma mudança de enquadramento ou ritmo.', 'Apresentar o estudo produzido e explicar o efeito de uma escolha formal.'],
    ['Relacionar um procedimento artístico a seu contexto de produção.', 'Analisar duas obras de autorias identificadas e criar uma releitura com materiais acessíveis.', 'Entregar a produção com uma nota que justifique o procedimento e reconheça as referências.'],
    ['Planejar uma pequena curadoria em torno de uma questão cultural.', 'Selecionar três trabalhos e discutir a relação entre montagem, sequência e público.', 'Apresentar o percurso curatorial com uma legenda fundamentada para cada escolha.']
  ],
  corporal: [
    ['Explicar como uma regra altera a participação em um jogo.', 'Comparar duas versões de uma regra em vivência, simulação de mesa ou registro audiovisual.', 'Propor uma adaptação e prever seu efeito sobre cooperação e participação.'],
    ['Relacionar sentidos culturais e condições de acesso a práticas corporais.', 'Comparar como duas fontes apresentam a mesma prática e discutir formas de participação.', 'Descrever uma barreira e justificar uma adaptação com base na comparação.'],
    ['Avaliar se uma proposta de prática corporal atende a um grupo diverso.', 'Planejar uma atividade coletiva e confrontar suas regras com dois perfis fictícios de participantes.', 'Revisar a proposta e justificar duas escolhas de inclusão e cooperação.']
  ],
  natureza: [
    ['Construir uma explicação apoiada em observações e medidas.', 'Ler uma pequena série de medidas ambientais e comparar duas hipóteses para a variação.', 'Apontar a hipótese mais compatível e indicar uma medida para testá-la.'],
    ['Relacionar transformações da matéria e fluxos de energia em um sistema.', 'Desenhar o percurso da matéria e da energia em um sistema de compostagem usando dados fornecidos.', 'Explicar um resultado do modelo e indicar uma relação que precisaria ser medida.'],
    ['Avaliar as evidências de uma proposta de intervenção ambiental.', 'Confrontar duas alternativas com dados comparáveis sobre insumos, efeitos e limitações.', 'Recomendar uma alternativa e indicar duas evidências e um indicador de acompanhamento.']
  ]
};

// A seleção de exemplos pode ser adaptada ao currículo de cada turma.
const fundamental = {
  portugues: [
    ['Relacionar o que se diz às palavras escritas em uma cantiga conhecida.', 'Recitar uma estrofe, acompanhar com o dedo e localizar palavras que se repetem.', 'Apontar uma palavra em dois versos e explicar oralmente como a reconheceu.'],
    ['Localizar informações explícitas em um bilhete.', 'Ler dois bilhetes e marcar quem escreve, para quem e com que finalidade.', 'Escrever um bilhete e verificar se um colega consegue identificar o recado e o destinatário.'],
    ['Reconstruir a sequência de acontecimentos de uma narrativa.', 'Ordenar quatro cenas de um conto e reler as passagens que indicam a ordem.', 'Recontar o episódio ligando cada cena a um trecho lido.'],
    ['Inferir uma informação a partir de pistas do texto.', 'Ler um conto curto, marcar o que o narrador diz e discutir o que o leitor pode inferir.', 'Explicar uma inferência e indicar as palavras que a sustentam.'],
    ['Distinguir fato relatado e opinião em uma notícia.', 'Comparar o título, a informação verificável e o comentário em duas notícias curtas.', 'Justificar a classificação de duas passagens e escrever uma síntese do fato.'],
    ['Reconhecer como narrador e personagem orientam a leitura de um conto.', 'Marcar falas e trechos narrados e recontar uma cena por outro ponto de vista.', 'Apresentar a reescrita e explicar uma mudança de sentido citando a primeira versão.'],
    ['Identificar argumentos e recursos de persuasão em uma carta do leitor.', 'Relacionar a carta à matéria comentada e distinguir opinião e justificativa.', 'Escrever uma réplica que retome um argumento e apresente uma justificativa própria.'],
    ['Comparar títulos e escolhas lexicais em coberturas de um acontecimento.', 'Ler duas notícias, marcar as fontes ouvidas e os termos usados para nomear os atores.', 'Explicar um efeito das escolhas com uma evidência de cada notícia.'],
    ['Avaliar a pertinência de argumentos e fontes em um artigo de opinião.', 'Identificar tese e objeção e conferir que dado sustenta cada afirmação central.', 'Revisar um parágrafo argumentativo, citando a fonte e respondendo a uma objeção.']
  ],
  matematica: [
    ['Comparar quantidades e registrar a contagem de pequenas coleções.', 'Emparelhar coleções de tampinhas, contá-las e registrar os resultados com números ou desenhos.', 'Criar duas coleções de tamanhos diferentes e explicar como verificou qual tem mais.'],
    ['Compor e decompor números usando dezenas e unidades.', 'Representar preços inteiros com material de agrupamento e trocar dez unidades por uma dezena.', 'Representar o mesmo número de duas maneiras e justificar a equivalência.'],
    ['Resolver uma situação de multiplicação a partir de grupos iguais.', 'Organizar objetos em fileiras e relacionar o desenho, a adição e a multiplicação.', 'Resolver um novo arranjo e explicar por que o cálculo representa a situação.'],
    ['Usar frações unitárias para comparar partes de um mesmo inteiro.', 'Dobrar tiras do mesmo tamanho em meios, quartos e oitavos e ordenar as partes.', 'Representar duas frações e justificar a comparação mantendo o mesmo inteiro.'],
    ['Relacionar frações usuais, porcentagens e representações de uma quantidade.', 'Marcar metade, um quarto e três quartos em uma malha e associá-los aos percentuais.', 'Calcular duas dessas parcelas de uma coleção e explicar a estratégia usada.'],
    ['Comparar números racionais em registros fracionário e decimal.', 'Posicionar medidas em uma reta e registrar de duas formas medidas equivalentes.', 'Ordenar três medidas e justificar a posição de duas delas.'],
    ['Reconhecer relações de proporcionalidade direta.', 'Comparar tabelas de uma receita e de um serviço com taxa fixa.', 'Identificar em qual caso dobrar uma quantidade dobra a outra e justificar pela tabela.'],
    ['Representar uma relação entre duas grandezas por expressão e gráfico.', 'Construir uma tabela de valores para dois planos de cobrança e marcar os pares no gráfico.', 'Explicar uma interseção usando cálculo e interpretação do gráfico.'],
    ['Interpretar uma variação percentual tomando a base de comparação correta.', 'Comparar descontos sucessivos e um desconto único em preços fictícios.', 'Calcular os preços finais e explicar por que percentuais sucessivos podem produzir resultados distintos.']
  ]
};

// Os demais componentes agrupam exemplos por 1º–2º, 3º–5º, 6º–7º e 8º–9º ano.
const fundamentalPorGrupo = {
  ciencias: [
    ['Comparar materiais de objetos do cotidiano a partir de propriedades observáveis.', 'Agrupar objetos seguros por textura, flexibilidade ou transparência e descrever o critério.', 'Prever em que grupo entraria um novo objeto e explicar a escolha.'],
    ['Relacionar os seres de uma cadeia alimentar e suas fontes de energia.', 'Organizar cartões de seres vivos e traçar setas para representar a passagem de energia.', 'Explicar duas setas e prever uma consequência da mudança de uma população.'],
    ['Distinguir transformação física e transformação química a partir de indícios.', 'Comparar imagens e descrições de mudanças em materiais e discutir evidências observáveis.', 'Classificar duas situações e indicar qual evidência sustenta cada hipótese.'],
    ['Interpretar dados sobre consumo e transformação de energia.', 'Comparar potência e tempo de uso de dois aparelhos em uma tabela fictícia.', 'Estimar e justificar qual aparelho consome mais energia nas condições da tabela.']
  ],
  historia: [
    ['Reconhecer marcas de diferentes tempos em objetos e imagens.', 'Ordenar imagens antigas e recentes de um espaço e descrever o que mudou.', 'Justificar a ordem escolhida com dois detalhes observáveis.'],
    ['Comparar narrativas sobre uma mudança na comunidade.', 'Ler uma legenda histórica e um relato sobre o mesmo espaço e localizar os pontos de vista.', 'Montar uma linha do tempo breve e indicar a fonte de cada informação.'],
    ['Relacionar uma fonte histórica às condições de sua produção.', 'Comparar uma imagem e um texto sobre uma sociedade estudada, identificando autoria, época e finalidade.', 'Explicar o que cada fonte permite saber e apontar uma questão em aberto.'],
    ['Interpretar disputas por direitos em fontes de um processo histórico estudado.', 'Comparar uma reivindicação coletiva e a resposta de uma instituição e situá-las no tempo.', 'Explicar um conflito com um indício de cada documento.']
  ],
  geografia: [
    ['Descrever posições e caminhos usando pontos de referência.', 'Representar em desenho o percurso entre dois espaços da escola e explicá-lo oralmente.', 'Orientar um colega pelo desenho e revisar uma indicação após a leitura.'],
    ['Ler uma representação do município usando símbolos e legenda.', 'Comparar um croqui da vizinhança e um mapa da cidade e localizar serviços públicos.', 'Marcar um trajeto e produzir uma legenda coerente com os símbolos usados.'],
    ['Relacionar mudanças na paisagem a usos do território.', 'Comparar mapas e fotografias de um mesmo lugar em duas datas.', 'Explicar uma transformação apoiando-se em duas evidências visuais.'],
    ['Comparar territórios com indicadores sociais e econômicos.', 'Cruzar mapa temático e tabela com unidades e datas identificadas.', 'Descrever um contraste e uma limitação da comparação usando a escala e os dados.']
  ],
  arte: [
    ['Explorar como linhas, gestos ou sons expressam uma ideia.', 'Observar duas produções e experimentar duas formas de representar o mesmo motivo.', 'Mostrar a produção e explicar uma escolha por fala, gesto ou desenho.'],
    ['Reconhecer as escolhas de materiais e composição em duas obras.', 'Comparar texturas, contrastes ou ritmos e realizar um estudo com materiais acessíveis.', 'Apresentar a criação e explicar uma relação com uma obra observada.'],
    ['Investigar como uma escolha de linguagem altera o sentido de uma produção.', 'Experimentar dois enquadramentos, ritmos ou formas de composição sobre um tema.', 'Comparar as versões e justificar o efeito de uma escolha.'],
    ['Relacionar produção artística, circulação e contexto.', 'Examinar duas obras com fichas de autoria e propor uma pequena curadoria.', 'Apresentar duas legendas que fundamentem o critério da seleção.']
  ],
  corporal: [
    ['Reconhecer e explicar uma regra de um jogo coletivo.', 'Experimentar um jogo local com regras combinadas, apoiando a participação de cada colega.', 'Explicar uma regra e demonstrar como ela organiza uma jogada.'],
    ['Adaptar regras para favorecer a participação de toda a turma.', 'Comparar duas versões de uma brincadeira e discutir espaço, materiais e papéis.', 'Apresentar uma mudança de regra e explicar seus efeitos sobre o grupo.'],
    ['Identificar princípios de cooperação e oposição em práticas corporais.', 'Analisar uma situação de jogo em desenho, vídeo ou prática adaptada e comparar duas decisões.', 'Justificar uma estratégia com base nas regras e na participação dos colegas.'],
    ['Avaliar barreiras de acesso a práticas corporais.', 'Investigar as regras e condições materiais de uma prática e propor adaptações.', 'Explicar como duas mudanças ampliariam a participação e como avaliar seu efeito.']
  ],
  ingles: [
    ['Reconhecer palavras familiares em uma canção ou imagem com apoio visual.', 'Associar palavras a imagens e localizar expressões repetidas.', 'Responder a duas pistas por fala, apontamento ou desenho e explicar a escolha.'],
    ['Compreender instruções curtas com apoio visual.', 'Relacionar expressões a imagens de uma rotina e produzir um cartão bilíngue.', 'Usar o cartão para explicar uma instrução e conferir a compreensão de um colega.'],
    ['Localizar informações explícitas e o propósito de um aviso em inglês.', 'Comparar avisos ilustrados marcando destinatários, verbos e pistas visuais.', 'Explicar o propósito de cada aviso com uma palavra ou expressão do texto.'],
    ['Reconhecer posicionamento e razões em um texto de opinião em inglês.', 'Comparar duas opiniões curtas sobre um tema da unidade, marcando argumentos e conectores.', 'Apresentar uma resposta breve e citar duas marcas textuais que apoiam a leitura.']
  ],
  religiao: [
    ['Reconhecer diferentes modos de celebrar e conviver.', 'Observar imagens de manifestações culturais de origens identificadas e descrever seus elementos.', 'Apresentar uma semelhança e uma diferença usando termos respeitosos.'],
    ['Relacionar símbolos e espaços aos significados atribuídos por seus participantes.', 'Comparar dois registros públicos contextualizados de celebrações ou espaços comunitários.', 'Descrever uma diferença e indicar de onde veio a informação.'],
    ['Reconhecer diversidade entre tradições religiosas e convicções de vida.', 'Comparar duas narrativas públicas identificando autorias, contextos e sentidos.', 'Explicar uma aproximação e uma diferença sem atribuir uma crença aos colegas.'],
    ['Analisar uma situação de intolerância e discutir liberdade de crença e de consciência.', 'Ler um caso fictício e distinguir descrição, estereótipo e direito em discussão.', 'Propor uma resposta respeitosa e fundamentá-la em duas informações do caso.']
  ]
};

const componentAliases = [
  ['sociologiaAplicada', ['sociologia aplicada']],
  ['sociologia', ['sociologia']],
  ['filosofia', ['filosofia']],
  ['humanas', ['ciencias humanas e sociais aplicadas', 'ciencias humanas', 'chsa']],
  ['ancestralidade', ['ancestralidade e cultura', 'ancestralidade']],
  ['multiculturalidade', ['multiculturalidade']],
  ['portugues', ['lingua portuguesa', 'portugues', 'literatura', 'leitura e producao textual']],
  ['matematica', ['matematica']],
  ['historia', ['historia']],
  ['geografia', ['geografia']],
  ['biologia', ['biologia']],
  ['fisica', ['fisica']],
  ['quimica', ['quimica']],
  ['ingles', ['lingua inglesa', 'ingles']],
  ['arte', ['arte', 'artes', 'educacao artistica']],
  ['corporal', ['educacao fisica']],
  ['natureza', ['ciencias da natureza', 'cnt']],
  ['ciencias', ['ciencias']],
  ['religiao', ['ensino religioso']]
];
const dedicatedHighSchool = new Set(['sociologia','sociologiaAplicada','filosofia','humanas','biologia','fisica','quimica','ancestralidade','multiculturalidade']);
const normalize = value => String(value || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();
const tidy = value => String(value || '').replace(/\s+/g,' ').trim();

export const planSeries = [
  ...Array.from({length:9},(_,i)=>(i+1)+'º ano do Ensino Fundamental'),
  ...Array.from({length:3},(_,i)=>(i+1)+'ª série do Ensino Médio')
];
function componentOf(value) {
  const name = normalize(value);
  return componentAliases.find(([,aliases])=>aliases.some(a=>name===a||name.startsWith(a+' ')||name.startsWith(a+' –')||name.startsWith(a+'-')))?.[0];
}
function stageOf(series, stage, component) {
  const value = normalize(series);
  const year = Number(value.match(/(?:^|\D)([1-9])(?=$|\D)/)?.[1]);
  const qualified = value+' '+normalize(stage);
  if (/\beja\b|\bmodulo\b|multisseriad/.test(qualified)) return {stage:'local',year:0};
  if (/\bfundamental\b|\bef(?:af|ai)?\b/.test(qualified)) return {stage:'ef',year};
  if (/\bmedio\b|\bem\b/.test(qualified)) return {stage:'em',year};
  if (year>=4 && year<=9) return {stage:'ef',year};
  if (year && dedicatedHighSchool.has(component)) return {stage:'em',year};
  return {stage:'local',year:0};
}
function exampleFor(stage, year, component) {
  if (stage==='em' && year>=1 && year<=3) return medio[component]?.[year-1];
  if (stage!=='ef' || year<1 || year>9) return;
  if (fundamental[component]) return fundamental[component][year-1];
  const band = year<=2?0:year<=5?1:year<=7?2:3;
  return fundamentalPorGrupo[component]?.[band];
}

// When a teacher supplies a curricular objective, keep it as the goal. Reuse the
// discipline's way of working, without replacing the chosen topic by a preset.
const disciplines = [
  {subjects:['sociologia','sociologiaAplicada','filosofia','humanas','historia','geografia','ancestralidade','multiculturalidade','religiao'],
   method:'Selecionar duas fontes pertinentes ao objetivo, identificar autoria e contexto e comparar as explicações que apresentam.',
   evidence:'Produzir uma interpretação que responda à questão estudada e justificar a conclusão com um elemento de cada fonte.'},
  {subjects:['ciencias','natureza','biologia','quimica','fisica'],
   method:'Examinar uma situação relacionada ao objetivo. Elaborar uma previsão, confrontá-la com observações ou dados fornecidos e discutir o resultado.',
   evidence:'Apresentar uma explicação que use os dados, identifique uma limitação e proponha uma nova observação.'},
  {subjects:['matematica'],
   method:'Resolver um problema-modelo com apoio e um segundo problema do mesmo tipo, variando um dado. Registrar e comparar as estratégias.',
   evidence:'Resolver uma situação nova, explicitar a estratégia e conferir o resultado por outra representação ou estimativa.'},
  {subjects:['portugues','ingles'],
   method:'Ler um texto curto vinculado ao objetivo, marcar pistas com apoio e aplicar a estratégia em um segundo texto.',
   evidence:'Produzir uma resposta apoiada no texto, apontar as pistas utilizadas e revisar a resposta após a devolutiva.'},
  {subjects:['arte','corporal'],
   method:'Observar um exemplo ligado ao objetivo, experimentar duas possibilidades de criação ou de participação e comparar as escolhas.',
   evidence:'Apresentar a produção ou a prática e explicar uma escolha e uma mudança feita depois da devolutiva.'}
];

export const planTextFields = ['diagnosis','goals','methodology','assessment','schedule'];
export function suggestPlan({series='',subject='',stage='',diagnosis='',reference='',periods=[]}={}) {
  const key = componentOf(subject);
  const level = stageOf(series,stage,key);
  const example = exampleFor(level.stage,level.year,key);
  const local = tidy(reference).slice(0,800);
  const name = tidy(subject) || 'o componente curricular';
  const grade = tidy(series) || 'a turma';
  const approach = disciplines.find(d=>d.subjects.includes(key));
  let goals, methodology, assessment, source;
  if (local) {
    goals = local;
    methodology = approach?.method || 'Retomar um exemplo trabalhado na turma. Explicitar os passos em conjunto e propor outra situação que permita aplicar o objetivo de modo independente.';
    assessment = approach?.evidence || 'Propor uma nova tarefa ligada ao objetivo e comparar a produção com a primeira tentativa. Registrar o critério alcançado e o próximo passo.';
    source = 'Objetivo informado pela escola ou pelo docente. A atividade e a avaliação são sugestões editáveis do Mosaico.';
  } else if (example) {
    [goals,methodology,assessment] = example;
    source = 'Proposta autoral do Mosaico para '+name+' · '+grade+'. Confira a sequência adotada no currículo da rede.';
  } else {
    goals = 'Aplicar uma aprendizagem de '+name+' trabalhada em '+grade+' a uma situação nova e explicar como chegou à resposta.';
    methodology = approach?.method || 'Retomar uma produção da turma, selecionar um exemplo do conteúdo estudado e resolver uma primeira tarefa em conjunto. Propor outra para execução autônoma.';
    assessment = approach?.evidence || 'Comparar as duas produções, registrar uma evidência de avanço e propor uma revisão com base na devolutiva.';
    source = 'Modelo aberto de recomposição para esta combinação de série e componente. Informe o objetivo curricular local para personalizar a meta.';
  }
  const skill = goals.charAt(0).toLocaleLowerCase('pt-BR')+goals.slice(1).replace(/[.!?]+$/,'');
  const origin = Array.isArray(periods)?periods.filter(Boolean).map(p=>typeof p==='number'?p+'º período':tidy(p)).filter(Boolean).join(', '):'';
  const schedule = (origin?'Retomar produções de '+origin+'. ':'')+
    'No primeiro encontro, fazer a sondagem e a atividade guiada. No seguinte, propor uma aplicação autônoma e dar devolutiva. Na retomada, comparar as produções e registrar o próximo passo.';
  return {
    diagnosis: tidy(diagnosis) || 'Na sondagem inicial, verificar a seguinte aprendizagem: '+skill+'. Registrar uma evidência da produção da estudante ou do estudante.',
    goals, methodology, assessment, schedule, source
  };
}

// A teacher can revise any generated field. Regeneration only owns untouched
// suggestions from this editing session. Existing saved text always starts owned by the teacher.
export function applicablePlanFields(values, lastGenerated, proposal) {
  return planTextFields.filter(key=>!String(values[key]||'').trim()||
    (Object.hasOwn(lastGenerated,key)&&lastGenerated[key]===values[key]&&values[key]!==proposal[key]));
}
