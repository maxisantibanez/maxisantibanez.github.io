(() => {
  "use strict";

  const LANGS = ["es", "en"];
  const STORAGE_KEY = "lang";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const state = { lang: "es", i18n: null, projects: null };

  /* ---------- Utilidades ---------- */

  function readStoredLang() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return LANGS.includes(value) ? value : null;
    } catch {
      return null;
    }
  }

  function storeLang(lang) {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* almacenamiento bloqueado */
    }
  }

  function tr(value) {
    if (value && typeof value === "object") return value[state.lang] ?? value.es ?? "";
    return value ?? "";
  }

  function t(key) {
    const dict = state.i18n[state.lang];
    if (key in dict) return dict[key];
    return state.i18n.es[key] ?? key;
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs)) {
      if (value == null) continue;
      if (name === "text") node.textContent = value;
      else node.setAttribute(name, value);
    }
    for (const child of [].concat(children)) {
      if (child) node.append(child);
    }
    return node;
  }

  function svg(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
  }

  function extIcon() {
    const root = svg("svg", {
      class: "ext-icon",
      viewBox: "0 0 12 12",
      width: "11",
      height: "11",
      "aria-hidden": "true",
      focusable: "false",
    });
    root.append(svg("path", {
      d: "M3.5 2.5h6v6M9.2 2.8L2.5 9.5",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.35",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    }));
    return root;
  }

  const isPlaceholder = (url) => !url || /^\[.*\]$/.test(url.trim());

  /* ---------- Textos ---------- */

  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.title = t("meta.title");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t("meta.description"));

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      node.textContent = t(node.dataset.i18n);
    });

    document.querySelectorAll("[data-i18n-attr]").forEach((node) => {
      node.dataset.i18nAttr.split(";").forEach((pair) => {
        const [attr, key] = pair.split(":").map((s) => s.trim());
        if (attr && key) node.setAttribute(attr, t(key));
      });
    });

    document.querySelectorAll(".lang-opt").forEach((opt) => {
      opt.classList.toggle("is-active", opt.dataset.lang === state.lang);
    });
  }

  /* ---------- Esquema interactivo de arquitectura ---------- */

  const ARCH_W = 600;
  const ARCH_H = 158;
  const BOX_H = 30;
  const COL_X_3 = [108, 300, 492];
  const COL_X_4 = [80, 232, 382, 524];
  const ROW_Y = [30, 80, 130];

  function boxWidth(label) {
    return Math.min(156, Math.max(88, Math.round(label.length * 6.9 + 22)));
  }

  function archDiagram(arch, caseId) {
    const maxCol = Math.max(...arch.nodes.map((n) => n.x));
    const COL_X = maxCol <= 2 ? COL_X_3 : COL_X_4;
    const markerId = `arr-${caseId}`;
    const markerLitId = `arr-lit-${caseId}`;

    const geom = new Map();
    const outSet = new Set(arch.edges.map((e) => e.from));
    const inSet = new Set(arch.edges.map((e) => e.to));

    arch.nodes.forEach((n) => {
      const label = tr(n.label);
      const w = boxWidth(label);
      geom.set(n.id, {
        ...n,
        label,
        w,
        cx: COL_X[n.x],
        cy: ROW_Y[n.y],
      });
    });

    const root = svg("svg", {
      class: "arch-svg",
      viewBox: `0 0 ${ARCH_W} ${ARCH_H}`,
      role: "img",
      "aria-label": t("case.diagram"),
    });

    // Marcadores de flecha (reposo y flujo activo)
    const defs = svg("defs");
    const mk = (id, color) => {
      const m = svg("marker", {
        id,
        viewBox: "0 0 8 8",
        refX: "7",
        refY: "4",
        markerWidth: "5.5",
        markerHeight: "5.5",
        orient: "auto-start-reverse",
      });
      m.append(svg("path", { d: "M1,1.5 L7,4 L1,6.5", fill: "none", stroke: color, "stroke-width": "1.4", "stroke-linecap": "round", "stroke-linejoin": "round" }));
      return m;
    };
    defs.append(mk(markerId, "#8A877E"));
    defs.append(mk(markerLitId, "#C2341A"));
    root.append(defs);

    // Aristas conectando puerto derecho -> puerto izquierdo
    arch.edges.forEach(({ from, to }) => {
      const a = geom.get(from);
      const b = geom.get(to);
      if (!a || !b) return;
      const x1 = a.cx + a.w / 2;
      const y1 = a.cy;
      const x2 = b.cx - b.w / 2 - 2;
      const y2 = b.cy;
      const mx = Math.round((x1 + x2) / 2);
      root.append(svg("path", {
        class: "arch-edge",
        "data-from": from,
        "data-to": to,
        "data-marker": `url(#${markerId})`,
        "data-marker-lit": `url(#${markerLitId})`,
        "marker-end": `url(#${markerId})`,
        d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`,
      }));
    });

    // Cajas de módulos con puertos laterales
    geom.forEach((n) => {
      const g = svg("g", {
        class: "arch-node",
        "data-node": n.id,
        "data-layer": n.layer || "api",
        tabindex: "0",
      });

      g.append(svg("rect", {
        class: "arch-box",
        x: n.cx - n.w / 2,
        y: n.cy - BOX_H / 2,
        width: n.w,
        height: BOX_H,
        rx: "3",
      }));

      if (inSet.has(n.id)) {
        g.append(svg("circle", {
          class: "arch-port",
          cx: n.cx - n.w / 2,
          cy: n.cy,
          r: "2.3",
        }));
      }
      if (outSet.has(n.id)) {
        g.append(svg("circle", {
          class: "arch-port",
          cx: n.cx + n.w / 2,
          cy: n.cy,
          r: "2.3",
        }));
      }

      const textEl = svg("text", {
        x: n.cx,
        y: n.cy + 4,
        "text-anchor": "middle",
        class: "arch-label",
      });
      textEl.textContent = n.label;
      g.append(textEl);

      root.append(g);
    });

    const caption = el("figcaption", { class: "arch-caption" }, [
      el("span", {}, [
        el("span", { class: "arch-hint-dot", "aria-hidden": "true" }),
        el("span", { class: "arch-caption-hint", text: t("case.diagramHint") }),
      ]),
    ]);

    return el("figure", { class: "arch-figure" }, [caption, root]);
  }

  function setupArchInteractivity() {
    const activate = (nodeEl) => {
      const svgEl = nodeEl.closest(".arch-svg");
      if (!svgEl) return;
      const targetId = nodeEl.dataset.node;
      const linked = new Set([targetId]);

      svgEl.classList.add("has-focus");
      svgEl.querySelectorAll(".arch-edge").forEach((edge) => {
        const hit = edge.dataset.from === targetId || edge.dataset.to === targetId;
        edge.classList.toggle("is-lit", hit);
        edge.setAttribute("marker-end", hit ? edge.dataset.markerLit : edge.dataset.marker);
        if (hit) {
          linked.add(edge.dataset.from);
          linked.add(edge.dataset.to);
        }
      });

      svgEl.querySelectorAll(".arch-node").forEach((n) => {
        const id = n.dataset.node;
        n.classList.toggle("is-active", id === targetId);
        n.classList.toggle("is-linked", id !== targetId && linked.has(id));
      });
    };

    const clear = (svgEl) => {
      if (!svgEl) return;
      svgEl.classList.remove("has-focus");
      svgEl.querySelectorAll(".arch-edge").forEach((edge) => {
        edge.classList.remove("is-lit");
        if (edge.dataset.marker) edge.setAttribute("marker-end", edge.dataset.marker);
      });
      svgEl.querySelectorAll(".arch-node").forEach((n) => {
        n.classList.remove("is-active", "is-linked");
      });
    };

    document.addEventListener("pointerover", (e) => {
      const node = e.target.closest?.(".arch-node");
      if (node) activate(node);
    });

    document.addEventListener("pointerout", (e) => {
      const node = e.target.closest?.(".arch-node");
      if (!node) return;
      const svgEl = node.closest(".arch-svg");
      const nextNode = e.relatedTarget?.closest?.(".arch-node");
      if (!nextNode || nextNode.closest(".arch-svg") !== svgEl) {
        clear(svgEl);
      }
    });

    document.addEventListener("focusin", (e) => {
      const node = e.target.closest?.(".arch-node");
      if (node) activate(node);
    });

    document.addEventListener("focusout", (e) => {
      const node = e.target.closest?.(".arch-node");
      if (node) clear(node.closest(".arch-svg"));
    });
  }

  /* ---------- Proyectos ---------- */

  function companyLogos(companies) {
    return el("div", { class: "case-clients", "aria-label": t("case.companies") }, companies.map((c) => {
      const img = el("img", {
        src: c.logo,
        alt: c.name,
        decoding: "async",
      });
      if (!c.url) return el("span", { class: "client-logo" }, img);
      return el("a", {
        class: "client-logo",
        href: c.url,
        target: "_blank",
        rel: "noopener noreferrer",
        title: c.name,
        "aria-label": `${c.name}: ${t("case.visitCompany")}`,
      }, [
        img,
        extIcon(),
      ]);
    }));
  }

  function stackLine(items, showPrefix = true) {
    return el("p", { class: "stack-line" }, [
      showPrefix ? el("span", { class: "stack-label", text: `${t("case.stack")}: ` }) : null,
      el("span", { class: "stack-items", text: items.join(" / ") }),
    ]);
  }

  function renderCases(listId, projects) {
    const list = document.getElementById(listId);
    list.replaceChildren(...projects.map((p) => {
      const field = (labelKey, value) => el("div", {}, [
        el("dt", { text: t(labelKey) }),
        el("dd", { text: tr(value) }),
      ]);
      const titleId = `case-${p.id}`;

      return el("li", {}, el("article", { class: "case", "aria-labelledby": titleId }, [
        el("div", { class: "item-meta" }, [
          el("p", { class: "item-year", text: tr(p.year) }),
          p.modality ? el("p", { class: "item-modality", text: tr(p.modality) }) : null,
        ]),
        el("div", { class: "item-body" }, [
          el("h3", { class: "item-title", id: titleId, text: tr(p.title) }),
          el("p", { class: "item-context", text: tr(p.context) }),
          p.companies?.length ? companyLogos(p.companies) : null,
          el("dl", { class: "case-fields" }, [
            field("case.problem", p.problem),
            field("case.role", p.role),
            field("case.impact", p.impact),
            p.challenge ? field("case.challenge", p.challenge) : null,
          ]),
          p.arch ? archDiagram(p.arch, p.id) : null,
          p.stack?.length ? stackLine(p.stack, true) : null,
        ]),
      ]));
    }));
  }

  function renderOpenSource(projects) {
    const list = document.getElementById("oss-list");
    list.replaceChildren(...projects.map((p) => {
      const primaryUrl = p.demo || p.repo;
      const primaryLabel = p.demo ? t("oss.demo") : t("oss.repo");
      const title = isPlaceholder(primaryUrl)
        ? el("span", {}, [
          document.createTextNode(`${p.title} `),
          el("span", { class: "pending", text: `(${t("oss.pending")})` }),
        ])
        : el("a", {
          class: "oss-link",
          href: primaryUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          "aria-label": `${p.title}: ${primaryLabel}`,
        }, [
          el("span", { text: p.title }),
          extIcon(),
        ]);

      const awardNode = p.award
        ? (p.award.url
          ? el("a", {
            class: "oss-award",
            href: p.award.url,
            target: "_blank",
            rel: "noopener noreferrer",
          }, [
            el("span", { class: "award-dot", "aria-hidden": "true" }),
            el("span", { text: tr(p.award.label) }),
            extIcon(),
          ])
          : el("span", { class: "oss-award" }, [
            el("span", { class: "award-dot", "aria-hidden": "true" }),
            el("span", { text: tr(p.award.label) }),
          ]))
        : null;

      const linksRow = p.demo
        ? el("div", { class: "oss-actions" }, [
          el("a", {
            class: "oss-action",
            href: p.demo,
            target: "_blank",
            rel: "noopener noreferrer",
          }, [
            el("span", { text: t("oss.demo") }),
            extIcon(),
          ]),
          !isPlaceholder(p.repo)
            ? el("a", {
              class: "oss-action",
              href: p.repo,
              target: "_blank",
              rel: "noopener noreferrer",
            }, [
              el("span", { text: t("oss.repo") }),
              extIcon(),
            ])
            : null,
        ])
        : null;

      return el("li", {}, el("article", { class: "oss-item" }, [
        el("p", { class: "item-year", text: tr(p.year) }),
        el("div", { class: "item-body" }, [
          el("h3", { class: "item-title" }, title),
          awardNode,
          el("p", { class: "oss-desc", text: tr(p.description) }),
          linksRow,
          p.stack?.length ? stackLine(p.stack, false) : null,
        ]),
      ]));
    }));
  }

  function renderJobs(jobs) {
    const list = document.getElementById("jobs-list");
    list.replaceChildren(...jobs.map((job) =>
      el("li", { class: "job" }, [
        el("span", { class: "job-year", text: tr(job.year) }),
        el("span", { class: "job-title", text: tr(job.title) }),
        el("span", { class: "job-place", text: tr(job.place) }),
      ])
    ));
  }

  const visible = (items) => (items ?? []).filter((item) => !item.hidden);

  function updateSections() {
    document.querySelectorAll("main .section").forEach((section) => {
      const list = section.querySelector(".list");
      const empty = list ? list.children.length === 0 : false;
      section.hidden = empty;
      const link = document.querySelector(`.nav a[href="#${section.id}"]`);
      if (link) link.parentElement.hidden = empty;
    });

    const shown = [...document.querySelectorAll("main .section:not([hidden])")];
    shown.forEach((section, i) => {
      section.classList.toggle("is-first", i === 0);
    });
  }

  function render() {
    applyI18n();
    renderCases("work-list", visible(state.projects.work));
    renderOpenSource(visible(state.projects.openSource));
    renderCases("internship-list", visible(state.projects.internship));
    renderJobs(visible(state.projects.otherJobs));
    updateSections();
  }

  /* ---------- Idioma ---------- */

  function setupToggle() {
    document.getElementById("lang-toggle").addEventListener("click", () => {
      state.lang = state.lang === "es" ? "en" : "es";
      storeLang(state.lang);
      render();
    });
  }

  /* ---------- Visor del CV & Copiar correo ---------- */

  function setupCvViewer() {
    const triggers = document.querySelectorAll("#cv-open, .cv-trigger");
    const dialog = document.getElementById("cv-dialog");
    const frame = document.getElementById("cv-frame");
    if (!dialog?.showModal || !navigator.pdfViewerEnabled || !triggers.length) return;

    triggers.forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        if (!frame.getAttribute("src")) frame.src = link.getAttribute("href");
        dialog.showModal();
      });
    });
    document.getElementById("cv-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }

  function setupCopyEmail() {
    const btn = document.getElementById("copy-email");
    if (!btn || !navigator.clipboard) return;
    let timer = null;
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.email || "maximiliano.santibanez@mail.udp.cl");
        btn.textContent = state.i18n ? t("contact.copied") : "Correo copiado";
        btn.classList.add("is-copied");
        clearTimeout(timer);
        timer = setTimeout(() => {
          btn.textContent = state.i18n ? t("contact.copy") : "Copiar correo";
          btn.classList.remove("is-copied");
        }, 2000);
      } catch {
        /* sin acceso al portapapeles */
      }
    });
  }

  /* ---------- Navegación activa ---------- */

  function setupActiveNav() {
    if (!("IntersectionObserver" in window)) return;
    const links = new Map(
      [...document.querySelectorAll(".nav li:not([hidden]) a")].map((a) => [a.getAttribute("href").slice(1), a])
    );
    const setActive = (activeId) => {
      links.forEach((a, id) => {
        const active = id === activeId;
        a.classList.toggle("is-active", active);
        if (active) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    };
    const firstId = [...links.keys()][0];
    const lastId = [...links.keys()].at(-1);
    const ratios = new Map([...links.keys()].map((id) => [id, 0]));

    const pick = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        setActive(lastId);
        return;
      }
      let bestId = firstId;
      let bestRatio = -1;
      ratios.forEach((r, id) => {
        if (r > bestRatio) { bestRatio = r; bestId = id; }
      });
      setActive(bestId);
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        ratios.set(entry.target.id, entry.intersectionRatio);
      });
      pick();
    }, {
      rootMargin: "-15% 0px -55% 0px",
      threshold: [0, 0.1, 0.2, 0.3, 0.5, 0.75, 1.0],
    });

    links.forEach((_, id) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });

    if (firstId) setActive(firstId);

    window.addEventListener("scroll", () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        setActive(lastId);
      }
    }, { passive: true });
  }

  /* ---------- Hora de Santiago ---------- */

  function setupClock() {
    const clock = document.getElementById("clock");
    const format = new Intl.DateTimeFormat("es-CL", {
      timeZone: "America/Santiago",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const tick = () => { clock.textContent = format.format(new Date()); };
    tick();
    setTimeout(() => { tick(); setInterval(tick, 60_000); }, 60_000 - (Date.now() % 60_000));
  }

  function setupYear() {
    document.getElementById("year").textContent = String(new Date().getFullYear());
  }

  /* ---------- Inicio ---------- */

  async function loadJSON(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
  }

  async function init() {
    setupYear();
    setupClock();
    setupArchInteractivity();
    try {
      [state.i18n, state.projects] = await Promise.all([
        loadJSON("data/i18n.json"),
        loadJSON("data/projects.json"),
      ]);
    } catch (error) {
      console.warn("Usando contenido estático pre-renderizado:", error);
      setupCvViewer();
      setupCopyEmail();
      setupActiveNav();
      return;
    }
    state.lang = readStoredLang() ?? "es";
    render();
    setupToggle();
    setupCvViewer();
    setupCopyEmail();
    setupActiveNav();
  }

  init();
})();
