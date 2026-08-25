/* OLD LAB · Motor de rastreamento
   ---------------------------------------------------------------------------
   Zero dependências. Lê os IDs de assets/js/tracking-config.js.

   O que faz:
     1. Captura e guarda atribuição (UTMs, gclid/gbraid/wbraid, fbclid, referrer)
     2. Carrega Meta Pixel, GA4 e Google Ads SÓ se o ID estiver configurado
     3. Mede engajamento: profundidade de scroll, tempo na página, tempo engajado
     4. Mede o funil do formulário: início, etapa 1, envio, e os tempos entre eles
     5. Entrega tudo em OLDLAB_TRACK.contexto() para ir junto no payload do lead

   Deduplicação Pixel x Conversions API: todo Lead recebe um event_id único, que
   vai no pixel do navegador E no payload enviado ao Make. O Make usa o MESMO id
   na chamada server-side, então a Meta conta uma conversão só.
   --------------------------------------------------------------------------- */
(function (w, d) {
  'use strict';

  var cfg = w.OLDLAB_TRACKING || {};
  var CHAVE_PRIMEIRA = 'ol_atrib_primeira';
  var CHAVE_SESSAO = 'ol_atrib_sessao';
  var PARAMS_ATRIB = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term',
    'utm_content', 'utm_id', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'ttclid'];

  function log() {
    if (cfg.debug && w.console) {
      console.log.apply(console, ['[OLD LAB track]'].concat([].slice.call(arguments)));
    }
  }

  /* storage estoura em aba anônima ou com cookies bloqueados: nunca quebrar a página */
  function ler(store, chave) {
    try { return JSON.parse(w[store].getItem(chave)); } catch (e) { return null; }
  }
  function gravar(store, chave, valor) {
    try { w[store].setItem(chave, JSON.stringify(valor)); } catch (e) { log('storage indisponivel'); }
  }
  function cookie(nome) {
    var m = d.cookie.match('(^|;)\\s*' + nome + '\\s*=\\s*([^;]+)');
    return m ? m.pop() : '';
  }
  function agora() { return Date.now(); }
  function segundos(ms) { return Math.round(ms / 100) / 10; }

  function idUnico() {
    try {
      if (w.crypto && w.crypto.randomUUID) { return w.crypto.randomUUID(); }
    } catch (e) { /* segue para o fallback */ }
    return 'ol-' + agora().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  /* ======================= 1. ATRIBUIÇÃO ======================= */
  var atribuicao = (function () {
    var busca = {};
    try {
      var qs = new w.URLSearchParams(w.location.search);
      PARAMS_ATRIB.forEach(function (p) {
        var v = qs.get(p);
        if (v) { busca[p] = v.slice(0, 255); }
      });
    } catch (e) { log('URLSearchParams indisponivel'); }

    var temParametro = Object.keys(busca).length > 0;
    var refExterno = !!d.referrer && d.referrer.indexOf(w.location.hostname) === -1;

    var toque = {
      capturado_em: agora(),
      pagina_entrada: w.location.pathname,
      referrer: d.referrer ? d.referrer.slice(0, 255) : ''
    };
    PARAMS_ATRIB.forEach(function (p) { if (busca[p]) { toque[p] = busca[p]; } });

    /* origem legível mesmo sem UTM, para o comercial não ficar cego */
    if (busca.utm_source) { toque.origem_inferida = busca.utm_source; }
    else if (busca.gclid || busca.gbraid || busca.wbraid) { toque.origem_inferida = 'google_ads'; }
    else if (busca.fbclid) { toque.origem_inferida = 'meta_ads'; }
    else if (refExterno) { toque.origem_inferida = 'referral'; }
    else if (!d.referrer) { toque.origem_inferida = 'direto'; }
    else { toque.origem_inferida = 'interno'; }

    /* primeiro toque: grava só se não existe ou se expirou */
    var primeira = ler('localStorage', CHAVE_PRIMEIRA);
    var validade = (cfg.diasAtribuicao || 90) * 86400000;
    if (!primeira || (agora() - primeira.capturado_em) > validade) {
      primeira = toque;
      gravar('localStorage', CHAVE_PRIMEIRA, primeira);
      log('primeiro toque', primeira.origem_inferida);
    }

    /* último toque: atualiza quando a visita traz parâmetro novo ou veio de fora */
    var sessao = ler('sessionStorage', CHAVE_SESSAO);
    if (!sessao || temParametro || refExterno) {
      sessao = toque;
      gravar('sessionStorage', CHAVE_SESSAO, sessao);
    }

    return { primeira: primeira, ultima: sessao, url: busca };
  }());

  /* ======================= 2. IDENTIFICADORES META ======================= */
  /* _fbp e _fbc são cookies do Pixel. O _fbc só nasce quando a URL trouxe fbclid;
     enquanto o pixel não escreve, montamos no formato oficial para não perder o
     casamento de conversão na API. */
  function fbp() { return cookie('_fbp'); }
  function fbc() {
    var c = cookie('_fbc');
    if (c) { return c; }
    var id = atribuicao.url.fbclid || (atribuicao.ultima && atribuicao.ultima.fbclid);
    return id ? 'fb.1.' + agora() + '.' + id : '';
  }

  /* GA4 server-side (Measurement Protocol) precisa do MESMO client_id do navegador,
     senao o Make cria um usuario novo e a sessao nao costura. O id vive no cookie _ga
     no formato GA1.1.<client_id>. A sessao vive em _ga_<ID sem o G->, campo 3. */
  function gaClientId() {
    var c = cookie('_ga');
    if (!c) { return ''; }
    var partes = c.split('.');
    return partes.length >= 4 ? partes.slice(-2).join('.') : '';
  }
  function gaSessionId() {
    if (!cfg.ga4Id) { return ''; }
    /* cookie: GS2.1.s<session_id>$o<n>$g<n>$t<ts>... O id e so o numero apos o "s". */
    var c = cookie('_ga_' + cfg.ga4Id.replace(/^G-/, ''));
    var m = c && c.match(/(?:^|\.)s(\d+)/);
    return m ? m[1] : '';
  }

  /* ======================= 3. CARREGAMENTO DOS VENDORS ======================= */
  /* Trafego de preview e de localhost NAO pode contaminar os relatorios do cliente.
     Fora dos dominios de producao o motor continua medindo (util para QA), mas nao
     carrega Pixel nem GA4. Lista vazia = liberado em qualquer dominio. */
  var listaDominios = cfg.dominiosProducao || [];
  var ehProducao = listaDominios.length === 0 || listaDominios.indexOf(w.location.hostname) !== -1;
  var temGoogle = !!(cfg.ga4Id || cfg.googleAdsId) && ehProducao;

  function carregarMetaPixel() {
    if (!cfg.metaPixelId) { log('Meta Pixel sem ID: nao carregado'); return; }
    if (!ehProducao) { log('fora de producao (' + w.location.hostname + '): Pixel nao carregado'); return; }
    /* snippet oficial da Meta: a fila fbq existe antes do script chegar */
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) { return; }
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) { f._fbq = n; }
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = true; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(w, d, 'script', 'https://connect.facebook.net/en_US/fbevents.js'));
    w.fbq('init', cfg.metaPixelId);
    w.fbq('track', 'PageView');
    log('Meta Pixel carregado', cfg.metaPixelId);
  }

  function carregarGoogle() {
    w.dataLayer = w.dataLayer || [];
    if (!w.gtag) {
      w.gtag = function () { w.dataLayer.push(arguments); };
    }
    if (!temGoogle) { log('GA4/Ads sem ID: gtag nao carregado (dataLayer segue ativo)'); return; }
    var alvo = cfg.ga4Id || cfg.googleAdsId;
    var s = d.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(alvo);
    d.head.appendChild(s);
    w.gtag('js', new Date());
    if (cfg.ga4Id) { w.gtag('config', cfg.ga4Id); }
    if (cfg.googleAdsId) { w.gtag('config', cfg.googleAdsId); }
    log('Google carregado', { ga4: cfg.ga4Id, ads: cfg.googleAdsId });
  }

  /* ======================= 4. DISPARO DE EVENTOS ======================= */
  /* Nomes em snake_case (padrão GA4). Na Meta, só PageView, Lead e Contact são
     eventos padrão; o resto vai como evento customizado. */
  var META_PADRAO = { lead: 'Lead', contato: 'Contact' };

  function limpar(params) {
    var dados = {};
    for (var k in params) {
      if (params.hasOwnProperty(k) && params[k] !== undefined && params[k] !== null && params[k] !== '') {
        dados[k] = params[k];
      }
    }
    return dados;
  }

  function evento(nome, params, opcoes) {
    var dados = limpar(params || {});
    opcoes = opcoes || {};

    w.dataLayer = w.dataLayer || [];
    var carga = { event: nome };
    for (var k in dados) { if (dados.hasOwnProperty(k)) { carga[k] = dados[k]; } }
    w.dataLayer.push(carga);

    if (w.gtag && temGoogle) { w.gtag('event', nome, dados); }

    if (w.fbq) {
      var padrao = META_PADRAO[nome];
      var extras = opcoes.eventID ? { eventID: opcoes.eventID } : undefined;
      if (padrao) { w.fbq('track', padrao, dados, extras); }
      else { w.fbq('trackCustom', nome, dados, extras); }
    }
    log('evento', nome, dados);
  }

  /* ======================= 5. ENGAJAMENTO ======================= */
  var engajamento = (function () {
    var inicio = agora();
    var msVisivel = 0, msEngajado = 0;
    var ultimoTique = agora();
    var ultimaInteracao = agora();
    var scrollMax = 0;
    var marcosScrollFeitos = {}, marcosTempoFeitos = {};
    var secoesVistas = {};

    function tique() {
      var t = agora();
      var delta = t - ultimoTique;
      ultimoTique = t;
      /* delta absurdo = aba suspensa ou máquina dormiu: não contabilizar */
      if (delta < 0 || delta > 5000) { return; }
      if (d.visibilityState === 'hidden') { return; }
      msVisivel += delta;
      if ((t - ultimaInteracao) < (cfg.limiteOcioso || 60) * 1000) { msEngajado += delta; }

      (cfg.marcosTempo || []).forEach(function (s) {
        if (msEngajado >= s * 1000 && !marcosTempoFeitos[s]) {
          marcosTempoFeitos[s] = true;
          evento('tempo_engajado', { segundos: s, pagina: w.location.pathname });
        }
      });
    }
    w.setInterval(tique, 1000);

    ['mousemove', 'keydown', 'scroll', 'touchstart', 'click'].forEach(function (ev) {
      w.addEventListener(ev, function () { ultimaInteracao = agora(); }, { passive: true });
    });

    function medirScroll() {
      var alturaDoc = Math.max(d.body.scrollHeight, d.documentElement.scrollHeight);
      var rolavel = alturaDoc - w.innerHeight;
      var topo = w.pageYOffset || d.documentElement.scrollTop || 0;
      var pct = rolavel > 0 ? Math.round((topo / rolavel) * 100) : 100;
      pct = Math.max(0, Math.min(100, pct));
      if (pct > scrollMax) { scrollMax = pct; }
      (cfg.marcosScroll || []).forEach(function (m) {
        if (scrollMax >= m && !marcosScrollFeitos[m]) {
          marcosScrollFeitos[m] = true;
          evento('scroll_profundidade', { percentual: m, pagina: w.location.pathname });
        }
      });
    }
    var agendado = false;
    w.addEventListener('scroll', function () {
      if (agendado) { return; }
      agendado = true;
      w.requestAnimationFrame(function () { agendado = false; medirScroll(); });
    }, { passive: true });

    /* seções vistas: só conta o que ficou de fato metade na tela */
    function observarSecoes() {
      if (!w.IntersectionObserver) { return; }
      var obs = new w.IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) {
          var id = e.target.id || e.target.getAttribute('data-track-secao');
          if (!id || secoesVistas[id]) { return; }
          if (e.isIntersecting && e.intersectionRatio >= 0.5) {
            secoesVistas[id] = true;
            evento('secao_vista', { secao: id, pagina: w.location.pathname });
          }
        });
      }, { threshold: [0.5] });
      var alvos = d.querySelectorAll('section[id], [data-track-secao]');
      for (var i = 0; i < alvos.length; i++) { obs.observe(alvos[i]); }
    }

    /* ao sair, manda o resumo. visibilitychange é o único confiável no mobile. */
    var resumoEnviado = false;
    function enviarResumo() {
      if (resumoEnviado) { return; }
      resumoEnviado = true;
      evento('resumo_pagina', {
        pagina: w.location.pathname,
        scroll_max_pct: scrollMax,
        tempo_visivel_s: segundos(msVisivel),
        tempo_engajado_s: segundos(msEngajado),
        secoes_vistas: Object.keys(secoesVistas).length
      });
    }
    d.addEventListener('visibilitychange', function () {
      if (d.visibilityState === 'hidden') { enviarResumo(); }
    });
    w.addEventListener('pagehide', enviarResumo);

    function iniciar() { medirScroll(); observarSecoes(); }
    if (d.readyState === 'loading') { d.addEventListener('DOMContentLoaded', iniciar); }
    else { iniciar(); }

    return {
      dados: function () {
        return {
          scroll_max_pct: scrollMax,
          tempo_visivel_s: segundos(msVisivel),
          tempo_engajado_s: segundos(msEngajado),
          tempo_na_pagina_s: segundos(agora() - inicio),
          secoes_vistas: Object.keys(secoesVistas).join(',')
        };
      }
    };
  }());

  /* ======================= 6. FUNIL DO FORMULÁRIO ======================= */
  var funil = (function () {
    var tInicio = agora();
    var tFormStart = 0, tEtapa1 = 0, tEnvio = 0;

    function marcarInicio(origem) {
      if (tFormStart) { return; }
      tFormStart = agora();
      evento('form_inicio', {
        pagina: w.location.pathname,
        campo_origem: origem || '',
        tempo_ate_inicio_s: segundos(tFormStart - tInicio)
      });
    }

    function ligar() {
      var forms = d.querySelectorAll('[data-lead-form]');
      for (var i = 0; i < forms.length; i++) {
        (function (form) {
          function talvezIniciar(ev) {
            if (ev.target && ev.target.name && ev.target.name !== 'website') {
              marcarInicio(ev.target.name);
            }
          }
          form.addEventListener('focusin', talvezIniciar);
          form.addEventListener('change', talvezIniciar);

          var proximo = form.querySelector('[data-step-next]');
          if (!proximo) { return; }
          proximo.addEventListener('click', function () {
            /* só conta quando a etapa realmente avançou (o handler valida antes) */
            w.setTimeout(function () {
              var etapa2 = form.querySelector('[data-step="2"]');
              if (!etapa2 || !etapa2.classList.contains('is-active') || tEtapa1) { return; }
              tEtapa1 = agora();
              var f = form.querySelector('[name="faturamento_mensal"]');
              var t = form.querySelector('[name="investe_trafego"]');
              evento('form_etapa_1', {
                pagina: w.location.pathname,
                faturamento: f ? f.value : '',
                investe_trafego: t ? t.value : '',
                tempo_etapa_1_s: segundos(tEtapa1 - (tFormStart || tInicio))
              });
            }, 60);
          });
        }(forms[i]));
      }
    }
    if (d.readyState === 'loading') { d.addEventListener('DOMContentLoaded', ligar); }
    else { ligar(); }

    return {
      marcarEnvio: function () { tEnvio = agora(); },
      dados: function () {
        var fim = tEnvio || agora();
        return {
          tempo_ate_form_s: tFormStart ? segundos(tFormStart - tInicio) : 0,
          tempo_preenchimento_s: tFormStart ? segundos(fim - tFormStart) : 0,
          tempo_total_s: segundos(fim - tInicio),
          chegou_etapa_2: tEtapa1 ? 'sim' : 'nao'
        };
      }
    };
  }());

  /* ======================= 7. API PÚBLICA ======================= */
  var eventIdLead = idUnico();

  function contexto() {
    var p = atribuicao.primeira || {};
    var u = atribuicao.ultima || {};
    var ctx = {
      /* deduplicação com a Conversions API: o Make DEVE reusar este id */
      event_id: eventIdLead,
      event_source_url: w.location.href,
      /* identificadores de anúncio */
      fbp: fbp(),
      fbc: fbc(),
      ga_client_id: gaClientId(),
      ga_session_id: gaSessionId(),
      gclid: u.gclid || p.gclid || '',
      gbraid: u.gbraid || p.gbraid || '',
      wbraid: u.wbraid || p.wbraid || '',
      fbclid: u.fbclid || p.fbclid || '',
      msclkid: u.msclkid || p.msclkid || '',
      /* atribuição */
      utm_source: u.utm_source || '',
      utm_medium: u.utm_medium || '',
      utm_campaign: u.utm_campaign || '',
      utm_term: u.utm_term || '',
      utm_content: u.utm_content || '',
      utm_id: u.utm_id || '',
      origem_ultima: u.origem_inferida || '',
      origem_primeira: p.origem_inferida || '',
      primeira_pagina: p.pagina_entrada || '',
      primeiro_referrer: p.referrer || '',
      referrer: d.referrer || '',
      /* contexto técnico, que o Make usa para montar a CAPI */
      user_agent: navigator.userAgent,
      idioma: navigator.language || '',
      resolucao: w.screen ? (w.screen.width + 'x' + w.screen.height) : '',
      dispositivo: (w.matchMedia && w.matchMedia('(pointer: coarse)').matches) ? 'mobile' : 'desktop'
    };
    var e = engajamento.dados();
    for (var a in e) { if (e.hasOwnProperty(a)) { ctx[a] = e[a]; } }
    var f = funil.dados();
    for (var b in f) { if (f.hasOwnProperty(b)) { ctx[b] = f[b]; } }
    return ctx;
  }

  /* O que PODE virar parametro de evento no Pixel e no GA4. Allowlist, nao
     blocklist: dado pessoal fica de fora por construcao, e identificadores
     internos (fbp, ga_client_id, user_agent) tambem, porque so servem para o
     nosso endpoint e sujariam o schema de custom_data da Meta. */
  var PARAMS_PUBLICOS = ['faturamento_mensal', 'investe_trafego', 'lead_source'];

  function ehParamPublico(chave) {
    for (var i = 0; i < PARAMS_PUBLICOS.length; i++) {
      if (PARAMS_PUBLICOS[i] === chave) { return true; }
    }
    return false;
  }

  /* Envia a conversao para o endpoint PHP do proprio dominio, que fala com a
     Meta CAPI e com o GA4 Measurement Protocol usando os tokens do servidor.
     keepalive mantem a requisicao viva se a pagina navegar logo depois. */
  function enviarServidor(nomeEvento, dados) {
    if (!cfg.endpointServidor || !ehProducao) {
      log('server-side inativo', { endpoint: !!cfg.endpointServidor, producao: ehProducao });
      return;
    }
    var carga = contexto();
    carga.event_name = nomeEvento;
    carga.pagina = w.location.pathname;
    if (dados) {
      for (var k in dados) {
        if (dados.hasOwnProperty(k) && k !== 'website') { carga[k] = dados[k]; }
      }
    }
    try {
      w.fetch(cfg.endpointServidor, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(carga),
        keepalive: true,
        credentials: 'same-origin'
      }).then(function (r) {
        log('server-side', r.status);
      })['catch'](function (e) {
        /* falha aqui nunca pode afetar o visitante: o lead ja esta no CRM */
        log('server-side falhou', e);
      });
    } catch (e) { log('fetch indisponivel', e); }
  }

  function lead(dados) {
    funil.marcarEnvio();
    var ctx = contexto();
    /* parametros do evento client-side: sem nenhum dado pessoal */
    var params = {
      pagina: w.location.pathname,
      origem_ultima: ctx.origem_ultima,
      utm_campaign: ctx.utm_campaign,
      tempo_total_s: ctx.tempo_total_s,
      tempo_preenchimento_s: ctx.tempo_preenchimento_s,
      scroll_max_pct: ctx.scroll_max_pct
    };
    if (dados) {
      for (var k in dados) {
        if (dados.hasOwnProperty(k) && ehParamPublico(k)) { params[k] = dados[k]; }
      }
    }
    /* Meta: Lead do navegador com o event_id que o servidor vai reusar */
    evento('lead', params, { eventID: eventIdLead });
    /* GA4 usa o nome canônico de conversão */
    if (w.gtag && cfg.ga4Id) { w.gtag('event', 'generate_lead', limpar(params)); }
    /* Google Ads: a conversão só dispara com o rótulo configurado */
    if (w.gtag && cfg.googleAdsLeadLabel) {
      w.gtag('event', 'conversion', { send_to: cfg.googleAdsLeadLabel });
    }
    /* camada server-side: nao bloqueavel, com IP real e dados hasheados no PHP */
    enviarServidor('Lead', dados);
    return eventIdLead;
  }

  carregarMetaPixel();
  carregarGoogle();

  w.OLDLAB_TRACK = {
    evento: evento,
    contexto: contexto,
    lead: lead,
    enviarServidor: enviarServidor,
    eventId: function () { return eventIdLead; },
    versao: '1.0.0'
  };
  log('motor pronto', { meta: !!cfg.metaPixelId, ga4: !!cfg.ga4Id, ads: !!cfg.googleAdsId });
}(window, document));
