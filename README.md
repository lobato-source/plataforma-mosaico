# Mosaico

Plataforma educacional de código aberto, mantida pela **AlcateIA**.
Idealização, desenvolvimento e suporte: **Rodolfo Lobato**.

**Versão 0.6.1 — piloto local para Windows x64.** O programa reúne preparação de aulas e lousa digital com ferramentas locais de gestão e acompanhamento. O projeto prevê ampliar o ambiente virtual de aprendizagem (AVA), o controle de laboratório e as atividades infantis. O código próprio usa **AGPL-3.0-or-later** (arquivo LICENSE). Os componentes de terceiros mantêm suas licenças. Contribuições financeiras são voluntárias.

- Projeto: https://github.com/lobato-source/plataforma-mosaico
- Apoio: https://apoia.se/plataformamosaico
- Contato: contato.rodolfolobato@gmail.com

## Instalar no Windows

O GitHub oferece o código-fonte em **Code → Download ZIP**. O pacote de instalação para Windows é distribuído separadamente e inclui o executável do Node.js.

1. Extraia o arquivo `Mosaico_Local_0.6.1_Windows_x64.zip` inteiro e abra a pasta Mosaico.
2. Execute INSTALAR_MOSAICO.cmd. O runtime Node.js já acompanha o pacote; não precisa instalar npm.
3. Abra o atalho Mosaico. Na primeira instalação, escolha seu nome de acesso e sua senha; comece sem registros ou com exemplos fictícios.
4. Baixe e guarde seu código de recuperação.

A conta principal administra esta instalação e também permite trabalhar como docente. Outras pessoas recebem contas em **Ajustes > Acessos e permissões**, com perfis e vínculos próprios. Cada instalação tem sua própria base: baixar o programa em dois computadores não sincroniza os dados.

## Atualizar sem perder registros

O instalador atualiza 0.1.0, 0.2.0, 0.2.1, 0.3.0, 0.3.1, 0.4.0, 0.5.0, 0.5.1 e 0.6.0 ou reinstala 0.6.1. Com anexos de aulas, educação infantil ou gestão, a cópia portátil tem extensão .mosaico e inclui os arquivos originais. Sem anexos, a cópia é JSON. Faça as cópias indicadas em public/guia.html, encerre a janela de execução e execute o novo instalador na mesma conta Windows. Ele guarda uma cópia do banco e do programa anterior. Programa: `%LOCALAPPDATA%\Mosaico\programa`. Dados: `%LOCALAPPDATA%\Mosaico\dados`.

Entre com seu acesso anterior. Nas instalações até 0.3.0, a conta principal continua sendo **admin**, com a mesma senha e código de recuperação. Não exclua a base nem restaure JSON se seus registros já estiverem presentes após atualizar.

## Desenvolver e testar

Com Node.js 24.14 ou superior, a fonte funciona sem instalar dependências adicionais:

```sh
npm test
npm start
```

Abra o endereço local informado pelo programa (normalmente http://127.0.0.1:4873). Para uma base de desenvolvimento isolada, defina `MOSAICO_DATA_DIR` antes de iniciar. Nunca teste migrações na única cópia de uma base escolar.

## O que existe nesta versão

- Escolas, redes, turmas, estudantes, profissionais, permissões e períodos letivos configuráveis.
- Importação de estudantes pelo cadastro de turmas, inclusive listas simples de nomes em TXT e planilhas CSV, XLSX e ODS.
- Aulas com materiais originais para download, revisão opcional de texto, lousa digital, atividades discursivas e devolutivas locais.
- Chamadas por tempo, intercorrências, segunda chamada e conselhos. Regras de avaliação, recuperação e frequência por rede, escola e ano, com referência opcional para a SEEDUC/RJ.
- Dependências por componente, PIE para impressão, entrega ao conselho e acompanhamento no ano seguinte.
- Registro descritivo da educação infantil com revisões, identificação das crianças, pendências, anexos e sete relatórios.
- Direção geral e adjunta, coordenações e secretaria escolar com áreas por função. Mapas mentais vinculados à aula, resumo extrativo offline, conceitos e painel de ações contextuais.
- Fechamento anual com cópia dos registros e anexos, consulta do espaço em disco e histórico entre anos.
- Relatórios individuais e por turma, assinatura registrada no sistema e exportações PDF, Excel, Word e CSV conforme a ferramenta.
- Importação assistida, busca, mural, recursos/laboratórios, cópias e recuperação de acesso.
- Apoio com ChatGPT por instruções revisadas pelo usuário, sem envio automático nem integração de API.

## Estágio e limites

Este é um **piloto local**, não uma implantação municipal pronta. Acesso compartilhado em rede/web, sincronização, integrações oficiais Drive/SEEDUC, confirmação de ciência online, assinatura certificada, migração integral do sistema escolar anterior e AVA avançado precisam de etapas próprias. O executável Windows não foi executado no ambiente de desenvolvimento desta entrega. O teste automatizado do instalador verifica preservação de arquivos e banco, mas não substitui a instalação de validação no Windows.

O Mosaico nasceu da experiência de Rodolfo Lobato com a docência na rede pública estadual. A AlcateIA mantém o projeto.

## Contribuir

Use dados fictícios para reproduzir problemas. Ao abrir uma ocorrência, informe a versão, os passos para reproduzir o problema e o resultado observado. Consulte as [orientações para contribuir](CONTRIBUTING.md) e as [alterações da versão 0.6.1](docs/ALTERACOES-0.6.1.md).

PDF-Lib, Liberation Sans, JSZip, PDF.js e Node.js conservam as licenças incluídas junto de seus arquivos. A licença do código não torna públicos os registros escolares nem concede direitos sobre marcas.

## Atualização 0.6.1

A importação de estudantes reconhece listas CSV e Excel, permite conferir a turma, criar a que falta e editar os registros. Um pacote de escola pode ser incorporado à instalação com revisão de matrículas. Os mapas exportados e impressos incluem turma, componente e aula. O calendário identifica a escola, o ano e os períodos carregados.

[Guia de publicação e hospedagem](docs/GUIA-PUBLICACAO.md) · [Notas da versão](docs/ALTERACOES-0.6.1.md)

## Atualização 0.6.0

A mesma conta pode alternar entre docência, direção e coordenação nas escolas em que atua. O Ensino Fundamental ganha cadastro por ano escolar, e o estudante tem acesso às próprias atividades, resultados, avisos e oportunidades. O plano de estudos pode ser preenchido por série e disciplina, com revisão do professor. Consulte [as alterações e os caminhos de uso](docs/ALTERACOES-0.6.0.md) e [o guia local](public/guia.html#trabalho-060).
