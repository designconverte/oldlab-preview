/* OLD LAB · Configuração de rastreamento (ARQUIVO ÚNICO)
   ---------------------------------------------------------------------------
   Este é o ÚNICO lugar para mexer em IDs de tracking. As 4 páginas leem daqui.
   Ao receber GA4 e Google Ads do cliente, preencha abaixo, suba o ?v= dos
   <script> nas páginas e publique. Nada mais precisa mudar.

   REGRA DE SEGURANÇA (inegociável)
   Só entram aqui IDs PÚBLICOS, que qualquer visitante já vê no navegador.
   NUNCA coloque neste arquivo (nem em nenhum outro do site):
     - Access Token da Meta Conversions API
     - api_secret do GA4 Measurement Protocol
     - qualquer chave de API
   Estes são SEGREDOS e vivem no cenário do Make, que é quem faz as chamadas
   server-side. Este repositório espelha para um repo PÚBLICO no GitHub Pages:
   um segredo aqui vaza para a internet inteira.
   Detalhes: docs/tracking.md
   --------------------------------------------------------------------------- */
window.OLDLAB_TRACKING = {

  /* ---- Meta (Facebook/Instagram) ---- */
  metaPixelId: '817380534031245',

  /* ---- Google Analytics 4 ---- (recebido do cliente em 25/08/2026)
     Formato: 'G-XXXXXXXXXX'. Vazio = GA4 não carrega e nada quebra. */
  ga4Id: 'G-EVN5JLD0WX',

  /* ---- Google Ads ---- (AGUARDANDO o cliente enviar)
     conversionId formato: 'AW-000000000'
     leadLabel formato: 'AW-000000000/AbC-D_efG12hIjKlM' (o rótulo de conversão
     de Lead; sem ele a conversão de Ads não dispara, mas o GA4 continua). */
  googleAdsId: '',
  googleAdsLeadLabel: '',

  /* ---- Endpoint server-side (PHP no proprio dominio) ----
     Recebe a conversao e reenvia para Meta CAPI e GA4 Measurement Protocol com
     os tokens, que ficam em ~/private/oldlab-tracking.php, fora do public_html
     e fora do git. Vazio = camada server-side desligada, e so o pixel funciona. */
  endpointServidor: '/api/evento.php',

  /* ---- Onde o rastreamento e REAL ----
     Pixel, GA4 e Ads so carregam nestes dominios. Isso impede que o preview
     publico (GitHub Pages) e o servidor local poluam os relatorios do cliente
     com trafego de teste. Para depurar fora deles, ligue debug: true. */
  dominiosProducao: ['oldlab.com.br', 'www.oldlab.com.br'],

  /* ---- Comportamento ---- */
  /* marcos de scroll (%) que viram evento */
  marcosScroll: [25, 50, 75, 90],
  /* marcos de tempo engajado (segundos) que viram evento */
  marcosTempo: [15, 30, 60, 120, 180],
  /* segundos sem nenhuma interação para considerar o visitante ocioso
     (o tempo ocioso não conta como tempo engajado) */
  limiteOcioso: 60,
  /* dias que a atribuição de primeiro toque sobrevive */
  diasAtribuicao: 90,

  /* liga logs no console para conferência. Deixe false em produção. */
  debug: false
};
