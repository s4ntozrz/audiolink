# AudioLink Web A | PC → Celular

**Versão A: apenas áudio de aba/tela suportado pelo navegador, sem auxiliar Windows, Python ou Node.js no celular.**

## Arquitetura

- `frontend/`: HTML5/CSS3/JavaScript estático publicado no GitHub Pages.
- `signaling-server/`: Node.js 20+ e WebSocket (`ws`), hospedado na nuvem, nunca no celular.
- WebRTC: áudio criptografado entre os dispositivos ou via TURN; o servidor de sinalização não recebe áudio.
- STUN padrão para tentativas diretas; TURN coturn opcional, recomendado para redes diferentes.

## Implantação inteiramente pelo celular

1. No navegador do celular, entre no GitHub e crie um repositório `audiolink-web`.
2. Envie os arquivos deste ZIP ao repositório, mantendo a estrutura. O site GitHub não faz upload de ZIP como repositório automaticamente: extraia e envie os arquivos (ou use editor web/github.dev).
3. Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions**. O workflow `.github/workflows/pages.yml` publica `frontend/` quando você enviar para `main`.
4. Crie um Web Service Node.js em uma hospedagem com suporte a WebSocket persistente, como Render ou Railway, conectando o repositório GitHub. Configure **Root directory** como `signaling-server`, **Build** como `npm install` e **Start** como `npm start`. A disponibilidade e o preço dos planos variam.
5. Configure variável `ALLOWED_ORIGINS=https://SEU_USUARIO.github.io` (sem `/audiolink-web/`) e deixe a hospedagem fornecer `PORT`.
6. A hospedagem deve fornecer URL HTTPS/WSS, por exemplo `wss://NOME-DO-SERVICO.exemplo` (substitua pelo endereço real, não copie literalmente).
7. Abra o site GitHub Pages no PC e no celular, informe o endereço WSS no campo **Servidor de sinalização** e toque **Salvar** em cada um.

## Uso

1. No computador Windows, abra o AudioLink em Chrome ou Edge desktop.
2. Selecione **Transmitir**, clique **Iniciar transmissão** e compartilhe uma aba com som, marcando **Compartilhar áudio**.
3. O sistema exibirá um código temporário de 8 caracteres.
4. No celular, abra a mesma página, escolha **Receber**, digite o código e clique **Conectar**.
5. No PC, clique **Autorizar**. Aguarde a conexão WebRTC.
6. No celular, toque **Reproduzir áudio** se necessário e ajuste o volume.
7. Encerre por qualquer um dos dispositivos.

## TURN para internet entre redes diferentes

Para NAT restritivo, implante `coturn` em uma VPS ou contrate TURN gerenciado. Configure coturn com `use-auth-secret`, `static-auth-secret`, `realm`, portas UDP/TCP e TLS. Configure no backend `TURN_SECRET` igual ao segredo do coturn e `TURN_URLS=turn:seu-dominio:3478,turns:seu-dominio:5349`. Não exponha o segredo no frontend. O backend emite credenciais temporárias. STUN não garante conexão entre todas as redes. O uso de TURN pode gerar custo de tráfego.

## Limitações e segurança

- A API `getDisplayMedia({video:true,audio:true})` pode retornar vídeo **sem** áudio, dependendo do navegador e da fonte. Recomendado Chrome/Edge desktop com compartilhamento de aba. Não transmite automaticamente todo o som do Windows.
- O código expira em até 10 minutos; a autorização é feita no transmissor; o servidor aplica limite básico de tentativas e valida mensagens.
- Não há autenticação de conta, QR code, reconexão automática avançada nem armazenamento de gravações. Sessões ficam em memória, portanto use uma única instância do backend.
- O indicador RTT ICE não é medida de atraso ponta a ponta do som.
- Safari/iPhone pode exigir toque em **Reproduzir áudio**.
- O código passou por verificação de sintaxe, mas **não foi validado em transmissão ponta a ponta** entre PC e celular. Antes de uso público, faça testes reais de navegador, TURN, origem permitida e segurança.

## Solução de problemas

- **Sem áudio**: compartilhe uma aba que está reproduzindo som e marque o áudio na janela do navegador.
- **Servidor indisponível**: confira URL WSS, TLS, `ALLOWED_ORIGINS`, logs e serviço ativo.
- **Código rejeitado**: gere outro; ele pode ter expirado ou estar ocupado.
- **Falha ICE**: configure TURN e portas de relay.
- **Conectado, mas silencioso**: toque Reproduzir, aumente volume e verifique se a aba está emitindo áudio.

## Teste local opcional (em um computador, não necessário para desenvolver pelo celular)

No diretório `signaling-server`, rode `npm install && npm start`; no diretório `frontend`, rode `python -m http.server 5500`. Acesse `http://localhost:5500` e configure `ws://localhost:8080`.

Referências: https://developer.mozilla.org/docs/Web/API/MediaDevices/getDisplayMedia ; https://developer.mozilla.org/docs/Web/API/RTCPeerConnection/RTCPeerConnection ; https://docs.github.com/pages ; https://github.com/coturn/coturn
