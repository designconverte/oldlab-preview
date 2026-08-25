/* ==========================================================================
   OLD LAB · Comportamentos compartilhados das landing pages
   GSAP + ScrollTrigger via CDN (carregados antes deste arquivo).
   Movimento segue o Style Guide: precisão, não espetáculo.
   ========================================================================== */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  document.documentElement.classList.remove('no-js');

  /* Estados iniciais de reveal só existem quando o motor de animação existe. */
  if (hasGsap && !reduceMotion) {
    document.documentElement.classList.add('js');
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  /* ---- Scroll suave (Lenis) integrado ao ScrollTrigger ----
     Desktop com inércia suave; touch mantém o nativo.
     Com prefers-reduced-motion ou sem a lib, cai no scroll nativo. */
  function initSmoothScroll() {
    if (reduceMotion || typeof window.Lenis === 'undefined') return null;
    document.documentElement.style.scrollBehavior = 'auto';
    var lenis = new window.Lenis({ duration: 1.15 });
    if (hasGsap) {
      lenis.on('scroll', window.ScrollTrigger.update);
      window.gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      window.gsap.ticker.lagSmoothing(0);
    } else {
      var raf = function (time) { lenis.raf(time); window.requestAnimationFrame(raf); };
      window.requestAnimationFrame(raf);
    }
    /* âncoras passam pelo Lenis, compensando o header fixo */
    document.addEventListener('click', function (ev) {
      var link = ev.target.closest('a[href^="#"]');
      if (!link || link.getAttribute('href').length < 2) return;
      var target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      ev.preventDefault();
      lenis.scrollTo(target, { offset: -96 });
    });
    return lenis;
  }

  /* ---- Header: fundo + blur após o scroll ---- */
  var header = document.querySelector('.site-header');
  function onScrollHeader() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', onScrollHeader, { passive: true });
  onScrollHeader();

  /* ---- Reveals: opacity 0→1 + translateY 24→0, 600ms, stagger 80ms ---- */
  function initReveals() {
    if (!hasGsap || reduceMotion) return;
    var groups = {};
    window.gsap.utils.toArray('[data-reveal]').forEach(function (el) {
      var key = el.getAttribute('data-reveal-group');
      if (key) {
        (groups[key] = groups[key] || []).push(el);
      } else {
        window.gsap.to(el, {
          opacity: 1, y: 0, duration: 0.6, ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 82%', once: true }
        });
      }
    });
    Object.keys(groups).forEach(function (key) {
      var els = groups[key];
      window.gsap.to(els, {
        opacity: 1, y: 0, duration: 0.6, ease: 'power2.out', stagger: 0.08,
        scrollTrigger: { trigger: els[0], start: 'top 82%', once: true }
      });
    });

    /* Título Bebas: revelação por máscara vertical (nunca letra por letra) */
    window.gsap.utils.toArray('[data-mask]').forEach(function (el) {
      window.gsap.to(el, {
        clipPath: 'inset(0 0 0% 0)', duration: 0.7, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        /* solta o clip no fim: acentos da 1a linha (É, Ê) sobem além da caixa
           com line-height 0.9 e seriam cortados por qualquer inset */
        onComplete: function () { window.gsap.set(el, { clipPath: 'none' }); }
      });
    });
  }

  /* ---- Contadores de métrica: count-up de 1.2s ---- */
  function initCounters() {
    var els = document.querySelectorAll('[data-count]');
    if (!els.length) return;
    if (!hasGsap || reduceMotion) {
      els.forEach(function (el) {
        el.textContent = (el.dataset.prefix || '') + el.dataset.count + (el.dataset.suffix || '');
      });
      return;
    }
    els.forEach(function (el) {
      var target = parseFloat(el.dataset.count);
      var prefix = el.dataset.prefix || '';
      var suffix = el.dataset.suffix || '';
      var obj = { v: 0 };
      window.gsap.to(obj, {
        v: target, duration: 1.2, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        onUpdate: function () {
          el.textContent = prefix + Math.round(obj.v) + suffix;
        }
      });
    });
  }

  /* ---- SB-001: seção com pin + scroll horizontal (desktop E mobile) ---- */
  function initHorizontalPin() {
    if (!hasGsap || reduceMotion) return;
    document.querySelectorAll('.hscroll').forEach(function (section) {
      var track = section.querySelector('.hscroll__track');
      if (!track) return;
      var distance = function () {
        return Math.max(0, track.scrollWidth - window.innerWidth);
      };
      var tween = window.gsap.to(track, {
        x: function () { return -distance(); },
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: function () { return '+=' + distance(); },
          scrub: true,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true
        }
      });
      /* Itens que já cabem na primeira tela revelam ANTES do pin (gatilho na
         própria seção, mais baixo na viewport); os demais revelam conforme
         entram pela direita durante o scroll horizontal. */
      var firstView = [];
      var laterItems = [];
      window.gsap.utils.toArray(track.querySelectorAll('.hscroll__item')).forEach(function (item) {
        if (item.offsetLeft < window.innerWidth * 0.9) firstView.push(item);
        else laterItems.push(item);
      });
      if (firstView.length) {
        window.gsap.from(firstView, {
          opacity: 0, y: 24, duration: 0.6, ease: 'power2.out', stagger: 0.08,
          scrollTrigger: { trigger: section, start: 'top 65%', once: true }
        });
      }
      laterItems.forEach(function (item) {
        window.gsap.from(item, {
          opacity: 0, y: 24, duration: 0.4, ease: 'power2.out',
          scrollTrigger: {
            trigger: item,
            containerAnimation: tween,
            start: 'left 98%',
            toggleActions: 'play none none reverse'
          }
        });
      });
    });
  }

  /* ---- Vídeos de depoimento: um por vez, pausa fora da viewport ---- */
  function initVideos() {
    var cards = document.querySelectorAll('.video-card');
    if (!cards.length) return;
    var videos = [];
    cards.forEach(function (card) {
      var video = card.querySelector('video');
      var playBtn = card.querySelector('.video-card__play');
      if (!video || !playBtn) return;
      videos.push(video);
      playBtn.addEventListener('click', function () {
        videos.forEach(function (v) { if (v !== video) v.pause(); });
        card.classList.add('is-playing');
        video.setAttribute('controls', '');
        video.play();
      });
      video.addEventListener('ended', function () {
        card.classList.remove('is-playing');
        video.removeAttribute('controls');
      });
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting && !entry.target.paused) entry.target.pause();
        });
      }, { threshold: 0.2 });
      videos.forEach(function (v) { io.observe(v); });
    }
  }

  /* ---- FAQ acordeão acessível ---- */
  function initFaq() {
    document.querySelectorAll('.faq-item').forEach(function (item) {
      var q = item.querySelector('.faq-item__q');
      var icon = item.querySelector('.faq-item__icon');
      if (!q) return;
      q.addEventListener('click', function () {
        var open = item.classList.toggle('is-open');
        q.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (icon) icon.textContent = open ? '−' : '+';
      });
    });
  }

  /* ---- Formulário de lead ----
     Config por página via window.OLDLAB_CONFIG:
       formEndpoint   URL de webhook/CRM que recebe o lead via POST JSON.
                      O ENDPOINT DEVE validar o payload no servidor; validação
                      client-side é UX, nunca segurança.
       whatsappNumber Ex.: '5511999999999'. Sem endpoint, o lead é enviado como
                      mensagem pré-preenchida no WhatsApp.
       redirectUrl    Página de obrigado (opcional). Sem ela, mostra sucesso inline. */
  function initLeadForm() {
    var cfg = window.OLDLAB_CONFIG || {};
    document.querySelectorAll('[data-lead-form]').forEach(function (form) {
      setupLeadForm(form, cfg);
    });
  }

  /* cada formulário da página é independente (páginas podem ter 2 capturas) */
  function setupLeadForm(form, cfg) {

    /* máscara simples de telefone BR */
    var phone = form.querySelector('[name="whatsapp"]');
    if (phone) {
      phone.addEventListener('input', function () {
        var d = phone.value.replace(/\D/g, '').slice(0, 11);
        var out = d;
        if (d.length > 2) out = '(' + d.slice(0, 2) + ') ' + d.slice(2);
        if (d.length > 7) out = '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
        phone.value = out;
      });
    }

    function setError(name, show) {
      var field = form.querySelector('[name="' + name + '"]');
      if (!field) return;
      field.closest('.field').classList.toggle('has-error', show);
    }

    /* valida apenas os campos presentes no form: LP1 e LP2 têm conjuntos diferentes */
    function validate(data) {
      var rules = {
        nome: function (v) { return v.trim().length >= 3; },
        email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); },
        whatsapp: function (v) {
          var digits = v.replace(/\D/g, '');
          return digits.length >= 10 && digits.length <= 11;
        },
        instagram: function (v) { return v.trim().length >= 2; },
        nome_loja: function (v) { return v.trim().length >= 2; },
        vendas_mes: function (v) { return v !== ''; },
        investe_trafego: function (v) { return v !== ''; },
        faturamento_mensal: function (v) { return v !== ''; }
      };
      var ok = true;
      Object.keys(rules).forEach(function (name) {
        if (!form.querySelector('[name="' + name + '"]')) return;
        var bad = !rules[name](data[name] || '');
        setError(name, bad);
        if (bad) ok = false;
      });
      return ok;
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();

      /* honeypot: bot preencheu = descarta silenciosamente */
      var hp = form.querySelector('[name="website"]');
      if (hp && hp.value) return;

      var data = {};
      new FormData(form).forEach(function (value, key) { data[key] = value; });
      delete data.website;
      if (!validate(data)) {
        var firstError = form.querySelector('.has-error input, .has-error select');
        if (firstError) firstError.focus();
        return;
      }
      data.instagram = (data.instagram || '').trim().replace(/^@+/, '');
      data.origem = cfg.source || document.title;
      data.pagina = window.location.href;

      /* Rastreamento: anexa atribuicao (UTM/gclid/fbclid), identificadores da Meta
         (fbp/fbc), tempos do funil e engajamento. O event_id vai junto para o Make
         reusar na Conversions API e a Meta nao contar a conversao duas vezes.
         Sem o motor carregado, o lead segue normalmente sem esses campos. */
      if (window.OLDLAB_TRACK && typeof window.OLDLAB_TRACK.contexto === 'function') {
        try {
          var ctx = window.OLDLAB_TRACK.contexto();
          for (var chave in ctx) {
            if (ctx.hasOwnProperty(chave) && data[chave] === undefined) data[chave] = ctx[chave];
          }
        } catch (erro) {
          console.warn('[OLD LAB] contexto de rastreamento indisponivel', erro);
        }
      }

      var btn = form.querySelector('[type="submit"]');
      var btnLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Enviando…';

      function success() {
        /* Lead so dispara apos o 200 do endpoint: envio que falhou nao vira conversao */
        if (window.OLDLAB_TRACK && typeof window.OLDLAB_TRACK.lead === 'function') {
          window.OLDLAB_TRACK.lead({
            lead_source: data.origem,
            faturamento: data.faturamento_mensal || '',
            investe_trafego: data.investe_trafego || ''
          });
        } else {
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ event: 'generate_lead', lead_source: data.origem });
        }
        if (cfg.redirectUrl) { window.location.href = cfg.redirectUrl; return; }
        form.style.display = 'none';
        var ok = form.parentElement.querySelector('.form-success');
        if (ok) { ok.classList.add('is-visible'); ok.focus && ok.focus(); }
      }

      function fail() {
        btn.disabled = false;
        btn.textContent = btnLabel;
        var errBox = form.querySelector('[data-form-error]');
        if (errBox) errBox.style.display = 'block';
      }

      if (cfg.formEndpoint) {
        fetch(cfg.formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        }).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          success();
        }).catch(fail);
      } else if (cfg.whatsappNumber) {
        var msg = 'Quero solicitar o diagnóstico da OLD LAB.\n' +
          'Nome: ' + data.nome + '\nE-mail: ' + data.email +
          '\nWhatsApp: ' + data.whatsapp +
          (data.nome_loja ? '\nLoja: ' + data.nome_loja : '') +
          (data.instagram ? '\nInstagram da loja: @' + data.instagram : '') +
          (data.vendas_mes ? '\nVendas de elétricos/mês: ' + data.vendas_mes : '') +
          (data.faturamento_mensal ? '\nFaturamento mensal: ' + data.faturamento_mensal : '') +
          (data.investe_trafego ? '\nJá investe em tráfego: ' + data.investe_trafego : '');
        window.open('https://wa.me/' + cfg.whatsappNumber + '?text=' + encodeURIComponent(msg), '_blank');
        success();
      } else {
        console.warn('[OLD LAB] Configure OLDLAB_CONFIG.formEndpoint ou whatsappNumber antes de publicar.');
        success();
      }
    });
  }

  /* ---- Cards premium: borda acende conforme o mouse se aproxima ----
     Requer cards-premium.css na página. Sem os cards, não faz nada. */
  function initCardGlow() {
    var cards = Array.prototype.slice.call(document.querySelectorAll('.step.card, .pain.card, .method-card.card, .case-cta, .chip'));
    if (!cards.length || !window.matchMedia('(pointer: fine)').matches) return;
    var pending = false;
    document.addEventListener('mousemove', function (ev) {
      if (pending) return;
      pending = true;
      var x = ev.clientX, y = ev.clientY;
      window.requestAnimationFrame(function () {
        pending = false;
        cards.forEach(function (card) {
          var r = card.getBoundingClientRect();
          var near = x >= r.left - 160 && x <= r.right + 160 &&
                     y >= r.top - 160 && y <= r.bottom + 160;
          card.style.setProperty('--mx', near ? (x - r.left) + 'px' : '-400px');
          card.style.setProperty('--my', near ? (y - r.top) + 'px' : '-400px');
        });
      });
    }, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', function () {
    window.oldlabLenis = initSmoothScroll();
    initCardGlow();
    initReveals();
    initCounters();
    initHorizontalPin();
    initVideos();
    initFaq();
    initLeadForm();
  });
})();
