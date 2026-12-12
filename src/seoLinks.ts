// Enlaces de la SPA hacia las páginas estáticas SEO/GEO generadas por scripts/seo/generate.mjs.
// El generador valida en el build que cada ruta usada aquí exista (falla si alguna está rota).

export const SEO_PATHS = {
  empresas: '/automatizacion-empresas/',
  pymes: '/automatizacion-pymes/',
  catalogo: '/catalogo/',
  ciudades: '/automatizacion/',
  sectores: '/sectores/',
  empresa: '/empresa/',
  faq: '/preguntas-frecuentes/',
} as const;

export const CATALOG_COUNT = 48;
export const CITY_COUNT = 58;
export const SECTOR_COUNT = 31;

// Misma posición que t.services.items (es.ts / en.ts).
export const SERVICE_LINKS = [
  '/catalogo/chatbot-whatsapp-empresas/',
  '/catalogo/cobranza-automatica-cartera/',
  '/catalogo/facturacion-electronica-dian/',
  '/catalogo/sistema-control-inventario/',
  '/catalogo/pagina-web-conversion/',
  '/catalogo/integracion-meta-lead-ads/',
];

// Misma posición que los casos de la sección #casos.
export const CASE_LINKS: [string, string][] = [
  ['Sistema POS y autoservicio', '/catalogo/sistema-pos-a-la-medida/'],
  ['Automatización de nómina', '/catalogo/nomina-electronica-automatica/'],
  ['Reservas y boletería', '/catalogo/gestion-reservas-eventos/'],
  ['Control de inventario', '/catalogo/sistema-control-inventario/'],
];

export const FEATURED_CATALOG: [string, string][] = [
  ['Agente de IA para atención', '/catalogo/agente-ia-atencion-cliente/'],
  ['Agente de voz con IA', '/catalogo/agente-voz-ia-llamadas/'],
  ['Agendamiento de citas', '/catalogo/agendamiento-citas-automatico/'],
  ['Conciliación bancaria', '/catalogo/conciliacion-bancaria-automatica/'],
  ['Integración Siigo / Alegra', '/catalogo/integracion-software-contable/'],
  ['Automatización de Excel', '/catalogo/automatizacion-excel-reportes/'],
  ['RPA', '/catalogo/rpa-automatizacion-robotica/'],
  ['Software a la medida', '/catalogo/software-a-la-medida/'],
];

export const FEATURED_SECTORS: [string, string][] = [
  ['Restaurantes', '/sectores/restaurantes/'],
  ['Clínicas y salud', '/sectores/clinicas-y-salud/'],
  ['Retail y tiendas', '/sectores/retail-y-tiendas/'],
  ['E-commerce', '/sectores/ecommerce/'],
  ['Inmobiliarias', '/sectores/inmobiliarias/'],
  ['Educación', '/sectores/educacion/'],
  ['Distribuidoras', '/sectores/distribuidoras-y-mayoristas/'],
  ['Construcción', '/sectores/construccion/'],
  ['Manufactura', '/sectores/manufactura/'],
  ['Transporte y logística', '/sectores/transporte-y-logistica/'],
  ['Contadores', '/sectores/contadores-y-firmas-contables/'],
  ['Propiedad horizontal', '/sectores/propiedad-horizontal/'],
];

export const FEATURED_CITIES: [string, string][] = [
  ['Medellín', '/automatizacion/medellin/'],
  ['Bogotá', '/automatizacion/bogota/'],
  ['Cali', '/automatizacion/cali/'],
  ['Barranquilla', '/automatizacion/barranquilla/'],
  ['Cartagena', '/automatizacion/cartagena/'],
  ['Bucaramanga', '/automatizacion/bucaramanga/'],
  ['Pereira', '/automatizacion/pereira/'],
  ['Manizales', '/automatizacion/manizales/'],
  ['Cúcuta', '/automatizacion/cucuta/'],
  ['Ibagué', '/automatizacion/ibague/'],
  ['Santa Marta', '/automatizacion/santa-marta/'],
  ['Villavicencio', '/automatizacion/villavicencio/'],
  ['Envigado', '/automatizacion/envigado/'],
  ['Rionegro', '/automatizacion/rionegro/'],
];
