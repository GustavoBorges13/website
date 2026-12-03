const scrollTopBtn = document.getElementById("scrollTopBtn");

const I18N_FILES = {
  en: "i18n/en.json",
  "pt-BR": "i18n/pt-BR.json",
};

const Lang = (() => {
  let typed = null;

  const getNested = (obj, path) =>
    path.split(".").reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);

  const load = async (lang) => {
    const url = I18N_FILES[lang] || I18N_FILES.en;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Failed to load i18n file: ${url}`);
    return res.json();
  };

  const apply = (d) => {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const value = getNested(d, key);
      if (value !== undefined) el.textContent = value;
    });

    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      const value = getNested(d, key);
      if (value !== undefined) el.innerHTML = value;
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      const value = getNested(d, key);
      if (value !== undefined) el.setAttribute("placeholder", value);
    });

    document.querySelectorAll("[data-i18n-value]").forEach((el) => {
      const key = el.getAttribute("data-i18n-value");
      const value = getNested(d, key);
      if (value !== undefined) el.value = value;
    });

    const titleEl = document.querySelector("title[data-i18n]");
    if (titleEl) {
      const key = titleEl.getAttribute("data-i18n");
      const value = getNested(d, key);
      if (value !== undefined) titleEl.textContent = value;
    }
  };

  const setCvLink = (lang) => {
    const btn = document.getElementById("cvBtn");
    if (!btn) return;

    const isPT = lang === "pt-BR";

    btn.href = isPT
      ? "https://gustavoborges13.github.io/curriculo/index.html"
      : "https://gustavoborges13.github.io/curriculo/eng_index.html";

    // texto do botão (pode vir do i18n, mas aqui já resolve simples)
    btn.textContent = isPT ? "Ver CV (PT-BR)" : "View CV (EN)";
  };

  const setUI = (lang) => {
    const isPT = lang === "pt-BR";
    document.querySelectorAll(".lang-flag").forEach((el) => (el.textContent = isPT ? "🇧🇷" : "🇺🇸"));
    document.querySelectorAll(".lang-label").forEach((el) => (el.textContent = isPT ? "BR" : "EN"));
    document.documentElement.lang = isPT ? "pt-BR" : "en";
  };

  const initTyped = (strings) => {
    if (typed) {
      typed.destroy();
      typed = null;
    }

    const safeStrings = Array.isArray(strings) && strings.length ? strings : ["Cloud & Automation"];

    typed = new Typed(".typing-text", {
      strings: safeStrings,
      typeSpeed: 90,
      backSpeed: 55,
      backDelay: 1200,
      loop: true,
      contentType: "null", // evita HTML no texto
    });
  };

  const detectInitial = () => {
    const saved = localStorage.getItem("site_lang");
    if (saved && I18N_FILES[saved]) return saved;

    const nav = (navigator.language || "en").toLowerCase();
    return nav.startsWith("pt") ? "pt-BR" : "en";
  };

  const set = async (lang) => {
    const dict = await load(lang);

    // expõe o dicionário atual para módulos que precisam de strings dinâmicas
    window.__i18n = dict;

    apply(dict);
    setUI(lang);

    setCvLink(lang); // ✅ aqui

    initTyped(getNested(dict, "home.typing"));
    Projects.sync(dict);
    ScrollRail?.syncLabels?.(dict);

    // ✅ Se a Wiki estiver aberta, re-renderiza o conteúdo no idioma novo.
    // (sem precisar de F5)
    if (document.body.classList.contains("wiki-open")) {
      const hash = location.hash || "";
      const m = hash.match(/^#project=([^&]+)/);
      const id = m ? decodeURIComponent(m[1]) : null;
      if (id && typeof window.openWiki === "function") {
        window.openWiki(id, { silent: true, keepOpen: true });
      }
    }

    localStorage.setItem("site_lang", lang);
  };

  const toggle = async () => {
    const current = localStorage.getItem("site_lang") || detectInitial();
    const next = current === "pt-BR" ? "en" : "pt-BR";
    await set(next);
  };

  const bindButtons = () => {
    const btn = document.getElementById("langToggle"); // único botão (header)
    if (!btn) return;
    btn.addEventListener("click", toggle);
  };

  return { detectInitial, set, bindButtons };
})();


// =======================
// Projects: build list + wiki dataset from js/data.js + i18n
// =======================
const Projects = (() => {
  const getNested = (obj, path) =>
    path.split(".").reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);

  const isVideo = (src = "") => /\.(mp4|webm|ogg)$/i.test(src);

  const buildProjectData = (dict) => {
    const arr = window.projectsData || [];
    const out = {};

    arr.forEach((p) => {
      const w = p.wiki || {};

      const title = getNested(dict, w.titleKey) || getNested(dict, p.titleKey) || p.id;
      const description = getNested(dict, w.descKey) || getNested(dict, p.shortKey) || "";

      const techs = getNested(dict, w.techsKey);
      const techList = Array.isArray(techs) ? techs : (p.tags || []);

      const links = (w.links || []).map((l) => ({
        text: getNested(dict, l.textKey) || l.textKey || "Link",
        url: l.url,
        download: !!l.download,
      }));

      const media = (w.images || []).filter(Boolean).map((src) => ({
        type: isVideo(src) ? "video" : "image",
        src,
      }));

      out[p.id] = { title, description, techs: techList, links, media, statusCheckUrl: w.statusCheckUrl || "", highlights: getNested(dict, w.highlightsKey) || [] };
    });

    window.projectData = out; // usado pelo Wiki
    return out;
  };

  let activeFilter = "all";
  let showAll = false;
  const INITIAL_VISIBLE = 5;

  const MONTHS = {
    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    "pt-BR": ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
  };

  const formatCreatedAt = (ym) => {
    if (!ym || typeof ym !== "string" || !ym.includes("-")) return "";
    const [year, monthStr] = ym.split("-");
    const idx = parseInt(monthStr, 10) - 1;
    const lang = document.documentElement.lang === "pt-BR" ? "pt-BR" : "en";
    const mName = (MONTHS[lang] && MONTHS[lang][idx]) || monthStr;
    return `${mName} ${year}`;
  };

  const matchesFilter = (p, filter) => {
    if (filter === "all") return true;
    return p.category === filter;
  };

  const renderFilters = (dict) => {
    const box = document.getElementById("projectsFilters");
    if (!box) return;

    const arr = window.projectsData || [];
    const labels = getNested(dict, "projects.filters") || {};
    const defs = [
      { id: "all", fallback: "All" },
      { id: "cloud", fallback: "Cloud & DevOps" },
      { id: "ai", fallback: "AI & Vision" },
      { id: "hardware", fallback: "Hardware & 3D" },
      { id: "software", fallback: "Software & Graphics" },
    ];

    box.innerHTML = "";
    defs.forEach((f) => {
      const count = arr.filter((p) => matchesFilter(p, f.id)).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-btn" + (activeFilter === f.id ? " active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", activeFilter === f.id ? "true" : "false");
      btn.textContent = `${labels[f.id] || f.fallback} (${count})`;
      btn.addEventListener("click", () => {
        activeFilter = f.id;
        showAll = false;
        renderFilters(dict);
        renderList(dict);
      });
      box.appendChild(btn);
    });
  };

  const renderList = (dict) => {
    const list = document.querySelector("#projects .projects-list");
    const moreWrap = document.getElementById("projectsMoreWrap");
    if (!list) return;

    // limpa a lista (permite re-render ao trocar idioma ou filtro)
    list.innerHTML = "";
    if (moreWrap) moreWrap.innerHTML = "";

    const filtered = (window.projectsData || []).filter((p) => matchesFilter(p, activeFilter));
    const shouldLimit = activeFilter === "all" && !showAll && filtered.length > INITIAL_VISIBLE;
    const arr = shouldLimit ? filtered.slice(0, INITIAL_VISIBLE) : filtered;
    const viewLabel = getNested(dict, "projects.viewWiki") || getNested(dict, "projects.details_media") || "View Wiki";

    arr.forEach((p) => {
      const title = getNested(dict, p.titleKey) || p.id;
      const short = getNested(dict, p.shortKey) || "";
      const tags = Array.isArray(p.tags) ? p.tags : [];
      const dateText = formatCreatedAt(p.createdAt);

      const row = document.createElement("div");
      row.className = "project-row";

      row.innerHTML = `
        <div class="project-thumb">
          <img src="${p.thumb}" alt="${title}">
        </div>
        <div class="project-info">
          <h3>${title}</h3>
          <p>${short}</p>
          <div class="project-tags"></div>
          <div class="project-footer">
            <button class="btn-wiki" type="button">
              <span>${viewLabel}</span>
              <i class="fa-solid fa-arrow-right"></i>
            </button>
            ${dateText ? `<span class="project-date"><i class="fa-regular fa-calendar"></i><span>${dateText}</span></span>` : ""}
          </div>
        </div>
      `;

      const tagsEl = row.querySelector(".project-tags");
      if (tagsEl) {
        // limita pra não virar carnaval visual
        tags.slice(0, 6).forEach((t) => {
          const s = document.createElement("span");
          s.textContent = t;
          tagsEl.appendChild(s);
        });
      }

      const btn = row.querySelector(".btn-wiki");
      if (btn) btn.addEventListener("click", () => window.openWiki?.(p.id));

      list.appendChild(row);
    });

    if (moreWrap && activeFilter === "all" && filtered.length > INITIAL_VISIBLE) {
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "btn";
      if (showAll) {
        moreBtn.textContent = getNested(dict, "projects.showLess") || "Show less";
      } else {
        const tpl = getNested(dict, "projects.showAll") || "Show all projects ({n})";
        moreBtn.textContent = tpl.replace("{n}", String(filtered.length));
      }
      moreBtn.addEventListener("click", () => {
        showAll = !showAll;
        renderList(dict);
      });
      moreWrap.appendChild(moreBtn);
    }
  };

  const sync = (dict) => {
    buildProjectData(dict);
    seedExperienceGalleries();
    renderFilters(dict);
    renderList(dict);
  };

  return { sync };
})();

// =======================
// Experience galleries (timeline) -> window.galleryData
// =======================
const seedExperienceGalleries = () => {
  const isVideoLocal = (src = "") => /\.(mp4|webm|ogg)$/i.test(src);
  // galleryData é separado do projectData (que é só Projects)
  window.galleryData = window.galleryData || {};

  const inferKey = (arr) => {
    const joined = (arr || []).join(' ').toLowerCase();
    if (joined.includes('imagens/hpe_ti/') || joined.includes('imagens/hpe_ti\\') || joined.includes('imagens/hpe_ti')) return 'hpe_ti';
    if (joined.includes('imagens/hpe_logistica/')) return 'hpe_logistica';
    return null;
  };

  document.querySelectorAll('.timeline-content[data-images]').forEach((el) => {
    const raw = el.getAttribute('data-images');
    if (!raw) return;
    let arr;
    try { arr = JSON.parse(raw); } catch { return; }
    const key = inferKey(arr);
    if (!key) return;

    // Só cria se ainda não existir (permite override manual depois)
    if (!window.galleryData[key]) {
      window.galleryData[key] = {
        media: (arr || []).filter(Boolean).map((src) => ({ type: isVideoLocal(src) ? 'video' : 'image', src }))
      };
    }
  });
};


// =======================
// UI: menu + header auto-hide + scroll-to-top
// =======================
const UI = (() => {
  const qs = (s) => document.querySelector(s);

  const toggleMenu = () => {
    const menuIcon = qs("#menu-icon");
    const nav = qs("nav");
    if (!menuIcon || !nav) return;

    nav.classList.toggle("active");

    const icon = menuIcon.querySelector("i");
    if (icon) {
      icon.classList.toggle("fa-bars");
      icon.classList.toggle("fa-xmark");
    }
  };

  const closeMenu = () => {
    const menuIcon = qs("#menu-icon");
    const nav = qs("nav");
    if (nav) nav.classList.remove("active");

    const icon = menuIcon?.querySelector("i");
    if (icon) {
      icon.classList.add("fa-bars");
      icon.classList.remove("fa-xmark");
    }
  };

  const bindMenu = () => {
    const menuIcon = qs("#menu-icon");
    if (menuIcon) menuIcon.addEventListener("click", toggleMenu);

    document.querySelectorAll("nav a[href^='#']").forEach((a) => {
      a.addEventListener("click", () => closeMenu());
    });
  };

  const bindHeaderAutoHide = () => {
    const header = qs("header");
    const scrollTopBtn = qs("#scrollTopBtn");
    if (!header) return;

    let last = 0;

    const onScroll = () => {
      if (document.body.classList.contains("wiki-open")) return;

      const y = window.scrollY || document.documentElement.scrollTop;

      if (y <= 0) {
        header.classList.remove("hidden");
        scrollTopBtn?.classList.remove("active");
        last = 0;
        return;
      }

      if (Math.abs(last - y) > 5) {
        if (y > last) {
          header.classList.add("hidden");
          closeMenu();
        } else {
          header.classList.remove("hidden");
        }
        last = y;
      }

      if (scrollTopBtn) {
        if (y > 300) scrollTopBtn.classList.add("active");
        else scrollTopBtn.classList.remove("active");
      }
    };
    window.addEventListener("scroll", onScroll);
  };

  const init = () => {
    bindMenu();
    bindHeaderAutoHide();
  };

  return { init };
})();

// Shared gallery thumbnail strip renderer
const renderGalleryThumbs = (box, mediaList, activeIdx, onSelect) => {
  if (!box) return;
  box.innerHTML = "";
  if (!Array.isArray(mediaList) || mediaList.length <= 1) {
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  mediaList.forEach((item, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gallery-thumb-btn" + (i === activeIdx ? " active" : "");
    btn.setAttribute("aria-label", `Media ${i + 1}`);
    if (item.type === "video") {
      btn.innerHTML = '<div class="gallery-thumb-video"><i class="fa-solid fa-play"></i></div>';
    } else {
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = `Thumbnail ${i + 1}`;
      img.loading = "lazy";
      btn.appendChild(img);
    }
    btn.addEventListener("click", () => onSelect(i));
    box.appendChild(btn);
  });
  const activeBtn = box.querySelector(".gallery-thumb-btn.active");
  if (activeBtn) activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
};

// =======================
// Lightbox (Experience gallery + Wiki fullscreen zoom)
// =======================
const Lightbox = (() => {
  const lightbox = document.getElementById("lightbox");
  const container = document.getElementById("lightbox-media-container");
  const counterEl = document.getElementById("lightbox-counter");
  const thumbsEl = document.getElementById("lightbox-thumbs");

  let media = [];
  let idx = 0;

  const isOpen = () => !!(lightbox && lightbox.classList.contains("active"));

  const render = () => {
    const item = media[idx];
    if (!container) return;

    if (counterEl) {
      counterEl.textContent = media.length ? `${idx + 1} / ${media.length}` : "";
      counterEl.style.display = media.length > 1 ? "inline-flex" : "none";
    }

    renderGalleryThumbs(thumbsEl, media, idx, (newIdx) => {
      idx = newIdx;
      render();
    });

    container.innerHTML = "";
    container.style.opacity = 0;

    setTimeout(() => {
      if (!item) return;

      if (item.type === "video") {
        const vid = document.createElement("video");
        vid.src = item.src;
        vid.controls = true;
        vid.autoplay = true;
        container.appendChild(vid);
      } else {
        const img = document.createElement("img");
        img.src = item.src;
        img.style.objectFit = "contain";
        container.appendChild(img);
      }

      container.style.opacity = 1;
    }, 90);
  };


  const setStatus = (url) => {
    if (!statusBox) return;
    statusBox.innerHTML = "";
    if (!url) return;

    const dict = window.__i18n || {};
    const t = (k, fb) =>
      k.split(".").reduce((acc, kk) => (acc && acc[kk] !== undefined ? acc[kk] : undefined), dict) ?? fb;

    const badge = document.createElement("div");
    badge.className = "status-badge";
    badge.innerHTML = `<span class="status-dot"></span><span class="status-text">${t("wiki.status.checking", "Checking...")}</span>`;
    statusBox.appendChild(badge);

    const markOnline = () => {
      badge.classList.remove("offline");
      badge.classList.add("online");
      const t = badge.querySelector(".status-text");
      if (t) t.textContent = (window.__i18n ? (window.__i18n.wiki?.status?.online || "System Online") : "System Online");
    };

    const markOffline = () => {
      badge.classList.remove("online");
      badge.classList.add("offline");
      const t = badge.querySelector(".status-text");
      if (t) t.textContent = (window.__i18n ? (window.__i18n.wiki?.status?.offline || "System Offline") : "System Offline");
    };

    const checkUrl = url.replace(/\/$/, "") + "/?t=" + Date.now();

    // 1) tenta fetch (melhor quando CORS permite)
    fetch(checkUrl, { method: "GET", cache: "no-store" })
      .then((res) => {
        if (res && res.ok) markOnline();
        else throw new Error("not ok");
      })
      .catch(() => {
        // 2) fallback: ping via <img> (não depende de CORS)
        const img = new Image();
        img.onload = markOnline;
        img.onerror = markOffline;
        img.src = checkUrl;
      });
  };
  const open = (id) => {
    let data = (typeof projectData !== 'undefined' && projectData[id]) || (window.galleryData && window.galleryData[id]);

    // Fallback robusto: se não tiver registry, tenta montar a galeria direto do DOM (Experiences)
    if (!data) {
      const isVideoLocal = (src = "") => /\.(mp4|webm|ogg)$/i.test(src);
      const needle = String(id || "").toLowerCase();

      // 1) tenta achar bloco de timeline que contenha o id no data-project
      const byProject = document.querySelector(`.timeline-content[data-project="${id}"][data-images]`);
      let arr = null;

      if (byProject) {
        try { arr = JSON.parse(byProject.getAttribute("data-images") || "[]"); } catch { arr = null; }
      }

      // 2) se não achou, tenta achar pelo caminho das imagens (ex: hpe_ti / hpe_logistica)
      if (!arr) {
        document.querySelectorAll(".timeline-content[data-images]").forEach((el) => {
          if (arr) return;
          const raw = el.getAttribute("data-images");
          if (!raw) return;
          try {
            const a = JSON.parse(raw);
            const joined = (a || []).join(" ").toLowerCase();
            if (joined.includes(needle)) arr = a;
          } catch {}
        });
      }

      if (arr && arr.length) {
        data = { media: (arr || []).filter(Boolean).map((src) => ({ type: isVideoLocal(src) ? "video" : "image", src })) };
        // cache opcional
        window.galleryData = window.galleryData || {};
        window.galleryData[id] = data;
      }
    }

    if (!data) {
      console.error('Dados da galeria não encontrados para:', id);
      return;
    }

    if (!data.media || data.media.length === 0) {
      alert("No media available for this item.");
      return;
    }

    media = data.media;
    idx = 0;

    render();
    lightbox?.classList.add("active");
    document.body.classList.add("no-scroll");
  };

  const openMedia = (items, startIdx = 0) => {
    if (!Array.isArray(items) || !items.length) return;
    media = items;
    idx = Math.max(0, Math.min(startIdx, items.length - 1));
    render();
    lightbox?.classList.add("active");
    document.body.classList.add("no-scroll");
  };

  const close = () => {
    lightbox?.classList.remove("active");
    if (container) container.innerHTML = "";
    if (thumbsEl) thumbsEl.innerHTML = "";
    document.body.classList.remove("no-scroll");
    document.body.style.overflow = "";
  };

  const move = (dir) => {
    if (!media.length) return;
    idx = (idx + dir + media.length) % media.length;
    render();
  };

  lightbox?.addEventListener("click", (e) => {
    if (e.target === lightbox || e.target === container) close();
  });

  window.Lightbox = { openMedia, close, move, isOpen };
  window.openGallery = open;
  window.closeLightbox = close;
  window.changeLightboxSlide = move;

  return { close, isOpen, move };
})();

// =======================
// Wiki (Projects details)
// =======================
const Wiki = (() => {
  const section = document.getElementById("wiki-section");
  const title = document.getElementById("wiki-title");
  const desc = document.getElementById("wiki-desc");
  const techs = document.getElementById("wiki-techs");
  const highlightsHeading = document.getElementById("wiki-highlights-heading");
  const highlightsList = document.getElementById("wiki-highlights");
  const links = document.getElementById("wiki-links");
  const display = document.getElementById("wiki-media-display");
  const counterEl = document.getElementById("wiki-counter");
  const thumbsEl = document.getElementById("wiki-thumbs");
  const zoomBtn = document.getElementById("wiki-zoom-btn");
  const statusBox = document.getElementById("wiki-status-container");

  let media = [];
  let idx = 0;
  let currentId = null;

  const render = () => {
    if (!display) return;
    display.innerHTML = "";

    if (counterEl) {
      counterEl.textContent = media.length ? `${idx + 1} / ${media.length}` : "";
      counterEl.style.display = media.length > 1 ? "inline-flex" : "none";
    }
    if (zoomBtn) {
      zoomBtn.style.display = media.length ? "inline-flex" : "none";
    }

    const controls = section?.querySelector(".wiki-controls");
    if (controls) {
      controls.style.display = media.length > 1 ? "" : "none";
    }

    renderGalleryThumbs(thumbsEl, media, idx, (newIdx) => {
      idx = newIdx;
      render();
    });

    if (!media.length) {
      display.innerHTML = '<p class="wiki-empty">No media</p>';
      return;
    }

    const item = media[idx];

    if (item.type === "video") {
      const vid = document.createElement("video");
      vid.className = "wiki-media";
      vid.src = item.src;
      vid.controls = true;
      vid.preload = "metadata";
      display.appendChild(vid);
    } else {
      const img = document.createElement("img");
      img.className = "wiki-media";
      img.src = item.src;
      img.alt = "Project media";
      img.loading = "lazy";
      img.addEventListener("click", () => window.Lightbox?.openMedia?.(media, idx));
      display.appendChild(img);
    }
  };

  zoomBtn?.addEventListener("click", () => {
    if (media.length) window.Lightbox?.openMedia?.(media, idx);
  });


  const setStatus = (url) => {
    if (!statusBox) return;
    statusBox.innerHTML = "";
    if (!url) return;

    const badge = document.createElement("div");
    badge.className = "status-badge";
    badge.innerHTML = '<span class="status-dot"></span><span class="status-text">Checking...</span>';
    statusBox.appendChild(badge);

    const markOnline = () => {
      badge.classList.remove("offline");
      badge.classList.add("online");
      const t = badge.querySelector(".status-text");
      if (t) t.textContent = "System Online";
    };

    const markOffline = () => {
      badge.classList.remove("online");
      badge.classList.add("offline");
      const t = badge.querySelector(".status-text");
      if (t) t.textContent = "System Offline";
    };

    const base = url.replace(/\/$/, "");
    const checkUrl = base + "/?t=" + Date.now();

    // 1) tenta fetch (melhor quando CORS permite)
    fetch(checkUrl, { method: "GET", cache: "no-store" })
      .then((res) => {
        if (res && res.ok) markOnline();
        else throw new Error("not ok");
      })
      .catch(() => {
        // 2) fallback: ping via <img> (não depende de CORS)
        const img = new Image();
        img.onload = markOnline;
        img.onerror = markOffline;
        img.src = checkUrl;
      });
  };

  const open = (id, opts = {}) => {
    if (typeof projectData === "undefined" || !projectData[id]) return;
    if (scrollTopBtn) {
      scrollTopBtn.classList.remove("active");
      scrollTopBtn.classList.add("hidden");
    }
    const data = projectData[id];

    currentId = id;

    if (title) title.innerText = data.title || "";
    if (desc) desc.innerText = data.description || "";
    setStatus(data.statusCheckUrl);

    if (techs) {
      techs.innerHTML = "";
      (data.techs || []).forEach((t) => {
        const li = document.createElement("li");
        li.textContent = t;
        techs.appendChild(li);
      });
    }

    if (highlightsList) {
      highlightsList.innerHTML = "";
      const items = Array.isArray(data.highlights) ? data.highlights : [];
      if (highlightsHeading) highlightsHeading.style.display = items.length ? "" : "none";
      highlightsList.style.display = items.length ? "" : "none";
      items.forEach((h) => {
        const li = document.createElement("li");
        li.textContent = h;
        highlightsList.appendChild(li);
      });
    }

    if (links) {
      links.innerHTML = "";
      (data.links || []).forEach((l) => {
        const a = document.createElement("a");
        a.href = l.url;
        a.className = "btn";
        if (l.download) {
          a.setAttribute("download", "");
          a.innerText = l.text;
        } else {
          a.target = "_blank";
          a.rel = "noopener";
          a.innerText = l.text;
        }
        links.appendChild(a);
      });
    }

    media = data.media || [];
    idx = 0;
    render();

    // mantém aberto caso já esteja (troca idioma sem fechar)
    document.getElementById("projects")?.classList.add("hidden");
    section?.classList.remove("hidden");

    document.body.classList.add("wiki-open");
    document.querySelector("header")?.classList.remove("hidden");

    // Se for abertura "normal" (botão View Wiki), atualiza o hash.
    // Se for roteamento/refresh/idioma, evita bagunçar histórico.
    if (!opts.silent) {
      history.pushState(null, "", `#project=${encodeURIComponent(id)}`);
    }

    // Só joga pro topo quando a intenção é abrir/entrar na wiki.
    if (!opts.keepOpen) {
      window.scrollTo(0, 0);
    }
  };

  const close = (opts = {}) => {
    section?.classList.add("hidden");
    if (scrollTopBtn) scrollTopBtn.classList.remove("hidden");
    window.dispatchEvent(new Event("scroll"));

    // primeiro mostra projects de novo
    const projects = document.getElementById("projects");
    projects?.classList.remove("hidden");
    document.body.classList.remove("wiki-open");
    document.body.style.overflow = "auto";

    // atualiza URL + scroll só quando o usuário clicou em "Voltar para Projetos"
    if (!opts.silent) {
      history.pushState(null, "", "#projects");
      projects?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (display) display.innerHTML = "";
    if (thumbsEl) thumbsEl.innerHTML = "";
  };

  const refresh = () => {
    if (!currentId) return;
    // reusa open, mas sem mexer no histórico e sem dar scroll pro topo
    open(currentId, { silent: true, keepOpen: true });
  };

  const move = (dir) => {
    if (!media.length) return;
    idx = (idx + dir + media.length) % media.length;
    render();
  };

  window.openWiki = open;
  window.closeWiki = close;
  window.moveWikiSlide = move;

  return { close, refresh, move };
})();

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (Lightbox.isOpen()) Lightbox.close();
    else if (document.body.classList.contains("wiki-open")) Wiki.close();
    return;
  }
  if (e.key === "ArrowLeft") {
    if (Lightbox.isOpen()) Lightbox.move(-1);
    else if (document.body.classList.contains("wiki-open")) Wiki.move(-1);
  } else if (e.key === "ArrowRight") {
    if (Lightbox.isOpen()) Lightbox.move(1);
    else if (document.body.classList.contains("wiki-open")) Wiki.move(1);
  }
});


// =======================
// ScrollSpy (menu destaca seção atual + clique marca ativo)
// =======================
const ScrollSpy = (() => {
  const navLinks = () => Array.from(document.querySelectorAll("header nav a[href^='#']"));
  const sections = () => Array.from(document.querySelectorAll("section[id]"));

  const setActive = (id) => {
    navLinks().forEach(a => a.classList.remove("active"));
    const link = document.querySelector(`header nav a[href="#${CSS.escape(id)}"]`);
    if (link) link.classList.add("active");
  };

  const bindClicks = () => {
    navLinks().forEach((a) => {
      a.addEventListener("click", (e) => {
        const href = a.getAttribute("href");
        if (!href || !href.startsWith("#")) return;

        const id = href.slice(1);
        const el = document.getElementById(id);
        if (!el) return;

        // se a wiki estiver aberta, fecha antes de navegar
        if (document.body.classList.contains("wiki-open")) {
          window.closeWiki?.({ silent: true });
        }

        e.preventDefault();
        el.scrollIntoView({ behavior: "smooth", block: "start" });

        // marca ativo na hora
        setActive(id);
        history.pushState(null, "", `#${id}`);
        // pushState não dispara hashchange, então chama o router manualmente
        window.Router?.handle?.();
      });
    });
  };

  const bindObserver = () => {
    const header = document.querySelector("header");
    const headerOffset = (header?.offsetHeight || 80) + 500;

    const onScroll = () => {
      if (window.scrollY < 50) {
        setActive("home");
        return;
      }

      const scrollPos = window.scrollY + headerOffset;

      let currentId = null;

      sections().forEach((sec) => {
        const top = sec.offsetTop;
        const height = sec.offsetHeight;

        if (scrollPos >= top && scrollPos < top + height) {
          currentId = sec.id;
        }
      });

      if (currentId) setActive(currentId);
    };

    window.addEventListener("scroll", onScroll);
    onScroll(); // executa uma vez ao carregar
  };

  const init = () => {
    bindClicks();
    bindObserver();

    // inicializa em refresh com hash ou primeira section
    const hash = (location.hash || "").replace("#", "");
    if (hash && document.getElementById(hash)) setActive(hash);
    else {
      const first = sections()[0];
      if (first) setActive(first.id);
    }
  };

  return { init };
})();


// =======================
// Router (hash): resolve #home/#about/... and #project=<id>
// - Corrige bug do header não navegar quando a Wiki está aberta
// - Também garante que refresh com #project= abre a Wiki
// =======================
const Router = (() => {
  const parse = () => {
    const h = location.hash || "";
    const m = h.match(/^#project=([^&]+)/);
    if (m) return { type: "project", id: decodeURIComponent(m[1]) };

    const sec = h.replace(/^#/, "");
    if (sec) return { type: "section", id: sec };
    return { type: "section", id: "home" };
  };

  const goSection = (id) => {
    const el = document.getElementById(id);
    if (!el) return;

    // fecha a wiki sem mexer no histórico
    if (document.body.classList.contains("wiki-open")) {
      window.closeWiki?.({ silent: true });
    }

    // scroll pro alvo
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goProject = (id) => {
    if (!id) return;
    window.openWiki?.(id, { silent: true });
  };

  const handle = () => {
    const r = parse();
    if (r.type === "project") goProject(r.id);
    else goSection(r.id);
  };

  const init = () => {
    // expõe para callbacks criados antes do Router existir (ex: ScrollSpy)
    window.Router = { handle };

    window.addEventListener("hashchange", handle);

    // logo (não passa pelo ScrollSpy)
    const logo = document.querySelector("header .logo");
    if (logo) {
      logo.addEventListener("click", (e) => {
        const href = logo.getAttribute("href") || "#home";
        if (!href.startsWith("#")) return;
        e.preventDefault();
        history.pushState(null, "", href);
        handle();
      });
    }
  };

  return { init, handle };
})();


// =======================
// Profile Avatar Easter Egg (5 clicks -> Linux Penguin w/ Coffee)
// =======================
const ProfileEgg = (() => {
  const wrap = document.getElementById("profileEgg");
  const img = document.getElementById("profileAvatarImg");
  const cracks = document.getElementById("profileCracks");
  const penguinBox = document.getElementById("profilePenguin");

  let clicks = 0;
  let hatched = false;

  const CRACK_PATHS = [
    // Stage 2: first fracture
    `<svg viewBox="0 0 200 200" fill="none">
      <path d="M136 22 L114 68 L128 96 L102 126" stroke="rgba(255,255,255,0.85)" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M114 68 L84 58" stroke="rgba(255,255,255,0.65)" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`,
    // Stage 3: spreading cracks
    `<svg viewBox="0 0 200 200" fill="none">
      <path d="M136 22 L114 68 L128 96 L102 126 L78 168" stroke="rgba(255,255,255,0.9)" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M114 68 L84 58 L48 76" stroke="rgba(255,255,255,0.75)" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M128 96 L168 110" stroke="rgba(255,255,255,0.7)" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M36 122 L80 112 L102 126" stroke="rgba(195,155,113,0.8)" stroke-width="1.7" stroke-linecap="round"/>
    </svg>`,
    // Stage 4: heavy spiderweb before breaking
    `<svg viewBox="0 0 200 200" fill="none">
      <path d="M136 22 L114 68 L128 96 L102 126 L78 168" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M114 68 L84 58 L48 76 L26 60" stroke="rgba(255,255,255,0.85)" stroke-width="2" stroke-linecap="round"/>
      <path d="M128 96 L168 110 L186 92" stroke="rgba(255,255,255,0.85)" stroke-width="2" stroke-linecap="round"/>
      <path d="M36 122 L80 112 L102 126 L132 162" stroke="rgba(195,155,113,0.95)" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M98 16 L96 52 L114 68" stroke="rgba(255,255,255,0.75)" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M158 148 L120 138 L102 126" stroke="rgba(255,255,255,0.75)" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`,
  ];

  const TUX_COFFEE_SVG = `
    <svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Linux Penguin drinking coffee">
      <defs>
        <linearGradient id="tuxMug" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d8b084"/>
          <stop offset="100%" stop-color="#8a5f3b"/>
        </linearGradient>
      </defs>
      <!-- Subtle glow behind Tux -->
      <circle cx="120" cy="130" r="88" fill="rgba(195,155,113,0.10)"/>
      <!-- Feet -->
      <ellipse cx="92" cy="204" rx="22" ry="10" fill="#f39c12"/>
      <ellipse cx="148" cy="204" rx="22" ry="10" fill="#f39c12"/>
      <!-- Body (Tux black) -->
      <ellipse cx="120" cy="142" rx="64" ry="70" fill="#18181b" stroke="#09090b" stroke-width="3"/>
      <!-- Belly (white) -->
      <ellipse cx="120" cy="150" rx="44" ry="54" fill="#f8fafc"/>
      <!-- Left wing -->
      <ellipse cx="62" cy="146" rx="16" ry="36" transform="rotate(18 62 146)" fill="#18181b"/>
      <!-- Right wing holding mug -->
      <ellipse cx="176" cy="146" rx="16" ry="34" transform="rotate(-24 176 146)" fill="#18181b"/>
      <!-- Cozy gold scarf -->
      <path d="M74 106 Q120 122 166 106 Q168 118 162 122 Q120 136 78 122 Q72 118 74 106 Z" fill="#C39B71"/>
      <path d="M132 117 L146 150 L130 153 L120 122 Z" fill="#a87e53"/>
      <!-- Head -->
      <circle cx="120" cy="76" r="44" fill="#18181b" stroke="#09090b" stroke-width="3"/>
      <!-- Eye whites -->
      <ellipse cx="104" cy="70" rx="11" ry="13" fill="#ffffff"/>
      <ellipse cx="136" cy="70" rx="11" ry="13" fill="#ffffff"/>
      <!-- Pupils -->
      <circle cx="106" cy="71" r="5.2" fill="#0f090b"/>
      <circle cx="134" cy="71" r="5.2" fill="#0f090b"/>
      <circle cx="108" cy="69" r="2" fill="#ffffff"/>
      <circle cx="136" cy="69" r="2" fill="#ffffff"/>
      <!-- Rosy cheeks -->
      <ellipse cx="89" cy="83" rx="6" ry="3.5" fill="rgba(244, 114, 182, 0.45)"/>
      <ellipse cx="151" cy="83" rx="6" ry="3.5" fill="rgba(244, 114, 182, 0.45)"/>
      <!-- Orange beak -->
      <path d="M107 82 Q120 76 133 82 Q120 98 107 82 Z" fill="#f59e0b" stroke="#b45309" stroke-width="1.5"/>
      <!-- Coffee mug in front -->
      <g transform="translate(132, 134)">
        <!-- Handle -->
        <path d="M36 10 C48 10, 48 30, 36 30" fill="none" stroke="#e5c8a6" stroke-width="5" stroke-linecap="round"/>
        <!-- Mug body -->
        <rect x="2" y="2" width="36" height="36" rx="7" fill="url(#tuxMug)" stroke="#fff4e6" stroke-width="2"/>
        <!-- Espresso rim -->
        <ellipse cx="20" cy="6" rx="16" ry="4.5" fill="#3a1d12"/>
        <!-- Tiny Linux terminal prompt on mug -->
        <text x="20" y="26" text-anchor="middle" font-family="monospace" font-weight="700" font-size="12" fill="#0f090b">&gt;_</text>
        <!-- Steam -->
        <path d="M12 -4 Q8 -12 14 -20" fill="none" stroke="rgba(255,244,230,0.75)" stroke-width="2.2" stroke-linecap="round">
          <animate attributeName="opacity" values="0.2;0.85;0.2" dur="2.2s" repeatCount="indefinite"/>
        </path>
        <path d="M22 -6 Q27 -15 20 -24" fill="none" stroke="rgba(255,244,230,0.75)" stroke-width="2.2" stroke-linecap="round">
          <animate attributeName="opacity" values="0.75;0.2;0.75" dur="2.6s" repeatCount="indefinite"/>
        </path>
      </g>
    </svg>
  `;

  const triggerAnim = (cls) => {
    if (!wrap) return;
    wrap.classList.remove("egg-pop", "egg-shake", "egg-shake-hard");
    void wrap.offsetWidth;
    wrap.classList.add(cls);
  };

  const spawnShards = () => {
    if (!wrap) return;
    for (let i = 0; i < 14; i++) {
      const shard = document.createElement("span");
      shard.className = "egg-shard";
      const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const dist = 90 + Math.random() * 90;
      shard.style.left = "50%";
      shard.style.top = "50%";
      shard.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
      shard.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);
      shard.style.setProperty("--rot", `${(Math.random() - 0.5) * 420}deg`);
      wrap.appendChild(shard);
      setTimeout(() => shard.remove(), 820);
    }
  };

  const handleClick = () => {
    if (!wrap || !img) return;
    if (hatched) {
      triggerAnim("egg-pop");
      return;
    }

    clicks += 1;
    if (clicks === 1) {
      triggerAnim("egg-pop");
    } else if (clicks === 2) {
      triggerAnim("egg-shake");
      if (cracks) cracks.innerHTML = CRACK_PATHS[0];
    } else if (clicks === 3) {
      triggerAnim("egg-shake");
      if (cracks) cracks.innerHTML = CRACK_PATHS[1];
    } else if (clicks === 4) {
      triggerAnim("egg-shake-hard");
      if (cracks) cracks.innerHTML = CRACK_PATHS[2];
    } else if (clicks >= 5) {
      hatched = true;
      spawnShards();
      img.style.display = "none";
      if (cracks) cracks.innerHTML = "";
      if (penguinBox) {
        penguinBox.innerHTML = TUX_COFFEE_SVG;
        penguinBox.classList.remove("hidden");
      }
    }
  };

  const init = () => {
    if (!wrap) return;
    wrap.addEventListener("click", handleClick);
    wrap.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleClick();
      }
    });
  };

  return { init };
})();


// =======================
// Custom Vertical Scroll Rail
// =======================
const ScrollRail = (() => {
  const rail = document.getElementById("scrollRail");
  let fillEl = null;
  let dots = [];

  const SECTIONS = [
    { id: "home", key: "nav.home", fallback: "Home" },
    { id: "about", key: "nav.about", fallback: "About" },
    { id: "skills", key: "nav.skills", fallback: "Skills" },
    { id: "experience", key: "nav.experience", fallback: "Experience" },
    { id: "projects", key: "nav.projects", fallback: "Projects" },
    { id: "contact", key: "nav.contact", fallback: "Contact" },
  ];

  const getNested = (obj, path) =>
    path.split(".").reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);

  const build = () => {
    if (!rail) return;
    rail.innerHTML = '<div class="scroll-rail-fill" id="scrollRailFill"></div>';
    fillEl = document.getElementById("scrollRailFill");
    dots = [];

    SECTIONS.forEach((sec) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scroll-rail-dot";
      btn.dataset.target = sec.id;
      btn.setAttribute("aria-label", sec.fallback);

      const lbl = document.createElement("span");
      lbl.className = "scroll-rail-label";
      lbl.textContent = sec.fallback;
      btn.appendChild(lbl);

      btn.addEventListener("click", () => {
        const el = document.getElementById(sec.id);
        if (!el) return;
        if (document.body.classList.contains("wiki-open")) {
          window.closeWiki?.({ silent: true });
        }
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        history.pushState(null, "", `#${sec.id}`);
      });

      rail.appendChild(btn);
      dots.push({ sec, btn, lbl });
    });
  };

  const syncLabels = (dict) => {
    dots.forEach(({ sec, btn, lbl }) => {
      const text = (dict && getNested(dict, sec.key)) || sec.fallback;
      lbl.textContent = text;
      btn.setAttribute("aria-label", text);
    });
  };

  const update = () => {
    if (!rail || !dots.length) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    if (fillEl) {
      fillEl.style.height = `calc((100% - 2.8rem) * ${pct.toFixed(4)})`;
    }

    const pos = window.scrollY + window.innerHeight * 0.4;
    let activeId = SECTIONS[0].id;
    SECTIONS.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (el && pos >= el.offsetTop) activeId = sec.id;
    });
    dots.forEach(({ sec, btn }) => {
      btn.classList.toggle("active", sec.id === activeId);
    });
  };

  const init = () => {
    if (!rail) return;
    build();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  };

  return { init, syncLabels };
})();


document.addEventListener("DOMContentLoaded", async () => {
  UI.init();
  ProfileEgg.init();
  ScrollRail.init();
  Lang.bindButtons();

  const initial = Lang.detectInitial();
  await Lang.set(initial);

  // ✅ ativa o menu que acompanha o scroll
  ScrollSpy.init();

  // ✅ resolve hash atual (inclui #project=...)
  Router.init();
  Router.handle();
});