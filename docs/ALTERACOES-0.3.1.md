# Mosaico 0.3.1 — 29/11/2026

- Primeira conta com nome de acesso escolhido pelo usuário; campos pessoais sem preenchimento de Rodolfo/admin.
- Escolha inicial entre espaço vazio e exemplos fictícios; orientação para cadastrar a primeira turma.
- Login explica como receber outra conta em uma instalação já configurada.
- Código de recuperação baixado inclui o nome de acesso; recuperação preserva esse nome.
- Contas antigas permanecem admin. Atualização não recria usuários nem troca bases.
- Restauração aceita uma base ainda sem turmas e mantém a credencial local.
- Nomes de acesso não podem colidir com o acesso principal personalizado.
- Apoia.se como campanha oficial. Links personalizados de instalações existentes preservados.
- Repositório GitHub referenciado, FUNDING.yml preparado e licença AGPL mantida conforme decisão do mantenedor.
- Guia atualizado com primeiro acesso e atualização sem perda.

Nove testes automatizados passaram: cadastro inicial, recuperação, persistência, compatibilidade admin, permissões, notas, relatórios, exportações, períodos e instalador. Teste real do executável Windows pendente.
