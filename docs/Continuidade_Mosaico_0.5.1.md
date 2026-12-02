# Plataforma Mosaico · Continuidade da versão 0.5.1

**2 de dezembro de 2026.** Esta atualização corrige a edição do tema central nos mapas mentais e a entrega do instalador pelo site. O site do piloto foi publicado na revisão 7, com o acesso do titular e das duas convidadas. Cada instalação da plataforma continua com seu próprio banco SQLite.

## Arquivos da entrega

| Arquivo | Uso | Tamanho |
| --- | --- | --- |
| `Mosaico_Local_0.5.1_Windows_x64.zip` | Programa completo para instalar ou atualizar em Windows de 64 bits, com o runtime incluído | 37.717.949 bytes |
| `Mosaico_Site_0.5.1.zip` | Cópia portátil do site. Extraia tudo e abra `Mosaico_Site/index.html`. O instalador completo está em `downloads/` | 40.527.443 bytes |
| `Guia_Mosaico_Local_0.5.1.html` | Guia de instalação, recuperação, atualização e uso. Pode ser aberto diretamente pelo navegador | HTML com a imagem incorporada |
| `Continuidade_Mosaico_0.5.1.md` | Registro da versão para retomar o trabalho em outra conversa | Markdown em UTF-8 |

**SHA-256 da plataforma**  
`52b3bb61ede5fbc55babe7f7edeaa52586001b1375ddfd44cacde8e702fbd68d`

**SHA-256 do site portátil**  
`cf7071f398ba0aa2056d9d887d188dbfc8154c1f28965e7bcd10278967f261de`

O aplicativo e o guia têm como referência o commit `4f8ebea9406909e1699117dc5e232e9175c0a8d7`. A versão anterior de referência era a 0.5.0, commit `94aa77aba95610563146c1bb092cd2fdcd504a80`. A publicação do site usa a revisão de seu próprio código `d6d9eaae7c94b0822933645e778169bb28625677`. [Código e guia da plataforma](https://github.com/lobato-source/plataforma-mosaico/tree/4f8ebea9406909e1699117dc5e232e9175c0a8d7) · [Notas da versão](https://github.com/lobato-source/plataforma-mosaico/blob/4f8ebea9406909e1699117dc5e232e9175c0a8d7/docs/ALTERACOES-0.5.1.md)

## O que mudou e como conferir

**Tema central.** Na 0.5.0, o tema já vinha selecionado. Clicar nele redesenhava a figura, enquanto o campo de edição permanecia onde estava na página. Agora, em **Aulas → Mapas mentais → Criar mapa mental**, clicar ou tocar no tema mostra o campo **Título do tópico** com o texto selecionado. Digite o título, acrescente os ramos desejados e use **Salvar mapa**. Enter e Espaço também ativam um tópico. Em modo de consulta, a ação mostra o título e a anotação.

**Site do piloto.** A hospedagem recusou a tentativa anterior de publicar o ZIP de 37,7 MB como um único arquivo estático. Na revisão 7, **Baixar Mosaico para Windows** abre uma página que exibe o progresso e verifica a integridade. Quando aparecer **Salvar ZIP no dispositivo**, clique para gravar o arquivo. Depois de uma interrupção, a página permite tentar novamente ou baixar as partes e o montador para Windows. A 0.5.0 também dispõe dessa página. As duas versões compartilham os mesmos dois blocos do runtime na hospedagem.

**Site portátil.** Ao abrir o site extraído, o botão baixa diretamente o ZIP incluído. A consulta ao guia, às seções e às imagens funciona sem internet. A versão anterior, o GitHub e o Apoia.se são links externos. O portal distribui o programa. A área de trabalho escolar abre pelo atalho Mosaico instalado em cada computador.

## Atualização de uma instalação existente

1. Em **Ajustes → Cópias e acesso**, baixe a cópia de segurança. Feche a janela de execução do programa além da aba do navegador. Guarde também uma cópia da pasta `%LOCALAPPDATA%\Mosaico\dados` em local protegido.
2. Extraia o ZIP da plataforma em uma pasta nova. Abra `Mosaico\INSTALAR_MOSAICO.cmd` na mesma conta do Windows usada anteriormente. O instalador guarda o programa anterior e, havendo banco de dados, cria uma cópia identificada por `antes-instalacao-051`.
3. Abra o Mosaico pelo atalho habitual, confira **0.5.1** e entre com seu acesso anterior. Consulte uma turma, uma aula e um lançamento conhecido. Repita o procedimento em cada computador do piloto.

## Verificações desta entrega

| Verificação | Resultado observado |
| --- | --- |
| Código da plataforma e cópia extraída do ZIP | 32 testes passaram no código-fonte e os mesmos 32 passaram novamente após a extração do pacote final. |
| Atualização de uma base 0.5.0 | Em instalação temporária com dados fictícios, a 0.5.1 abriu com a mesma conta. Foram conferidos 12 estudantes, uma aula com anexo, o conteúdo exato desse anexo, o mapa anterior e a cópia do banco. O mapa pôde ser editado após a atualização. |
| Ação sobre o tema central | No navegador, clicar no texto da figura selecionou os 12 caracteres de “Tema central” no campo de título. Foi possível renomeá-lo, acrescentar um ramo, salvar, sair da tela, reabrir o mapa e ativar o ramo com Enter. |
| ZIPs e botão do site | Ambas as distribuições hospedáveis (0.5.0 e 0.5.1) foram reconstruídas e conferidas por SHA-256. No navegador de teste, o preparo da 0.5.1 chegou ao estado de arquivo verificado e o clique em “Salvar ZIP no dispositivo” completou um download. O botão do site portátil extraído também completou um download. |
| Publicação e público | A hospedagem confirmou a revisão 7. Uma leitura autenticada dos quatro arquivos no endereço em produção recuperou os 37.717.949 bytes do instalador e reproduziu a soma SHA-256 do ZIP entregue nesta conversa. A política de acesso registrou um titular e duas pessoas com permissão de leitura. O endereço online apresentou a tela de login a um navegador sem sessão. |

As verificações locais do pacote usaram Node.js 24.22.3 em Linux. A abertura do instalador com duplo clique em Windows e o acesso individual das duas professoras ao site ainda dependem de confirmação no piloto.

## Histórico que orienta a próxima atualização

O ponto de partida foi o MD da 0.5.0 anexado pelo mantenedor, confrontado com as conversas recuperadas sobre o desenvolvimento, o aplicativo publicado e o estado da hospedagem. O MD anterior preserva a discussão pedagógica e as fontes consultadas na ocasião.

- **Avaliação, recuperação e frequência.** Conservar a parametrização por escola, rede e ano. O nome do instrumento, a nota que aciona a recuperação, os períodos e os limites de nota e presença dependem da regra aplicável. O perfil trimestral do RJ, os registros de segunda chamada e as intercorrências de avaliação já vieram na 0.5.0. Um período sem lançamento deve continuar distinguível de uma nota zero.
- **Dependência e conselho.** Conservar o plano preenchido pelo docente, a entrega no conselho, o ano de execução, o acompanhamento, a impressão e a localização do plano depois de uma mudança de turma.
- **Educação infantil, direção e coordenações.** Conservar os registros descritivos, as sínteses individuais e as atribuições por função e escola. Os anexos e bases das participantes permanecem nos computadores de origem.
- **Passagem de ano.** O fechamento permite consultar espaço e fazer uma cópia. O histórico e os planos em execução no ano seguinte continuam acessíveis. A ocupação real depende principalmente dos anexos e das cópias armazenadas.
- **Inovação.** A pergunta levantada com exemplos como VisiCalc, Windows e Git foi qual tarefa uma professora conseguiria realizar com autonomia pela primeira vez. A experiência proposta é uma coordenadora criar ou adaptar um modelo de PIE, conferir a impressão e compartilhar o modelo vazio com outra escola, preservando os planos já emitidos. Outra proposta é levar ao conselho duas produções de um estudante e a intervenção feita entre elas. Esses fluxos completos seguem como propostas. A 0.5.1 entrega a correção nos mapas e no download.
- **Outras propostas em aberto.** A IA local atual extrai trechos e conceitos. Um modelo generativo no dispositivo, a sincronização entre computadores e o editor visual de instrumentos exigem desenvolvimento próprio.

## Como conduzir a próxima entrega

Comece pelo MD mais recente, pesquise as conversas disponíveis do Mosaico e confira o GitHub e o site. Registre o que já funciona, o problema a reproduzir e as decisões do mantenedor. Use dados fictícios. Preserve a licença AGPL-3.0-or-later e o público do piloto. A cada atualização, publique o código e o guia autorizados e devolva o novo MD como arquivo baixável na conversa. Confira o botão, o arquivo recebido, a extração, a atualização da versão anterior e os dados preservados. Informe o ambiente dos testes e os itens que ainda dependem das participantes.

[Orientações de continuidade do projeto](https://github.com/lobato-source/plataforma-mosaico/blob/main/docs/CONTINUIDADE.md)
