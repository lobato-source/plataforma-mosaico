# Mosaico Local 0.5.0

1º de dezembro de 2026. Piloto local para Windows x64. Código próprio sob AGPL-3.0-or-later.

## Onde encontrar cada mudança

| Tarefa | Caminho e resultado |
| --- | --- |
| Configurar uma rede ou escola | Em Regras de avaliação, escolha o ano e o alcance. Configure escala, períodos, instrumentos, mínimos, limite de recuperação, nome local, forma de substituição, frequência e orientações para o PIE e a segunda chamada. A exceção da escola tem prioridade sobre a rede. O calendário permanece em Períodos letivos. |
| Acompanhar resultados | Turmas › Notas e frequência anual mostra cada período e o consolidado por componente. Resultados abaixo dos mínimos têm cor e texto. Períodos em aberto e duplicidades entre turmas exigem conferência. A frequência parcial vem das chamadas disponíveis. A gestão pode lançar a carga horária global e sua fonte. |
| Registrar a recuperação | Turmas › Lançamentos e notas guarda oferta, unidade temática, estratégia, nota e devolutiva. A referência opcional do RJ usa 50% da unidade ou do ciclo, 5/10 por trimestre, soma anual de 15 por componente e frequência global de 75% no ensino regular. |
| Emitir o PIE | No conselho ou em Turmas › Dependências e planos de estudos. Informe ano de origem e de execução, estudante, componente, períodos, diagnóstico, metas, metodologia, avaliação e cronograma. Entrega ao conselho, formalização e conclusão têm datas próprias. Impressão em A4, linhas de assinatura e saída em PDF, DOCX, XLSX ou CSV. |
| Registrar segunda chamada e intercorrências | A segunda chamada acompanha requerimento, agendamento, realização e vínculo à avaliação original. As intercorrências incluem conferência do caderno, lápis e três situações para recurso ou comunicação não autorizados. |
| Acompanhar a infância | Turmas › Educação infantil. Ficha de campo, registros com várias crianças e papéis, fatos, relatos, providências, referências em papel, anexos, revisões, cancelamento justificado e sete relatórios. Creche e pré-escola usam avaliação descritiva. |
| Trabalhar na direção ou coordenação | Gestão › Direção e coordenações. Onze áreas de registro e acompanhamento, acesso por função e escola, documentos, valores, prazos, situação e devolutiva. Em contas antigas de gestão, o administrador pode ajustar a função em Ajustes › Acessos e permissões. |
| Preparar e apresentar mapas | Aulas › Mapas mentais. Criação e edição de ramos e anotações, vínculo com a aula, projeção, SVG e impressão. O painel Ações da tela oferece os comandos aplicáveis ao trabalho aberto. |
| Extrair ideias sem API | Aulas › IA local · texto e conceitos. O algoritmo extrativo seleciona frases do texto de origem, sugere conceitos e prepara um rascunho de mapa editável. Funciona offline. |
| Virar o ano | Ajustes › Fechamento anual e espaço. A cópia portátil reúne registros e anexos de toda a instalação e recebe o ano de referência no nome. O painel mostra bytes da base, dos anexos e das cópias. O ano seguinte conserva o histórico. |

## Atualização e dados anteriores

No Mosaico em uso, a conta principal baixa a cópia dos registros. Com a janela de execução fechada, uma cópia externa da pasta `%LOCALAPPDATA%\Mosaico\dados` preserva também os acessos. Extraia o novo ZIP e execute `INSTALAR_MOSAICO.cmd` na mesma conta do Windows. O instalador aceita versões de 0.1.0 a 0.4.0 distribuídas neste projeto e a reinstalação da 0.5.0. A migração para o esquema 4 preserva os registros e guarda cópias antes da alteração. As instalações dos participantes são independentes.

O guia traz o percurso completo, os limites do piloto e as fontes normativas. O aplicativo requer Node.js 24.14 ou posterior para desenvolvimento. O pacote Windows inclui o runtime x64. Com o código-fonte, execute `npm test` para conferir os testes.
