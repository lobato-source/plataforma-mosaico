# Mosaico 0.2.0 — o que esta versão entrega

Data: 28/11/2026. Mantenedora: AlcateIA. Idealização e coordenação: Rodolfo Lobato.
Atualização do Mosaico 0.1.0 instalado. Não é atualização do sistema escolar anterior.

| Pedido | Entrega verificável | Limite desta versão |
|---|---|---|
| Logo original | Arquivo JPEG fornecido aplicado no login, navegação, sobre e PDF | O quadriculado faz parte do JPEG; o desenho original não foi reconstruído |
| Instâncias e escolas | Redes municipal, estadual, privada ou individual; escolas por rede; seletor de contexto; contas com escopo | Uma instalação local, com isolamento lógico pelo aplicativo; sem serviço multi-inquilino público |
| Conselho de classe | Ata por turma, ano e trimestre; síntese e observações por estudante; encaminhamento, responsável, prazo; finalização e assinatura | Não decide promoção, retenção, progressão parcial nem altera notas automaticamente |
| Exportações | PDF, XLSX, DOCX e CSV para relatórios, conselhos, estudantes, notas/faltas, mural, conteúdos/links e indicadores; lote de relatórios em ZIP | PDF pode ter mais de uma página para não cortar conteúdo; JSON/TXT permanecem para cópia e recuperação, pois formatos de apresentação não restauram a base |
| Importações | CSV/XLSX com mapeamento, prévia, erros, matrícula/e-mail e confirmação para estudantes/responsáveis, profissionais/vínculos e notas/faltas consolidadas; extração local de texto PDF/DOCX/XLSX/CSV/TXT/MD | Sem OCR e sem interpretação irrestrita por IA; texto revisado compõe aula, conselho ou mural; .doc/.xls exigem conversão |
| Me Paga Um Café | Campo para URL pessoal no site escolhido, botão opcional para adultos, sem bloqueio de funcionalidades | URL pessoal ainda não fornecida; não há destinatário de contribuição inventado |
| Ensino | Aulas, objetivos, conteúdos, materiais, lousa, uma atividade discursiva, resposta e devolutiva | Sem H5P, videoconferência ou laboratório virtual avançado |
| Rotinas do professor | Chamada em dois tempos; intercorrências; avaliações 1–3 e NOAs; alertas de nota abaixo de 5; acompanhamentos; solicitações de conversa; relatórios e assinatura por lote; busca | Grade trimestral e escala 0–10 como configuração do piloto; calendários semestrais/bimestrais e outras escalas ainda precisam de modelagem |
| Gestão escolar | Cadastros, responsáveis e contatos; transferências preservando histórico; profissionais/vínculos; disciplinas arquiváveis; mural; conselhos; recursos e reservas com conflito; atendimento das solicitações | Não equivale a todos os módulos maduros do sistema escolar anterior: prontuários/laudos, anexos confidenciais, referencial disciplinar parametrizado e assinatura manuscrita ainda não foram migrados |
| Secretaria de Educação | Cadastro de escolas e indicadores agregados da rede; perfil próprio sem acesso automático a ocorrências individuais | Sem Educacenso, transporte, alimentação, folha, vagas reguladas ou integração oficial SEEDUC |
| Mascote | Lobo original gerado para o projeto, incluído em assets e na ajuda | Nome a escolher: Lumi, Elo ou Mosi |

## Reaproveitamento do sistema escolar anterior
Foram reaproveitadas regras e componentes de leitura de arquivos, geração de PDF e rotinas escolares, adaptados para um cadastro unificado do Mosaico. A base real do sistema escolar anterior não é aberta, alterada ou copiada pelo instalador. O Mosaico não importa seu backup integral automaticamente. Uma migração precisa conferir identificadores, totais, datas, anexos e documentos assinados antes de substituir qualquer rotina em uso.

## Assinatura e comunicação
A assinatura desta versão é uma identificação eletrônica da conta, nome, função e data/hora. Ela não é uma imagem manuscrita nem uma assinatura com certificado ICP-Brasil. O PDF inclui cada assinatura já registrada, independentemente de outras assinaturas pendentes. A ata finalizada e o conteúdo de relatório emitido são preservados. Há registro de ações no aplicativo (últimas 5.000 ações); acesso administrativo direto ao arquivo SQLite não oferece inviolabilidade pericial.

A plataforma prepara a mensagem ao responsável e permite registrar o retorno. Não envia mensagens, não cria WhatsApp Business/API e não confirma ciência automaticamente pela internet. Essa confirmação requer um serviço acessível ao destinatário, política institucional e identidade do responsável.

## Instância: hoje e depois
Hoje, cada instalação tem banco SQLite e administrador próprios. Pode conter redes e escolas para demonstração/teste. As contas são verificadas no servidor local e vinculadas às escolas e, para professores, a pares turma–disciplina. Estudantes só veem a própria atividade; Secretaria de Educação recebe indicadores agregados.

Para municípios distintos em produção, recomenda-se inicialmente uma implantação separada por rede, com banco, administração e backups próprios. A migração para rede local ou web requer servidor, HTTPS, gestão de sessões, backup externo, auditoria, teste de carga, acessibilidade e validação institucional. O código atual só escuta em 127.0.0.1; não abra portas como atalho para implantar em produção. O limite existente de 50 turmas, 1.000 estudantes e 500 aulas na validação do piloto não representa capacidade municipal certificada.

## Apoio de IA
O módulo prepara instruções e abre o ChatGPT para envio manual. Nenhum cadastro, arquivo ou dado de estudante é enviado pelo Mosaico a um provedor de IA. A extração de documentos funciona localmente. Integração automática de API não está implementada e não foi configurada cobrança. O módulo não foi certificado como cumprimento integral de diretrizes MEC.

## Próximas entregas delimitadas
1. Teste do pacote 0.2.0 no notebook, com correção de falhas observadas.
2. Migração assistida do sistema escolar anterior por cópia e conferência, incluindo assinaturas e documentos históricos; não reconstruir registros reais.
3. Regras configuráveis por rede (períodos, critérios avaliativos, justificativas, referências institucionais).
4. Operação simultânea na rede local e depois web; modelo relacional, segregação e restauração verificada.
5. Integrações de aprendizagem, atividades infantis e laboratórios virtuais.

Fontes de inspiração: https://ieducar.org/primeiros-passos/ e https://ieducar.org/guia/usuarios/ano-letivo-escolar-matriculas/ (consulta em 28/11/2026). Não há integração nem associação institucional com i-Educar/Portabilis.
