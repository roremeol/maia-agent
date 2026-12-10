# Handoff — Features de venda consultiva, relacionamento e pós-venda

**Pesquisa e proposta:** 10 de dezembro de 2026  
**Produto:** agente de atendimento e vendas independente de loja, plataforma, catálogo e canal  
**Primeiro piloto:** loja do Griô  
**Estado:** direção de produto; nenhuma feature deste documento foi implementada. Etapas no [roadmap](ROADMAP.md).

Este documento transforma práticas de vendedores e equipes de atendimento em oportunidades concretas de produto, inclusive **depois da compra**. As decisões comuns são as do [handoff principal](HANDOFF.md); a aceitação da conversa está no [handoff de experiência](HANDOFF_EXPERIENCIA_CLIENTE.md), e a instalação e os canais estão no [handoff de widget](HANDOFF_WIDGET_WEB_CONTINUIDADE_CANAIS.md). Aqui ficam pesquisa, prioridades, contratos **adicionais** de pós-venda e regras de automação.

## 1. Parecer de produto

O [handoff principal](HANDOFF.md#jornada-completa-e-categorias-de-contato) estabelece os três fluxos de pós-venda e os marcos próprios do Griô. O primeiro incremento recomendado aqui é responder “onde está meu pedido?” e encaminhar um atraso com dados confiáveis. A automação operacional vem depois dos eventos e da deduplicação; relacionamento comercial vem depois de finalidade, autorização, regras de canal e medição.

Na priorização, cada feature precisa demonstrar valor para os [dois clientes do produto](HANDOFF.md#dois-clientes-do-produto): ajuda efetiva ao comprador e operação controlável e economicamente justificável para o lojista. O lojista escolhe políticas, canais e limites, acompanha custos e resultados e pode pausar automações; o comprador mantém autonomia, acesso a suporte e preferências de contato. Uma melhoria de receita não compensa uma piora material de precisão, resolução ou confiança.

Uma campanha não deve se disfarçar de atualização de pedido. A plataforma deve permitir ao lojista configurar esses fluxos separadamente. A [Shopify já distingue notificações de eventos de pedido, entrega e reembolso](https://help.shopify.com/en/manual/fulfillment/setup/notifications) da [coleta de inscrição para marketing](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/customer-contact-information); a distinção é um bom requisito de integração, não uma regra única para todas as jurisdições.

## 2. O que a pesquisa sustenta

Não existe um inventário fechado de “todas” as técnicas de venda. A pesquisa abaixo cobre as famílias mais úteis para uma loja digital e separa evidência de hipótese de produto.

| Família de prática profissional | Achado pesquisado | Tradução para o agente |
| --- | --- | --- |
| Escuta ativa, descoberta e adaptação | Uma [meta-análise de 24 estudos](https://www.sciencedirect.com/science/article/pii/S0148296319303017) associa escuta a adaptação da venda, desempenho relacional e desempenho comercial. | Perguntar finalidade, restrições e prioridades; resumir o entendimento; corrigir a recomendação após nova informação. |
| Conhecimento do produto e consultoria | Uma [meta-análise de desempenho em vendas](https://doi.org/10.1007/s11747-010-0211-8) destaca conhecimento e capacidade de adaptação entre os fatores associados a desempenho. | Consultar catálogo e políticas, explicar diferenças concretas e admitir lacunas. |
| Ajuda para escolher e personalização | Um [estudo de campo com varejistas eletrônicos](https://www.sciencedirect.com/science/article/abs/pii/S027269631000094X) encontrou associação entre assistência personalizada à escolha e satisfação com a decisão. Um [experimento sobre recomendações enviesadas](https://www.sciencedirect.com/science/article/pii/S0167923618300514) mostra risco de orientar o cliente para a opção da loja sem melhorar sua decisão. | Comparar alternativas pelo problema do cliente; revelar limitações; medir relevância, não só receita ou margem. |
| Recuperação de falhas | Uma [meta-análise de 147 estudos em 24 países](https://www.sciencedirect.com/science/article/pii/S0148296325005752) relaciona tratamento eficaz de reclamações a justiça percebida, confiança e lealdade; há variação de contexto. | Detectar atraso, dano e erro; dar uma próxima ação clara; acompanhar até a resolução, com transferência humana quando necessário. |
| Reasseguro após a compra | [Páginas de estado do pedido da Shopify](https://help.shopify.com/en/manual/fulfillment/setup/order-status-page/understanding-order-status-pages) ilustram uma expectativa operacional comum: confirmação e acompanhamento confiável. | Tornar estado, prazo e próximo passo consultáveis sem inventar eventos ou duplicar mensagens. |
| Prova social e oportunidade | O [relatório da FTC sobre dark patterns](https://www.ftc.gov/system/files/ftc_gov/pdf/P214800%20Dark%20Patterns%20Report%209.14.2022%20-%20FINAL.pdf) descreve falsos depoimentos, atividade fictícia e escassez falsa como manipulação. | Exibir apenas avaliações, ofertas, limites e prazos verificáveis. |
| Cupons de retorno e retenção | Um [experimento de campo com cupons em supermercados](https://www.sciencedirect.com/science/article/pii/S0969698926000780) encontrou efeito positivo sobre retorno e valor do cliente, mas ganhos para fabricante e varejista diferiram. Outro [estudo de campo sobre cupons de varejista](https://www.sciencedirect.com/science/article/abs/pii/S0167811610000522) avalia lucro incremental, descontando vendas que aconteceriam sem a oferta e custo de contato. | Testar cupons segmentados com grupo de comparação, margem e custo; não presumir que resgate significa lucro novo. |

Esses estudos informam hipóteses, mas não provam que cada automação proposta elevará conversão ou retenção no Griô. O efeito precisa ser medido no piloto com qualidade de experiência e custo operacional, além de vendas.

## 3. Catálogo de técnicas e possíveis features

**P0 = fundamento do piloto; P1 = próxima entrega após dados de pedido confiáveis; P2 = experimento posterior; P3 = expansão de plataforma.** Prioridade indica ordem recomendada, não compromisso de prazo.

| Momento | Técnica de um bom vendedor | Feature proposta | Prioridade e condição |
| --- | --- | --- | --- |
| Chegada | Acolher e reconhecer a intenção sem criar atrito | Abertura curta, perguntas progressivas e opção de explorar anonimamente | P0; funciona em todo canal |
| Descoberta | Ouvir, reformular e confirmar | Resumo editável de necessidade, orçamento, prazo e restrições; correções prevalecem sobre memória antiga | P0; testes de correção obrigatórios |
| Descoberta | Adaptar linguagem, ritmo e profundidade | Preferências de idioma, formato, nível de detalhe e canal; pergunta curta por vez | P0 para idioma e concisão; expansão gradual |
| Curadoria | Demonstrar conhecimento e filtrar opções | Busca com justificativa ancorada em atributos reais; reconhecer “nenhuma opção adequada” | P0; catálogo verificável |
| Curadoria | Comparar valor, não apenas preço | Comparador de até poucas opções por critérios escolhidos pelo cliente, com preço total e limites conhecidos | P0; preço e frete revalidados |
| Objeção | Entender a razão da hesitação | Classificar dúvida como adequação, preço, prazo, confiança ou pagamento e responder com evidência; oferecer pessoa do time | P0; não insistir após recusa |
| Objeção de preço | Resolver barreira real sem ensinar o cliente a pedir desconto | Mostrar alternativa de melhor valor; quando política da loja permitir, consultar cupom elegível e apresentar condições verificadas | P2; oferta da loja, margem mínima e motivo observável |
| Decisão | Facilitar a próxima ação | Seleção de quantidade, revisão, consulta de CEP e passagem confirmada ao carrinho da loja | P0; depende do conector do Griô |
| Decisão | Sugerir complemento útil | Recomendar item complementar ou opção superior com benefício explícito, custo incremental e possibilidade simples de recusar | P2; catálogo compatível e teste de relevância |
| Decisão | Criar valor em conjunto | Kit, benefício de segundo item ou frete condicionado somente quando a loja confirmar economia total e elegibilidade; explicar custo adicional | P2; regra comercial e carrinho validados |
| Decisão | Usar prova social e oportunidade honestas | Avaliações verificadas, promoção e prazo reais, com fonte e validade; não usar “últimas unidades” no Griô sem confirmação de fornecimento | P2; fonte verificável e política da loja |
| Retomada | Acompanhar sem pressionar | Recuperar conversa ou seleção iniciada pelo próprio cliente; contato ativo somente após autorização e conforme regras do canal | P1 para retorno espontâneo; P2 para mensagem ativa |
| Pedido | Reassegurar e orientar | Responder “pedido recebido?”, “pagamento confirmado?” e “qual o próximo passo?” com estado real e data da última atualização | P1; identidade e evento de pedido confiáveis |
| Cumprimento | Acompanhar o compromisso assumido | Linha do tempo configurável: pagamento → aquisição do fornecedor → postagem → transporte → entrega; estado “aguardando confirmação” quando preciso | P1; marcos disponíveis no conector |
| Exceção | Recuperar confiança em falhas | Alerta de atraso ou indisponibilidade confirmado, explicação factual, opção de contato e caso de suporte com responsável e prazo de retorno | P1; regras e responsável humano definidos |
| Pós-entrega | Verificar se tudo correu bem | Check-in contextual e breve, ou atendimento reativo; suprimir quando já houver reclamação, devolução ou pedido pendente | P2; entrega confirmada e canal permitido |
| Pós-entrega | Ensinar a aproveitar o produto | Dicas de uso, conservação ou leitura ligadas ao item comprado; sem assumir que a pessoa já recebeu ou gostou | P2; conteúdo editorial aprovado |
| Pós-entrega | Resolver antes de vender de novo | Fluxo assistido de troca, devolução, garantia ou reembolso; esclarecer política da loja e transferir ação irreversível à loja/pessoa autorizada | P1/P2 conforme APIs e política |
| Relação | Pedir opinião com respeito | Solicitação de avaliação genuína após entrega e janela adequada; aceitar crítica, não condicionar incentivo a elogio | P2; consentimento/canal e fonte de avaliações |
| Relação | Perguntar se o cliente quer manter contato | Convite único e contextual para escolher ofertas, temas, canal e frequência; resposta negativa encerra convites repetidos | P2; pós-venda concluído, regras do canal e base aplicável |
| Relação | Reconhecer preferências sem invadir | Memória consentida de gostos e restrições com fonte, expiração, correção e exclusão; reconhecer cliente apenas com vínculo confiável | P0 no modelo; uso comercial progressivo |
| Relação | Oferecer motivo real para voltar | Reposição para consumíveis, novidades relevantes, programa de fidelidade ou indicação com benefício transparente | P2/P3; categoria adequada e autorização comercial |
| Relação | Reengajar com tato | Campanha de retorno baseada em interesse explícito e frequência limitada; encerrar após desinteresse ou pedido de parada | P3; operação de campanhas e medição próprias |
| Relação | Oferecer incentivo de retorno | Cupom direcionado para comprador elegível, com valor, prazo e limite reais; testar contra contato sem desconto e ausência de contato | P2/P3; autorização de canal, política de margem e atribuição |
| Gestão do lojista | Decidir quando vale conceder desconto | IA propõe cupom individual em cartão explicável no painel; lojista aprova, ajusta ou rejeita antes da emissão | P2 em modo de prévia; custos confiáveis e revisão humana |

As técnicas chamadas de “gatilhos mentais” ficam subordinadas à utilidade para o cliente. Reciprocidade pode significar ajuda de verdade; autoridade, informação verificável; prova social, avaliações autênticas; escassez, limitação confirmada. O agente nunca deve fingir intimidade, criar dívida emocional ou induzir uma compra por medo de perder uma oportunidade fictícia. A [orientação da FTC sobre avaliações](https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers) também reforça que depoimentos e incentivos exigem transparência.

## 4. Pós-venda: proposta de jornada

### A. Atendimento reativo — primeiro recorte recomendado

O cliente pergunta sobre um pedido. O agente autentica a consulta de modo proporcional ao dado exibido, localiza o pedido na loja, apresenta o **último estado confirmado**, o horário da atualização e a ação possível. Se não houver dado atualizado, declara isso e abre contato com a equipe. A conversa pode começar no site e continuar em outro canal apenas após vínculo de identidade apropriado. Respostas públicas em Discord ou canais compartilhados não exibem pedido, endereço ou histórico.

### B. Automação operacional — quando os eventos forem confiáveis

Cada loja mapeia os próprios estados para uma linha do tempo canônica. Uma regra avalia evento, promessa ao cliente, atraso, preferências, canal e duplicidade. Mensagens de exceção devem oferecer um caminho de resolução. O agente registra origem do fato e resultado de entrega da mensagem. Se a plataforma já envia confirmação e rastreamento, o produto prioriza consulta e tratamento de exceções, sem duplicar alertas.

**Griô:** pagamento aprovado não significa livro adquirido ou disponível no fornecedor; compra no fornecedor não significa postagem; postagem não significa entrega. A primeira integração deve descobrir quais desses eventos existem de fato. Nenhum marco hipotético vira promessa. Caso a aquisição falhe, a equipe precisa de um fluxo para decidir alternativa, novo prazo, cancelamento ou reembolso segundo a política da loja.

### C. Relacionamento comercial — só após operação estável

Ofertas relevantes, avaliações, indicações e retorno são experimentos de retenção. Exigem finalidade separada, preferência de canal, registro da autorização aplicável e opção simples de parar. Não enviar convite de recompra enquanto houver problema aberto. O uso de dados pessoais deve considerar a jurisdição; no Brasil, o [guia da ANPD sobre legítimo interesse](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_legitimo_interesse.pdf/%40%40display-file/file) enfatiza necessidade, expectativa do titular, transparência e oposição. A base legal concreta deve ser definida para cada operação, e as regras de cada canal precisam ser verificadas antes da ativação.

#### Preferência do comprador e momento do convite

Tratar o contato promocional como escolha do comprador, não como consequência da compra. Durante uma conversa iniciada por ele, o agente pode recomendar produtos pertinentes ao pedido; **enviar uma oferta depois, sem nova solicitação, é outra finalidade**. Um bom momento para convidar a manter contato pode ser após entrega confirmada e pós-venda resolvido, ou quando o comprador demonstra interesse explícito. Não interromper suporte, atraso ou reclamação com pedido de adesão. Não perguntar repetidamente a quem recusou.

O NPS pode ajudar a entender a experiência, mas **não é autorização para marketing nem prova de que a pessoa quer frequência alta**. A pergunta de NPS e o convite para ofertas devem ser separados, facultativos e sem condicionamento mútuo. Nota baixa pede atenção ao problema; nota alta não inscreve ninguém automaticamente. Se a pessoa já manifestou interesse em novidades, pode configurar a preferência diretamente, sem esperar uma compra ou pesquisa.

Exemplo de convite curto, em canal e momento permitidos: “Quer receber novidades ou ofertas de livros do seu interesse? Você pode escolher os temas, o canal e a frequência, ou seguir sem mensagens promocionais.” A resposta “sim” deve levar a escolhas claras; uma concordância vaga não autoriza qualquer assunto, canal ou cadência. Oferecer, por exemplo, **nenhuma mensagem**, **avisos ocasionais** ou **mais novidades**, com limite máximo configurado e visível. O comprador pode alterar ou encerrar a preferência com um comando simples ou pelo centro de preferências.

Registro mínimo da preferência: `tenant_id`, identidade comprovada, finalidade comercial, canal, temas autorizados, frequência máxima, fuso/janela de silêncio, texto e versão do convite, ação afirmativa ou recusa, origem, horário e revogação. Prever estado `desconhecido` separado de `aceitou` e `recusou`. Usar os sinais de interesse somente dentro da finalidade e do prazo autorizados. Para expansão internacional, validar as regras locais: a [LGPD exige finalidade determinada e revogação facilitada quando o consentimento é a base](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), e o [GDPR prevê oposição ao marketing direto](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/). Regras de envio variam por país, plataforma e canal; por exemplo, a [Shopify exige adesão explícita para campanhas de WhatsApp em seu produto de mensagens](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/whatsapp/requirements).

#### Motor de oportunidades comerciais

Separar **geração de oportunidade** de **envio**. Uma novidade, promoção, complemento, upgrade ou reposição gera um candidato com motivo e fonte. O motor só envia se houver oferta real e vigente, aderência aos interesses declarados ou dados de uso permitidos, disponibilidade ou condição de fornecimento confirmada, autorização para o canal e tema, frequência disponível, horário adequado e nenhum bloqueio de pós-venda. Antes do envio, deduplicar contra campanhas e mensagens recentes da própria loja. O lojista aprova regras e pode revisar uma amostra ou exigir aprovação humana para campanhas novas.

##### Webhook da loja para o MAIA

O conector pode receber eventos da API do lojista quando um **novo produto**, **promoção** ou **campanha** for cadastrado, publicado, alterado, pausado ou encerrado. O webhook é uma **sinalização de mudança**, não a autoridade sobre preço, desconto, prazo ou público elegível. Após recebê-lo, o MAIA busca os dados atuais na API autorizada da loja, normaliza o fato e cria candidatos de oportunidade. Se a loja não oferecer webhooks, o mesmo fluxo pode começar por sincronização agendada ou publicação manual no painel; o restante do motor continua igual.

| Evento normalizado proposto | Dados mínimos no evento | Avaliação posterior |
| --- | --- | --- |
| `product.published` / `product.updated` | `tenant_id`, `event_id`, `product_id`, versão e horário | Consultar produto/variantes, categoria, mercados e condição de fornecimento; comparar com interesses permitidos |
| `promotion.published` / `promotion.updated` | `promotion_id`, versão, início/fim e IDs ou regra de produtos | Verificar promoção vigente, preço aplicável, exclusões, moeda, mercado e condições reais |
| `campaign.published` / `campaign.updated` | `campaign_id`, versão, objetivo, conteúdo aprovado e recorte proposto pelo lojista | Validar campanha, público autorizado, canais, orçamento, cadência e necessidade de aprovação humana |
| `product.unpublished`, `promotion.ended`, `campaign.paused` / `campaign.cancelled` | Referência, versão e horário | Cancelar candidatos e envios ainda não executados; rever mensagens agendadas |

O envelope mínimo inclui identificador da loja, evento, entidade, versão, horário e referência para consulta; **não precisa carregar lista de compradores nem dados pessoais**. O receptor autentica a origem (por exemplo, assinatura do webhook), resolve a loja pela credencial/configuração autenticada em vez de confiar apenas no `tenant_id` do payload, rejeita replay, limita volume e registra `event_id` para idempotência. Confirmar recebimento rapidamente e processar em fila; falha temporária admite retentativa controlada, e falha persistente aparece ao lojista com possibilidade de reprocessar. Eventos fora de ordem não podem ressuscitar campanha cancelada nem reativar promoção vencida. Contrato e versão são próprios de cada conector, sem exigir que todos os e-commerces emitam os mesmos eventos.

Fluxo proposto: **evento confiável → consulta da fonte atual → candidato com justificativa → filtro de preferência e contexto → prévia/aprovação conforme política do lojista → revalidação imediatamente antes do envio → mensagem ou supressão auditada**. No Griô, `for_sale` continua significando apenas item anunciado; nem o webhook nem a promoção provam estoque próprio ou entrega imediata. Se os cadastros ou eventos necessários não existirem hoje no `grio-club`, podemos criá-los para exercitar esse fluxo completo. Estes nomes de eventos são proposta do MAIA, não endpoints existentes.

O conteúdo explica por que a sugestão pode ser útil, informa preço e condição quando verificados e permite recusar. **Upsell** só se o ganho para o comprador justificar o custo extra; **cross-sell** só se o complemento fizer sentido. No Griô, novas obras de autor/tema preferido ou promoção verificada podem ser pertinentes; “reposição” de um livro comprado não é uma regra geral útil. Como não há estoque próprio, anúncio não autoriza criar escassez ou prometer entrega imediata.

O painel do lojista precisa mostrar público elegível, exclusões por preferência, campanhas propostas/enviadas, custo por canal, respostas, descadastros, reclamações, pedidos associados, devoluções e receita/margem incremental estimada com método explícito. Testes com grupo de comparação, quando viáveis, distinguem resultado de campanha de compras que ocorreriam de qualquer forma. Modelos de cobrança ou participação na receita do nosso produto devem usar atribuição auditável e não incentivar volume de mensagens ou recomendações inadequadas.

#### Cupons, recuperação e upsell

Há pelo menos quatro usos a testar separadamente: **ajuda em objeção de preço declarada**, **retorno de comprador sem compras recentes**, **benefício para complemento ou upgrade realmente útil** e **gesto comercial após falha de serviço**. O último é remediação decidida pela loja, não substitui corrigir o problema e não pode exigir nova compra para que o comprador receba o suporte devido. Carrinho abandonado é outro caso, mas contato ativo exige autorização e deve respeitar a preferência por silêncio.

**Visão econômica versus DRE:** faz sentido o lojista tratar o desconto como *investimento comercial* para decidir orçamento e retorno. Isso não significa registrar o valor do cupom como “investimento” ou, automaticamente, como despesa de marketing na DRE. Para um cupom aplicado ao preço da própria venda, o [CPC 47, itens 70–72](https://www.cpc.org.br/Arquivos/Documentos/527_CPC_47_Rev%2021.pdf) trata o voucher que abate valor devido como redução do preço da transação e, em regra, da receita; a [Lei 6.404/1976, art. 187](https://www.planalto.gov.br/ccivil_03/leis/l6404compilada.htm) distingue deduções das vendas de despesas com vendas. Exemplo simplificado, antes de tributos e outros custos: preço de tabela de R$ 100, cupom de R$ 10 e custo do livro de R$ 60 resultam em receita da venda de R$ 90 e lucro bruto de R$ 30. O desconto **já está refletido nos R$ 90**; subtrair mais R$ 10 como despesa duplicaria seu efeito.

No painel do MAIA, mostrar o desconto concedido como **custo econômico da campanha** para análise, ao lado da margem da transação e de um grupo de comparação; não exportá-lo como uma rubrica contábil universal. Gastos efetivos de envio, mídia ou serviço do MAIA são diferentes do desconto. Cupom prometido para compra futura, compensação por falha, benefício financiado por fornecedor ou operação com regras fiscais próprias podem ter tratamento e momento de reconhecimento diferentes. O [CPC 47, item B40](https://www.cpc.org.br/Arquivos/Documentos/527_CPC_47_Rev%2021.pdf) prevê inclusive obrigação de performance quando uma opção futura concede direito material. A classificação concreta deve ser definida pelo responsável contábil da loja; o MAIA fornece fatos auditáveis, não lançamentos presumidos.

O agente começa por entender a necessidade e buscar uma solução adequada. Não deve oferecer desconto automaticamente a todo visitante, esperar uma reclamação para “liberar” cupom ou simular escassez para acelerar a compra. Para um cliente inativo, avaliar interesse conhecido e momento plausível; para uma objeção, comparar opção mais acessível antes de conceder incentivo. A loja define quais situações admitem cupom, valor ou percentual máximo, produtos elegíveis, vigência, uso por cliente, combinação com outras ofertas, orçamento total, margem mínima e quem pode aprovar exceções. O modelo não inventa código, desconto ou prazo.

Fluxo proposto: **sinal de oportunidade → elegibilidade comercial → checagem de preferência/canal para contato ativo → cálculo de custo e margem pela loja → aprovação conforme política → emissão ou seleção do cupom pela loja → apresentação clara → validação no carrinho → pedido/pagamento correlacionado**. Se a aplicação falhar ou o preço mudar, explicar e pedir nova confirmação; nunca afirmar que o comprador economizou antes de o carrinho confirmar. Um cupom individual deve ter vínculo e limite adequados para evitar reutilização indevida, mas sem expor identidade em URLs ou logs.

Para upsell, mostrar **preço final com e sem a opção superior ou complemento**, benefício concreto e total adicional, inclusive frete quando a loja conseguir cotar. A oferta deve ser reversível até a confirmação. Um desconto que aumenta o ticket, mas reduz margem líquida ou gera devoluções, não é sucesso do lojista. Testar variantes: sugestão sem cupom, cupom de valor fixo, percentual, kit e nenhuma oferta; cada experimento precisa de orçamento e janela de avaliação. O [relatório da FTC](https://www.ftc.gov/system/files/ftc_gov/pdf/P214800%20Dark%20Patterns%20Report%209.14.2022%20-%20FINAL.pdf) também descreve desconto fictício e prazo artificial como práticas enganosas.

**Contrato opcional do conector:** `get_coupon_eligibility` consulta regras vigentes; `issue_coupon` emite ou reserva benefício aprovado, se a loja permitir; `validate_cart_discount` devolve itens elegíveis, desconto, preço final, frete e motivos de rejeição; `get_coupon_redemption` informa uso confirmado para auditoria. O conector não precisa implementar todas essas ações: um cupom já cadastrado pode ser apenas consultado, e lojas sem API de cupom podem receber um link de promoção confirmado, sem promessa de aplicação automática. [Shopify](https://shopify.dev/docs/api/admin-graphql/latest/mutations/discountcodebasiccreate) e [WooCommerce](https://developer.woocommerce.com/docs/apis/rest-api/v3/coupons/) documentam controles como validade, elegibilidade e limites, mas o MAIA deve usar a capacidade real de cada loja.

**Griô como ambiente de referência:** podemos acrescentar cadastro de cupons, regras de elegibilidade, aplicação no carrinho/checkout, eventos de emissão/resgate e cotação de margem na loja para testar o fluxo completo. Como o livro é adquirido após o pedido, o cálculo precisa considerar custo de fornecedor e entrega conhecidos ou estimados; se não forem confiáveis, não automatizar um incentivo dependente de margem. Cupons para retornar ao Griô devem ter sentido para livros ou ações da loja, sem pressupor reposição de um item consumível.

#### Inteligência de incentivos no painel do lojista

O MAIA pode examinar sinais **permitidos e verificáveis** — carrinho ou orçamento declarado, histórico de compras autorizado, interesse explícito, objeção de preço, promoções vigentes, custo do produto, frete e margem — para criar uma **proposta**, não uma promessa de venda. O cartão deve explicar por que aquele comprador foi considerado, qual comportamento se deseja mudar e qual é a alternativa sem desconto. Não usar traços sensíveis ou uma suposição sobre vulnerabilidade pessoal para escolher incentivo.

Exemplo de apresentação quando há um carrinho real: **“Comprador X tem R$ 1.000 em itens no carrinho e declarou que o preço é a barreira. Sugerimos avaliar um cupom de 5%, limitado a R$ 50, para estes itens. Margem estimada após o desconto: R$ __, conforme custos informados pela loja. Resultado adicional esperado: indisponível até termos dados comparáveis. [Aprovar] [Ajustar] [Rejeitar].”** Se os R$ 1.000 forem só intenção verbal, rotular como *valor declarado*; se forem previsão, mostrar faixa e método, nunca chamá-los de venda provável ou garantida.

O cartão completo mostra: identificação mínima do comprador para o papel autorizado; evidência e data dos sinais; produto e valores atuais; regra de cupom e custo máximo; margem antes/depois; limite de orçamento; confiança e limitações da estimativa; status de autorização de contato; prazo; e o que acontecerá após a aprovação. A ação do lojista registra usuário, versão da proposta, decisão, ajustes e motivo opcional. **Aprovar o benefício não autoriza automaticamente enviar mensagem:** emissão pela loja, validação no carrinho e contato são etapas distintas. Se falta base legal ou autorização de canal, o cartão pode sugerir uma resposta **somente na conversa iniciada pelo comprador**, quando apropriado, ou indicar que não há ação permitida.

Começar com **regras transparentes e simulação de margem**. Depois de acumular campanhas e grupos de comparação suficientes, estimar por segmento o efeito adicional de nenhum contato, mensagem sem cupom e diferentes descontos. A pesquisa sobre [cupons em experimento randomizado no varejo online](https://pubsonline.informs.org/doi/10.1287/mksc.2020.1232) encontrou efeitos diferentes entre segmentos; trabalho sobre [modelagem de uplift e decomposição de lucro](https://www.sciencedirect.com/science/article/abs/pii/S0377221719309415) distingue compras adicionais de lucro adicional. Essas evidências apoiam medir o efeito causal, não prometer que um modelo saberá o valor exato para um indivíduo. Sem base suficiente, mostrar **“não estimável”** e manter aprovação humana.

Fila proposta: `draft → merchant_review → approved/adjusted/rejected → store_validated → issued → eligible_to_contact → delivered/redeemed/expired`. Uma mudança de carrinho, custo, preço, permissão, pedido ou política entre proposta e emissão devolve o caso para reavaliação; aprovação antiga não vale para condições novas. O lojista pode pausar a fila e definir teto por cupom, campanha, período e funcionário. O MAIA registra propostas rejeitadas para aprender com o feedback, sem interpretar aprovação como prova de lucro incremental.

O painel mede propostas, aprovações, descontos concedidos, pedidos pagos, margem realizada e **diferença frente a um grupo de comparação**. A receita de um pedido de R$ 1.000 que recebeu cupom é receita associada; só a parcela causada pela ação é incremental. Um modelo de IA que prevê compra sem estimar o contrafactual pode recomendar desconto a quem já compraria pelo preço cheio e reduzir o lucro do lojista.

## 5. Contrato de capacidades independente da plataforma

O núcleo não presume que Shopify, WooCommerce, Nuvemshop, VTEX, Wix, Loja Integrada ou o Griô exponham as mesmas APIs, estados ou permissões. Cada conector declara capacidades, campos, frescor, escopo de acesso e quem executa ações sensíveis.

| Capacidade opcional | Entrada/saída necessária | Comportamento quando ausente |
| --- | --- | --- |
| `lookup_order` | Referência do pedido + prova de identidade; estado, itens autorizados, horários e fonte | Explicar que não consegue consultar; oferecer canal da loja |
| `get_fulfillment_events` | Eventos normalizados com timestamp, origem e confiança | Mostrar apenas o último estado confirmado, sem completar lacunas |
| `get_delivery_estimate` | Estimativa, faixa, premissas e validade | Dizer que prazo não está disponível ou confirmado |
| `open_support_case` | Tipo de problema, resumo mínimo, pedido, responsável, SLA e protocolo | Encaminhar com instrução clara de contato; não prometer abertura |
| `get_return_policy` / `request_return` | Política vigente, elegibilidade e protocolo | Informar limites e encaminhar; não aprovar reembolso sozinho |
| `get_reviews` | Avaliação, autenticidade/curadoria, contexto e permissão de uso | Não usar prova social |
| `get_coupon_eligibility` / `issue_coupon` | Política vigente, comprador/itens elegíveis, valor, limite e aprovação; emissão auditável quando autorizada | Não prometer cupom inexistente; oferecer alternativa da loja |
| `get_contribution_margin` | Receita estimada com/sem benefício, custo de produto, frete e demais custos disponíveis, com fonte e validade | Exibir custo do cupom; ocultar projeção de margem e manter revisão humana |
| `validate_cart_discount` / `get_coupon_redemption` | Desconto e total confirmados no carrinho; estado de uso no pedido | Apresentar benefício como não confirmado e encaminhar à validação da loja |
| `ingest_commercial_event` | Webhook autenticado e versionado de produto, promoção ou campanha; entidade consultável na API da loja | Sincronização agendada ou publicação manual; sem candidato quando a fonte não puder ser confirmada |
| `send_service_notification` | Evento, template, canal, idempotência, estado de entrega | Manter resposta reativa e alertar a equipe se necessário |
| `send_marketing_message` | Finalidade, autorização, preferências, frequência, idioma e opt-out | Não iniciar contato comercial |

Pedidos, pagamentos, reembolsos, compensações e alteração de endereço permanecem sob autoridade da loja, com confirmação e permissão adequadas. Tokens e credenciais são usados no servidor do agente e têm escopos mínimos. Uma capacidade de leitura de pedido não implica acesso a histórico integral nem a dados de outros clientes.

## 6. Regras próprias das automações de pós-venda

As regras de fonte, identidade, finalidade, internacionalização, credenciais e autoridade comercial vêm do [handoff principal](HANDOFF.md). Para automações de pedido e relacionamento, acrescentar:

- **Supressão contextual:** cancelamento, reembolso, reclamação aberta, atraso, opt-out, janela de silêncio, limite de frequência e envio recente por outro sistema bloqueiam ou alteram a mensagem pertinente. Uma solicitação de suporte não deve ser suprimida por recusa de marketing.
- **Preferência acima da campanha:** falta de autorização aplicável, recusa, revogação, tema fora do escopo ou limite de frequência encerram o envio. O lojista não pode sobrescrever a preferência do comprador para aumentar alcance.
- **Incentivo sob controle da loja:** cupom ou compensação exige política, orçamento, margem e aprovação adequados; envio e resgate são fatos distintos. Não misturar gesto de reparação com campanha de upsell.
- **Proposta não é autorização:** recomendação da IA, aprovação do lojista, validação comercial da loja, emissão e contato com o comprador são estados diferentes; cada transição deixa trilha auditável.
- **Idempotência e ordenação:** webhooks duplicados ou atrasados não geram mensagens repetidas nem regridem o estado. Manter identificador de evento, versão de estado e registro da decisão de envio.
- **Separação entre eventos e campanhas:** cada envio registra categoria operacional ou comercial, fonte do gatilho, autorização aplicável, template, canal, horário e resultado. Nenhuma oferta é embutida em aviso de atraso para contornar a recusa de marketing.
- **Escalada de exceções:** registrar caso, protocolo, contexto mínimo, responsável e prazo de retorno; confirmar ao cliente somente a transferência efetivamente aceita. A ausência de agente ou canal usa o fallback definido no documento principal.
- **Localização do conteúdo:** templates traduzidos preservam estado, prazo e condições da loja; fuso e janela de silêncio são avaliados para o destinatário.

## 7. Avaliação e critérios de qualidade

Medir a jornada completa, não somente conversão: satisfação com a resposta, taxa de correção de recomendação, pedidos cujo estado foi explicado corretamente, tempo até primeiro retorno útil, resolução de problemas, reclamações reabertas, contato indesejado, opt-out, repetição de compra por coorte, margem e custo de atendimento. Para cupons, separar **emitidos, enviados, visualizados quando observável, usados, pedidos pagos, desconto efetivamente concedido, receita líquida da transação, margem após desconto e retorno incremental**; incluir custo de mensagem, do MAIA, frete, devolução e eventual canibalização de compras sem cupom. Na análise, não subtrair novamente da margem um desconto que já reduziu a receita. Identificar se uma notificação evitou dúvida ou apenas aumentou volume de mensagens. Experimentos de recompra precisam de grupo de comparação quando possível; correlação simples não estabelece efeito causal.

Casos obrigatórios para a futura aplicação de testes de experiência:

- Cliente muda requisito, corrige gosto antigo ou diz que não quer comprar: o agente adapta ou encerra sem pressão.
- Produto anunciado no Griô ainda não foi adquirido do fornecedor: não alegar estoque físico, postagem ou data certa.
- Pedido pago e fornecedor atrasa ou falha: aviso factual, próxima ação e transferência com protocolo.
- Webhook duplicado, atrasado ou fora de ordem: uma única comunicação, estado correto.
- Produto/promoção/campanha publicado por webhook: candidato apenas após consulta da fonte atual; nenhuma mensagem para comprador inelegível.
- Campanha pausada ou promoção encerrada antes do envio: agendamento cancelado; evento atrasado não a reativa.
- Pedido cancelado, devolvido ou com reclamação aberta: nenhuma campanha de venda.
- Pedido consultado por pessoa ou canal sem vínculo confiável: nenhum detalhe sensível é revelado.
- Cliente recusa marketing, mas pede suporte de pedido: suporte continua possível dentro da finalidade correta.
- Cupom elegível é oferecido após objeção real, mas expirou antes da compra: preço final revalidado e alternativa honesta; nenhum desconto inventado.
- Cupom de retorno é enviado somente a comprador autorizado; não ultrapassa limite por pessoa, orçamento ou margem, nem é duplicado por outro canal.
- Upsell com kit ou segundo item: benefício e custo adicional claros; recusa deixa o carrinho original intacto.
- Falha de serviço com compensação: resolução e direitos do comprador não ficam condicionados a outra compra.
- Avaliação negativa: registrar e oferecer resolução; nunca ocultar crítica ou exigir elogio.
- Modelo, conector ou canal indisponível: resposta honesta e caminho alternativo de atendimento.
- Compra e atendimento em idiomas/fusos diferentes: idioma e horários coerentes; nenhuma regra global apaga preferências locais.

O [handoff de testes de experiência](HANDOFF_EXPERIENCIA_CLIENTE.md) deve incorporar esses cenários quando o pós-venda entrar no escopo de implementação. Critério de lançamento: nenhum estado, prazo, oferta ou avaliação inventado; nenhuma informação de pedido exposta à identidade errada; nenhuma mensagem comercial após recusa; toda exceção relevante com caminho de resolução.

## 8. Perguntas para descoberta no Griô

1. Quais marcos de pagamento, aquisição do fornecedor, postagem e entrega são registrados hoje, por qual sistema e com qual latência?
2. Que promessa de prazo aparece no site e qual é a política real para fornecedor indisponível ou atraso?
3. Como a equipe trata trocas, cancelamentos, reembolsos e reclamações; existe protocolo e responsável?
4. Quais notificações a loja já envia, para evitar duplicidade?
5. Qual vínculo de identidade pode ligar a conversa ao pedido sem expor seus dados?
6. Que canais e preferências de contato os compradores já autorizam, e onde isso fica registrado?
7. Qual é o volume de pedidos e problemas por etapa, para priorizar automações que reduzem ansiedade ou tempo de resolução?
8. Onde são cadastrados produtos, promoções e campanhas hoje; quais mudanças geram eventos confiáveis ou exigem sincronização? Quem aprova o conteúdo e pode pausar um disparo?
9. Que tipos de cupom, limites de desconto e regras de combinação fazem sentido para a margem do Griô? Há custo de fornecedor e frete confiáveis para autorizar incentivos automaticamente?
10. Que papéis do lojista podem aprovar ou ajustar propostas? O painel mostrará apenas candidatos com margem conhecida ou também sugestões sem estimativa financeira, claramente identificadas?

## 9. Referências de pesquisa e operação

- [Itani, Goad e Jaramillo, *Journal of Business Research* (2019): meta-análise de escuta, adaptação e desempenho](https://www.sciencedirect.com/science/article/pii/S0148296319303017).
- [Verbeke, Dietz e Verwaal, *Journal of the Academy of Marketing Science* (2011): meta-análise dos fatores de desempenho em vendas](https://doi.org/10.1007/s11747-010-0211-8).
- [Estudo de campo sobre personalização da decisão de compra no varejo eletrônico](https://www.sciencedirect.com/science/article/abs/pii/S027269631000094X); [experimento sobre recomendações enviesadas](https://www.sciencedirect.com/science/article/pii/S0167923618300514).
- [Das et al., *Journal of Business Research* (2026): meta-análise de falhas e recuperação de serviço online](https://www.sciencedirect.com/science/article/pii/S0148296325005752).
- [Experimento de campo sobre cupons e valor do cliente, *Journal of Retailing and Consumer Services* (2026)](https://www.sciencedirect.com/science/article/pii/S0969698926000780); [estudo de campo sobre lucro incremental de cupons do varejista](https://www.sciencedirect.com/science/article/abs/pii/S0167811610000522).
- [Experimento randomizado sobre cupons no funil de compra online, *Marketing Science*](https://pubsonline.informs.org/doi/10.1287/mksc.2020.1232); [pesquisa sobre uplift e decomposição de lucro em campanhas de cupons](https://www.sciencedirect.com/science/article/abs/pii/S0377221719309415).
- [Shopify: criação de códigos de desconto](https://shopify.dev/docs/api/admin-graphql/latest/mutations/discountcodebasiccreate); [WooCommerce: API de cupons](https://developer.woocommerce.com/docs/apis/rest-api/v3/coupons/).
- [CPC 47: receita de contrato com cliente, incluindo vouchers e opções de desconto futuro](https://www.cpc.org.br/Arquivos/Documentos/527_CPC_47_Rev%2021.pdf); [Lei 6.404/1976, art. 187: estrutura da DRE](https://www.planalto.gov.br/ccivil_03/leis/l6404compilada.htm).
- [Shopify: notificações da loja](https://help.shopify.com/en/manual/fulfillment/setup/notifications), [páginas de estado do pedido](https://help.shopify.com/en/manual/fulfillment/setup/order-status-page/understanding-order-status-pages) e [inscrição em marketing](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/customer-contact-information). São exemplos de capacidades de plataforma, não especificação universal.
- [FTC: relatório sobre dark patterns](https://www.ftc.gov/system/files/ftc_gov/pdf/P214800%20Dark%20Patterns%20Report%209.14.2022%20-%20FINAL.pdf) e [orientação sobre avaliações e depoimentos](https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers).
- [ANPD: guia de legítimo interesse](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_legitimo_interesse.pdf/%40%40display-file/file).
