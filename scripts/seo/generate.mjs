#!/usr/bin/env node
// Generador de páginas estáticas SEO/GEO para DreamboatSoft.
// Se ejecuta después de `vite build` y escribe HTML puro (indexable sin JavaScript)
// en dist/: ciudades, catálogo, sectores, hubs de empresas y pymes, datos legales,
// sitemaps, robots.txt y llms.txt.
//
// Uso: node scripts/seo/generate.mjs [outDir=dist]

import { mkdirSync, writeFileSync, copyFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SITE_URL, company } from './data/company.mjs';
import { catalog, categories } from './data/catalog.mjs';
import { sectors } from './data/sectors.mjs';
import { cities, regions } from './data/cities.mjs';
import {
  WHATSAPP_NUMBER, WHATSAPP_DISPLAY, CONTACT_EMAIL, RESPONSE_TIME,
  whatsappUrlFor, calendarUrl, mailtoUrl, installCtaTracking,
} from '../../src/contact.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = resolve(ROOT, process.argv[2] || 'dist');
const TODAY = new Date().toISOString().slice(0, 10);
const TODAY_HUMAN = new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Bogota' });

// ───────────────────────── Índices y validación ─────────────────────────
const bySlug = (arr) => Object.fromEntries(arr.map((x) => [x.slug, x]));
const CAT = bySlug(catalog);
const SEC = bySlug(sectors);
const CITY = bySlug(cities);

const CATEGORY_SLUGS = {
  ventas: 'ventas-y-atencion-al-cliente',
  finanzas: 'finanzas-facturacion-y-contabilidad',
  operaciones: 'operaciones-inventario-y-logistica',
  talento: 'talento-humano-y-nomina',
  marketing: 'marketing-y-crecimiento',
  datos: 'datos-reportes-e-integraciones',
  ia: 'inteligencia-artificial-y-agentes',
  software: 'software-y-plataformas-a-la-medida',
};

const errors = [];
for (const it of catalog) {
  if (!categories[it.category]) errors.push(`catálogo ${it.slug}: categoría ${it.category}`);
  for (const s of it.sectors) if (!SEC[s]) errors.push(`catálogo ${it.slug}: sector ${s}`);
  for (const r of it.related) if (!CAT[r]) errors.push(`catálogo ${it.slug}: related ${r}`);
}
for (const c of cities) for (const s of c.sectors) if (!SEC[s]) errors.push(`ciudad ${c.slug}: sector ${s}`);
for (const arr of [catalog, sectors, cities]) {
  const seen = new Set();
  for (const x of arr) { if (seen.has(x.slug)) errors.push(`slug duplicado ${x.slug}`); seen.add(x.slug); }
}
if (errors.length) {
  console.error('[seo] Errores de datos:\n - ' + errors.join('\n - '));
  process.exit(1);
}

// ───────────────────────── Utilidades ─────────────────────────
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (path) => SITE_URL + path;
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const trimDesc = (s, n = 158) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[,;:.\s]+$/, '') + '…');

function haversine(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const HQ = CITY.medellin;
const nearest = (city, n) => cities.filter((c) => c.slug !== city.slug).map((c) => [c, haversine(city, c)]).sort((a, b) => a[1] - b[1]).slice(0, n).map(([c]) => c);

const PATHS = {
  home: '/',
  empresas: '/automatizacion-empresas/',
  pymes: '/automatizacion-pymes/',
  ciudades: '/automatizacion/',
  catalogo: '/catalogo/',
  sectores: '/sectores/',
  empresa: '/empresa/',
  faq: '/preguntas-frecuentes/',
  marca: '/marca/',
  city: (c) => `/automatizacion/${c.slug}/`,
  pymeCity: (c) => `/automatizacion-pymes/${c.slug}/`,
  item: (i) => `/catalogo/${i.slug}/`,
  category: (k) => `/catalogo/categoria/${CATEGORY_SLUGS[k]}/`,
  sector: (s) => `/sectores/${s.slug}/`,
};
const CONTACT = '/#contacto';

// Trío de contacto (misma jerarquía que la SPA, ver src/contact.ts):
// WhatsApp (botón sólido) › Calendly 30 min (solo borde) › correo (enlace de texto).
function waLink(location, context, label = 'Hablemos por WhatsApp', cls = 'btn') {
  return `<a class="${cls}" href="${esc(whatsappUrlFor('es', context || 'una tarea de mi empresa: '))}" target="_blank" rel="noopener noreferrer" data-cta="whatsapp" data-cta-location="${location}">${WA_ICON}<span>${label}</span></a>`;
}
const WA_ICON = '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35M12.04 21.5h-.01a9.43 9.43 0 0 1-4.8-1.32l-.35-.2-3.57.93.96-3.48-.23-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44a9.4 9.4 0 0 1 6.68 2.77 9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.45 9.44M20.08 3.9A11.3 11.3 0 0 0 12.04.57C5.77.57.66 5.67.66 11.95c0 2 .52 3.96 1.52 5.68L.57 23.5l6.02-1.58a11.36 11.36 0 0 0 5.44 1.39h.01c6.27 0 11.38-5.1 11.38-11.38 0-3.04-1.18-5.9-3.34-8.04"/></svg>';
function contactCtas(location, waContext) {
  return `<div class="contact-ctas"><div class="actions">${waLink(location, waContext)}<a class="btn btn-ghost" href="${esc(calendarUrl(location))}" target="_blank" rel="noopener noreferrer" data-cta="calendar" data-cta-location="${location}">Agenda 30 minutos</a></div>
<a class="mail-link" href="${esc(mailtoUrl())}" data-cta="email" data-cta-location="${location}">o escríbenos al correo</a>
<p class="response-time">${esc(RESPONSE_TIME.es)}</p></div>`;
}

// Ciudades con página dedicada para pymes: capitales con mayor tejido empresarial + área metropolitana de la sede.
const PYME_CITY_SLUGS = ['medellin', 'bogota', 'cali', 'barranquilla', 'cartagena', 'bucaramanga', 'cucuta', 'pereira', 'manizales', 'armenia', 'ibague', 'santa-marta', 'villavicencio', 'pasto', 'neiva', 'monteria', 'valledupar', 'popayan', 'tunja', 'envigado', 'itagui', 'bello', 'sabaneta', 'rionegro', 'soacha', 'chia', 'palmira', 'floridablanca'];
for (const s of PYME_CITY_SLUGS) if (!CITY[s]) { console.error(`[seo] ciudad pyme inexistente: ${s}`); process.exit(1); }
const pymeCities = PYME_CITY_SLUGS.map((s) => CITY[s]);

// Ciudades destacadas para enlazado interno.
const TOP_CITIES = ['bogota', 'medellin', 'cali', 'barranquilla', 'cartagena', 'bucaramanga', 'pereira', 'manizales', 'cucuta', 'ibague', 'santa-marta', 'villavicencio'].map((s) => CITY[s]);

function rankCatalogForSectors(sectorSlugs, { prefer = () => 0 } = {}) {
  return catalog
    .map((it, idx) => [it, it.sectors.filter((s) => sectorSlugs.includes(s)).length * 10 + prefer(it) - idx / 1000])
    .sort((a, b) => b[1] - a[1])
    .map(([it]) => it);
}
const citiesWithSector = (slug) => cities.filter((c) => c.sectors.includes(slug));
const isQuick = (it) => /^1 a|^2 a 3|^2 a 4|^1 a 3/.test(it.timeline);

// ───────────────────────── JSON-LD ─────────────────────────
const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

const orgSchema = {
  '@type': ['Organization', 'ProfessionalService'],
  '@id': ORG_ID,
  name: company.brand,
  legalName: company.legalName,
  alternateName: ['Dreamboat SAS', 'DreamboatSoft Colombia', 'Dreamboat Soft'],
  url: SITE_URL + '/',
  logo: { '@type': 'ImageObject', url: company.logo, width: 512, height: 512, caption: 'Isotipo Dreamboat' },
  image: [company.shareImage, company.logoFull],
  description: 'Empresa colombiana de desarrollo de software a la medida y automatización de procesos con inteligencia artificial para empresas y pymes en todas las ciudades de Colombia.',
  taxID: company.nit,
  vatID: company.nit,
  isicV4: company.ciiu,
  foundingDate: company.foundingDate,
  foundingLocation: { '@type': 'Place', name: 'Medellín, Antioquia, Colombia' },
  identifier: [
    { '@type': 'PropertyValue', propertyID: 'NIT', value: company.nit },
    { '@type': 'PropertyValue', propertyID: 'Matrícula mercantil — ' + company.registry, value: company.registryNumber },
    { '@type': 'PropertyValue', propertyID: 'CIIU', value: company.ciiu },
  ],
  founder: { '@type': 'Person', name: company.legalRepresentative, alternateName: company.founderAlias, url: company.founderUrl, jobTitle: 'Fundador y representante legal' },
  address: { '@type': 'PostalAddress', addressLocality: company.city, addressRegion: company.region, addressCountry: company.country },
  geo: { '@type': 'GeoCoordinates', latitude: company.geo.lat, longitude: company.geo.lng },
  areaServed: [{ '@type': 'Country', name: 'Colombia' }, ...cities.map((c) => ({ '@type': 'City', name: c.name }))],
  knowsAbout: ['Automatización de procesos', 'Desarrollo de software a la medida', 'Inteligencia artificial', 'Agentes de IA', 'Chatbots de WhatsApp', 'Facturación electrónica DIAN', 'RPA', 'Integración de sistemas', 'SEO y GEO'],
  slogan: company.slogan,
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', areaServed: 'CO', availableLanguage: ['es', 'en'], telephone: '+' + WHATSAPP_NUMBER, email: CONTACT_EMAIL, url: abs(CONTACT) },
  sameAs: [company.founderUrl],
  hasOfferCatalog: { '@id': `${SITE_URL}/catalogo/#catalog` },
};

const websiteSchema = {
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  url: SITE_URL + '/',
  name: company.brand,
  inLanguage: 'es-CO',
  publisher: { '@id': ORG_ID },
};

function breadcrumbSchema(crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })),
  };
}
function faqSchema(faqs) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}
function placeSchema(city) {
  return {
    '@type': 'City',
    name: city.name,
    containedInPlace: { '@type': 'AdministrativeArea', name: city.dept, containedInPlace: { '@type': 'Country', name: 'Colombia' } },
    geo: { '@type': 'GeoCoordinates', latitude: city.lat, longitude: city.lng },
  };
}

// ───────────────────────── Layout ─────────────────────────
const NAV = [
  ['Empresas', PATHS.empresas],
  ['Pymes', PATHS.pymes],
  ['Catálogo', PATHS.catalogo],
  ['Ciudades', PATHS.ciudades],
  ['Sectores', PATHS.sectores],
  ['Nosotros', PATHS.empresa],
  ['Calculadora ROI', '/#calculadora'],
];

function header(current) {
  return `<a class="skip" href="#contenido">Saltar al contenido</a>
<header class="site-header"><div class="wrap">
<a class="brand" href="/" aria-label="DreamboatSoft, inicio"><picture><source srcset="/svg/dreamboat-logo-horizontal-fondo-oscuro.svg" media="(prefers-color-scheme: dark)"><img src="/svg/dreamboat-logo-horizontal-color.svg" alt="DreamboatSoft" width="1725" height="464" fetchpriority="high"></picture></a>
<nav class="nav" aria-label="Principal">${NAV.map(([n, p]) => `<a href="${p}"${current && current.startsWith(p) ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
${waLink('header', '', 'WhatsApp')}
</div></header>`;
}

function footer() {
  const cats = Object.keys(categories).map((k) => `<li><a href="${PATHS.category(k)}">${esc(categories[k].name)}</a></li>`).join('');
  const topCities = TOP_CITIES.map((c) => `<li><a href="${PATHS.city(c)}">Automatización en ${esc(c.name)}</a></li>`).join('');
  const topItems = ['chatbot-whatsapp-empresas', 'facturacion-electronica-dian', 'agente-ia-atencion-cliente', 'sistema-control-inventario', 'automatizacion-excel-reportes', 'software-a-la-medida', 'cobranza-automatica-cartera', 'agente-voz-ia-llamadas']
    .map((s) => `<li><a href="${PATHS.item(CAT[s])}">${esc(CAT[s].name)}</a></li>`).join('');
  return `<footer class="site-footer"><div class="wrap">
<div class="fgrid">
<div><a href="/" class="flogo" aria-label="DreamboatSoft, inicio"><picture><source srcset="/svg/dreamboat-logo-eslogan-fondo-oscuro.svg" media="(prefers-color-scheme: dark)"><img src="/svg/dreamboat-logo-eslogan-color.svg" alt="Dreamboat — Llevamos tus ideas a buen puerto" width="1844" height="464" loading="lazy"></picture></a><h2>DreamboatSoft</h2><ul>
<li><a href="${PATHS.empresas}">Automatización para empresas</a></li>
<li><a href="${PATHS.pymes}">Automatización para pymes</a></li>
<li><a href="${PATHS.catalogo}">Catálogo de automatizaciones</a></li>
<li><a href="${PATHS.ciudades}">Ciudades de Colombia</a></li>
<li><a href="${PATHS.sectores}">Sectores</a></li>
<li><a href="${PATHS.faq}">Preguntas frecuentes</a></li>
<li><a href="${PATHS.empresa}">Sobre DREAMBOAT S.A.S.</a></li>
<li><a href="${PATHS.marca}">Kit de marca</a></li>
<li><a href="${CONTACT}">Contacto</a></li>
</ul></div>
<div><h2>Soluciones más buscadas</h2><ul>${topItems}</ul></div>
<div><h2>Categorías</h2><ul>${cats}</ul></div>
<div><h2>Ciudades principales</h2><ul>${topCities}</ul></div>
</div>
<div class="legal">
<p><strong>${esc(company.legalName)}</strong> · NIT ${esc(company.nitFormatted)} · ${esc(company.legalForm)} · Matrícula mercantil N.º ${esc(company.registryNumber)} de la ${esc(company.registry)} · Actividad CIIU ${company.ciiu}: ${esc(company.ciiuDescription)}. Domicilio: ${company.city}, ${company.region}, Colombia.</p>
<p>© ${new Date().getFullYear()} DreamboatSoft. Desarrollo de software y automatización para empresas en Colombia.</p>
</div>
</div></footer>`;
}

function tracking() {
  return `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${company.gtm}');</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=${company.ga4}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${company.ga4}');</script>
<script>(${installCtaTracking.toString()})();</script>`;
}

function page({ path, title, description, h1, eyebrow, lead, crumbs, body, schema = [], faqs = [], ogType = 'website', actions = true, waContext = '' }) {
  const url = abs(path);
  // Títulos largos se truncan en los resultados: sacrificamos el sufijo de marca antes que la palabra clave.
  if (title.length > 70) title = title.replace(/ \| DreamboatSoft$/, '');
  const graph = [orgSchema, websiteSchema, {
    '@type': 'WebPage',
    '@id': url + '#webpage',
    url,
    name: title,
    description,
    inLanguage: 'es-CO',
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': ORG_ID },
    publisher: { '@id': ORG_ID },
    dateModified: TODAY,
    breadcrumb: crumbs ? { '@id': url + '#breadcrumb' } : undefined,
  }];
  if (crumbs) graph.push({ ...breadcrumbSchema(crumbs), '@id': url + '#breadcrumb' });
  if (faqs.length) graph.push(faqSchema(faqs));
  graph.push(...schema);
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');

  const crumbHtml = crumbs
    ? `<nav class="crumbs" aria-label="Migas de pan"><ol>${crumbs.map(([n, p], i) => (i === crumbs.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${p}">${esc(n)}</a></li>`)).join('')}</ol></nav>`
    : '';
  const faqHtml = faqs.length
    ? `<section class="faq" id="preguntas"><div class="wrap"><h2>Preguntas frecuentes</h2>${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>`
    : '';

  return `<!doctype html>
<html lang="es-CO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="es-CO" href="${url}">
<link rel="alternate" hreflang="x-default" href="${url}">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
<meta name="author" content="${esc(company.legalName)}">
<meta name="theme-color" content="${company.brandColor}">
<meta name="geo.region" content="CO">
<meta name="geo.placename" content="Colombia">
<meta property="og:type" content="${ogType}">
<meta property="og:locale" content="es_CO">
<meta property="og:site_name" content="DreamboatSoft">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${company.shareImage}">
<meta property="og:image:secure_url" content="${company.shareImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Dreamboat — ${esc(company.slogan)} Tecnología, innovación y software.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${company.shareImage}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/svg+xml" href="/favicon/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon/favicon-16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/favicon/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="application-name" content="DreamboatSoft">
<meta name="apple-mobile-web-app-title" content="Dreamboat">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="preload" href="/seo-assets/dela-gothic-one.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/seo-assets/site.css?v=${TODAY}">
<script type="application/ld+json">${ld}</script>
${tracking()}
</head>
<body>
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${company.gtm}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
${header(path)}
<main id="contenido">
<div class="hero"><div class="wrap">
${crumbHtml}
${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ''}
<h1>${esc(h1)}</h1>
${lead ? `<p class="lead">${lead}</p>` : ''}
${actions ? contactCtas('hero', waContext) : ''}
<p class="updated">Actualizado el <time datetime="${TODAY}">${TODAY_HUMAN}</time> · ${esc(company.legalName)}, NIT ${esc(company.nitFormatted)}</p>
</div></div>
${body}
${faqHtml}
<section><div class="wrap"><div class="cta">
<h2>¿Qué tarea manual le está costando más a tu empresa?</h2>
<p>Escríbenos por WhatsApp si tienes una duda ya, o agenda 30 minutos para revisar tu operación. Identificamos las automatizaciones con mayor retorno y te entregamos una propuesta por fases, sin compromiso.</p>
${contactCtas('footer_cta', waContext)}
</div></div></section>
</main>
${footer()}
</body>
</html>`;
}

// ───────────────────────── Bloques reutilizables ─────────────────────────
const itemCard = (it) => `<article class="card"><span class="meta">${esc(categories[it.category].name)}</span><h3><a href="${PATHS.item(it)}">${esc(it.name)}</a></h3><p>${esc(it.short)}</p></article>`;
const sectorCard = (s, extra = '') => `<article class="card"><h3><a href="${PATHS.sector(s)}">${esc(s.name)}</a></h3><p>${esc(extra || s.pains.slice(0, 2).join('. ') + '.')}</p></article>`;
const cityLink = (c, prefix = 'Automatización en ') => `<a href="${PATHS.city(c)}">${esc(prefix + c.name)}</a>`;
const section = (title, inner, id = '') => `<section${id ? ` id="${id}"` : ''}><div class="wrap"><h2>${title}</h2>${inner}</div></section>`;

const PROCESS = [
  ['Diagnóstico gratuito', 'Una llamada de 15 a 30 minutos para entender tu operación, tus sistemas y las tareas que más tiempo consumen.'],
  ['Propuesta por fases', 'Priorizamos las automatizaciones por retorno y te entregamos alcance, tiempos y valor de cada fase.'],
  ['Desarrollo con entregas cortas', 'Construimos y probamos con datos reales; ves avances funcionales cada una o dos semanas.'],
  ['Puesta en marcha y soporte', 'Capacitamos a tu equipo, monitoreamos el funcionamiento y ajustamos con el uso real.'],
];
const processHtml = `<ol class="steps">${PROCESS.map(([t, d]) => `<li><strong>${t}.</strong> ${d}</li>`).join('')}</ol>`;

const COMMON_INTEGRATIONS = ['WhatsApp Business API', 'Siigo', 'Alegra', 'World Office', 'Google Workspace', 'Microsoft 365', 'Excel', 'Shopify', 'WooCommerce', 'Mercado Libre', 'Wompi', 'PayU', 'Mercado Pago', 'PSE', 'Nequi', 'Bancolombia', 'Servientrega', 'Coordinadora', 'HubSpot', 'Power BI'];
const integrationsHtml = (list) => `<ul class="chips">${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

function presenceText(city) {
  if (city.hq) return `Nuestra sede está en ${city.name}. Podemos reunirnos de forma presencial para el diagnóstico, el levantamiento de procesos y las capacitaciones.`;
  const d = Math.round(haversine(HQ, city));
  if (d < 60) return `Estamos a pocos kilómetros, en Medellín (${city.area || city.dept}). Podemos reunirnos de forma presencial en ${city.name} para el diagnóstico, el levantamiento de procesos y las capacitaciones.`;
  return `Trabajamos con empresas de ${city.name} de forma remota desde Medellín (a unos ${d.toLocaleString('es-CO')} km), con reuniones por videollamada, acceso seguro a tus sistemas y soporte en horario colombiano. Para proyectos que lo requieren, coordinamos visitas presenciales.`;
}

// ───────────────────────── Generación de páginas ─────────────────────────
const pages = []; // { path, html, group, priority, changefreq }
const add = (group, priority, changefreq, path, html) => pages.push({ group, priority, changefreq, path, html });

// ---------- Ciudad ----------
for (const city of cities) {
  const path = PATHS.city(city);
  const secs = city.sectors.map((s) => SEC[s]);
  const recs = rankCatalogForSectors(city.sectors).slice(0, 9);
  const near = nearest(city, 6);
  const sameDept = cities.filter((c) => c.dept === city.dept && c.slug !== city.slug);
  const where = city.dept === city.name ? city.name : `${city.name}, ${city.dept}`;
  const title = `Automatización y software en ${city.name} | DreamboatSoft`;
  const description = trimDesc(`Automatización con IA, chatbots de WhatsApp, facturación electrónica e integración de sistemas para empresas y pymes de ${where}. Diagnóstico gratuito.`);
  const faqs = [
    [`¿Qué procesos puede automatizar una empresa en ${city.name}?`, `Los más comunes en ${city.name} son la atención por WhatsApp, la facturación electrónica, la cobranza de cartera, el control de inventario y los reportes en Excel. En sectores como ${secs.slice(0, 3).map((s) => lc(s.name)).join(', ')} también se automatizan procesos específicos de cada operación.`],
    [`¿DreamboatSoft tiene oficina en ${city.name}?`, presenceText(city)],
    [`¿Cuánto cuesta automatizar procesos en ${city.name}?`, 'Depende del proceso y de los sistemas involucrados. Una automatización puntual puede implementarse en una a tres semanas, mientras que un software a la medida toma varios meses. Tras el diagnóstico gratuito entregamos una propuesta por fases con valor cerrado.'],
    [`¿Trabajan con pymes de ${city.name} o solo con grandes empresas?`, `Con ambas. Para pymes de ${city.name} empezamos con automatizaciones de retorno rápido; para medianas y grandes empresas diseñamos integraciones y software a la medida.`],
    ['¿Cumplen con la normativa colombiana?', 'Sí. Diseñamos las soluciones considerando la facturación y nómina electrónica de la DIAN, la Ley 1581 de 2012 de protección de datos personales y la Ley 2300 de 2023 sobre contactos de cobranza, según aplique.'],
  ];
  const body = [
    section('En resumen', `<p class="summary"><strong>DreamboatSoft</strong> (${esc(company.legalName)}, NIT ${esc(company.nitFormatted)}) es una empresa colombiana de desarrollo de software y automatización con inteligencia artificial que atiende a empresas y pymes de <strong>${esc(where)}</strong>. Automatizamos atención por WhatsApp, facturación electrónica DIAN, cobranza, inventario, nómina y reportes, e integramos los sistemas que ya usas.</p>`),
    section(`La economía de ${esc(city.name)} y dónde la automatización genera más impacto`,
      `<p>${esc(city.economy)} ${city.area ? `Zona: ${esc(city.area)}. ` : ''}Estos son los sectores de ${esc(city.name)} donde vemos mayor retorno al automatizar:</p><div class="grid">${secs.map((s) => sectorCard(s)).join('')}</div>`),
    section(`Automatizaciones más solicitadas por empresas en ${esc(city.name)}`,
      `<p>Seleccionadas según el perfil económico de ${esc(city.name)}. Cada una se adapta a tu operación y se integra con tus sistemas actuales.</p><div class="grid">${recs.map(itemCard).join('')}</div><p style="margin-top:16px"><a href="${PATHS.catalogo}">Ver las ${catalog.length} automatizaciones del catálogo →</a></p>`),
    `<section><div class="wrap two">
<div><h2>Para pymes de ${esc(city.name)}</h2><p>Si tienes una pyme en ${esc(city.name)}, lo usual es empezar por lo que más tiempo quita: responder WhatsApp, facturar, cobrar y armar reportes. Son automatizaciones de una a tres semanas que se pagan rápido.</p>
<ul class="checks">${recs.filter(isQuick).slice(0, 4).map((it) => `<li><a href="${PATHS.item(it)}">${esc(it.name)}</a></li>`).join('')}</ul>
${PYME_CITY_SLUGS.includes(city.slug) ? `<p style="margin-top:14px"><a href="${PATHS.pymeCity(city)}">Guía de automatización para pymes en ${esc(city.name)} →</a></p>` : `<p style="margin-top:14px"><a href="${PATHS.pymes}">Automatización para pymes en Colombia →</a></p>`}</div>
<div><h2>Para medianas y grandes empresas</h2><p>Para organizaciones con varias sedes o áreas en ${esc(city.name)}, integramos ERP, CRM y software contable, desarrollamos plataformas a la medida y desplegamos agentes de IA con controles de seguridad y trazabilidad.</p>
<ul class="checks"><li><a href="${PATHS.item(CAT['integracion-apis-sistemas'])}">Integración de sistemas y APIs</a></li><li><a href="${PATHS.item(CAT['agentes-ia-procesos-internos'])}">Agentes de IA para procesos internos</a></li><li><a href="${PATHS.item(CAT['tablero-indicadores-gerencia'])}">Tableros gerenciales</a></li><li><a href="${PATHS.item(CAT['software-a-la-medida'])}">Software a la medida</a></li></ul>
<p style="margin-top:14px"><a href="${PATHS.empresas}">Automatización para empresas →</a></p></div>
</div></section>`,
    section(`Cómo trabajamos con empresas de ${esc(city.name)}`, `<p>${esc(presenceText(city))}</p>${processHtml}`),
    section('Integraciones habituales en Colombia', `<p>Conectamos las herramientas que ya usan las empresas de ${esc(city.name)}:</p>${integrationsHtml(COMMON_INTEGRATIONS)}`),
    section(`Otras ciudades cerca de ${esc(city.name)}`,
      `<div class="cols">${near.map((c) => cityLink(c)).join('')}${sameDept.filter((c) => !near.includes(c)).map((c) => cityLink(c)).join('')}</div><p style="margin-top:12px"><a href="${PATHS.ciudades}">Ver todas las ciudades de Colombia →</a></p>`),
  ].join('\n');
  const html = page({
    path, title, description,
    h1: `Automatización de procesos y desarrollo de software en ${city.name}`,
    waContext: `procesos de mi empresa en ${city.name}: `,
    eyebrow: `${city.name} · ${city.dept} · ${regions[city.region]}`,
    lead: `Ayudamos a empresas y pymes de ${esc(where)} a eliminar tareas manuales con automatización, inteligencia artificial y software a la medida: más ventas, menos errores y más tiempo para crecer.`,
    crumbs: [['Inicio', '/'], ['Ciudades', PATHS.ciudades], [city.name, path]],
    body, faqs,
    schema: [{
      '@type': 'Service',
      '@id': abs(path) + '#service',
      name: `Automatización de procesos y desarrollo de software en ${city.name}`,
      serviceType: 'Automatización de procesos empresariales',
      provider: { '@id': ORG_ID },
      areaServed: placeSchema(city),
      audience: { '@type': 'BusinessAudience', name: `Empresas y pymes de ${city.name}` },
      hasOfferCatalog: { '@type': 'OfferCatalog', name: `Automatizaciones para empresas de ${city.name}`, itemListElement: recs.map((it) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: it.name, url: abs(PATHS.item(it)) } })) },
    }],
  });
  add('ciudades', city.capital ? 0.8 : 0.7, 'monthly', path, html);
}

// ---------- Pymes por ciudad ----------
for (const city of pymeCities) {
  const path = PATHS.pymeCity(city);
  const secs = city.sectors.map((s) => SEC[s]);
  const quick = rankCatalogForSectors(city.sectors, { prefer: (it) => (isQuick(it) ? 15 : 0) }).slice(0, 8);
  const title = `Automatización para pymes en ${city.name} | DreamboatSoft`;
  const description = trimDesc(`Guía y servicios de automatización para pymes de ${city.name}: WhatsApp, facturación electrónica, cobranza, inventario y Excel. Proyectos cortos y diagnóstico gratuito.`);
  const faqs = [
    [`¿Por dónde debe empezar una pyme de ${city.name} a automatizar?`, 'Por la tarea repetitiva que más horas consume y que más afecta las ventas o la caja. Casi siempre es responder WhatsApp, facturar, cobrar cartera o armar reportes en Excel.'],
    ['¿Una pyme pequeña puede pagar una automatización?', 'Sí. Empezamos por proyectos acotados, de una a tres semanas, que se pagan con las horas y ventas que recuperan. No es necesario un gran software desde el primer día.'],
    ['¿Necesito cambiar los programas que ya uso?', 'No. Automatizamos alrededor de tus herramientas actuales: WhatsApp, Excel, Siigo, Alegra, tu tienda en línea o tu banco.'],
    [`¿Atienden pymes de ${city.name} de forma remota?`, presenceText(city)],
  ];
  const body = [
    section('En resumen', `<p class="summary">Para una pyme de <strong>${esc(city.name)}</strong>, automatizar no significa comprar un software costoso: significa eliminar las tareas que se repiten todos los días. DreamboatSoft implementa automatizaciones de retorno rápido para pymes de ${esc(city.name)} y de todo ${esc(city.dept)}.</p>`),
    section('Señales de que tu pyme necesita automatizar', `<ul class="checks"><li>Respondes WhatsApp hasta tarde y aun así se pierden clientes</li><li>Facturas copiando datos de un sistema a otro</li><li>Tienes cartera vencida que nadie alcanza a cobrar</li><li>El inventario nunca cuadra</li><li>Cada semana armas el mismo reporte en Excel</li><li>El negocio depende de que tú estés presente</li></ul>`),
    section(`Automatizaciones de retorno rápido para pymes de ${esc(city.name)}`, `<div class="grid">${quick.map(itemCard).join('')}</div>`),
    section(`Sectores de pymes que más atendemos en ${esc(city.name)}`, `<div class="grid">${secs.map((s) => sectorCard(s, s.intro)).join('')}</div>`),
    section('Así trabajamos con pymes', processHtml),
    section('Más recursos', `<div class="cols"><a href="${PATHS.city(city)}">Automatización para empresas en ${esc(city.name)}</a><a href="${PATHS.pymes}">Automatización para pymes en Colombia</a><a href="${PATHS.catalogo}">Catálogo completo de automatizaciones</a>${nearest(city, 5).filter((c) => PYME_CITY_SLUGS.includes(c.slug)).map((c) => `<a href="${PATHS.pymeCity(c)}">Pymes en ${esc(c.name)}</a>`).join('')}</div>`),
  ].join('\n');
  add('ciudades', 0.7, 'monthly', path, page({
    path, title, description,
    h1: `Automatización para pymes en ${city.name}`,
    eyebrow: `Pymes · ${city.name}, ${city.dept}`,
    lead: `Menos tareas manuales, más ventas y control del negocio. Automatizaciones prácticas para pequeñas y medianas empresas de ${esc(city.name)}, implementadas en semanas.`,
    crumbs: [['Inicio', '/'], ['Pymes', PATHS.pymes], [city.name, path]],
    body, faqs,
    schema: [{
      '@type': 'Service', '@id': abs(path) + '#service',
      name: `Automatización para pymes en ${city.name}`, serviceType: 'Automatización de procesos para pymes',
      provider: { '@id': ORG_ID }, areaServed: placeSchema(city),
      audience: { '@type': 'BusinessAudience', name: `Pymes de ${city.name}` },
    }],
  }));
}

// ---------- Ítems del catálogo ----------
for (const it of catalog) {
  const path = PATHS.item(it);
  const secs = it.sectors.map((s) => SEC[s]);
  const rel = it.related.map((s) => CAT[s]);
  const cityPicks = rankCities(it).slice(0, 12);
  const title = `${it.name} en Colombia | DreamboatSoft`;
  const description = trimDesc(`${it.short} Implementación en ${it.timeline.toLowerCase()} para empresas y pymes en Colombia.`);
  const faqs = [
    ...it.faqs,
    [`¿Cuánto tiempo toma implementar ${lc(it.name)}?`, `Normalmente ${it.timeline.toLowerCase()}, dependiendo de la cantidad de integraciones y del estado de tus datos. En el diagnóstico gratuito te damos un tiempo cerrado.`],
    ['¿En qué ciudades de Colombia lo implementan?', `En todo el país. Nuestra sede está en Medellín y trabajamos de forma remota con empresas de Bogotá, Cali, Barranquilla, Cartagena, Bucaramanga y el resto de ciudades de Colombia.`],
  ];
  const body = [
    section('En resumen', `<p class="summary"><strong>${esc(it.name)}:</strong> ${esc(it.short)} DreamboatSoft lo implementa para empresas y pymes en Colombia en ${esc(it.timeline.toLowerCase())}, integrado con ${esc(it.integrations.slice(0, 3).join(', '))} y otras herramientas.</p>`),
    section('El problema que resuelve', `<p>${esc(it.problem)}</p>`),
    section('Cómo funciona', `<ol class="steps">${it.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>`),
    `<section><div class="wrap two"><div><h2>Beneficios</h2><ul class="checks">${it.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div><div><h2>Integraciones</h2>${integrationsHtml(it.integrations)}<p style="margin-top:14px"><strong>Tiempo de implementación:</strong> ${esc(it.timeline)}.</p></div></div></section>`,
    section('Sectores donde más se usa', `<div class="grid">${secs.map((s) => sectorCard(s)).join('')}</div>`),
    section('Automatizaciones relacionadas', `<div class="grid">${rel.map(itemCard).join('')}</div>`),
    section(`${esc(it.name)} en ciudades de Colombia`, `<p>Implementamos esta solución para empresas de todo el país. Ciudades donde más se solicita según su perfil económico:</p><div class="cols">${cityPicks.map((c) => cityLink(c, `${it.name} en `)).join('')}</div>`),
  ].join('\n');
  add('catalogo', 0.8, 'monthly', path, page({
    path, title, description,
    h1: `${it.name} para empresas en Colombia`,
    waContext: `mi empresa. Me interesa: ${it.name}.`,
    eyebrow: categories[it.category].name,
    lead: esc(it.short),
    crumbs: [['Inicio', '/'], ['Catálogo', PATHS.catalogo], [categories[it.category].name, PATHS.category(it.category)], [it.name, path]],
    body, faqs,
    schema: [{
      '@type': 'Service', '@id': abs(path) + '#service',
      name: it.name, alternateName: it.keyword, description: it.short,
      serviceType: categories[it.category].name, category: categories[it.category].name,
      provider: { '@id': ORG_ID },
      areaServed: { '@type': 'Country', name: 'Colombia' },
      audience: { '@type': 'BusinessAudience', name: 'Empresas y pymes en Colombia' },
      isRelatedTo: rel.map((r) => ({ '@type': 'Service', name: r.name, url: abs(PATHS.item(r)) })),
      offers: { '@type': 'Offer', url: abs(CONTACT), availability: 'https://schema.org/InStock', areaServed: 'CO', description: 'Diagnóstico gratuito y propuesta por fases' },
    }, {
      '@type': 'HowTo', name: `Cómo se implementa: ${it.name}`,
      totalTime: undefined,
      step: it.how.map((h, i) => ({ '@type': 'HowToStep', position: i + 1, text: h })),
    }],
  }));
}
function rankCities(it) {
  return cities.map((c, idx) => [c, c.sectors.filter((s) => it.sectors.includes(s)).length * 10 + (c.capital ? 3 : 0) - idx / 100]).sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

// ---------- Categorías ----------
for (const key of Object.keys(categories)) {
  const path = PATHS.category(key);
  const items = catalog.filter((it) => it.category === key);
  const name = categories[key].name;
  add('catalogo', 0.7, 'monthly', path, page({
    path,
    title: `Automatización de ${lc(name)} para empresas | DreamboatSoft`,
    description: trimDesc(`${items.length} soluciones de automatización de ${lc(name)} para empresas y pymes en Colombia: ${items.slice(0, 3).map((i) => lc(i.name)).join(', ')} y más.`),
    h1: `Automatización de ${lc(name)}`,
    eyebrow: 'Catálogo de automatizaciones',
    lead: `Soluciones de ${esc(lc(name))} para empresas y pymes en Colombia, integradas con las herramientas que ya usas.`,
    crumbs: [['Inicio', '/'], ['Catálogo', PATHS.catalogo], [name, path]],
    body: [
      section(`${items.length} soluciones de ${esc(lc(name))}`, `<div class="grid">${items.map(itemCard).join('')}</div>`),
      section('Otras categorías', `<ul class="chips">${Object.keys(categories).filter((k) => k !== key).map((k) => `<li><a href="${PATHS.category(k)}">${esc(categories[k].name)}</a></li>`).join('')}</ul>`),
    ].join('\n'),
    schema: [{ '@type': 'ItemList', name, numberOfItems: items.length, itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(PATHS.item(it)), name: it.name })) }],
  }));
}

// ---------- Sectores ----------
for (const s of sectors) {
  const path = PATHS.sector(s);
  const recs = catalog.filter((it) => it.sectors.includes(s.slug));
  const extra = rankCatalogForSectors([s.slug]).filter((it) => !recs.includes(it)).slice(0, Math.max(0, 6 - recs.length));
  const cs = citiesWithSector(s.slug);
  const faqs = [
    ...s.faqs,
    [`¿Qué automatizaciones recomiendan para ${s.audience}?`, `Las más usadas por ${s.audience} son ${recs.slice(0, 4).map((r) => lc(r.name)).join(', ')}. El orden depende de dónde está hoy el mayor cuello de botella.`],
    ['¿Trabajan en toda Colombia?', 'Sí. Nuestra sede está en Medellín y atendemos empresas en todas las ciudades del país, con trabajo remoto y visitas según el proyecto.'],
  ];
  add('sectores', 0.7, 'monthly', path, page({
    path,
    title: `Automatización para ${s.audience} en Colombia | DreamboatSoft`,
    description: trimDesc(`Automatización y software para ${s.audience} en Colombia. ${s.intro}`),
    h1: `Automatización y software para ${s.audience}`,
    eyebrow: `Sector · ${s.name}`,
    lead: esc(s.intro),
    crumbs: [['Inicio', '/'], ['Sectores', PATHS.sectores], [s.name, path]],
    faqs,
    body: [
      section('En resumen', `<p class="summary">DreamboatSoft automatiza los procesos de ${esc(s.audience)} en Colombia: ${esc(recs.slice(0, 3).map((r) => lc(r.name)).join(', '))}, entre otros. Implementaciones por fases, integradas con los sistemas que ya usas.</p>`),
      section(`Problemas frecuentes en ${esc(lc(s.name))}`, `<ul class="checks">${s.pains.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`),
      section(`Automatizaciones recomendadas para ${esc(s.audience)}`, `<div class="grid">${[...recs, ...extra].map(itemCard).join('')}</div>`),
      section('Cómo trabajamos', processHtml),
      cs.length ? section(`Ciudades donde ${esc(lc(s.name))} es un sector clave`, `<div class="cols">${cs.map((c) => cityLink(c)).join('')}</div>`) : '',
      section('Otros sectores', `<ul class="chips">${sectors.filter((x) => x !== s).map((x) => `<li><a href="${PATHS.sector(x)}">${esc(x.name)}</a></li>`).join('')}</ul>`),
    ].join('\n'),
    schema: [{
      '@type': 'Service', '@id': abs(path) + '#service',
      name: `Automatización para ${s.audience}`, serviceType: 'Automatización de procesos',
      provider: { '@id': ORG_ID }, areaServed: { '@type': 'Country', name: 'Colombia' },
      audience: { '@type': 'BusinessAudience', name: s.name },
    }],
  }));
}

// ---------- Hub: catálogo ----------
{
  const path = PATHS.catalogo;
  const groups = Object.keys(categories).map((k) => {
    const items = catalog.filter((it) => it.category === k);
    return `<section id="${CATEGORY_SLUGS[k]}"><div class="wrap"><h2><a href="${PATHS.category(k)}" style="color:inherit">${esc(categories[k].name)}</a></h2><div class="grid">${items.map(itemCard).join('')}</div></div></section>`;
  }).join('\n');
  add('paginas', 0.9, 'weekly', path, page({
    path,
    title: `Catálogo de ${catalog.length} automatizaciones para empresas en Colombia | DreamboatSoft`,
    description: trimDesc(`Catálogo de ${catalog.length} automatizaciones y desarrollos para empresas y pymes en Colombia: WhatsApp, IA, facturación electrónica DIAN, inventario, nómina, Excel e integraciones.`),
    h1: 'Catálogo de automatizaciones para empresas',
    eyebrow: `${catalog.length} soluciones · ${Object.keys(categories).length} categorías`,
    lead: 'Explora las automatizaciones que implementamos para empresas y pymes en Colombia. Cada una se adapta a tu operación y se conecta con las herramientas que ya usas.',
    crumbs: [['Inicio', '/'], ['Catálogo', path]],
    body: section('Categorías', `<ul class="chips">${Object.keys(categories).map((k) => `<li><a href="#${CATEGORY_SLUGS[k]}">${esc(categories[k].name)}</a></li>`).join('')}</ul>`) + groups,
    schema: [{
      '@type': 'OfferCatalog', '@id': `${SITE_URL}/catalogo/#catalog`, name: 'Catálogo de automatizaciones DreamboatSoft', url: abs(path),
      itemListElement: Object.keys(categories).map((k) => ({
        '@type': 'OfferCatalog', name: categories[k].name, url: abs(PATHS.category(k)),
        itemListElement: catalog.filter((it) => it.category === k).map((it) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: it.name, url: abs(PATHS.item(it)), description: it.short } })),
      })),
    }],
  }));
}

// ---------- Hub: ciudades ----------
{
  const path = PATHS.ciudades;
  const byRegion = Object.keys(regions).map((r) => {
    const list = cities.filter((c) => c.region === r).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (!list.length) return '';
    return `<section><div class="wrap"><h2>${regions[r]}</h2><div class="grid grid-sm">${list.map((c) => `<article class="card"><span class="meta">${esc(c.dept)}</span><h3><a href="${PATHS.city(c)}">${esc(c.name)}</a></h3>${PYME_CITY_SLUGS.includes(c.slug) ? `<p><a href="${PATHS.pymeCity(c)}">Pymes en ${esc(c.name)}</a></p>` : ''}</article>`).join('')}</div></div></section>`;
  }).join('\n');
  add('paginas', 0.9, 'weekly', path, page({
    path,
    title: `Automatización y desarrollo de software en ${cities.length} ciudades de Colombia | DreamboatSoft`,
    description: trimDesc(`Automatización de procesos, IA y software a la medida para empresas en ${cities.length} ciudades de Colombia: Bogotá, Medellín, Cali, Barranquilla, Cartagena, Bucaramanga y todas las capitales.`),
    h1: 'Automatización para empresas en todas las ciudades de Colombia',
    eyebrow: `${cities.length} ciudades · 32 departamentos`,
    lead: 'Desde Medellín atendemos empresas y pymes en todo el país. Encuentra tu ciudad para ver los sectores, automatizaciones y casos de uso más relevantes en tu región.',
    crumbs: [['Inicio', '/'], ['Ciudades', path]],
    body: section('Cobertura nacional', `<p class="summary">DreamboatSoft (${esc(company.legalName)}) trabaja con empresas de las 32 capitales departamentales, Bogotá D.C. y las principales áreas metropolitanas de Colombia. La implementación es remota en su mayor parte, con visitas presenciales cuando el proyecto lo requiere.</p>`) + byRegion,
    schema: [{ '@type': 'ItemList', name: 'Ciudades atendidas', numberOfItems: cities.length, itemListElement: cities.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(PATHS.city(c)), name: `Automatización en ${c.name}` })) }],
  }));
}

// ---------- Hub: sectores ----------
{
  const path = PATHS.sectores;
  add('paginas', 0.8, 'weekly', path, page({
    path,
    title: `Automatización por sector: ${sectors.length} industrias en Colombia | DreamboatSoft`,
    description: trimDesc(`Automatización y software para ${sectors.length} sectores de la economía colombiana: salud, restaurantes, retail, logística, educación, construcción, agro, finanzas y más.`),
    h1: 'Automatización por sector económico',
    eyebrow: `${sectors.length} sectores`,
    lead: 'Cada industria tiene cuellos de botella distintos. Encuentra las automatizaciones que más impacto generan en tu sector.',
    crumbs: [['Inicio', '/'], ['Sectores', path]],
    body: section('Sectores que atendemos', `<div class="grid">${sectors.map((s) => sectorCard(s, s.intro)).join('')}</div>`),
    schema: [{ '@type': 'ItemList', name: 'Sectores', numberOfItems: sectors.length, itemListElement: sectors.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(PATHS.sector(s)), name: s.name })) }],
  }));
}

// ---------- Hub: empresas ----------
{
  const path = PATHS.empresas;
  const enterprise = ['integracion-apis-sistemas', 'agentes-ia-procesos-internos', 'rpa-automatizacion-robotica', 'tablero-indicadores-gerencia', 'software-a-la-medida', 'portal-clientes-autogestion', 'portal-proveedores', 'base-conocimiento-ia-interna', 'causacion-automatica-facturas-proveedores', 'flujos-aprobacion-digitales', 'agente-voz-ia-llamadas', 'gestion-pqrs-automatica'].map((s) => CAT[s]);
  const faqs = [
    ['¿Qué es la automatización de procesos empresariales?', 'Es el uso de software, integraciones e inteligencia artificial para que tareas repetitivas —digitar, copiar datos entre sistemas, responder consultas, generar documentos, conciliar— se ejecuten solas, con control y trazabilidad.'],
    ['¿Qué diferencia hay entre RPA, integraciones y agentes de IA?', 'Las integraciones conectan sistemas por API; el RPA opera interfaces cuando no hay API; los agentes de IA resuelven tareas que requieren interpretar texto, documentos o conversaciones. Normalmente se combinan.'],
    ['¿Cómo garantizan la seguridad de la información?', 'Aplicamos principio de mínimo privilegio, cifrado, registros de auditoría y ambientes separados, y diseñamos conforme a la Ley 1581 de 2012. Firmamos acuerdos de confidencialidad cuando el proyecto lo requiere.'],
    ['¿Pueden trabajar con nuestro equipo de TI?', 'Sí. Trabajamos junto a equipos internos, respetando sus estándares de arquitectura, repositorios y despliegue, y entregamos documentación y código fuente.'],
    ['¿Quién es el dueño del software desarrollado?', 'Tu empresa. El código fuente, la infraestructura y los datos quedan a nombre del cliente.'],
    ['¿Facturan como empresa colombiana?', `Sí. ${company.legalName} (NIT ${company.nitFormatted}) es una sociedad por acciones simplificada matriculada en la ${company.registry}, y emite factura electrónica.`],
  ];
  add('paginas', 0.9, 'weekly', path, page({
    path,
    title: 'Automatización de procesos para empresas en Colombia | DreamboatSoft',
    description: 'Automatización de procesos empresariales con IA, RPA e integraciones para medianas y grandes empresas en Colombia. Software a la medida con trazabilidad y seguridad.',
    h1: 'Automatización de procesos para empresas en Colombia',
    eyebrow: 'Medianas y grandes empresas',
    lead: 'Integramos sistemas, desplegamos agentes de inteligencia artificial y desarrollamos software a la medida para que tu operación escale sin aumentar la carga administrativa.',
    crumbs: [['Inicio', '/'], ['Empresas', path]],
    faqs,
    body: [
      section('En resumen', `<p class="summary"><strong>DreamboatSoft</strong> es la marca de ${esc(company.legalName)} (NIT ${esc(company.nitFormatted)}), empresa colombiana de desarrollo de sistemas informáticos (CIIU ${company.ciiu}) con sede en Medellín. Automatizamos procesos de finanzas, operaciones, servicio al cliente y talento humano para empresas en todo Colombia, con entregas por fases y código de propiedad del cliente.</p>`),
      section('Qué automatizamos en una empresa', `<div class="grid">${enterprise.map(itemCard).join('')}</div>`),
      section('Por qué las empresas eligen DreamboatSoft', `<ul class="checks"><li>Soluciones production grade, con monitoreo y manejo de errores</li><li>Conocimiento del contexto colombiano: DIAN, RADIAN, PILA, Ley 1581</li><li>Integración con Siigo, World Office, SAP Business One, Odoo y más</li><li>Agentes de IA con supervisión humana y trazabilidad</li><li>Código fuente y datos de propiedad del cliente</li><li>Empresa legalmente constituida que emite factura electrónica</li></ul>`),
      section('Metodología', processHtml),
      section('Por sector', `<ul class="chips">${sectors.map((s) => `<li><a href="${PATHS.sector(s)}">${esc(s.name)}</a></li>`).join('')}</ul>`),
      section('Por ciudad', `<div class="cols">${cities.filter((c) => c.capital).map((c) => cityLink(c, 'Empresas en ')).join('')}</div>`),
    ].join('\n'),
    schema: [{ '@type': 'Service', '@id': abs(path) + '#service', name: 'Automatización de procesos empresariales', serviceType: 'Automatización de procesos empresariales', provider: { '@id': ORG_ID }, areaServed: { '@type': 'Country', name: 'Colombia' }, audience: { '@type': 'BusinessAudience', name: 'Medianas y grandes empresas' } }],
  }));
}

// ---------- Hub: pymes ----------
{
  const path = PATHS.pymes;
  const quick = catalog.filter(isQuick);
  const faqs = [
    ['¿Qué es una pyme en Colombia?', 'Es una micro, pequeña o mediana empresa. Desde el Decreto 957 de 2019 se clasifican principalmente por ingresos por actividades ordinarias según el sector (manufactura, servicios o comercio).'],
    ['¿Qué procesos conviene automatizar primero en una pyme?', 'Los que se repiten todos los días y afectan ventas o caja: responder WhatsApp, facturar, cobrar, controlar inventario y armar reportes.'],
    ['¿Cuánto cuesta automatizar una pyme?', 'Depende del proceso. Trabajamos por proyectos acotados de una a tres semanas para que la inversión se recupere rápido; tras el diagnóstico gratuito recibes un valor cerrado.'],
    ['¿Necesito un área de sistemas?', 'No. Nos encargamos de la implementación, la capacitación y el soporte, y usamos herramientas que tu equipo ya conoce.'],
  ];
  add('paginas', 0.9, 'weekly', path, page({
    path,
    title: 'Automatización para pymes en Colombia | DreamboatSoft',
    description: 'Automatización para pymes colombianas: WhatsApp, facturación electrónica, cobranza, inventario y Excel. Proyectos de 1 a 3 semanas con retorno rápido. Diagnóstico gratis.',
    h1: 'Automatización para pymes en Colombia',
    eyebrow: 'Micro, pequeñas y medianas empresas',
    lead: 'Liberamos a las pymes de tareas manuales repetitivas para que vendan más y trabajen menos horas. Implementaciones cortas, sin cambiar las herramientas que ya usas.',
    crumbs: [['Inicio', '/'], ['Pymes', path]],
    faqs,
    body: [
      section('En resumen', `<p class="summary">DreamboatSoft ayuda a pymes de todo Colombia a automatizar atención por WhatsApp, facturación electrónica, cobranza, inventario y reportes, con proyectos cortos que se pagan con el tiempo y las ventas que recuperan.</p>`),
      section('Automatizaciones de retorno rápido', `<div class="grid">${quick.map(itemCard).join('')}</div>`),
      section('Guías para pymes por ciudad', `<div class="cols">${pymeCities.map((c) => `<a href="${PATHS.pymeCity(c)}">Pymes en ${esc(c.name)}</a>`).join('')}</div>`),
      section('Así trabajamos con pymes', processHtml),
      section('Por sector', `<ul class="chips">${sectors.map((s) => `<li><a href="${PATHS.sector(s)}">${esc(s.name)}</a></li>`).join('')}</ul>`),
    ].join('\n'),
    schema: [{ '@type': 'Service', '@id': abs(path) + '#service', name: 'Automatización para pymes', serviceType: 'Automatización de procesos para pymes', provider: { '@id': ORG_ID }, areaServed: { '@type': 'Country', name: 'Colombia' }, audience: { '@type': 'BusinessAudience', name: 'Pymes' } }],
  }));
}

// ---------- Empresa / datos legales ----------
{
  const path = PATHS.empresa;
  const facts = [
    ['Razón social', company.legalName],
    ['Marca comercial', company.brand],
    ['NIT', company.nitFormatted],
    ['Tipo de sociedad', `${company.societyType} — ${company.legalForm}`],
    ['Cámara de Comercio', company.registry],
    ['Matrícula mercantil', company.registryNumber],
    ['Fecha de matrícula', '9 de diciembre de 2026'],
    ['Actividad económica principal', `CIIU ${company.ciiu} — ${company.ciiuDescription}`],
    ['Representante legal', company.legalRepresentative],
    ['Domicilio', `${company.city}, ${company.region}, Colombia`],
    ['Cobertura', 'Todo el territorio colombiano y Latinoamérica'],
  ];
  add('paginas', 0.6, 'yearly', path, page({
    path,
    title: `${company.legalName} — Quiénes somos | DreamboatSoft`,
    description: `DreamboatSoft es la marca de ${company.legalName}, NIT ${company.nitFormatted}, empresa colombiana de desarrollo de software (CIIU 6201) matriculada en la Cámara de Comercio de Medellín.`,
    h1: `Sobre ${company.legalName}`,
    eyebrow: 'Quiénes somos',
    lead: `DreamboatSoft es la marca comercial de ${esc(company.legalName)}, una sociedad colombiana dedicada al desarrollo de sistemas informáticos y la automatización de procesos con inteligencia artificial, con sede en Medellín.`,
    crumbs: [['Inicio', '/'], ['Nosotros', path]],
    actions: false,
    faqs: [
      ['¿DreamboatSoft es una empresa legalmente constituida?', `Sí. ${company.legalName} es una sociedad por acciones simplificada con NIT ${company.nitFormatted}, matriculada en la ${company.registry} bajo el número ${company.registryNumber}.`],
      ['¿A qué se dedica DREAMBOAT S.A.S.?', `Su actividad principal es la CIIU ${company.ciiu}: ${company.ciiuDescription.toLowerCase()}. Bajo la marca DreamboatSoft desarrolla software a la medida y automatizaciones con IA para empresas.`],
      ['¿Dónde está ubicada?', `Su domicilio es ${company.city}, ${company.region}, y atiende empresas en todas las ciudades de Colombia.`],
    ],
    body: [
      section('Datos de la empresa', `<table class="facts"><tbody>${facts.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`),
      section('Qué hacemos', `<p>Diseñamos, desarrollamos y operamos software para que las empresas colombianas eliminen tareas manuales: automatizaciones de procesos, agentes de inteligencia artificial, integraciones entre sistemas, plataformas web y aplicaciones a la medida. Nuestro enfoque es <em>production grade</em>: soluciones monitoreadas, seguras y mantenibles, con código de propiedad del cliente.</p><p><a href="${PATHS.catalogo}">Ver catálogo de automatizaciones →</a></p>`),
      section('Fundador', `<p>DreamboatSoft fue fundada en Medellín por ${esc(company.legalRepresentative)} (${esc(company.founderAlias)}), ingeniero de software y representante legal de la compañía. <a href="${company.founderUrl}" rel="me">Conoce su perfil</a>.</p>`),
    ].join('\n'),
    schema: [{ '@type': 'AboutPage', url: abs(path), mainEntity: { '@id': ORG_ID } }],
  }));
}

// ---------- Preguntas frecuentes ----------
{
  const path = PATHS.faq;
  const faqs = [
    ['¿Qué es DreamboatSoft?', `DreamboatSoft es la marca de ${company.legalName} (NIT ${company.nitFormatted}), empresa colombiana con sede en Medellín que desarrolla software a la medida y automatiza procesos con inteligencia artificial para empresas y pymes.`],
    ['¿Qué tipo de procesos automatizan?', 'Atención al cliente por WhatsApp y voz, facturación electrónica, cobranza, conciliación bancaria, inventario, nómina, reportes en Excel, gestión documental, PQRS e integraciones entre sistemas.'],
    ['¿En qué ciudades trabajan?', `En todo Colombia: ${cities.slice(0, 12).map((c) => c.name).join(', ')} y el resto de capitales y municipios.`],
    ['¿Cuánto cuesta una automatización?', 'Depende del alcance. Las automatizaciones puntuales toman de una a tres semanas; el software a la medida, de dos a seis meses. Después del diagnóstico gratuito entregamos una propuesta por fases con valor cerrado.'],
    ['¿Trabajan con inteligencia artificial?', 'Sí. Implementamos agentes de IA para atención al cliente, llamadas, lectura de documentos, clasificación de correos y asistentes internos, siempre con supervisión humana en los pasos críticos.'],
    ['¿Son proveedor tecnológico de facturación electrónica?', 'No. Integramos tus sistemas con el proveedor tecnológico autorizado por la DIAN que uses y automatizamos el flujo completo.'],
    ['¿Cómo protegen los datos personales?', 'Diseñamos conforme a la Ley 1581 de 2012: mínimo privilegio, cifrado, auditoría y proveedores que no entrenan modelos con tu información.'],
    ['¿Emiten factura electrónica?', `Sí. ${company.legalName} es una sociedad colombiana constituida y factura electrónicamente sus servicios.`],
    ['¿El software desarrollado es mío?', 'Sí. El código fuente, la infraestructura y los datos son propiedad del cliente.'],
    ['¿Ofrecen soporte después de la entrega?', 'Sí. Ofrecemos planes de soporte y evolución con monitoreo, ajustes y nuevas funcionalidades.'],
  ];
  add('paginas', 0.7, 'monthly', path, page({
    path,
    title: 'Preguntas frecuentes sobre automatización empresarial | DreamboatSoft',
    description: 'Respuestas sobre automatización de procesos, IA, costos, tiempos, cobertura en Colombia, protección de datos y propiedad del software con DreamboatSoft.',
    h1: 'Preguntas frecuentes',
    eyebrow: 'Automatización y software en Colombia',
    lead: 'Lo que más nos preguntan las empresas y pymes antes de automatizar.',
    crumbs: [['Inicio', '/'], ['Preguntas frecuentes', path]],
    faqs,
    body: '',
  }));
}


// ---------- Kit de marca ----------
{
  const path = PATHS.marca;
  const logos = [
    ['logo-horizontal', 'Logo horizontal', 'Uso principal en encabezados, firmas y documentos.'],
    ['logo-completo', 'Logo completo', 'Logo con eslogan corto para presentaciones y piezas comerciales.'],
    ['logo-eslogan', 'Logo con eslogan', '"Llevamos tus ideas a buen puerto." Para pies de página y material institucional.'],
    ['logo-vertical', 'Logo vertical', 'Para espacios cuadrados o verticales: perfiles, stands, merchandising.'],
    ['isotipo', 'Isotipo', 'El velero en forma de D. Para favicon, avatares y aplicaciones pequeñas.'],
  ].map(([key, name, use]) => {
    // Tamaños PNG disponibles leídos del kit en public/png (p. ej. 800px, 1600px, 3200px).
    const prefix = `dreamboat-${key}-color-`;
    const sizes = readdirSync(join(ROOT, 'public/png'))
      .filter((f) => f.startsWith(prefix) && /^\d+px\.png$/.test(f.slice(prefix.length)))
      .map((f) => f.slice(prefix.length, -4))
      .sort((a, b) => parseInt(a) - parseInt(b));
    return [key, name, use, sizes[Math.floor(sizes.length / 2)], sizes];
  });
  const versions = [['color', 'Color', 'sobre fondos claros'], ['negro', 'Negro', 'una tinta, fondos claros'], ['fondo-oscuro', 'Fondo oscuro', 'sobre fondos oscuros'], ['blanco', 'Blanco', 'una tinta, fondos oscuros']];
  const dl = (href, label) => `<a href="${href}" download>${label}</a>`;
  const logoBlock = ([key, name, use, , sizes]) => `<section><div class="wrap"><h2>${esc(name)}</h2><p>${esc(use)}</p><div class="grid">${versions.map(([v, vn, vu]) => {
    const dark = v === 'fondo-oscuro' || v === 'blanco';
    const base = `dreamboat-${key}-${v}`;
    return `<article class="card brand-card"><div class="swatch${dark ? ' swatch-dark' : ''}"><img src="/svg/${base}.svg" alt="${esc(name)} Dreamboat versión ${esc(vn.toLowerCase())}" loading="lazy"></div><h3>${esc(vn)}</h3><p>Uso: ${esc(vu)}.</p><p class="dls">${dl(`/svg/${base}.svg`, 'SVG')} · ${sizes.map((sz) => dl(`/png/${base}-${sz}.png`, `PNG ${sz}`)).join(' · ')} · ${dl(`/jpg/${base}.jpg`, 'JPG')} · ${dl(`/pdf/${base}.pdf`, 'PDF')} · ${dl(`/eps/${base}.eps`, 'EPS')}</p></article>`;
  }).join('')}</div></div></section>`;
  const social = [['imagen-compartir.png', 'Imagen para compartir (Open Graph)', '1200 × 630'], ['perfil-1080.png', 'Foto de perfil', '1080 × 1080'], ['post-cuadrado.png', 'Post cuadrado', '1080 × 1080'], ['historia.png', 'Historia / Reel', '1080 × 1920'], ['portada-linkedin.png', 'Portada de LinkedIn', '1584 × 396']];
  add('paginas', 0.5, 'yearly', path, page({
    path,
    title: 'Kit de marca Dreamboat: logos, isotipo y colores | DreamboatSoft',
    description: 'Descarga el kit de marca oficial de Dreamboat (DREAMBOAT S.A.S.): logos en SVG, PNG, JPG, PDF y EPS, isotipo, favicon, piezas para redes y colores oficiales.',
    h1: 'Kit de marca Dreamboat',
    eyebrow: 'Logos y recursos oficiales',
    lead: `Recursos oficiales de la marca DreamboatSoft de ${esc(company.legalName)} para prensa, aliados y clientes. Usa siempre los archivos originales y respeta las versiones para fondos claros y oscuros.`,
    crumbs: [['Inicio', '/'], ['Kit de marca', path]],
    actions: false,
    body: [
      section('Descarga completa', `<p class="summary">Todos los logos en todos los formatos en un solo archivo: <a href="/dreamboat-kit-de-marca.zip" download><strong>dreamboat-kit-de-marca.zip</strong></a>. Los formatos SVG, EPS y PDF son vectoriales (imprenta y diseño); los PNG tienen fondo transparente.</p>`),
      section('Colores y tipografía', `<div class="grid grid-sm"><article class="card"><div class="color" style="background:#C74060"></div><h3>Rosa Dreamboat</h3><p>#C74060</p></article><article class="card"><div class="color" style="background:#111114"></div><h3>Negro</h3><p>#111114</p></article><article class="card"><div class="color" style="background:#FFFFFF;border:1px solid var(--border)"></div><h3>Blanco</h3><p>#FFFFFF</p></article></div><p style="margin-top:14px">Tipografía del logotipo: <strong>Poppins</strong> SemiBold y Medium (convertida a trazados en los archivos).</p>`),
      logos.map(logoBlock).join('\n'),
      section('Piezas para redes sociales', `<div class="grid">${social.map(([f, n, d]) => `<article class="card brand-card"><div class="swatch"><img src="/redes/${f}" alt="${esc(n)} Dreamboat" loading="lazy"></div><h3>${esc(n)}</h3><p>${d} px · ${dl(`/redes/${f}`, 'Descargar PNG')}</p></article>`).join('')}</div>`),
      section('Favicon e iconos de aplicación', `<p>Iconos listos para web, Android, iOS y Windows:</p><ul class="chips">${['favicon.ico', 'favicon.svg', 'favicon-16.png', 'favicon-32.png', 'favicon-48.png', 'favicon-64.png', 'favicon-128.png', 'favicon-256.png', 'apple-touch-icon.png', 'android-192.png', 'android-512.png', 'maskable-192.png', 'maskable-512.png'].map((f) => `<li><a href="/favicon/${f}" download>${f}</a></li>`).join('')}</ul>`),
    ].join('\n'),
    schema: [{
      '@type': 'ImageGallery', name: 'Kit de marca Dreamboat', url: abs(path), about: { '@id': ORG_ID },
      associatedMedia: logos.map(([key, name, , sz]) => ({ '@type': 'ImageObject', name: `${name} Dreamboat`, contentUrl: abs(`/png/dreamboat-${key}-color-${sz}.png`), encodingFormat: 'image/png', creator: { '@id': ORG_ID }, copyrightHolder: { '@id': ORG_ID } })),
    }],
  }));
}

// ---------- 404 ----------
const notFound = page({
  path: '/404/',
  title: 'Página no encontrada | DreamboatSoft',
  description: 'La página que buscas no existe.',
  h1: 'Página no encontrada',
  lead: 'Puede que la dirección haya cambiado. Estas secciones te pueden servir:',
  body: section('Explora', `<ul class="chips">${NAV.map(([n, p]) => `<li><a href="${p}">${n}</a></li>`).join('')}</ul>`),
}).replace('content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1"', 'content="noindex, follow"').replace(/<link rel="canonical"[^>]+>\n/, '');

// ───────────────────────── Escritura ─────────────────────────
function write(rel, content) {
  const file = join(OUT, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

for (const p of pages) write(join(p.path, 'index.html'), p.html);
write('404.html', notFound);

// assets
mkdirSync(join(OUT, 'seo-assets'), { recursive: true });
copyFileSync(join(HERE, 'site.css'), join(OUT, 'seo-assets/site.css'));
copyFileSync(join(ROOT, 'src/assets/fonts/dela-gothic-one-0-400-normal.woff2'), join(OUT, 'seo-assets/dela-gothic-one.woff2'));

// sitemaps
const urlEntry = (loc, priority, changefreq) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority.toFixed(1)}</priority>\n  </url>`;
const urlset = (entries) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
const groups = { paginas: [urlEntry(abs('/'), 1.0, 'weekly')], ciudades: [], catalogo: [], sectores: [] };
for (const p of pages) groups[p.group].push(urlEntry(abs(p.path), p.priority, p.changefreq));
for (const [g, entries] of Object.entries(groups)) write(`sitemap-${g}.xml`, urlset(entries));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(groups).map((g) => `  <sitemap>\n    <loc>${abs(`/sitemap-${g}.xml`)}</loc>\n    <lastmod>${TODAY}</lastmod>\n  </sitemap>`).join('\n')}\n</sitemapindex>\n`);

// robots.txt
write('robots.txt', `# robots.txt — DreamboatSoft (${company.legalName})
User-agent: *
Allow: /
Disallow: /ad-promo.html
Disallow: /banner.html
Disallow: /anuncio-horizontal-pymes.html
Disallow: /logo-cuadrado.html
Disallow: /post-desarrollo-pymes.html

# Motores generativos y asistentes de IA: bienvenidos (GEO)
User-agent: GPTBot
Allow: /
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: Claude-SearchBot
Allow: /
User-agent: Claude-User
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Perplexity-User
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: Applebot-Extended
Allow: /
User-agent: Bingbot
Allow: /

Sitemap: ${abs('/sitemap.xml')}
`);

// llms.txt (resumen para LLMs) y llms-full.txt (contenido completo en texto plano)
const llms = `# DreamboatSoft (${company.legalName})

> DreamboatSoft es la marca de ${company.legalName} (NIT ${company.nitFormatted}), sociedad por acciones simplificada colombiana con domicilio en Medellín, Antioquia, matriculada en la ${company.registry} (matrícula ${company.registryNumber}, ${company.foundingDate}). Actividad CIIU ${company.ciiu}: ${company.ciiuDescription}. Desarrolla software a la medida y automatización de procesos con inteligencia artificial para empresas y pymes en todas las ciudades de Colombia.

Datos clave:
- Razón social: ${company.legalName} · NIT ${company.nitFormatted}
- Representante legal y fundador: ${company.legalRepresentative} (${company.founderAlias})
- Sede: Medellín, Antioquia, Colombia · Cobertura: todo Colombia (${cities.length} ciudades con página dedicada) y LATAM
- Servicios: ${catalog.length} automatizaciones en ${Object.keys(categories).length} categorías; ${sectors.length} sectores atendidos
- Contacto: WhatsApp ${WHATSAPP_DISPLAY} (https://wa.me/${WHATSAPP_NUMBER}) · correo ${CONTACT_EMAIL} · reunión de 30 minutos: ${calendarUrl('llms')} · ${abs(CONTACT)}

## Páginas principales
- [Inicio](${abs('/')}): Desarrollo de software y automatización en Medellín, Colombia y LATAM
- [Automatización para empresas](${abs(PATHS.empresas)}): integraciones, RPA, agentes de IA y software a la medida para medianas y grandes empresas
- [Automatización para pymes](${abs(PATHS.pymes)}): automatizaciones de retorno rápido para pymes colombianas
- [Catálogo](${abs(PATHS.catalogo)}): ${catalog.length} automatizaciones
- [Ciudades](${abs(PATHS.ciudades)}): cobertura en ${cities.length} ciudades de Colombia
- [Sectores](${abs(PATHS.sectores)}): ${sectors.length} industrias
- [Sobre la empresa](${abs(PATHS.empresa)}): datos legales de ${company.legalName}
- [Preguntas frecuentes](${abs(PATHS.faq)})

## Catálogo de automatizaciones
${catalog.map((it) => `- [${it.name}](${abs(PATHS.item(it))}): ${it.short}`).join('\n')}

## Sectores
${sectors.map((s) => `- [${s.name}](${abs(PATHS.sector(s))})`).join('\n')}

## Ciudades
${cities.map((c) => `- [Automatización en ${c.name}, ${c.dept}](${abs(PATHS.city(c))})`).join('\n')}

## Pymes por ciudad
${pymeCities.map((c) => `- [Automatización para pymes en ${c.name}](${abs(PATHS.pymeCity(c))})`).join('\n')}

## Opcional
- [Contenido completo en texto plano](${abs('/llms-full.txt')})
`;
write('llms.txt', llms);

const full = [
  llms.split('## Páginas principales')[0].trim(),
  '\n## Catálogo detallado\n',
  ...catalog.map((it) => `### ${it.name}\nURL: ${abs(PATHS.item(it))}\nCategoría: ${categories[it.category].name}\nResumen: ${it.short}\nProblema: ${it.problem}\nCómo funciona:\n${it.how.map((h, i) => `${i + 1}. ${h}`).join('\n')}\nBeneficios: ${it.benefits.join('; ')}\nIntegraciones: ${it.integrations.join(', ')}\nTiempo de implementación: ${it.timeline}\nSectores: ${it.sectors.map((s) => SEC[s].name).join(', ')}\nPreguntas:\n${it.faqs.map(([q, a]) => `- ${q} ${a}`).join('\n')}\n`),
  '\n## Sectores\n',
  ...sectors.map((s) => `### ${s.name}\nURL: ${abs(PATHS.sector(s))}\n${s.intro}\nProblemas frecuentes: ${s.pains.join('; ')}\nAutomatizaciones: ${catalog.filter((it) => it.sectors.includes(s.slug)).map((it) => it.name).join(', ')}\n`),
  '\n## Ciudades\n',
  ...cities.map((c) => `### ${c.name} (${c.dept})\nURL: ${abs(PATHS.city(c))}\n${c.economy}\nSectores clave: ${c.sectors.map((s) => SEC[s].name).join(', ')}\n`),
].join('\n');
write('llms-full.txt', full + '\n');

// ───────────────────────── Integración con la home (SPA) ─────────────────────────
// La SPA enlaza a estas páginas desde src/seoLinks.ts y App.tsx: validamos que ningún enlace quede roto
// y que los contadores mostrados en la home coincidan con los datos reales.
{
  const generated = new Set(['/', ...pages.map((p) => p.path)]);
  // Se valida el código fuente: en el bundle minificado las rutas pueden quedar partidas.
  const spaFiles = ['index.html', 'src/App.tsx', 'src/seoLinks.ts'].map((f) => join(ROOT, f));
  const linkRe = /["'`](\/(?:automatizacion|automatizacion-empresas|automatizacion-pymes|catalogo|sectores|empresa|marca|preguntas-frecuentes)\/[a-z0-9\/-]*)["'`]/g;
  const broken = new Set();
  let checked = 0;
  for (const f of spaFiles) {
    for (const m of readFileSync(f, 'utf8').matchAll(linkRe)) {
      checked++;
      if (!generated.has(m[1])) broken.add(m[1]);
    }
  }
  const linksSrc = readFileSync(join(ROOT, 'src/seoLinks.ts'), 'utf8');
  const expect = { CATALOG_COUNT: catalog.length, CITY_COUNT: cities.length, SECTOR_COUNT: sectors.length };
  const wrongCounts = Object.entries(expect).filter(([k, v]) => Number((linksSrc.match(new RegExp(k + ' = (\\d+)')) || [])[1]) !== v);
  if (broken.size || wrongCounts.length) {
    if (broken.size) console.error('[seo] La home enlaza a páginas inexistentes:\n - ' + [...broken].join('\n - '));
    for (const [k, v] of wrongCounts) console.error(`[seo] src/seoLinks.ts: ${k} debe ser ${v}`);
    process.exit(1);
  }
  console.log(`[seo] home: ${checked} enlaces hacia páginas SEO verificados`);
}

// ───────────────────────── Archivos del kit de marca ─────────────────────────
// Toda referencia a /svg, /png, /jpg, /pdf, /eps, /redes o /favicon debe existir en public/.
{
  const missing = new Set();
  const assetRe = /(?:href|src|srcset|content)=\{?"(?:https:\/\/dreamboatsoft\.com)?(\/(?:svg|png|jpg|pdf|eps|redes|favicon)\/[^"?#]+|\/favicon\.ico|\/site\.webmanifest|\/dreamboat-kit-de-marca\.zip)"/g;
  const sources = [...pages.map((p) => p.html), readFileSync(join(ROOT, 'index.html'), 'utf8'), readFileSync(join(ROOT, 'src/App.tsx'), 'utf8')];
  let checked = 0;
  for (const html of sources) for (const m of html.matchAll(assetRe)) { checked++; if (!existsSync(join(ROOT, 'public', m[1]))) missing.add(m[1]); }
  if (missing.size) {
    console.error('[seo] Archivos de marca inexistentes en public/:\n - ' + [...missing].join('\n - '));
    process.exit(1);
  }
  console.log(`[seo] marca: ${checked} referencias a logos e iconos verificadas`);
}

const counts = Object.fromEntries(Object.entries(groups).map(([g, e]) => [g, e.length]));
console.log(`[seo] ${pages.length} páginas generadas en ${OUT}`, counts);
