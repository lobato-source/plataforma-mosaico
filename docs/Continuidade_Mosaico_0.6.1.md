# Continuidade da Plataforma Mosaico 0.6.1

4 de dezembro de 2026 · piloto local para Windows de 64 bits · AlcateIA. Esta edição atualiza a 0.6.0. Use este documento para retomar o trabalho ou conferir uma instalação.

## Entregas desta edição

| Arquivo ou serviço | Finalidade |
| --- | --- |
| `Mosaico_Local_0.6.1_Windows_x64.zip` | Instalação nova ou atualização no computador Windows. [Download no piloto](https://mosaico-educacao.lobato2025.chatgpt.site/baixar-0.6.1.html) |
| `Mosaico_Site_0.6.1.zip` | Cópia portátil do portal convidado. Extraia e abra `Mosaico_Site/index.html`. Em `downloads` estão a plataforma, o guia e este MD. |
| `Mosaico_Site_Publico_0.6.1.zip` | Site de apresentação para divulgação. Extraia e publique os arquivos com `index.html` na raiz. Traz apresentação, privacidade, links do projeto, campanha e entrada do piloto. |
| `Guia_Publicacao_Mosaico_0.6.1.md` | Instruções de publicação no GitHub Pages, acesso ao piloto, testes como visitante, atualização de versões e implantação futura em servidor. [Ler o guia no GitHub](https://github.com/lobato-source/plataforma-mosaico/blob/main/docs/GUIA-PUBLICACAO.md) |
| `Guia_Mosaico_Local_0.6.1.html` | Guia de instalação, atualização, cópia e uso. [Ler no portal](https://mosaico-educacao.lobato2025.chatgpt.site/guia-local.html#trabalho-061) |
| `Continuidade_Mosaico_0.6.1.md` | Histórico desta edição. [Ler ou baixar no GitHub](https://github.com/lobato-source/plataforma-mosaico/blob/main/docs/Continuidade_Mosaico_0.6.1.md) |

O commit que identifica o código distribuído consta em `Mosaico/VERSAO.txt`, dentro do instalador. O registro de integridade lista o commit, o número de bytes e o SHA-256 dos três ZIPs. O manifesto do portal também identifica o instalador e permite verificá-lo durante o download. [Integridade dos três pacotes](https://github.com/lobato-source/plataforma-mosaico/blob/main/docs/INTEGRIDADE-0.6.1.json) · [Manifesto do instalador no piloto](https://mosaico-educacao.lobato2025.chatgpt.site/downloads/manifest-0.6.1.json)

## Atualizar preservando os registros

1. No Mosaico atual, entre como administrador e abra **Ajustes → Cópias e acesso**. Baixe a cópia dos registros. Se houver anexos, o arquivo portátil tem a extensão `.mosaico`.
2. Feche o Mosaico e sua janela de execução. Guarde também uma cópia da pasta `%LOCALAPPDATA%\Mosaico\dados`.
3. Na mesma conta do Windows, extraia todo o ZIP da 0.6.1 em uma pasta nova. Entre em **Mosaico** e execute **INSTALAR_MOSAICO.cmd**. Abra o atalho e entre com a conta anterior.
4. Confirme **0.6.1** na barra de ferramentas ou em **Sobre e suporte**. Abra uma turma, uma aula e, se houver, um anexo antigo. O programa e o diretório de dados são atualizados separadamente.

## O que foi corrigido

**Importar listas e editar.** O modelo CSV podia ser lido corretamente e ainda produzir um erro por aluno quando a coluna Turma indicava uma turma ainda não cadastrada. A nova tela aceita uma ou mais listas de uma escola e mapeia “Nome Aluno”, “Nome do aluno” e outros cabeçalhos comuns. Mantém matrículas como texto e lê CSV Windows-1252. Colunas opcionais vazias e colunas intermediárias em branco são aceitas.

Em **Turmas e estudantes → Importar lista de estudantes**, escolha os arquivos e confira o destino indicado por turma. Quando faltar o cadastro, informe nome e ano para criá-lo na mesma gravação. Escolha uma turma existente para usar outro destino. Use **Editar** ou **Adiar linha** na conferência. Uma linha já idêntica aparece como já cadastrada. Um vínculo ativo em outra turma exige conferir e registrar a transferência no cadastro existente. Após gravar, abra a turma e use **Editar estudante** para manter o histórico.

**Incorporar um cadastro de escola.** O botão **Incorporar cadastro de escola** permite abrir um pacote particular `.mosaico-turmas.json`. O administrador escolhe a rede e a escola ou solicita sua criação. Se houver matrículas com duas turmas possíveis, a tela mostra os nomes e as alternativas. É possível gravar os demais cadastros, escolher **Resolver matrículas adiadas** ou voltar depois com o mesmo arquivo. Os pacotes escolares são entregues em particular a quem está autorizado.

**Mapas mentais.** Tanto **Imprimir / PDF** como **Baixar SVG** identificam a turma, o componente e a aula do mapa. Quando o professor muda esses vínculos durante a edição, a saída usa a seleção exibida. Títulos longos quebram em linhas.

**Períodos letivos.** O botão **Carregar calendário** consulta escola e ano e abre o editor. A confirmação identifica se o calendário já foi salvo ou se há um novo ano para configurar. É possível editar os períodos, salvar e consultar novamente. A troca de escola e a conclusão tardia de uma consulta preservam o contexto da edição.

## Verificações que permitem reproduzir a revisão

- A suíte desta edição contém 71 testes automatizados de servidor, cadastros, restauração, interface e regressões. Em uma cópia do código com Node.js 24, execute `node --test` ou, no pacote Windows extraído, `.\runtime\node.exe --test`.
- Em navegador, selecionar juntos um CSV Windows-1252 e um Excel com “Matrícula” na primeira coluna e “Nome Aluno” na quarta deve criar a prévia de duas turmas. Uma matrícula Excel formatada com zeros iniciais deve conservá-los. Conferir uma linha editada, confirmar, abrir a turma e salvar uma segunda edição.
- Com um pacote fictício, gravar os vínculos inequívocos, reabrir as matrículas adiadas, escolher uma turma e conferir novamente. O segundo resumo deve contar os vínculos já presentes.
- Em um mapa vinculado, acionar os dois botões e inspecionar os três campos. No calendário, salvar um ano semestral, carregar outro e voltar ao primeiro. A confirmação deve indicar dois períodos.
- Antes de distribuir nova edição, testar o caminho de atualização desde o ZIP anterior, abrir dados e anexos preservados e conferir as somas dos downloads. A impressão em papel e o atalho nativo devem ser conferidos no computador Windows de destino.

## Retomada para a próxima atualização

Consultar este arquivo, o histórico disponível e o último commit publicado. Reproduzir a ocorrência relatada antes de editar e usar dados fictícios nos testes públicos. Entregar o instalador, a cópia de site aplicável, o guia e um novo MD com link de download. Manter a distribuição do piloto restrita aos convidados e verificar as permissões a cada publicação. A hospedagem pública do site de apresentação é uma etapa independente do acesso à base escolar compartilhada.

[Histórico da 0.6.0](https://github.com/lobato-source/plataforma-mosaico/blob/main/docs/Continuidade_Mosaico_0.6.0.md) · [Notas da 0.6.1](https://github.com/lobato-source/plataforma-mosaico/blob/main/docs/ALTERACOES-0.6.1.md)
