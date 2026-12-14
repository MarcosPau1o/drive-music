# Drive Music
PWA pessoal, sem backend. Pasta privada, acesso OAuth somente leitura.

## Configuração
1. Abra https://console.cloud.google.com/ e crie um projeto. Habilite Google Drive API.
2. Em Google Auth Platform configure Branding, Audience (External para conta pessoal), Data Access (drive.readonly) e adicione sua conta como usuário de teste se estiver em Testing. O escopo é restrito; publicação para terceiros pode exigir verificação. Em Testing a autorização pode expirar após sete dias.
3. Em Clients crie um cliente OAuth do tipo Web application. Em Authorized JavaScript origins adicione http://localhost:8000 para testes e a origem HTTPS de produção (ex.: https://usuario.github.io, sem caminho). Não é necessário client secret nem redirect URI para o fluxo popup de token usado aqui.
4. Copie o client ID para config.js. Não inclua segredo de cliente.
5. Na pasta do projeto execute `python -m http.server 8000` e abra http://localhost:8000. Não abra index.html via file://.
6. Publique todos os arquivos em hospedagem estática HTTPS (GitHub Pages, por exemplo). Se usar GitHub Pages, configure a origem real no OAuth.
7. Entre com Google, autorize a leitura e cole o link ou ID da pasta privada. Somente MP3 diretamente na pasta são listados. A pasta e os favoritos são lembrados por conta neste navegador.
8. Android: Chrome, menu Instalar aplicativo/Adicionar à tela inicial. iPhone: Safari, Compartilhar, Adicionar à Tela de Início. Login na PWA instalada pode exigir nova seleção de conta.

## Limitações
O token fica apenas em memória, expira normalmente em cerca de uma hora e precisa ser solicitado novamente pelo botão de login. A sessão Google existente pode facilitar o login, mas não garante login automático. O escopo drive.readonly permite leitura de todo o Drive autorizado, não apenas da pasta informada. O áudio é baixado integralmente em memória antes de tocar, não é streaming por intervalos; arquivos grandes podem demorar. Não há cache offline de músicas. Reprodução automática e em segundo plano dependem do navegador e do sistema. O service worker guarda apenas a interface inicial, nunca áudio ou tokens. Não foi realizado teste real com credenciais Google. Para atualizar o cache da interface, incremente a versão em sw.js.

Documentação: https://developers.google.com/identity/oauth2/web/guides/use-token-model e https://developers.google.com/workspace/drive/api/guides/manage-downloads
