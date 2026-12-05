# Como publicar o Mosaico

**Versão 0.6.1 · Instruções para GitHub Pages revistas em 5 de dezembro de 2026**

Para divulgar o Mosaico, publique o **site de apresentação no GitHub Pages**. Quem chegar pelo link poderá conhecer os recursos, consultar o código e visitar a campanha. Rodolfo e as duas professoras convidadas continuam obtendo o programa Windows no portal do piloto. Assim é possível divulgar o projeto hoje e manter o acesso às atividades escolares dentro de cada instalação.

| O que vai para cada lugar | Onde | Quem acessa |
| --- | --- | --- |
| Site de apresentação · conteúdo de `Mosaico_Site_Publico_0.6.1.zip` | GitHub Pages, em um repositório próprio para o site | Qualquer visitante |
| Código-fonte e documentação | Repositório público `lobato-source/plataforma-mosaico` | Qualquer pessoa interessada no desenvolvimento |
| Instalador Windows e guia de instalação do piloto | Portal com acesso por convite | Rodolfo e as duas convidadas |
| Listas, matrículas, anexos, banco e cópias de segurança | Instalação da escola e armazenamento institucional autorizado | Somente as pessoas autorizadas pela escola |

O arquivo **`Mosaico_Site_0.6.1.zip`** é a edição portátil do portal do piloto e contém o instalador. Use na divulgação o pacote cujo nome traz **`Site_Publico`**. [Código do Mosaico](https://github.com/lobato-source/plataforma-mosaico) · [Portal das convidadas](https://mosaico-educacao.lobato2025.chatgpt.site/#baixar)

## 1. No Windows, abra a pasta que vai para o site

1. No computador, abra a conversa em que recebeu o Mosaico e baixe **Mosaico_Site_Publico_0.6.1.zip**. O nome contém a palavra **Publico**. Esse é o pacote de divulgação. O outro arquivo de nome parecido, `Mosaico_Site_0.6.1.zip`, contém o instalador do piloto.
2. Pressione **Windows + E** para abrir o Explorador de Arquivos. Na coluna da esquerda, clique em **Downloads** e localize o ZIP. Se o navegador perguntou onde salvá-lo, abra a pasta que você escolheu.
3. Clique no ZIP **com o botão direito**. Clique em **Extrair tudo…**, mantenha a pasta sugerida e clique em **Extrair**. Se o Windows não abrir automaticamente o resultado, dê dois cliques na pasta criada.
4. Nessa pasta devem aparecer **seis itens**. A pasta `assets` contém mais quatro arquivos. Esta é a lista exata do pacote público 0.6.1.

   | Na pasta principal | Para que serve |
   | --- | --- |
   | `index.html` | Página inicial |
   | `privacidade.html` | Página aberta pelo link **Privacidade** |
   | `styles.css` | Cores, fontes e disposição dos elementos |
   | `site.js` | Interações do site, como o menu no celular |
   | `favicon.svg` | Ícone da aba do navegador |
   | `assets` | Pasta com `mosaico.png`, `alcateia-transparente.png`, `rodolfo-lobo-transparente.png` e `lupi.png` |

5. Dê dois cliques em **index.html**. O navegador deve mostrar a marca Mosaico, o título **Da aula ao conselho de classe.** e o botão **Conhecer os recursos**. Se o Windows mostra apenas “index”, a extensão pode estar oculta. A página que você abriu é uma cópia local. Deixe aberta a **janela do Explorador** com os seis itens para usá-la no envio.

## 2. No GitHub, crie o lugar onde o site ficará

1. Abra o formulário abaixo no navegador. Se o GitHub pedir acesso, entre na conta **lobato-source**. Se o navegador estiver conectado a outro perfil, clique na foto do canto superior direito para conferir a conta. [Abrir formulário com a conta e o nome do site preenchidos](https://github.com/new?owner=lobato-source&name=mosaico-site&visibility=public)
2. Na tela **Create a new repository** (*Criar um novo repositório*), confira os seguintes campos.

   | Campo na tela | O que colocar |
   | --- | --- |
   | **Owner** (*Proprietário*) | `lobato-source` |
   | **Repository name** (*Nome do repositório*) | `mosaico-site` |
   | **Description** (*Descrição*, opcional) | `Site de apresentação da Plataforma Mosaico.` |
   | **Visibility** (*Visibilidade*) | **Public** (*Público*) |
   | **Add README** ou **Add a README file** | Ative a opção. Ela cria o primeiro arquivo e habilita a área de envio. |

3. Deixe as demais opções como o GitHub as apresenta. No fim do formulário, clique no botão verde **Create repository** (*Criar repositório*).
4. A tela seguinte deve mostrar **lobato-source / mosaico-site** no alto, a aba **Code** (*Código*) e o arquivo **README.md** na lista. Acima da lista, à esquerda, aparece o nome da branch, normalmente **main**. A branch é a versão do repositório em que os arquivos serão gravados. Anote o nome se o seu for diferente.
5. Se o GitHub avisar que esse nome já está em uso na conta, abra o repositório abaixo. Se ele já for o site de apresentação, continue nele. Se for de outro projeto, escolha outro nome no formulário. Nesse caso, navegue pelas abas desse novo repositório nas etapas seguintes. [Abrir o repositório depois de criado](https://github.com/lobato-source/mosaico-site) · [Instruções oficiais de criação](https://docs.github.com/pt/repositories/creating-and-managing-repositories/creating-a-new-repository)

## 3. Envie os arquivos extraídos

1. No repositório **mosaico-site**, dentro da aba **Code**, clique em **Add file** (*Adicionar arquivo*), acima da lista de arquivos, e depois em **Upload files** (*Enviar arquivos*). A tela mostrará uma área grande onde você pode soltar arquivos. Se tiver criado o repositório vazio e vir **Quick setup**, clique em **uploading an existing file**. [Ver a imagem oficial do botão Add file](https://docs.github.com/assets/cb-54037/images/help/repository/upload-files-button.png)
2. Deixe a janela do navegador e a do Explorador de Arquivos visíveis lado a lado. No Explorador, entre na pasta em que você vê **index.html** e **assets**. Clique num espaço vazio dessa janela e pressione **Ctrl + A**. Os cinco arquivos e a pasta ficarão selecionados.
3. Mantenha o botão esquerdo do mouse pressionado sobre qualquer um dos itens selecionados, arraste o conjunto até a área de envio no navegador e solte. Aguarde o fim das barras de progresso.
4. **Confira a lista antes de salvar.** Devem aparecer **nove arquivos**. Procure **index.html** sozinho e **assets/mosaico.png** com a palavra `assets/` na frente. Se aparecer somente um `.zip` ou aparecer `Mosaico_Site_Publico_0.6.1/index.html`, volte à aba **Code**, reabra **Upload files** e repita a seleção **dentro** da pasta extraída.
5. Role a página até **Commit changes** (*Confirmar alterações*). No campo de descrição curta, digite `Publica o site de apresentação do Mosaico 0.6.1`. Mantenha **Commit directly to the main branch** (*Gravar diretamente na branch main*) e clique no botão verde **Commit changes**. Em algumas telas o primeiro clique abre uma janela de confirmação. Confira a opção e confirme nela. [Como enviar arquivos pelo navegador](https://docs.github.com/pt/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)
6. De volta à aba **Code**, você deve ver **index.html**, **privacidade.html**, **styles.css**, **site.js**, **favicon.svg**, **README.md** e a pasta **assets**. Abra **assets**, confira as quatro imagens e clique em **mosaico-site** no caminho acima da lista para voltar à página principal. O README criado pelo GitHub é um arquivo adicional esperado.

## 4. Ative a publicação no GitHub Pages

1. Ainda dentro de **lobato-source / mosaico-site**, clique na aba **Settings** (*Configurações*) na faixa horizontal que começa por **Code**. Em telas estreitas, abra o menu **…** dessa faixa. Use as configurações do **repositório**. [Ir direto para as configurações de Pages depois de criar o repositório](https://github.com/lobato-source/mosaico-site/settings/pages)
2. Na coluna da esquerda das configurações, procure a seção **Code and automation** ou **Code, planning, and automation** e clique em **Pages** (*Páginas*).
3. No painel da direita, localize **Build and deployment** (*Compilação e implantação*). No campo **Source** (*Origem*), abra a lista e escolha **Deploy from a branch** (*Publicar a partir de uma branch*).
4. Logo abaixo, em **Branch**, há dois seletores. No primeiro, que pode estar como **None**, escolha **main**. Se o repositório usa outro nome e você enviou os arquivos para essa branch, use o mesmo nome aqui. No segundo, escolha **/(root)**. A palavra *root* significa o primeiro nível, exatamente onde você colocou o **index.html**. [Ver seletor de branch](https://docs.github.com/assets/cb-47265/images/help/pages/publishing-source-drop-down.png) · [Ver seletor da pasta /(root)](https://docs.github.com/assets/cb-24510/images/help/pages/publishing-source-folder-drop-down.png)
5. Clique em **Save** (*Salvar*), à direita dos seletores. Deixe **Custom domain** em branco para usar o endereço gratuito fornecido pelo GitHub. [Configurar a origem do Pages](https://docs.github.com/pt/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
6. Clique em **Actions** (*Ações*) no topo do repositório. Procure a execução de publicação do Pages, que costuma se chamar **pages build and deployment**. Um círculo amarelo indica que está aguardando ou processando. Aguarde o visto verde de conclusão. Se ainda não houver execução, aguarde um pouco e atualize a página. O GitHub informa que a publicação pode levar até dez minutos. [Como o GitHub publica e exibe o site](https://docs.github.com/pt/pages/getting-started-with-github-pages/creating-a-github-pages-site)
7. Volte a **Settings → Pages**. No topo aparecerá a confirmação **Your site is live at…** e o botão **Visit site** (*Visitar site*). Clique nesse botão. **Copie o endereço da aba que abriu.** Com os nomes deste roteiro e o domínio padrão, o endereço esperado é `https://lobato-source.github.io/mosaico-site/`. O botão **Visit site** confirma o endereço que você deve colocar na divulgação.

## 5. Confira o que o público e as convidadas conseguem abrir

1. No Chrome ou Edge do Windows, pressione **Ctrl + Shift + N** para abrir uma janela anônima ou InPrivate. Cole o endereço copiado de **Visit site** e pressione Enter. O resultado esperado é a apresentação **Da aula ao conselho de classe.**, com a marca e as imagens, sem pedir uma conta do GitHub.
2. Clique em **Conhecer os recursos**. A página deve descer até **Como o Mosaico entra na rotina escolar**. No rodapé, clique em **Privacidade**. A página de privacidade deve abrir com as mesmas cores e oferecer um caminho de volta. Confira **Conhecer a campanha** e **Ver o projeto no GitHub**. Os destinos são a campanha e o repositório do código. [Campanha do Mosaico](https://apoia.se/plataformamosaico) · [Código do programa](https://github.com/lobato-source/plataforma-mosaico)
3. Ainda na janela anônima, clique em **Entrar no portal do piloto**. O site público 0.6.1 encaminha o visitante ao portal por convite. O resultado esperado para uma pessoa sem convite é uma solicitação de login ou de autorização. Confira também que o endereço direto de download do arquivo do piloto exige autorização antes de divulgá-lo às convidadas.
4. Na janela normal, entre no portal com uma conta convidada, clique em **Baixar Mosaico para Windows** e confira em **Downloads** se chegou `Mosaico_Local_0.6.1_Windows_x64.zip`. Abra o ZIP. Dentro dele, a pasta **Mosaico** deve conter **INSTALAR_MOSAICO.cmd**. Se um visitante sem convite conseguir baixar esse instalador diretamente do portal, ajuste a permissão do arquivo na hospedagem do piloto antes de divulgar. [Abrir o portal do piloto](https://mosaico-educacao.lobato2025.chatgpt.site/#baixar)
5. Para compartilhar no WhatsApp, no APOIA.se ou por e-mail, copie a URL **github.io** que passou no teste anônimo. A URL **github.com** abre a área dos arquivos. O programa escolar continua sendo executado nas instalações locais do piloto.

### Se a sua tela mostrar algo diferente

| O que você vê | Como continuar |
| --- | --- |
| Aparecem fichas de estudantes, planilhas, matrículas, backup, um instalador ou a pasta `downloads` na lista de envio | Volte à aba **Code** antes de confirmar e retome a etapa 1 com o ZIP que contém **Site_Publico** no nome. Somente os nove arquivos de divulgação entram no site público. |
| O seletor de arquivo só deixa escolher arquivos soltos ou você está no celular | Envie primeiro os cinco arquivos da pasta principal e confirme na branch do site. Em **Code → Add file → Create new file**, digite `assets/README.md` no nome, escreva `Imagens do site de apresentação do Mosaico.` no conteúdo e confirme. Volte à aba **Code**, entre na pasta **assets** criada, escolha **Add file → Upload files** e selecione as quatro imagens da pasta `assets` extraída. Confirme outra vez. Nesse método, haverá um README adicional dentro de `assets`. No Android, extraia o ZIP no gerenciador de arquivos antes de selecionar os itens no navegador. [Como criar uma pasta ao nomear um arquivo no GitHub](https://docs.github.com/pt/repositories/working-with-files/managing-files/creating-new-files) |
| **Settings** ou **Pages** não aparece | Confirme no cabeçalho que está em **lobato-source/mosaico-site** e no perfil com permissão para administrar o repositório. Use o atalho da etapa 4. Em uma conta GitHub Free, confira se o repositório do site está **Public**. |
| Não aparece **main** no seletor | Abra **Code**. Veja em qual branch estão **index.html** e **assets**. Confirme que o envio foi salvo e selecione essa mesma branch no Pages. |
| O site dá **404** ou mostra apenas o README | Aguarde o primeiro visto verde em **Actions**. Confira **Settings → Pages → branch do site → /(root)**, a grafia exata `index.html` e sua presença no mesmo nível que **README.md**. Se o HTML ficou dentro de outra pasta, reenvie os seis itens a partir de dentro da pasta extraída. Abra pelo botão **Visit site**. [Resolver um erro 404 no Pages](https://docs.github.com/pt/pages/getting-started-with-github-pages/troubleshooting-404-errors-for-github-pages-sites) |
| O site abre sem logotipo, sem Lupi ou sem formatação | Confira no repositório `assets/mosaico.png`, `assets/lupi.png` e `styles.css`. O nome e as letras maiúsculas e minúsculas devem coincidir com o ZIP. Envie o que faltar, confirme e aguarde a próxima publicação. |
| O GitHub oferece somente **Propose changes** | Selecione a nova branch e clique em **Propose changes**. Na página seguinte, confirme que o campo **base** aponta para a branch do site e clique em **Create pull request**. Na proposta aberta, se tiver permissão de integração, clique em **Merge pull request** e **Confirm merge**. Se for exigida revisão, peça a revisão indicada. A publicação usa os arquivos que chegarem à branch selecionada no Pages. |

## 6. Entregar a plataforma às duas convidadas

1. Mantenha o acesso ao portal do piloto limitado às contas de Rodolfo e das duas professoras. Ao atualizar o portal, preserve a restrição da página **e dos arquivos de download** e repita os dois testes de acesso da tabela.
2. Cada participante abre o portal convidado e baixa **`Mosaico_Local_0.6.1_Windows_x64.zip`** no computador Windows de 64 bits em que usará a plataforma. Quem já usa uma versão anterior abre a instalação atual e, em **Ajustes → Cópias e acesso**, baixa a cópia `.json` ou `.mosaico`. Em seguida, fecha o programa, copia a pasta `%LOCALAPPDATA%\Mosaico\dados` por inteiro para o local autorizado pela escola e usa a mesma conta do Windows para atualizar.
3. No Explorador, selecione o novo ZIP, use **Extrair tudo**, abra a pasta **Mosaico** e execute **`INSTALAR_MOSAICO.cmd`**. Depois, abra o atalho **Mosaico**. Em uma instalação nova, cadastre o primeiro acesso e guarde o código de recuperação. Em uma atualização, entre com a conta já existente e confira a versão e os registros conhecidos. O guia de uso que acompanha o instalador detalha o processo.
4. O navegador abre `http://127.0.0.1:4873`. Esse endereço aponta sempre para o próprio computador. Cada instalação executa seu servidor local e mantém seu banco SQLite. Duas professoras podem usar a mesma versão e ter conjuntos de registros distintos. Divulgar o site ou enviar o ZIP não sincroniza essas bases. [Código de inicialização do Mosaico](https://github.com/lobato-source/plataforma-mosaico/blob/main/app/server.mjs)

## 7. Atualizar o site ou voltar à edição anterior

1. Antes de atualizar, guarde a versão anterior de **Site_Publico** e anote o identificador do último commit que funcionou. Ele aparece na aba **Code**, ao lado da descrição da mudança mais recente.
2. Extraia o novo **Site_Publico** em uma pasta nova. No mesmo repositório e na mesma branch **main**, repita **Add file → Upload files** com o conteúdo da nova versão. Arquivos enviados com o mesmo caminho substituem seus antecessores. Se uma página antiga saiu do pacote, avalie seus links e remova-a do repositório quando a substituição estiver definida. Dê ao commit um nome com o número da versão.
3. A nova publicação usa o mesmo endereço. Aguarde **Actions** sinalizar conclusão e refaça os testes da seção 5.
4. Para desfazer uma atualização com **GitHub Desktop**, abra o aplicativo, use **File → Clone repository** e escolha `mosaico-site` (ou selecione a cópia já existente). Selecione **main**, clique em **Fetch origin** e, se aparecer, em **Pull origin**. Em **History**, identifique o commit da atualização, clique com o botão direito e escolha **Revert Changes in Commit**. Clique em **Push origin**. Esse procedimento cria um novo commit e preserva o histórico. Se houve vários commits da mesma atualização, reverta do mais novo para o mais antigo e confira a lista de mudanças. Refaça os testes após a publicação. [Clonar um repositório no GitHub Desktop](https://docs.github.com/pt/desktop/adding-and-cloning-repositories/cloning-a-repository-from-github-to-github-desktop) · [Reverter um commit](https://docs.github.com/pt/desktop/managing-commits/reverting-a-commit-in-github-desktop)
5. A reversão do **site** restaura apenas o que os visitantes veem. Se uma **instalação da plataforma** apresentar problema após atualizar, preserve o banco atual e as cópias anteriores antes de qualquer restauração. O guia de instalação descreve como recuperar os dados locais.

## 8. Quando abrir a distribuição do programa para todos

Se a decisão futura for permitir que qualquer pessoa instale o Mosaico no **próprio computador**, o GitHub Releases é uma opção independente da hospedagem do site. O procedimento abaixo vale para a primeira edição que for autorizada para distribuição pública.

1. Prepare um ZIP genérico da edição aprovada, teste a instalação e a atualização no Windows e gere seu SHA-256. No PowerShell, use `Get-FileHash -Algorithm SHA256 -Path .\NOME-DO-PACOTE.zip`, substituindo o nome pelo arquivo real. Abra o ZIP e confira se o conteúdo é o programa genérico daquela versão.
2. No repositório público **plataforma-mosaico**, abra **Releases → Draft a new release** (ou **Create a new release**). Escolha ou crie a tag correspondente à versão e confirme o commit que deu origem ao pacote.
3. Preencha título, notas de atualização, requisitos e SHA-256, anexe o ZIP e publique a release quando estiver pronto. Na página pública, abra o item em **Assets**, copie o link do arquivo e teste o download em janela anônima. Confira o hash do arquivo baixado com o mesmo comando.
4. Só então atualize o botão do site de apresentação para a nova distribuição pública. Abrir o download de um programa local permite que cada pessoa mantenha a própria instalação. Para que várias contas acessem os mesmos dados pela internet, siga a etapa seguinte. [Criar e publicar uma release](https://docs.github.com/pt/repositories/releasing-projects-on-github/managing-releases-in-a-repository)

## 9. Quando a escola precisar acessar a mesma base em vários dispositivos

Para uma escola que queira registros compartilhados, o destino recomendado é **um servidor ou uma máquina virtual administrada pela equipe de TI da instituição**, com armazenamento persistente e cópia de segurança sob gestão da escola. O site público pode continuar no Pages. O Mosaico 0.6.1 abre o serviço somente em `127.0.0.1` e usa banco e anexos locais. O GitHub Pages serve os arquivos públicos do site e não executa o servidor Node.js do Mosaico.

1. Defina o primeiro cenário com a direção e a TI. Liste quem entra, as escolas e turmas que cada função pode ver, o número esperado de acessos simultâneos e quem cuidará das cópias e da recuperação.
2. Prepare uma edição de servidor do Mosaico e um ambiente de teste separado, com turmas fictícias. A edição precisará atender aos endereços autorizados, autenticar sessões pela rede e preservar a separação de escolas, perfis e registros.
3. A TI configura um endereço institucional, HTTPS, armazenamento permanente para banco e anexos e cópias em destino separado. Teste leitura e gravação concorrentes, as permissões de cada perfil, a atualização, a reinicialização e uma restauração completa de exemplo. Abrir a porta do computador do professor não implementa essa edição de servidor.
4. Comece com um grupo de homologação. Quando a direção aprovar os resultados, agende a migração, preserve uma cópia recuperável da origem e confira contagens de turmas, estudantes, registros e anexos antes de liberar o uso. Até essa etapa, o endereço de divulgação aponta ao material de apresentação e ao piloto local.
5. Se a instituição preferir hospedagem gerenciada, dimensione e orce **aplicação e armazenamento persistente** juntos. Por exemplo, no Render o sistema de arquivos padrão do serviço é temporário e o disco persistente exige uma modalidade paga. Subir o ZIP em um host de páginas estáticas tampouco executa a aplicação. [Como funciona o Pages](https://docs.github.com/pt/pages/getting-started-with-github-pages/what-is-github-pages) · [Armazenamento persistente no Render](https://render.com/docs/disks)

A divulgação do site de apresentação pelo caminho indicado usa o plano gratuito do GitHub e o domínio que ele fornece. O portal por convite e a futura infraestrutura compartilhada têm finalidades e controles de acesso próprios.
