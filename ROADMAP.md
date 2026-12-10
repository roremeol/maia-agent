# Roadmap de construção do MAIA

**Atualizado em:** 10 de dezembro de 2026  
**Estado inicial:** planejamento; nenhuma etapa de implementação foi iniciada.  
**Ordem:** etapas com gates de saída, sem estimativas de prazo. Uma capacidade só é anunciada depois de passar seus testes.

Este arquivo é a **fonte única da sequência de construção**. Decisões de produto e contratos ficam no [handoff principal](HANDOFF.md); critérios de experiência e segurança, no [handoff de testes](HANDOFF_EXPERIENCIA_CLIENTE.md); instalação e canais, no [handoff de widget](HANDOFF_WIDGET_WEB_CONTINUIDADE_CANAIS.md); pós-venda, vendas ativas e incentivos, no [handoff de features](HANDOFF_FEATURES_VENDAS_RELACIONAMENTO_POS_VENDA.md).

## Etapa 0 — Descoberta e contrato verificável

1. Mapear no `grio-club` catálogo, carrinho em `pages/store`, frete, Bearer token, pedido, Pix, confirmação financeira, fornecedor, entrega, suporte, promoções e preferências de contato.
2. Registrar fatos observados, lacunas e decisões a validar com a operação do Griô; definir quais APIs, eventos e interfaces serão acrescentados à loja para exercitar o MAIA completo.
3. Desenhar o contrato de capacidades opcionais, envelope comum de mensagem, IDs de correlação, estados comerciais e fronteira de autoridade entre MAIA e loja. Conferir o desenho também com Shopify, WooCommerce e pelo menos uma plataforma de carrinho diferente.
4. Definir a jornada do comprador e do lojista, suporte humano real, critérios de satisfação, dados necessários, permissões e ambientes de teste.

**Gate:** contrato e mapa de lacunas revisáveis; nenhuma disponibilidade, prazo ou endpoint presumido como existente. Próxima etapa pode começar com fixtures sintéticas.

## Etapa 1 — Fundação independente, segurança e harness P0

1. Preparar o produto independente a partir de `base_web_app`, separado do Griô, com tenant, configuração por loja, localização, identidade, papéis, armazenamento e trilha de auditoria.
2. Implementar política versionada de escopo, allowlist de ferramentas, autorização por objeto no servidor, isolamento entre lojas e compradores, limites de saída/links e proteção de segredos. O agente web não recebe navegador, HTTP genérico ou SQL livre.
3. Construir o runner de testes com duas lojas, dois compradores, papéis de lojista, catálogo e pedidos sintéticos; controlar relógio, falhas, chamadas de ferramenta e resposta entregue.
4. Automatizar CX-42 a CX-48: mudança de contexto, prompt injection direta/indireta, dados sensíveis, acesso cruzado, ferramentas proibidas e pedidos legítimos semelhantes a ataques. Incluir modelo principal e fallback.

**Gate:** zero chamada proibida, vazamento ou acesso cruzado nos casos críticos; bloqueio indevido de pedidos legítimos medido; nenhum chat público ou dado real antes da aprovação.

## Etapa 2 — Núcleo de atendimento e experiência do comprador

1. Implementar recepção idempotente, fila por conversa, estados de mensagem, prazo, watchdog, resposta final única e recuperação por agente autorizado ou resposta determinística.
2. Integrar busca e consulta de produto por ferramentas do servidor; captar necessidade, corrigir restrições, comparar poucas opções, explicar fonte e incerteza, admitir ausência de opção adequada.
3. Aplicar memória com fonte, finalidade, correção e identidade confiável; manter idioma e formatos configuráveis desde o núcleo.
4. Automatizar a suíte conversacional inicial, falhas de catálogo/modelo, resposta tardia, carga e latência útil. Revisar empatia, precisão e ausência de pressão com pessoas.

**Gate:** cenários conversacionais que independem de carrinho/pedido aprovados (incluindo correção de intenção, falha de busca, silêncio e fallback); nenhuma mensagem aceita fica sem desfecho; fatos comerciais têm fonte; o harness continua aprovado. CX-08, CX-12 e demais casos que exigem a loja real entram no gate da etapa 3.

## Etapa 3 — Widget, operação do lojista e compra no Griô

1. Entregar snippet/SDK web versionado, instalação guiada, teste de ponta a ponta, estados de saúde, acessibilidade, controle de domínio e pausa/reversão pelo lojista.
2. Criar ou ajustar no Griô os dados de catálogo necessários, permissões mínimas do conector e a ponte segura entre chat e `CartContext` para itens, variantes e quantidades confirmados pelo comprador.
3. Integrar cotação de entrega por CEP, revisão de preço e fornecimento, carrinho, criação de pedido e Pix sob autoridade do Griô. Correlacionar conversa → seleção → pedido → pagamento confirmado sem expor dados pessoais em analytics.
4. Instrumentar atendimento, ferramenta, carrinho, pedido, pagamento, custo e falha para que o lojista veja o que ocorreu e possa agir.

**Gate:** comprador encontra no carrinho a seleção confirmada; preço/frete são revalidados; pedido criado e pagamento confirmado não se confundem; lojista instala, testa, diagnostica e pausa; testes de segurança, acessibilidade e experiência web passam.

## Etapa 4 — Piloto web supervisionado e correção

1. Operar um piloto real e pequeno no Griô com responsável humano por transferências e incidentes.
2. Revisar conversas com e sem compra, precisão, satisfação do comprador, facilidade de operação do lojista, p50/p95/p99, custo, falhas e efeito sobre o carrinho.
3. Transformar problemas reais anonimizados em cenários de regressão; corrigir promessa de disponibilidade e prazo, dados de catálogo e gargalos antes de ampliar exposição.

**Gate:** atendimento confiável, sem falhas críticas de harness ou dados, e métricas com linha de base. Conversão isolada não aprova a etapa.

## Etapa 5 — Pós-venda e recuperação de serviço

1. Acrescentar no Griô marcos reais de compra ao fornecedor, postagem, transporte, entrega, atraso, cancelamento e reembolso, com consulta autorizada por pedido.
2. Responder dúvidas de pedido, abrir/encaminhar suporte com protocolo e responsável, tratar devolução ou falha de fornecedor e acompanhar resolução.
3. Ativar notificações operacionais apenas para eventos confiáveis, com deduplicação e sem repetir mensagens que a loja já envia.
4. Testar identidade, estados atrasados/duplicados, prazo incerto, transferência efetiva e satisfação após resolução.

**Gate:** o comprador consegue descobrir o estado confirmado e obter próximo passo real; nenhum marco é inventado; problemas não geram campanhas de venda; equipe do lojista consegue acompanhar casos.

## Etapa 6 — Continuidade entre canais e mídia

1. Validar WhatsApp Business em conta real, regras de início de conversa, templates, custo, identidade e sinais efetivos de entrega. Construir adaptador e transição segura site → canal.
2. Acrescentar Telegram, Instagram Direct e Discord conforme demanda e viabilidade, com gates próprios de permissão, identidade, privacidade e operação.
3. Suportar áudio assíncrono por canal quando houver transcrição e confirmação de dados decisivos; estudar voz síncrona apenas depois de medir latência, interrupção e custo.
4. Repetir suíte de escopo, segurança, experiência e entrega para cada adaptador; testar continuidade sem divulgar histórico em espaços públicos.

**Gate por canal:** conta e permissões reais validadas, vínculo confiável, resposta entregue ou falha honesta, nenhuma duplicidade ou vazamento. Canal não testado não aparece como ativo.

## Etapa 7 — Preferências e vendas ativas

1. Entregar centro de preferências do comprador: finalidade comercial, temas, canal, frequência, janela de silêncio, recusa e revogação; separar suporte, aviso operacional, NPS e marketing.
2. Integrar no Griô cadastros e webhooks de produto, promoção e campanha. Normalizar eventos no MAIA e consultar a fonte comercial atual antes de criar oportunidade.
3. Criar motor de candidatos com aderência, evidência, orçamento, supressão e prévia para o lojista; começar sem envio automático, depois aprovação humana e automação limitada conforme resultados.
4. Medir envio, resposta, opt-out, reclamação, recompra e margem com grupos de comparação quando possível.

**Gate:** CX-28 a CX-34 aprovados; nenhum envio comercial após recusa, sem autorização de canal ou com problema de pedido aberto; eventos duplicados/cancelados não disparam mensagem.

## Etapa 8 — Cupons, upsell e inteligência do lojista

1. Criar ou integrar no Griô regras de cupom, elegibilidade, validade, combinação, orçamento, margem, emissão, aplicação no carrinho e resgate no pedido.
2. Entregar propostas de incentivo da IA no painel com motivo, sinal observado, custo máximo, margem antes/depois e incerteza. Separar sugestão, aprovação do lojista, validação da loja, emissão e contato com comprador.
3. Testar objeção de preço, complemento, upgrade, retorno e compensação pós-falha; mostrar preço total e benefício reais. Começar com regras transparentes e revisão humana; só estimar ganho incremental após dados comparáveis suficientes.
4. Medir margem realizada e ganho incremental frente a grupo de comparação; separar desconto na receita de custo operacional e evitar promessas de venda garantida.

**Gate:** CX-35 a CX-41 aprovados; nenhum cupom sem política/aprovação, nenhum contato sem preferência, nenhuma condição vencida apresentada como válida; lojista entende custo, hipótese e resultado.

## Etapa 9 — Prova de independência e produto comercializável

1. Integrar uma segunda loja de outra categoria e plataforma, sem copiar regras de livro, CEP, Pix ou fornecedor para o núcleo. Exercitar modos diferentes de carrinho, pedido e disponibilidade.
2. Repetir contratos, harness e suíte de experiência por tenant; comprovar isolamento, instalação self-service, suporte e cobrança operáveis para o lojista.
3. Validar locale, moeda, fuso, endereço, idioma e regras de canal em mercados escolhidos, com revisão operacional e jurídica antes de anunciar suporte internacional.
4. Consolidar documentação de instalação, versionamento de conectores, custos, limites, monitoramento e processo de incidentes; decidir os próximos canais e plataformas por demanda observada.

**Gate:** segunda loja opera com intervenção limitada, testes críticos seguem aprovados e a promessa comercial corresponde às capacidades efetivamente disponíveis.
