(() => {
  const LOCAL_INSTALLER_PATH = 'downloads/MayleSoft-MosqueAccountant-Installer-1.0.6.exe';
  const DEFAULT_DOWNLOAD_URL =
    'https://github.com/kamaaloos/mosque-accountant/releases/download/v1.0.6/MayleSoft-MosqueAccountant-Installer-1.0.6.exe';
  const DEFAULT_FALLBACK_URL =
    'https://ndlusjtskjlzjn0c.public.blob.vercel-storage.com/downloads/mosque-accountant/MayleSoft-MosqueAccountant-Installer-1.0.6.exe';
  const DEFAULT_NAME = 'MayleSoft-MosqueAccountant-Installer-1.0.6.exe';
  const DEFAULT_VERSION = '1.0.6';

  const header = document.querySelector('.site-header');
  const nav = document.querySelector('#site-nav');
  const toggle = document.querySelector('.nav-toggle');
  const revealables = document.querySelectorAll('.reveal');
  const downloadLinks = document.querySelectorAll('[data-download-link]');
  const statusEl = document.querySelector('[data-download-status]');
  const metaEls = document.querySelectorAll('[data-download-meta]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isRemoteHref = (value) => /^https?:\/\//i.test(value || '');

  let installer = {
    version: DEFAULT_VERSION,
    fileName: DEFAULT_NAME,
    href: DEFAULT_DOWNLOAD_URL,
    fallbackHref: DEFAULT_FALLBACK_URL,
    viaRemote: true
  };

  const i18n = () => window.MOSQUE_I18N;
  const tr = (key, vars) => (i18n()?.t || ((k) => k))(key, vars);

  const setStatus = (text, kind) => {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.remove('is-ok', 'is-warn', 'is-err');
    if (kind) statusEl.classList.add(kind);
  };

  const applyDownloadLinks = (enabled) => {
    downloadLinks.forEach((link) => {
      link.setAttribute('href', installer.href);
      if (installer.viaRemote) {
        link.removeAttribute('download');
        link.setAttribute('rel', 'noopener');
      } else {
        link.setAttribute('download', installer.fileName);
      }
      if (enabled) {
        link.classList.remove('is-disabled');
        link.removeAttribute('aria-disabled');
        link.removeAttribute('tabindex');
      } else {
        link.classList.add('is-disabled');
        link.setAttribute('aria-disabled', 'true');
        link.setAttribute('tabindex', '-1');
      }
    });
  };

  const formatSize = (bytes) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    const mb = bytes / (1024 * 1024);
    return ` · ${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
  };

  const loadDownloadConfig = async () => {
    try {
      const res = await fetch('download-config.json', { cache: 'no-store' });
      if (!res.ok) return;
      const cfg = await res.json();
      const remote = (cfg.downloadUrl || cfg.url || '').trim();
      const fallback = (cfg.fallbackUrl || '').trim();
      if (remote || fallback) {
        installer = {
          version: String(cfg.version || DEFAULT_VERSION),
          fileName: String(cfg.fileName || DEFAULT_NAME),
          href: remote || fallback || DEFAULT_DOWNLOAD_URL,
          fallbackHref: fallback || DEFAULT_FALLBACK_URL,
          viaRemote: true
        };
      }
    } catch (_err) { /* keep defaults */ }
  };

  const verifyInstaller = async () => {
    metaEls.forEach((el) => {
      el.textContent = tr('ctaMeta', { version: installer.version });
    });
    document.querySelectorAll('.download-file code').forEach((node) => {
      node.textContent = installer.fileName;
    });

    const remoteHref = isRemoteHref(installer.href);
    if (installer.viaRemote || remoteHref) {
      installer.viaRemote = true;
      applyDownloadLinks(true);
      setStatus(tr('statusBlobOk', { file: installer.fileName, size: '' }), 'is-ok');
      if (location.protocol === 'file:') return;
      const candidates = [installer.href, installer.fallbackHref].filter(
        (url, index, list) => url && isRemoteHref(url) && list.indexOf(url) === index
      );
      for (const candidate of candidates) {
        try {
          const probe = candidate.split('?')[0] || candidate;
          const head = await fetch(probe, { method: 'HEAD', mode: 'cors' });
          if (!head.ok) continue;
          installer.href = candidate;
          applyDownloadLinks(true);
          const size = formatSize(Number(head.headers.get('content-length')));
          setStatus(tr('statusBlobOk', { file: installer.fileName, size }), 'is-ok');
          return;
        } catch (_err) { /* try fallback */ }
      }
      setStatus(tr('statusBlobWarn'), 'is-warn');
      return;
    }

    if (location.protocol === 'file:') {
      applyDownloadLinks(false);
      setStatus(tr('statusFilePreview'), 'is-warn');
      return;
    }

    try {
      const res = await fetch(installer.href, { method: 'HEAD', cache: 'no-store' });
      if (!res.ok) throw new Error('missing');
      const size = formatSize(Number(res.headers.get('content-length')));
      applyDownloadLinks(true);
      setStatus(tr('statusLocalOk', { file: installer.fileName, size }), 'is-ok');
    } catch (_err) {
      applyDownloadLinks(false);
      setStatus(tr('statusMissing', { file: installer.fileName }), 'is-err');
    }
  };

  const onScroll = () => {
    if (!header) return;
    header.classList.toggle('is-solid', window.scrollY > 24);
  };

  if (toggle && nav && header) {
    toggle.addEventListener('click', () => {
      const open = !header.classList.contains('is-open');
      header.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? tr('closeMenu') : tr('openMenu'));
    });
    nav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        header.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', tr('openMenu'));
      });
    });
  }

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang');
      if (lang) i18n()?.apply(lang);
      localStorage.setItem('mosque-landing-lang', lang || 'en');
    });
  });

  const saved = localStorage.getItem('mosque-landing-lang');
  i18n()?.apply(saved && ['en', 'ar', 'so'].includes(saved) ? saved : 'en');

  window.addEventListener('mosque-landing-i18n', () => {
    void verifyInstaller();
    startSlogans(true);
  });

  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.18 });
    revealables.forEach((node) => io.observe(node));
  } else {
    revealables.forEach((node) => node.classList.add('is-in'));
  }

  document.querySelectorAll('[data-count]').forEach((node) => {
    const target = Number(node.getAttribute('data-count') || 0);
    if (!Number.isFinite(target)) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      node.textContent = target.toLocaleString();
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(node);
        const start = performance.now();
        const duration = 1100;
        const tick = (now) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          node.textContent = Math.round(target * eased).toLocaleString();
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.5 });
    io.observe(node);
  });

  let sloganTimer = 0;
  const startSlogans = (reset) => {
    const lines = i18n()?.slogans?.() || [];
    const viewport = document.querySelector('.slogan-viewport');
    const sr = document.querySelector('.slogan-sr');
    if (!viewport || !lines.length) return;
    if (sloganTimer) window.clearInterval(sloganTimer);
    let index = 0;
    const paint = (nextIndex, animate) => {
      index = nextIndex;
      const text = lines[index];
      if (sr) sr.textContent = text;
      if (!animate || reduceMotion) {
        viewport.innerHTML = `<span class="slogan-line is-current">${text}</span>`;
        return;
      }
      const current = viewport.querySelector('.slogan-line.is-current');
      const next = document.createElement('span');
      next.className = 'slogan-line';
      next.textContent = text;
      viewport.appendChild(next);
      requestAnimationFrame(() => {
        if (current) current.classList.add('is-leaving');
        next.classList.add('is-current');
      });
      window.setTimeout(() => { if (current) current.remove(); }, 560);
    };
    paint(0, !reset);
    if (!reduceMotion && lines.length > 1) {
      sloganTimer = window.setInterval(() => paint((index + 1) % lines.length, true), 4200);
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  startSlogans(false);

  // Blob default: keep CTAs active while config/HEAD checks run (and if cache is stale).
  applyDownloadLinks(true);
  setStatus(tr('statusBlobOk', { file: installer.fileName, size: '' }), 'is-ok');

  void (async () => {
    await loadDownloadConfig();
    await verifyInstaller();
  })();
})();
