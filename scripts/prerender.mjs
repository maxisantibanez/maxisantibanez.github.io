import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const i18n = JSON.parse(fs.readFileSync(path.join(rootDir, "data/i18n.json"), "utf8"));
const projects = JSON.parse(fs.readFileSync(path.join(rootDir, "data/projects.json"), "utf8"));

const SITE_URL = "https://maxisantibanez.github.io";
const TODAY = new Date().toISOString().slice(0, 10);
const CURRENT_YEAR = new Date().getFullYear();

const es = i18n.es;
const tr = (val, lang = "es") => (val && typeof val === "object" ? val[lang] ?? val.es ?? "" : val ?? "");
const visible = (items) => (items ?? []).filter((item) => !item.hidden);

const EXT_ICON = `<svg class="ext-icon" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false"><path d="M3.5 2.5h6v6M9.2 2.8L2.5 9.5" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function boxWidth(label) {
  return Math.min(156, Math.max(88, Math.round(label.length * 6.9 + 22)));
}

function renderArchSvg(arch, caseId) {
  const ARCH_W = 600;
  const ARCH_H = 158;
  const BOX_H = 30;
  const COL_X_3 = [108, 300, 492];
  const COL_X_4 = [80, 232, 382, 524];
  const ROW_Y = [30, 80, 130];

  const maxCol = Math.max(...arch.nodes.map((n) => n.x));
  const COL_X = maxCol <= 2 ? COL_X_3 : COL_X_4;
  const markerId = `arr-${caseId}`;
  const markerLitId = `arr-lit-${caseId}`;

  const geom = new Map();
  const outSet = new Set(arch.edges.map((e) => e.from));
  const inSet = new Set(arch.edges.map((e) => e.to));

  arch.nodes.forEach((n) => {
    const label = tr(n.label);
    geom.set(n.id, {
      ...n,
      label,
      w: boxWidth(label),
      cx: COL_X[n.x],
      cy: ROW_Y[n.y],
    });
  });

  const defsHtml = `<defs><marker id="${markerId}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M1,1.5 L7,4 L1,6.5" fill="none" stroke="#8A877E" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"></path></marker><marker id="${markerLitId}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M1,1.5 L7,4 L1,6.5" fill="none" stroke="#0B7A72" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"></path></marker></defs>`;

  const edgesHtml = arch.edges.map(({ from, to }) => {
    const a = geom.get(from);
    const b = geom.get(to);
    if (!a || !b) return "";
    const x1 = a.cx + a.w / 2;
    const y1 = a.cy;
    const x2 = b.cx - b.w / 2 - 2;
    const y2 = b.cy;
    const mx = Math.round((x1 + x2) / 2);
    return `<path class="arch-edge" data-from="${esc(from)}" data-to="${esc(to)}" data-marker="url(#${markerId})" data-marker-lit="url(#${markerLitId})" marker-end="url(#${markerId})" d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}"></path>`;
  }).join("");

  const nodesHtml = [...geom.values()].map((n) => {
    const inPort = inSet.has(n.id) ? `<circle class="arch-port" cx="${n.cx - n.w / 2}" cy="${n.cy}" r="2.3"></circle>` : "";
    const outPort = outSet.has(n.id) ? `<circle class="arch-port" cx="${n.cx + n.w / 2}" cy="${n.cy}" r="2.3"></circle>` : "";
    return `<g class="arch-node" data-node="${esc(n.id)}" data-layer="${esc(n.layer || "api")}" tabindex="0"><rect class="arch-box" x="${n.cx - n.w / 2}" y="${n.cy - BOX_H / 2}" width="${n.w}" height="${BOX_H}" rx="3"></rect>${inPort}${outPort}<text x="${n.cx}" y="${n.cy + 4}" text-anchor="middle" class="arch-label">${esc(n.label)}</text></g>`;
  }).join("");

  return `<figure class="arch-figure"><figcaption class="arch-caption"><span><span class="arch-hint-dot" aria-hidden="true"></span><span class="arch-caption-hint">${esc(es["case.diagramHint"])}</span></span></figcaption><svg class="arch-svg" viewBox="0 0 ${ARCH_W} ${ARCH_H}" role="img" aria-label="${esc(es["case.diagram"])}">${defsHtml}${edgesHtml}${nodesHtml}</svg></figure>`;
}

function renderCompanyLogos(companies) {
  if (!companies?.length) return "";
  const items = companies.map((c) => {
    const img = `<img src="${esc(c.logo)}" alt="${esc(c.name)}" decoding="async">`;
    if (!c.url) return `<span class="client-logo">${img}</span>`;
    return `<a class="client-logo" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer" title="${esc(c.name)}" aria-label="${esc(`${c.name}: ${es["case.visitCompany"]}`)}">${img}${EXT_ICON}</a>`;
  }).join("");
  return `<div class="case-clients" aria-label="${esc(es["case.companies"])}">${items}</div>`;
}

function renderStackLine(items, showPrefix = true) {
  if (!items?.length) return "";
  const prefix = showPrefix ? `<span class="stack-label">${esc(es["case.stack"])}: </span>` : "";
  return `<p class="stack-line">${prefix}<span class="stack-items">${esc(items.join(" / "))}</span></p>`;
}

function renderCasesHtml(list) {
  return visible(list).map((p) => {
    const titleId = `case-${p.id}`;
    const fields = [
      ["case.problem", p.problem],
      ["case.role", p.role],
      ["case.impact", p.impact],
      ...(p.challenge ? [["case.challenge", p.challenge]] : []),
    ].map(([key, val]) => `<div><dt>${esc(es[key])}</dt><dd>${esc(tr(val))}</dd></div>`).join("");

    const metaHtml = `<div class="item-meta"><p class="item-year">${esc(tr(p.year))}</p>${p.modality ? `<p class="item-modality">${esc(tr(p.modality))}</p>` : ""}</div>`;

    return `<li><article class="case" aria-labelledby="${esc(titleId)}">${metaHtml}<div class="item-body"><h3 class="item-title" id="${esc(titleId)}">${esc(tr(p.title))}</h3><p class="item-context">${esc(tr(p.context))}</p>${renderCompanyLogos(p.companies)}<dl class="case-fields">${fields}</dl>${p.arch ? renderArchSvg(p.arch, p.id) : ""}${renderStackLine(p.stack, true)}</div></article></li>`;
  }).join("\n            ");
}

function renderOssHtml(list) {
  return visible(list).map((p) => {
    const primaryUrl = p.demo || p.repo;
    const primaryLabel = p.demo ? es["oss.demo"] : es["oss.repo"];
    const isRepoPlaceholder = !p.repo || /^\[.*\]$/.test(p.repo.trim());
    const isPrimaryPlaceholder = !primaryUrl || /^\[.*\]$/.test(primaryUrl.trim());
    const titleHtml = isPrimaryPlaceholder
      ? `<span>${esc(p.title)} <span class="pending">(${esc(es["oss.pending"])})</span></span>`
      : `<a class="oss-link" href="${esc(primaryUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(`${p.title}: ${primaryLabel}`)}"><span>${esc(p.title)}</span>${EXT_ICON}</a>`;

    const awardHtml = p.award
      ? (p.award.url
        ? `<a class="oss-award" href="${esc(p.award.url)}" target="_blank" rel="noopener noreferrer"><span class="award-dot" aria-hidden="true"></span><span>${esc(tr(p.award.label))}</span>${EXT_ICON}</a>`
        : `<span class="oss-award"><span class="award-dot" aria-hidden="true"></span><span>${esc(tr(p.award.label))}</span></span>`)
      : "";

    const actionsHtml = p.demo
      ? `<div class="oss-actions"><a class="oss-action" href="${esc(p.demo)}" target="_blank" rel="noopener noreferrer"><span>${esc(es["oss.demo"])}</span>${EXT_ICON}</a>${!isRepoPlaceholder ? `<a class="oss-action" href="${esc(p.repo)}" target="_blank" rel="noopener noreferrer"><span>${esc(es["oss.repo"])}</span>${EXT_ICON}</a>` : ""}</div>`
      : "";

    return `<li><article class="oss-item"><p class="item-year">${esc(tr(p.year))}</p><div class="item-body"><h3 class="item-title">${titleHtml}</h3>${awardHtml}<p class="oss-desc">${esc(tr(p.description))}</p>${actionsHtml}${renderStackLine(p.stack, false)}</div></article></li>`;
  }).join("\n            ");
}

function renderJobsHtml(list) {
  return visible(list).map((job) =>
    `<li class="job"><span class="job-year">${esc(tr(job.year))}</span><span class="job-title">${esc(tr(job.title))}</span><span class="job-place">${esc(tr(job.place))}</span></li>`
  ).join("\n            ");
}

function buildJsonLd() {
  const allCases = [...visible(projects.work), ...visible(projects.internship)];
  const caseEntities = allCases.map((p, idx) => {
    const nodeTechs = (p.arch?.nodes ?? []).map((n) => tr(n.label, "es"));
    const allTechs = [...new Set([...nodeTechs, ...(p.stack ?? [])])];
    return {
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#case-${p.id}`,
        name: tr(p.title, "es"),
        alternateName: tr(p.title, "en"),
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description: `${tr(p.context, "es")}. Problema: ${tr(p.problem, "es")} Rol: ${tr(p.role, "es")} Resultado: ${tr(p.impact, "es")} Reto técnico: ${tr(p.challenge, "es")}`,
        author: { "@id": `${SITE_URL}/#person` },
        ...(p.companies?.length
          ? {
              provider: p.companies.map((c) => ({
                "@type": "Organization",
                name: c.name,
                ...(c.url ? { url: c.url } : {}),
              })),
            }
          : {}),
        keywords: allTechs.join(", "),
      },
    };
  });

  const ossEntities = visible(projects.openSource).map((p) => ({
    "@type": p.repo ? "SoftwareSourceCode" : "SoftwareApplication",
    name: p.title,
    description: tr(p.description, "es"),
    ...(p.repo ? { codeRepository: p.repo } : { applicationCategory: "WebApplication", operatingSystem: "Web" }),
    ...(p.demo ? { url: p.demo } : {}),
    ...(p.award ? { award: tr(p.award.label, "es") } : {}),
    ...(p.repo ? { programmingLanguage: p.stack ?? [] } : { keywords: (p.stack ?? []).join(", ") }),
    author: { "@id": `${SITE_URL}/#person` },
  }));

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${SITE_URL}/#person`,
        name: "Maximiliano Santibáñez Hernández",
        givenName: "Maximiliano",
        familyName: "Santibáñez Hernández",
        jobTitle: "Diseño de Sistemas y AI Engineering",
        description: es["about.body"],
        url: `${SITE_URL}/`,
        image: `${SITE_URL}/og.png`,
        email: "mailto:maximiliano.santibanez@mail.udp.cl",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Santiago",
          addressCountry: "CL",
        },
        alumniOf: {
          "@type": "CollegeOrUniversity",
          name: "Universidad Diego Portales",
          department: "Ingeniería Civil en Informática y Telecomunicaciones",
        },
        knowsLanguage: ["es", "en"],
        knowsAbout: [
          "Systems Design",
          "AI Engineering",
          "Software Architecture",
          "API Integration",
          "ERP Systems",
          "Backend Development",
          "Odoo",
          "Mercado Libre API",
          "Laravel",
          "NestJS",
          "Next.js",
          "React",
          "TypeScript",
          "PHP",
          "Python",
          "Supabase",
          "PostgreSQL",
          "MySQL",
          "Docker",
          "AWS",
          "OAuth 2.0",
        ],
        sameAs: [
          "https://github.com/maxisantibanez",
          "https://www.linkedin.com/in/maximiliano-gabriel-santib%C3%A1%C3%B1ez-hern%C3%A1ndez-026277396/",
        ],
      },
      {
        "@type": "ProfilePage",
        "@id": `${SITE_URL}/#profilepage`,
        url: `${SITE_URL}/`,
        name: es["meta.title"],
        description: es["meta.description"],
        inLanguage: ["es-CL", "en"],
        dateModified: TODAY,
        mainEntity: { "@id": `${SITE_URL}/#person` },
        about: { "@id": `${SITE_URL}/#person` },
      },
      {
        "@type": "ItemList",
        "@id": `${SITE_URL}/#projects`,
        name: "Sistemas en producción desarrollados por Maximiliano Santibáñez",
        itemListElement: caseEntities,
      },
      ...ossEntities,
    ],
  };

  return JSON.stringify(graph, null, 2);
}

function buildIndexHtml() {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(es["meta.title"])}</title>
  <meta name="description" content="${esc(es["meta.description"])}">
  <meta name="author" content="Maximiliano Santibáñez Hernández">
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
  <link rel="canonical" href="${SITE_URL}/">
  <link rel="alternate" type="text/plain" href="${SITE_URL}/llms.txt" title="LLM / AI Summary">
  <meta property="og:type" content="profile">
  <meta property="og:url" content="${SITE_URL}/">
  <meta property="og:site_name" content="Maximiliano Santibáñez Hernández">
  <meta property="og:locale" content="es_CL">
  <meta property="og:locale:alternate" content="en_US">
  <meta property="og:title" content="${esc(es["meta.title"])}">
  <meta property="og:description" content="${esc(es["meta.description"])}">
  <meta property="og:image" content="${SITE_URL}/og.png">
  <meta property="og:image:alt" content="Maximiliano Santibáñez, Diseño de sistemas y AI Engineering">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(es["meta.title"])}">
  <meta name="twitter:description" content="${esc(es["meta.description"])}">
  <meta name="twitter:image" content="${SITE_URL}/og.png">
  <meta name="theme-color" content="#F5F4EF">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='5' fill='%23151513'/%3E%3Crect x='19' y='19' width='7' height='7' rx='1.5' fill='%230B7A72'/%3E%3C/svg%3E">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap">
  <link rel="stylesheet" href="styles.css">
  <script type="application/ld+json">
${buildJsonLd()}
  </script>
  <script src="main.js" defer></script>
</head>
<body>
  <a class="skip-link" href="#main" data-i18n="skip">${esc(es.skip)}</a>

  <div class="layout">
    <header class="intro">
      <div class="intro-top">
        <h1 class="name">Maximiliano Santibáñez</h1>
        <p class="role" data-i18n="hero.role">${esc(es["hero.role"])}</p>
        <p class="tagline" data-i18n="hero.tagline">${esc(es["hero.tagline"])}</p>
        <p class="status" data-i18n="hero.status">${esc(es["hero.status"])}</p>

        <nav class="nav" aria-label="${esc(es["nav.label"])}" data-i18n-attr="aria-label:nav.label">
          <ul>
            <li><a href="#about"><span data-i18n="nav.about">${esc(es["nav.about"])}</span></a></li>
            <li><a href="#work"><span data-i18n="nav.work">${esc(es["nav.work"])}</span></a></li>
            <li><a href="#internship"><span data-i18n="nav.internship">${esc(es["nav.internship"])}</span></a></li>
            <li><a href="#oss"><span data-i18n="nav.oss">${esc(es["nav.oss"])}</span></a></li>
            <li><a href="#jobs"><span data-i18n="nav.jobs">${esc(es["nav.jobs"])}</span></a></li>
            <li><a href="#contact"><span data-i18n="nav.contact">${esc(es["nav.contact"])}</span></a></li>
          </ul>
        </nav>
      </div>

      <div class="intro-bottom">
        <div class="actions">
          <a class="button" id="cv-open" href="./cv.pdf" target="_blank" rel="noopener" data-i18n="cta.cv">${esc(es["cta.cv"])}</a>
          <button class="lang-toggle" type="button" id="lang-toggle" aria-label="${esc(es["lang.toggleLabel"])}" data-i18n-attr="aria-label:lang.toggleLabel">
            <span class="lang-opt is-active" data-lang="es">ES</span>
            <span class="lang-sep" aria-hidden="true">/</span>
            <span class="lang-opt" data-lang="en">EN</span>
          </button>
        </div>
        <ul class="links" aria-label="${esc(es["links.label"])}" data-i18n-attr="aria-label:links.label">
          <li><a href="https://github.com/maxisantibanez" target="_blank" rel="noopener">GitHub</a></li>
          <li><a href="https://www.linkedin.com/in/maximiliano-gabriel-santib%C3%A1%C3%B1ez-hern%C3%A1ndez-026277396/" target="_blank" rel="noopener">LinkedIn</a></li>
          <li><a href="mailto:maximiliano.santibanez@mail.udp.cl">Email</a></li>
        </ul>
      </div>
    </header>

    <div class="content">
      <main id="main">
        <section class="section is-first" id="about" aria-labelledby="about-title">
          <h2 class="section-title" id="about-title" data-i18n="about.title">${esc(es["about.title"])}</h2>
          <p class="about-text" data-i18n="about.body">${esc(es["about.body"])}</p>
        </section>

        <section class="section" id="work" aria-labelledby="work-title">
          <h2 class="section-title" id="work-title" data-i18n="work.title">${esc(es["work.title"])}</h2>
          <p class="section-note" data-i18n="work.note">${esc(es["work.note"])}</p>
          <ol class="list work-list" id="work-list">
            ${renderCasesHtml(projects.work)}
          </ol>
        </section>

        <section class="section" id="internship" aria-labelledby="internship-title">
          <h2 class="section-title" id="internship-title" data-i18n="internship.title">${esc(es["internship.title"])}</h2>
          <ol class="list" id="internship-list">
            ${renderCasesHtml(projects.internship)}
          </ol>
        </section>

        <section class="section" id="oss" aria-labelledby="oss-title">
          <h2 class="section-title" id="oss-title" data-i18n="oss.title">${esc(es["oss.title"])}</h2>
          <ol class="list oss-list" id="oss-list">
            ${renderOssHtml(projects.openSource)}
          </ol>
        </section>

        <section class="section" id="jobs" aria-labelledby="jobs-title">
          <h2 class="section-title" id="jobs-title" data-i18n="jobs.title">${esc(es["jobs.title"])}</h2>
          <ol class="list jobs-list" id="jobs-list">
            ${renderJobsHtml(projects.otherJobs)}
          </ol>
        </section>

        <section class="section contact" id="contact" aria-labelledby="contact-title">
          <h2 class="section-title" id="contact-title" data-i18n="contact.title">${esc(es["contact.title"])}</h2>
          <p class="contact-lead" data-i18n="contact.lead">${esc(es["contact.lead"])}</p>
          <a class="contact-email" href="mailto:maximiliano.santibanez@mail.udp.cl">maximiliano.santibanez@mail.udp.cl</a>
          <div class="contact-actions">
            <button class="contact-copy" type="button" id="copy-email" data-email="maximiliano.santibanez@mail.udp.cl" data-i18n="contact.copy">${esc(es["contact.copy"])}</button>
            <a class="oss-action cv-trigger" href="./cv.pdf" target="_blank" rel="noopener"><span data-i18n="cta.cv">${esc(es["cta.cv"])}</span>${EXT_ICON}</a>
            <a class="oss-action" href="https://www.linkedin.com/in/maximiliano-gabriel-santib%C3%A1%C3%B1ez-hern%C3%A1ndez-026277396/" target="_blank" rel="noopener"><span>LinkedIn</span>${EXT_ICON}</a>
            <a class="oss-action" href="https://github.com/maxisantibanez" target="_blank" rel="noopener"><span>GitHub</span>${EXT_ICON}</a>
          </div>
        </section>
      </main>

      <footer class="footer">
        <p>© <span id="year">${CURRENT_YEAR}</span> Maximiliano Santibáñez Hernández</p>
        <p>Santiago, CL / <span id="clock">--:--</span></p>
      </footer>
    </div>
  </div>

  <dialog class="cv-dialog" id="cv-dialog" aria-labelledby="cv-dialog-title">
    <div class="cv-dialog-bar">
      <h2 class="cv-dialog-title" id="cv-dialog-title" data-i18n="cv.title">${esc(es["cv.title"])}</h2>
      <a class="cv-dialog-action" href="./cv.pdf" download="CV_Maximiliano_Santibanez.pdf" data-i18n="cv.download">${esc(es["cv.download"])}</a>
      <button class="cv-dialog-action" type="button" id="cv-close" data-i18n="cv.close">${esc(es["cv.close"])}</button>
    </div>
    <iframe class="cv-dialog-frame" id="cv-frame" title="${esc(es["cv.title"])}" data-i18n-attr="title:cv.title"></iframe>
  </dialog>
</body>
</html>
`;
}

function buildLlmsTxt() {
  const formatCase = (p) => {
    const companies = (p.companies ?? []).map((c) => (c.url ? `[${c.name}](${c.url})` : c.name)).join(", ");
    const nodes = (p.arch?.nodes ?? []).map((n) => tr(n.label, "es"));
    const techs = [...new Set([...nodes, ...(p.stack ?? [])])].join(", ");
    return [
      `### ${tr(p.title, "es")} (${tr(p.year, "es")}${p.modality ? ` — ${tr(p.modality, "es")}` : ""})`,
      `- **Empresa**: ${tr(p.context, "es")}${companies ? ` (${companies})` : ""}`,
      `- **Problema**: ${tr(p.problem, "es")}`,
      `- **Rol**: ${tr(p.role, "es")}`,
      `- **Resultado**: ${tr(p.impact, "es")}`,
      ...(p.challenge ? [`- **Lo difícil**: ${tr(p.challenge, "es")}`] : []),
      `- **Arquitectura y tecnologías**: ${techs}`,
    ].join("\n");
  };

  const formatOss = (p) => {
    const award = p.award ? ` — **Premio**: [${tr(p.award.label, "es")}](${p.award.url})` : "";
    const mainUrl = p.repo || p.demo;
    const titleMd = mainUrl ? `**[${p.title}](${mainUrl})**` : `**${p.title}**`;
    const demo = p.repo && p.demo ? ` — Demo: ${p.demo}` : "";
    return `- ${titleMd} (${tr(p.year, "es")})${award}${demo}: ${tr(p.description, "es")} Stack: ${(p.stack ?? []).join(", ")}.`;
  };

  const formatJob = (j) =>
    `- **${tr(j.year, "es")}** — ${tr(j.title, "es")} (${tr(j.place, "es")})`;

  return `# Maximiliano Santibáñez Hernández

> ${es["hero.role"]}. ${es["hero.tagline"]} ${es["hero.status"]}

- **Sitio web**: ${SITE_URL}/
- **Ubicación**: Santiago, Chile
- **Email**: maximiliano.santibanez@mail.udp.cl
- **GitHub**: https://github.com/maxisantibanez
- **LinkedIn**: https://www.linkedin.com/in/maximiliano-gabriel-santib%C3%A1%C3%B1ez-hern%C3%A1ndez-026277396/
- **CV (PDF)**: ${SITE_URL}/cv.pdf

## Sobre mí

${es["about.body"]}

*(English)*: ${i18n.en["about.body"]}

## Trabajo con empresas (Sistemas en producción)

${visible(projects.work).map(formatCase).join("\n\n")}

## Práctica profesional

${visible(projects.internship).map(formatCase).join("\n\n")}

## Proyectos públicos

${visible(projects.openSource).map(formatOss).join("\n")}

## Otros trabajos

${visible(projects.otherJobs).map(formatJob).join("\n")}
`;
}

function buildRobotsTxt() {
  return `User-agent: *
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
}

function buildSitemapXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE_URL}/llms.txt</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${SITE_URL}/cv.pdf</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
</urlset>
`;
}

fs.writeFileSync(path.join(rootDir, "index.html"), buildIndexHtml(), "utf8");
fs.writeFileSync(path.join(rootDir, "llms.txt"), buildLlmsTxt(), "utf8");
fs.writeFileSync(path.join(rootDir, "robots.txt"), buildRobotsTxt(), "utf8");
fs.writeFileSync(path.join(rootDir, "sitemap.xml"), buildSitemapXml(), "utf8");
fs.writeFileSync(path.join(rootDir, ".nojekyll"), "", "utf8");

console.log("Pre-rendered index.html, llms.txt, robots.txt, sitemap.xml, and .nojekyll successfully.");
