# Mosaico Local 0.2.1

Atualização de interface sobre a 0.2.0, em 28/11/2026.

- Asteriscos visíveis e informação para leitores de tela nos campos obrigatórios. A indicação acompanha a exigência de justificativa na chamada, as seleções por perfil de acesso, as colunas da importação e os campos exigidos apenas para publicar/assinar.
- Logo com fundo transparente no login, menu, Sobre e suporte, apresentação da mantenedora, guia e PDF. O PNG tem canal alfa; o JPEG recebido permanece como referência.
- Menu lateral com rolagem independente e contenção da rolagem ao chegar ao limite. Grupos abertos e posição são mantidos ao navegar. Ajuda, contribuição e versão ficam fora da região rolável.
- Em telas estreitas, botão para abrir/fechar o menu, sem excluir ferramentas.
- Texto “Mantido pela AlcateIA” clicável, com apresentação local da mantenedora, inclusive antes do login. Grafia preservada também na lousa e no guia.
- “Me Pague um Café” visível na parte fixa do menu dos profissionais. Página própria, explicação do apoio voluntário e configuração administrativa do link pessoal. Sem endereço configurado, mostra “Página de contribuição em preparação”; não inventa um destinatário nem inicia pagamentos. Não há solicitação a estudantes.
- Versão 0.2.1 no aplicativo, instalador, documentação e pacote. Guia atualizado.

## Preservação

Nenhuma alteração no esquema do banco (continua schema 2). O atualizador aceita 0.1.0, 0.2.0 e 0.2.1, guarda a base SQLite completa e a pasta anterior do programa. Credenciais e registros existentes continuam na pasta dados. O pacote não inclui banco de demonstração, credenciais ou dados reais.

## Verificação

Os cinco testes existentes passaram: domínio; HTTP/recuperação/persistência; instalador preservando base da 0.2.0; migração da 0.1.0; fluxo institucional com permissões, importação, frequência, notas, conselhos, assinatura e exportações. Conferência visual em base fictícia: logo, rodapé com café/ajuda, rolagem do menu sem deslocar a página, indicação obrigatória/condicional nas chamadas, aulas e perfis. O Windows não foi executado nesta sessão; a lógica do atualizador foi testada em desenvolvimento.

Os limites funcionais da 0.2.0 permanecem descritos em ESCOPO-0.2.0.md. Esta atualização não implanta um servidor público nem migra automaticamente o sistema escolar anterior.
