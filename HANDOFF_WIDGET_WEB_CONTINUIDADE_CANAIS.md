# Handoff — Widget web, instalação pelo lojista e continuidade entre canais

**Projeto:** agente independente; primeiro piloto na loja do Griô. Decisões comuns no [handoff principal](HANDOFF.md); aceitação da conversa no [handoff de experiência](HANDOFF_EXPERIENCIA_CLIENTE.md).  
**Data:** 10 de dezembro de 2026  
**Origem:** adaptado de `/Users/romulo/Downloads/handoff_widget_web_continuidade_entre_canais.md`, com ajustes para o contrato comercial e a experiência já definidos neste projeto.  
**Estado:** proposta e especificação de aceitação; widget, painel de instalação e adaptadores ainda não foram implementados. Etapas no [roadmap](ROADMAP.md). Capacidades de canais dependem de validação na configuração e antes do lançamento.

## 1. Objetivo e princípio

O lojista deve conseguir instalar, testar e acompanhar o atendimento no próprio site com um processo guiado. O comprador deve conseguir começar no site e, quando desejar, continuar em um canal habilitado pela loja sem repetir a história. O contexto fica isolado e governado por loja; o núcleo independente preserva a conversa e registra cada transição. A instalação do widget pode ser simples, mas recursos comerciais como catálogo, carrinho e resultado do pedido dependem das capacidades reais do conector da loja.

**Promessa verificável:** quando o produto mostrar “vamos continuar no WhatsApp”, deve registrar qual identidade foi vinculada e distinguir pedido de envio, aceitação pelo provedor, entrega quando o provedor informar esse estado e resposta do cliente. Não chamar envio aceito de entrega ou leitura. O chat web continua disponível até a retomada confirmada no outro canal ou escolha explícita do cliente de encerrar no site. Uma solicitação de troca de canal nunca pode virar silêncio.

O piloto começa com widget web e conector Griô; a transição para WhatsApp é a próxima hipótese a validar com conta real, custos e operação humana. Telegram, Instagram e Discord entram conforme demanda e viabilidade. A independência de plataforma e a recuperação da conversa são decisões do [handoff principal](HANDOFF.md); aqui ficam os requisitos específicos de instalação, apresentação e transição.

## 2. Duas jornadas que precisam funcionar

Estas jornadas correspondem aos [dois clientes definidos no handoff principal](HANDOFF.md#dois-clientes-do-produto). O lojista precisa ativar e governar o atendimento; o comprador precisa receber ajuda e poder escolher onde continuar. Uma instalação tecnicamente concluída não prova que o comprador foi bem atendido, e uma conversa boa em demonstração não prova que o lojista consegue operar o produto sozinho.

### Lojista: da conta ao primeiro atendimento

1. Criar loja, informar domínio e selecionar aparência, idioma, saudação, horários de suporte e políticas de memória.
2. Receber um código de incorporação com **identificador público** da loja; copiar e colar ou usar uma integração nativa validada.
3. Ver uma prévia no próprio site e uma lista de verificações automáticas: script carregado, domínio autorizado, widget visível, conexão com backend, mensagem recebida, resposta entregue, versão instalada.
4. Habilitar canais opcionais em um assistente específico: autorização da conta, webhooks, número/identidade de envio, permissões, modelos de mensagem quando exigidos, custos e teste de ida e volta.
5. Publicar somente depois de testar um atendimento completo. Poder desativar um canal, reverter uma configuração e ver o motivo de qualquer falha sem abrir chamado.

O painel deve mostrar **instalação pendente**, **pronto para testar**, **ativo** e **degradado**, com instrução concreta para resolver cada estado. Separar o diagnóstico de instalação do widget do diagnóstico do conector comercial: um chat pode carregar corretamente e ainda não ter catálogo ou carrinho configurados. O botão “testar no meu site” abre uma conversa marcada como teste e não contamina as métricas de vendas.

Depois de publicar, o lojista também precisa ver atendimentos que exigem ação humana, falhas por etapa, versões e custo por canal/modelo; ajustar políticas e mensagens dentro de permissões; e pausar ou reverter um recurso com trilha de auditoria. Dono, administrador e atendente podem ter acessos diferentes: consultar transcrições ou dados de pedido exige papel adequado. A [premissa de satisfação dos dois clientes](HANDOFF.md#premissa-do-mai-cliente-em-primeiro-lugar) exige avaliar se essas tarefas são compreensíveis e rápidas para o lojista, além de medir o atendimento do comprador.

Quando vendas ativas entrarem no produto, o painel deve permitir configurar temas elegíveis, limite de frequência e orçamento por campanha, além de mostrar público autorizado e motivos de supressão. O lojista não altera uma recusa individual. A interface do comprador deve oferecer consulta, mudança e encerramento de preferências promocionais sem precisar falar com um atendente; o canal de preferência deve ser confirmado antes do primeiro envio. Os detalhes da política comercial estão no [handoff de features](HANDOFF_FEATURES_VENDAS_RELACIONAMENTO_POS_VENDA.md).

O painel também pode ter uma **fila de propostas de incentivo da IA**: cada cartão mostra sinais observados, benefício sugerido, custo máximo, margem com fonte ou “não estimável”, limitações da previsão e situação de contato do comprador. Aprovar, ajustar e rejeitar são ações do lojista com permissão e auditoria; a interface mostra separadamente emissão pela loja, envio ao comprador e resgate. A configuração permite pausar propostas e estabelecer limites de aprovação por papel, campanha e período.

### Comprador: do site ao canal escolhido

1. Inicia conversa anônima no widget. Um identificador de sessão protegido pode permitir retomada no mesmo navegador, conforme retenção configurada; reconhecimento entre dispositivos exige prova de identidade adicional.
2. Pede “podemos continuar pelo WhatsApp?”. O agente consulta as opções habilitadas para aquela loja e explica o próximo passo em linguagem simples.
3. Solicita apenas o dado necessário para essa transição; no WhatsApp, informa qual loja enviará a mensagem e pede autorização para **continuar este atendimento** naquele número. Para outros canais, pode oferecer um link de abertura que o próprio cliente aciona.
4. Vincula o canal à conversa depois de prova suficiente (por exemplo, token de uso único consumido pelo bot ou confirmação pelo canal). Resumo mínimo da necessidade, produtos vistos e próximas ações seguem no núcleo, sem divulgar dados sensíveis em URL.
5. Mostra estados honestos: “preparando”, “mensagem enviada”, “aguardando você abrir/responder” ou “não foi possível; podemos continuar aqui”. O navegador não apaga a conversa após o pedido de troca.

**Texto ilustrativo:** “Posso continuar este atendimento pelo WhatsApp da loja. Qual número você quer usar? Enviaremos uma mensagem para confirmar a conversa. Você também pode seguir por aqui.” O texto final dependerá das regras do canal e da base de autorização adotada.

## 3. Modos de integração no site

| Modo | Quem usa | Experiência e compromisso |
| --- | --- | --- |
| Script hospedado, uma linha | Maioria dos lojistas no MVP | Código assíncrono, configuração visual no painel, chave pública, sem segredo no HTML. Isolamento visual preferencial por iframe; launcher leve. |
| SDK JS / web component | Sites SPA e equipes com frontend | API documentada para abrir, fechar, identificar sessão e enviar contexto da página/produto; eventos de estado com contrato versionado. |
| Plugin de plataforma | Plataforma com demanda comprovada | Instalação pelo painel da plataforma, configuração guiada, atualizações e desinstalação. Priorizar uma plataforma após descobrir a base de lojistas. |
| API headless | Lojas com UI própria | Mesmo núcleo de conversa e transição; autenticação de servidor para operações sensíveis, contratos e limites explícitos. |

Exemplo **conceitual** do modo padrão, com endereço e parâmetros a definir na implementação:

```html
<script async src="https://cdn.exemplo.com/widget/v1/loader.js"
        data-store="public_store_id"></script>
```

O loader precisa ser idempotente (duplicação não cria dois widgets), carregar sob demanda, ter limite de tamanho e tempo de inicialização, respeitar a configuração de privacidade e cookies aplicável, a política de segurança de conteúdo do site e navegadores móveis. O widget não deve interferir no carrinho ou checkout da loja, nos atalhos do teclado, no foco nem no desempenho da página. Disponibilizar versão estável, changelog e rollback; novos recursos não podem quebrar códigos antigos. O domínio autorizado limita uso indevido, mas não substitui autenticação no backend. O snippet leva apenas identificador público, nunca Bearer token ou credencial comercial.

**Contexto de página:** o SDK pode informar URL canônica, produto e variante exibidos, identificadores públicos, seleção do carrinho quando autorizada e idioma. Dados enviados pelo navegador são pistas, nunca autoridade para preço, condição de fornecimento ou pedido; esses fatos vêm da API confiável do lojista. Não capturar formulários, pagamento ou histórico de navegação indiscriminadamente. Para o Griô, criar a ponte necessária com o `CartContext` de `pages/store/index.public.js`, com contrato próprio e confirmação do comprador; inserir o snippet sozinho não oferece essa integração.

O widget recebe idioma e direção de leitura da configuração da loja e permite ao cliente mudar o idioma quando houver suporte. A transição preserva a preferência de idioma, mas a mensagem no novo canal precisa usar apenas idiomas e formatos que a loja configurou; valores, moedas, endereços e fusos seguem o contrato internacional do handoff principal.

## 4. Arquitetura e contrato de canal

```mermaid
flowchart TD
    W[Widget / SDK] --> C[Núcleo de conversa]
    C --> H[Orquestrador de transição]
    H --> A[Adaptador de canal]
    A --> R[Resposta no canal]
    R --> C
    H --> W
```

O núcleo mantém `tenant_id`, `conversation_id`, mensagens, eventos, contexto de compra e vínculo de identidade. Adaptadores recebem pedidos com capacidade declarada e devolvem eventos normalizados; o agente não precisa conhecer detalhes de cada plataforma. O conector comercial da loja fornece catálogo, oferta e condição de fornecimento conforme as capacidades reais do lojista, independentemente do canal. O adaptador de canal não deve receber credenciais comerciais da loja; o conector comercial não decide identidade entre canais.

Contrato mínimo por adaptador:

- `health` e `capabilities`: canal ativo para esta loja, modo de início (`envio pela empresa` ou `abertura pelo cliente`), restrições de janela e modelos, suporte a deep link, texto/áudio/anexos e sinais de aceitação, entrega e recebimento que o provedor realmente disponibiliza.
- `prepareHandoff`: validar requisitos, gerar ação segura e explicar o que o cliente precisa fazer.
- `send` ou `getCustomerAction`: só oferecer envio ativo quando permitido; devolver referência do provedor ou link de ação.
- `receiveWebhook`: verificar assinatura/autenticidade, deduplicar evento, resolver vínculo e anexar mensagem à conversa correta.
- `status` e `disable`: sincronizar entrega, expiração, erro, canal desativado e revogação de credenciais.

Modelo de vínculo: `tenant_id + conversation_id + channel + external_user_id`, com confiança e origem da prova. Nunca unir dois clientes apenas porque compartilharam nome, telefone digitado sem confirmação ou um navegador. Tokens de transição opacos, curtos, de uso único e com expiração; armazenar hash no servidor, não incluir texto da conversa ou dados pessoais nos links. Não transferir automaticamente todo o histórico: compartilhar somente o resumo necessário à continuidade e respeitar a retenção da loja.

## 5. Diferenças reais entre canais

| Canal | Primeiro fluxo proposto | Condição de lançamento |
| --- | --- | --- |
| WhatsApp Business | Cliente solicita e confirma o número; o sistema usa conta oficial configurada pela loja. Se for exigido modelo aprovado para iniciar, enviar somente modelo pertinente e registrar custo/resultado. Alternativa: cliente abre a conversa por link e envia a primeira mensagem. | Número conectado, permissão e modelo aplicável verificados; status de envio e resposta testados em conta real. |
| Telegram | Cliente abre link do bot da loja com parâmetro opaco de transição e aciona `/start`; então o bot vincula o chat. | Bot configurado, deep link, webhook e confirmação de identidade testados. |
| Instagram Direct | Cliente abre o perfil/contato da loja e inicia a mensagem, se a API e a conta profissional da loja permitirem esse fluxo. Não prometer envio inicial livre nem vínculo automático só por conhecer o perfil. | Permissões, revisão do aplicativo, janela de resposta e forma de vincular conversa validadas com conta real. |
| Discord | Experiência iniciada pelo usuário por interação com aplicativo/bot configurado; não tratar DM de bot como canal de prospecção garantido. | Escopo de instalação, permissões, privacidade de DM e prova de identidade validados; demanda comercial justifica. |

**Princípio de produto:** o lojista pode escolher os canais que quer oferecer, mas o painel somente mostra “ativo” quando o teste de ponta a ponta passa. O comprador só vê canais ativos e compatíveis com seu contexto. O contrato de adaptador permite outros canais no futuro sem anunciar “qualquer mensageiro” como funcionalidade pronta.

Texto e áudio assíncrono são modalidades distintas do canal: a capacidade de receber áudio, transcrever, responder por áudio e armazenar referência ao arquivo precisa ser declarada e testada separadamente. Dado decisivo transcrito com incerteza exige confirmação antes de alterar carrinho ou registrar autorização. Conversa por voz em tempo real é uma etapa futura, com requisitos próprios de latência e interrupção.

As regras dos provedores mudam. Conferir as versões oficiais no momento de implementar cada adaptador; o motor de capacidades deve refletir configuração e restrições correntes, não um `if` fixo no prompt.

## 6. Estados, falhas e continuidade

```mermaid
stateDiagram-v2
    [*] --> Solicitado
    Solicitado --> AguardandoIdentidade: canal elegível
    Solicitado --> Falhou: canal indisponível
    AguardandoIdentidade --> PendenteEnvio: confirmação
    AguardandoIdentidade --> Expirou: tempo limite
    PendenteEnvio --> AguardandoCliente: envio aceito / link aberto
    PendenteEnvio --> Falhou: rejeição / timeout
    AguardandoCliente --> Continuando: resposta vinculada
    AguardandoCliente --> Expirou: prazo encerrado
    Falhou --> Web
    Expirou --> Web
```

`envio aceito` não significa `entregue` nem `lido`. Registrar cada estado somente quando o provedor fornecer o sinal correspondente; marcar estados não observáveis como desconhecidos. O temporizador no widget detecta ausência de retomada confirmada e oferece “continuar aqui”, “tentar novamente” e atendimento humano quando disponível; nenhum estado terminal apaga o histórico. Webhooks podem chegar fora de ordem ou duplicados: processamento idempotente por ID de evento e uma trilha imutável dos fatos relevantes. Se a pessoa responder depois do prazo, o sistema deve resolver a conversa com segurança ou criar nova conversa vinculada ao cliente após confirmação, e informar a regra aplicada. Falha do agente após a troca segue a política de contingência do handoff principal, sem duplicar respostas nos dois canais.

## 7. Segurança específica da transição

O [handoff principal](HANDOFF.md#1-decisão-central-e-princípios-comuns) define identidade, finalidade, isolamento entre lojas e uso de credenciais. Nesta transição, pedir autorização para **continuar o atendimento naquele canal**; isso não concede autorização para marketing. Mostrar a identidade da loja e preservar a opção de continuar no site.

- Tokens de vínculo são opacos, curtos, de uso único e sem conteúdo da conversa; limitar tentativas, bloquear replay e expiração indevida.
- O adaptador verifica autenticidade de webhooks e não revela histórico antes de comprovar o vínculo. Em canal compartilhado, o resumo privado não aparece publicamente.
- Segredos do provedor ficam no backend; o snippet contém só identificador público. Logs de transição não expõem número completo nem URL com token.
- Desativar ou revogar o canal impede novas mensagens por ele sem apagar indevidamente o histórico permitido da conversa.

## 8. Observabilidade que responde “por que a venda parou?”

Trilha correlacionada por `tenant_id`, `conversation_id`, `handoff_id`, `channel`, `provider_message_id` e `trace_id`. Eventos propostos: `widget_loaded`, `widget_opened`, `first_message`, `reply_started`, `reply_delivered`, `handoff_offered`, `handoff_requested`, `identity_requested`, `identity_verified`, `provider_accepted`, `provider_delivered`, `customer_replied`, `handoff_resumed`, `handoff_failed`, `handoff_expired`, `fallback_web`, `selection_handed_to_store`, `cart_updated`, `order_confirmed` e `payment_confirmed`. Os últimos dois exigem confirmação confiável da loja; pedido criado e pagamento confirmado são fatos diferentes. Não presumir que toda plataforma expõe todos esses eventos.

Medir p50/p95/p99 da abertura do widget, primeira resposta, turnos seguintes e cada etapa da transição. Separar indisponibilidade do provedor, erro de configuração, cliente que não abriu o canal, falha de vínculo, demora do agente, recomendação sem produto e abandono com causa **observada**. “Causa provável” por inferência deve ser rotulada e acompanhada de evidência. Painel do lojista mostra funil por canal, conversas retomadas e vendas atribuídas com janela e método explícitos, sem confundir correlação com causalidade. Alertas por silêncio após pergunta, fila parada, queda de entregas e aumento de p95; a equipe consegue reconstituir a conversa sem expor dados desnecessários.

Metas iniciais para o piloto, a calibrar após instrumentação: confirmação visível do recebimento em até 1 s; primeira resposta útil em até 8 s no p95; atualização do estado da transição em até 3 s após evento recebido; nenhuma pergunta do cliente sem resposta, encaminhamento ou explicação de falha. A meta de “zero silêncio” é um invariante do produto, mesmo quando a resposta completa demora.

## 9. Testes de aceitação do protótipo

| Área | Cenário obrigatório | Critério observável |
| --- | --- | --- |
| Instalação | Lojista sem equipe técnica cola snippet; domínio/CSP incorretos; snippet duplicado; SPA e checkout | Diagnóstico acionável; uma única instância; instalação reversível; carrinho e checkout preservados. |
| Operação do lojista | Configuração de política/canal, pausa, reversão e transferência pendente; papéis distintos da equipe | Mudanças auditadas; custos e falhas visíveis; atendimento pausado de fato; acesso a pedido e conversa limitado por papel. |
| Interface | Celular, teclado, leitor de tela, zoom, conexão lenta, terceiro script bloqueado | Widget utilizável, foco correto, alternativa visível quando backend indisponível. |
| Idioma | Loja e comprador usam idiomas diferentes; comprador altera preferência antes da transição | Interface e mensagem do canal seguem idioma suportado, com moeda e datas coerentes; nenhuma tradução inventa condição comercial. |
| Atendimento | Cliente pergunta por produto, refina requisito e pede troca após múltiplas mensagens | Resumo correto, produto e preço revalidados, resposta ou explicação em cada turno. |
| WhatsApp | Número correto, incorreto, reciclado; modelo recusado; mensagem não entregue; resposta tardia | Sem vazamento de contexto; estados verdadeiros; retorno web e vínculo auditáveis. |
| Estado desconhecido | Provedor aceita envio mas não informa entrega ou leitura | Painel e comprador recebem apenas o estado comprovado; o chat web permanece utilizável. |
| Outros canais | Link aberto pelo cliente, token expirado/usado, conta não habilitada, webhook duplicado/fora de ordem | Vínculo único e idempotente; opção indisponível não é anunciada. |
| Privacidade | Cliente aceita atendimento e recusa marketing; revoga; duas pessoas compartilham aparelho | Nenhum envio promocional indevido; memória e identidade não se misturam. |
| Preferências comerciais futuras | Comprador escolhe “nenhuma oferta” ou temas/cadência/canal; lojista cria campanha e tenta reativar contato revogado | O comprador consegue mudar ou parar; painel mostra elegibilidade e supressão; nenhuma campanha supera uma recusa. |
| Proposta individual de cupom | IA recomenda 5% para carrinho observado de R$ 1.000; lojista aprova, ajusta ou rejeita; custo ou carrinho muda depois | Evidência e margem legíveis; sem promessa de venda adicional; decisão auditada; mudança exige revalidação; nenhuma mensagem sai só pela aprovação. |
| Operação | Provedor fora, credencial revogada, pico de tráfego, resposta do agente lenta | Alerta, degradação legível, continuidade no web ou humano e rastreio da falha. |

Teste de ponta a ponta com contas reais dos provedores antes de liberar cada canal. Testes simulados cobrem casos raros, mas não comprovam permissão, modelo aprovado, entrega ou experiência no aplicativo real. Reaproveitar os cenários do handoff de testes da experiência do cliente e incluir uma bateria específica de instalação pelo lojista e transição entre canais.

## 10. Decisões ainda abertas para pesquisa de produto

- Qual plataforma de e-commerce do primeiro lojista externo merece plugin nativo?
- A loja prefere número próprio do WhatsApp Business ou um provedor intermediário, e quais são os custos e responsabilidades?
- Para cada canal, que nível de identidade comprovada é suficiente para mostrar contexto anterior? O que é sempre privado?
- Qual prazo de retenção e qual interface de exportação/exclusão o lojista precisa no contrato?
- Quais metas de latência em produção por rede e dispositivo são factíveis após medir o piloto?
- Em qual etapa a transição para WhatsApp produz valor suficiente para justificar custo e suporte, e que sinais de entrega a conta/provedor escolhido realmente oferece?

## Fontes oficiais para validar adaptadores

- [Meta — WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/): API de mensagens e modelos.
- [Meta — modelos de mensagem](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/): aprovação e categorias.
- [Meta — Messenger/Instagram Messaging](https://developers.facebook.com/docs/messenger-platform/send-messages/): janelas e limites de resposta; conferir requisitos da versão usada.
- [Telegram — recursos de bots e deep links](https://core.telegram.org/bots/features): parâmetro de início em conversa privada.
- [Discord — política de bots e automação](https://support.discord.com/hc/en-us/articles/115002192352-Automated-User-Accounts-Self-Bots) e [privacidade de mensagens diretas](https://support.discord.com/hc/en-us/articles/21334461140375-Using-Apps-on-Discord): validar a jornada do aplicativo oficial.
