# Mosaico Local 0.3.0 — alterações e limites

29/11/2026 · Mantido pela AlcateIA · Mascote Lupi.

## Navegação e orientação

- Barra de ícones inspirada na organização do VS Code, com áreas por perfil e painel de ferramentas recolhível. Ícones acompanhados por nomes curtos, descrições e atributos acessíveis.
- Rolagem independente; suporte e café permanecem em posição fixa. Trocar a área de ferramentas não navega para outra página nem apaga o formulário em edição.
- Todos os módulos anteriores continuam disponíveis conforme as permissões. Acesso de estudante tem a área Aprender.
- Guia reescrito com passo a passo de backup no Mosaico 0.2.1 e no 0.3.0, localização do download por Ctrl+J, cópia completa da pasta dados, atualização e criação de contas.

## Períodos letivos

- Configuração por escola e ano: trimestral, bimestral, semestral, anual ou personalizada com 1 a 12 períodos.
- Nomes próprios e datas opcionais de início/fim, sem sobreposição e dentro do mesmo ano civil.
- A exportação de notas mantém uma coluna numérica do período para reimportação e outra com seu nome para leitura.
- O período configurado é usado em aulas, notas, NOA final, conselhos, solicitações, relatórios, importação e exportação de documentos. O nome do período é preservado no conteúdo emitido do relatório.
- A terceira intercorrência válida gera uma solicitação por estudante, ano e período configurado, reunindo disciplinas. A regra de unicidade anterior permanece.
- Anos com registros ficam protegidos contra troca de formato, quantidade ou nomes. Datas podem ser completadas se mantiverem as aulas existentes no período original.
- Registros de versões anteriores continuam trimestrais. Não há conversão silenciosa de trimestres históricos para bimestres.
- Mantidas três avaliações que somam dez pontos, suas NOAs e a NOA final do período. Não implementados conceitos, regras próprias de progressão, feriados, mínimo de dias ou ano acadêmico atravessando dois anos civis.

## Cadastros e acessos

- Criar acesso / Editar acesso junto ao profissional e ao estudante ativo, para o administrador.
- Cadastro profissional vinculado à conta, com nome, escola e vínculos aproveitados ao criar. Contas existentes podem ser associadas na edição, sem duplicação.
- Campos conforme o perfil: escolas e disciplinas para docentes, pessoa específica para estudante, rede para Secretaria de Educação. A senha é obrigatória para criar, opcional para manter uma conta existente.
- Impedida uma segunda conta ligada ao mesmo profissional ou ao mesmo estudante. Campos de credenciais nunca são pré-preenchidos com senha existente.
- Cadastro e conta continuam objetos distintos. Alterar os vínculos profissionais posteriormente exige revisar as permissões da conta; não há sincronização implícita de autorizações.

## Dados e instalação

Schema 3 acrescenta academicCalendars. Migração automática com cópia anterior JSON e SQLite; preserva IDs, aulas, respostas, notas, frequência, assinaturas, autenticação e usuários. O atualizador guarda também a pasta do programa anterior.

Atualiza 0.1.0, 0.2.0 e 0.2.1; permite reinstalar 0.3.0. Programa e dados continuam separados em %LOCALAPPDATA%\Mosaico. A atualização deve ser feita pela mesma conta do Windows, com o Mosaico encerrado. Não restaurar o JSON depois de atualizar se os registros já estiverem presentes.

O JSON exporta registros educacionais e perfil, sem senhas e contas. A cópia integral da pasta dados, feita com o programa fechado, preserva também autenticação. Não distribuir base real com o código. Não abrir uma base migrada com o programa antigo.

## Modelo de produto

Recomendação: uma plataforma e um código, com perfis, módulos e vínculos. Uma instância pode conter uma rede e suas escolas; implantações independentes por rede evitam misturar administração e bancos de municípios diferentes. Isso não é uma declaração de validação para produção municipal.

Esta versão permanece acessível somente em 127.0.0.1. As contas funcionam no computador em que foram criadas. Outra instalação tem outra base. Operação simultânea em rede interna ou web, sincronização, publicação e infraestrutura não foram adicionadas. Nenhum custo de serviço foi incorporado.

## Verificação

Sete testes automatizados aprovados, incluindo o percurso do 4º bimestre em todos os registros afetados, quinto período personalizado, assinaturas nos documentos, migração com preservação de credenciais e atualização com cópia do banco. Conferência visual com dados fictícios: navegação, preservação do rascunho ao abrir outro grupo, painel recolhido, calendário, quarta opção bimestral, backup, formulário de professora e estudante.

A lógica do instalador foi executada nos testes; o executável Windows não foi executado nesta sessão. Confirmar no notebook a versão e os registros após instalar. Os limites gerais não alterados continuam descritos no guia e no escopo 0.2.0; este documento prevalece para períodos e navegação.
