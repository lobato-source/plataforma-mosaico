# Como publicar o Mosaico

**Guia da versão 0.6.1 · 4 de dezembro de 2026**

Para divulgar o Mosaico, publique o **site de apresentação no GitHub Pages**. Quem chegar pelo link poderá conhecer os recursos, consultar o código e visitar a campanha. Rodolfo e as duas professoras convidadas continuam obtendo o programa Windows no portal do piloto. Assim é possível divulgar o projeto hoje e manter o acesso às atividades escolares dentro de cada instalação.

| O que vai para cada lugar | Onde | Quem acessa |
| --- | --- | --- |
| Site de apresentação · conteúdo de `Mosaico_Site_Publico_0.6.1.zip` | GitHub Pages, em um repositório próprio para o site | Qualquer visitante |
| Código-fonte e documentação | Repositório público `lobato-source/plataforma-mosaico` | Qualquer pessoa interessada no desenvolvimento |
| Instalador Windows e guia de instalação do piloto | Portal com acesso por convite | Rodolfo e as duas convidadas |
| Listas, matrículas, anexos, banco e cópias de segurança | Instalação da escola e armazenamento institucional autorizado | Somente as pessoas autorizadas pela escola |

O arquivo **`Mosaico_Site_0.6.1.zip`** é a edição portátil do portal do piloto e contém o instalador. Use na divulgação o pacote cujo nome traz **`Site_Publico`**. [Código do Mosaico](https://github.com/lobato-source/plataforma-mosaico) · [Portal das convidadas](https://mosaico-educacao.lobato2025.chatgpt.site/#baixar)

## 1. Preparar a pasta do site no Windows

1. Baixe **`Mosaico_Site_Publico_0.6.1.zip`**. No Explorador de Arquivos, clique nele com o botão direito e escolha **Extrair tudo**.
2. Abra a pasta extraída. No primeiro nível você deve ver `index.html`, `privacidade.html`, `styles.css`, `site.js`, `favicon.svg` e a pasta `assets`, que contém quatro imagens. Abra `index.html` e confira se a marca e a ilustração da aula aparecem.
3. Separe essa pasta do material da escola. Na próxima etapa você enviará **os cinco arquivos e a pasta `assets` juntos**. O GitHub Pages procura a página inicial na raiz selecionada para publicação. [Como o Pages encontra a página inicial](https://docs.github.com/pt/pages/getting-started-with-github-pages/creating-a-github-pages-site)

## 2. Criar o repositório público de apresentação

1. Entre no GitHub com a conta que administrará o site. No menu **+**, escolha **New repository**. Confira o campo **Owner**.
2. Em **Repository name**, use `mosaico-site`, selecione **Public** e marque a opção de criar um **README**. Clique em **Create repository**. Esse será o endereço dos arquivos públicos do site. O repositório `plataforma-mosaico` continua sendo o do código do programa. Se `mosaico-site` já existir na conta, confira sua finalidade antes de usá-lo. É possível escolher outro nome e ajustar o endereço mencionado abaixo.
3. Na aba **Code**, confira se o seletor de branch mostra **main**. Clique em **Add file → Upload files**. Arraste da pasta extraída os cinco arquivos e a pasta `assets`. Na lista de envio, procure exatamente `index.html` e `assets/mosaico.png`. Se aparecer um nome de pasta antes de `index.html`, retire a seleção e arraste o conteúdo de dentro dessa pasta.
4. Em **Commit changes**, escreva uma descrição, por exemplo **Publica apresentação do Mosaico 0.6.1**. Confirme o commit em **main**. Volte à aba **Code** e confira a lista de arquivos. Os textos dos botões podem aparecer em português segundo o idioma da conta. [Criar um repositório](https://docs.github.com/pt/repositories/creating-and-managing-repositories/creating-a-new-repository) · [Enviar arquivos pela interface do GitHub](https://docs.github.com/pt/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)

## 3. Ativar a hospedagem e o HTTPS

1. Dentro de `mosaico-site`, abra **Settings → Pages**. Em telas estreitas, **Settings** às vezes fica no menu **…** das abas do repositório. Use uma conta com permissão de administração.
2. Em **Build and deployment**, selecione **Deploy from a branch** no campo **Source**.
3. Em **Branch**, escolha **main** e **/(root)**. Clique em **Save**. Essa configuração funciona com o conjunto de arquivos estáticos do pacote e está disponível para repositórios públicos no GitHub Free.
4. Aguarde a publicação. Ela pode levar até dez minutos após o envio. Em **Settings → Pages**, clique em **Visit site** quando o link aparecer. Se houver falha, entre na aba **Actions** e abra a execução de **pages build and deployment** para ver qual etapa precisa de correção.
5. Copie o endereço oferecido pelo GitHub. Se a conta escolhida for `lobato-source` e o repositório se chamar `mosaico-site`, o endereço esperado será `https://lobato-source.github.io/mosaico-site/`. Esse endereço é uma previsão até a publicação ser concluída.
6. Os domínios `github.io` usam HTTPS automaticamente. Em **Settings → Pages**, verifique **Enforce HTTPS** quando essa opção for exibida. O endereço gratuito oferecido pelo Pages já permite divulgar o projeto. [Sobre o GitHub Pages](https://docs.github.com/pt/pages/getting-started-with-github-pages/what-is-github-pages) · [Escolher a origem da publicação](https://docs.github.com/pt/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [HTTPS no Pages](https://docs.github.com/pt/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)

## 4. Testar o que um visitante verá

| Teste | Como fazer | Resultado esperado |
| --- | --- | --- |
| Página pública | Abra uma janela anônima ou privada e cole o endereço `https://…github.io/mosaico-site/` | A marca, a ilustração e as três áreas de recursos aparecem. O visitante consegue ler o site sem conta. |
| Links internos e celular | Entre em **Recursos** e **Como funciona o piloto**. Em um celular ou janela estreita, abra **Menu**, escolha uma seção e volte ao início. Abra **Privacidade** no rodapé e o retorno à apresentação. | Os links levam ao trecho ou à página indicados. As imagens carregam também na tela estreita. |
| Campanha e código | Clique em **Conhecer a campanha** e **Ver o projeto no GitHub** | O primeiro leva à campanha `plataformamosaico` no APOIA.se. O segundo abre `lobato-source/plataforma-mosaico`. |
| Restrição do piloto | Ainda em janela anônima, clique em **Entrar no portal do piloto**. Se o portal mostrar uma página pública de entrada, tente também o link direto do arquivo que seria entregue às convidadas. | Um visitante sem convite não consegue obter o pacote do piloto. Se o arquivo baixar, suspenda a divulgação do link e ajuste a permissão na própria hospedagem do portal. Ocultar um botão não controla o acesso ao arquivo. |
| Download autorizado | Abra uma janela normal com a conta convidada, entre no portal, use **Baixar** e confira o arquivo na pasta **Downloads**. | O ZIP abre pelo Explorador e contém a pasta `Mosaico`, com `INSTALAR_MOSAICO.cmd`. Confira a versão oferecida antes de distribuir o link. |

Se a página der **404**, confira a conta, o nome do repositório, o resultado da publicação e a presença de `index.html` no primeiro nível de **main**. Se aparecer texto sem a identidade visual, confira `styles.css` e os nomes dentro de `assets`, inclusive maiúsculas e minúsculas. Os links do pacote usam caminhos relativos, que funcionam quando o site é publicado em `/mosaico-site/`. Depois dos testes, divulgue o **endereço do Pages** e use o link da própria campanha nos materiais do APOIA.se. [Resolver erros 404 no Pages](https://docs.github.com/pt/pages/getting-started-with-github-pages/troubleshooting-404-errors-for-github-pages-sites)

## 5. Entregar a plataforma às duas convidadas

1. Mantenha o acesso ao portal do piloto limitado às contas de Rodolfo e das duas professoras. Ao atualizar o portal, preserve a restrição da página **e dos arquivos de download** e repita os dois testes de acesso da tabela.
2. Cada participante abre o portal convidado e baixa **`Mosaico_Local_0.6.1_Windows_x64.zip`** no computador Windows de 64 bits em que usará a plataforma. Quem já usa uma versão anterior abre a instalação atual e, em **Ajustes → Cópias e acesso**, baixa a cópia `.json` ou `.mosaico`. Em seguida, fecha o programa, copia a pasta `%LOCALAPPDATA%\Mosaico\dados` por inteiro para o local autorizado pela escola e usa a mesma conta do Windows para atualizar.
3. No Explorador, selecione o novo ZIP, use **Extrair tudo**, abra a pasta **Mosaico** e execute **`INSTALAR_MOSAICO.cmd`**. Depois, abra o atalho **Mosaico**. Em uma instalação nova, cadastre o primeiro acesso e guarde o código de recuperação. Em uma atualização, entre com a conta já existente e confira a versão e os registros conhecidos. O guia de uso que acompanha o instalador detalha o processo.
4. O navegador abre `http://127.0.0.1:4873`. Esse endereço aponta sempre para o próprio computador. Cada instalação executa seu servidor local e mantém seu banco SQLite. Duas professoras podem usar a mesma versão e ter conjuntos de registros distintos. Divulgar o site ou enviar o ZIP não sincroniza essas bases. [Código de inicialização do Mosaico](https://github.com/lobato-source/plataforma-mosaico/blob/main/app/server.mjs)

## 6. Atualizar o site ou voltar à edição anterior

1. Antes de atualizar, guarde a versão anterior de **Site_Publico** e anote o identificador do último commit que funcionou. Ele aparece na aba **Code**, ao lado da descrição da mudança mais recente.
2. Extraia o novo **Site_Publico** em uma pasta nova. No mesmo repositório e na mesma branch **main**, repita **Add file → Upload files** com o conteúdo da nova versão. Arquivos enviados com o mesmo caminho substituem seus antecessores. Se uma página antiga saiu do pacote, avalie seus links e remova-a do repositório quando a substituição estiver definida. Dê ao commit um nome com o número da versão.
3. A nova publicação usa o mesmo endereço. Aguarde **Actions** sinalizar conclusão e refaça os testes da seção 4.
4. Para desfazer uma atualização com **GitHub Desktop**, abra o aplicativo, use **File → Clone repository** e escolha `mosaico-site` (ou selecione a cópia já existente). Selecione **main**, clique em **Fetch origin** e, se aparecer, em **Pull origin**. Em **History**, identifique o commit da atualização, clique com o botão direito e escolha **Revert Changes in Commit**. Clique em **Push origin**. Esse procedimento cria um novo commit e preserva o histórico. Se houve vários commits da mesma atualização, reverta do mais novo para o mais antigo e confira a lista de mudanças. Refaça os testes após a publicação. [Clonar um repositório no GitHub Desktop](https://docs.github.com/pt/desktop/adding-and-cloning-repositories/cloning-a-repository-from-github-to-github-desktop) · [Reverter um commit](https://docs.github.com/pt/desktop/managing-commits/reverting-a-commit-in-github-desktop)
5. A reversão do **site** restaura apenas o que os visitantes veem. Se uma **instalação da plataforma** apresentar problema após atualizar, preserve o banco atual e as cópias anteriores antes de qualquer restauração. O guia de instalação descreve como recuperar os dados locais.

## 7. Quando abrir a distribuição do programa para todos

Se a decisão futura for permitir que qualquer pessoa instale o Mosaico no **próprio computador**, o GitHub Releases é uma opção independente da hospedagem do site. O procedimento abaixo vale para a primeira edição que for autorizada para distribuição pública.

1. Prepare um ZIP genérico da edição aprovada, teste a instalação e a atualização no Windows e gere seu SHA-256. No PowerShell, use `Get-FileHash -Algorithm SHA256 -Path .\NOME-DO-PACOTE.zip`, substituindo o nome pelo arquivo real. Abra o ZIP e confira se o conteúdo é o programa genérico daquela versão.
2. No repositório público **plataforma-mosaico**, abra **Releases → Draft a new release** (ou **Create a new release**). Escolha ou crie a tag correspondente à versão e confirme o commit que deu origem ao pacote.
3. Preencha título, notas de atualização, requisitos e SHA-256, anexe o ZIP e publique a release quando estiver pronto. Na página pública, abra o item em **Assets**, copie o link do arquivo e teste o download em janela anônima. Confira o hash do arquivo baixado com o mesmo comando.
4. Só então atualize o botão do site de apresentação para a nova distribuição pública. Abrir o download de um programa local permite que cada pessoa mantenha a própria instalação. Para que várias contas acessem os mesmos dados pela internet, siga a etapa seguinte. [Criar e publicar uma release](https://docs.github.com/pt/repositories/releasing-projects-on-github/managing-releases-in-a-repository)

## 8. Quando a escola precisar acessar a mesma base em vários dispositivos

Para uma escola que queira registros compartilhados, o destino recomendado é **um servidor ou uma máquina virtual administrada pela equipe de TI da instituição**, com armazenamento persistente e cópia de segurança sob gestão da escola. O site público pode continuar no Pages. O Mosaico 0.6.1 abre o serviço somente em `127.0.0.1` e usa banco e anexos locais. O GitHub Pages serve os arquivos públicos do site e não executa o servidor Node.js do Mosaico.

1. Defina o primeiro cenário com a direção e a TI. Liste quem entra, as escolas e turmas que cada função pode ver, o número esperado de acessos simultâneos e quem cuidará das cópias e da recuperação.
2. Prepare uma edição de servidor do Mosaico e um ambiente de teste separado, com turmas fictícias. A edição precisará atender aos endereços autorizados, autenticar sessões pela rede e preservar a separação de escolas, perfis e registros.
3. A TI configura um endereço institucional, HTTPS, armazenamento permanente para banco e anexos e cópias em destino separado. Teste leitura e gravação concorrentes, as permissões de cada perfil, a atualização, a reinicialização e uma restauração completa de exemplo. Abrir a porta do computador do professor não implementa essa edição de servidor.
4. Comece com um grupo de homologação. Quando a direção aprovar os resultados, agende a migração, preserve uma cópia recuperável da origem e confira contagens de turmas, estudantes, registros e anexos antes de liberar o uso. Até essa etapa, o endereço de divulgação aponta ao material de apresentação e ao piloto local.
5. Se a instituição preferir hospedagem gerenciada, dimensione e orce **aplicação e armazenamento persistente** juntos. Por exemplo, no Render o sistema de arquivos padrão do serviço é temporário e o disco persistente exige uma modalidade paga. Subir o ZIP em um host de páginas estáticas tampouco executa a aplicação. [Como funciona o Pages](https://docs.github.com/pt/pages/getting-started-with-github-pages/what-is-github-pages) · [Armazenamento persistente no Render](https://render.com/docs/disks)

A divulgação do site de apresentação pelo caminho indicado usa o plano gratuito do GitHub e o domínio que ele fornece. O portal por convite e a futura infraestrutura compartilhada têm finalidades e controles de acesso próprios.
