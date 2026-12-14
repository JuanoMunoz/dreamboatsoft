// Canales de contacto: fuente única de verdad para la SPA (App.tsx) y para las páginas
// estáticas SEO (scripts/seo/generate.mjs las importa directamente; Node 24 ejecuta .ts).
// Mantén este archivo con sintaxis TS "borrable" (solo tipos), sin enums ni namespaces.
//
// Jerarquía de CTAs:
//   1. WhatsApp (principal): quien tiene una duda ya.
//   2. Calendly 30 min (secundario, solo borde): quien quiere una reunión seria.
//   3. Correo (enlace de texto): quien necesita mandar detalles o prefiere algo formal.

export const WHATSAPP_NUMBER = '573503735202';
export const WHATSAPP_DISPLAY = '+57 350 373 5202';
export const CONTACT_EMAIL = 'hello@dreamboatsoft.com';
export const CALENDAR_URL = 'https://calendly.com/hello-dreamboatsoft';
// Ancla del widget de Calendly incrustado en la sección de contacto de la SPA.
export const CALENDAR_ANCHOR = '#agenda';

export const RESPONSE_TIME = {
  es: 'Te contestamos en horas hábiles (lun–vie, 8 a.m.–6 p.m., hora Colombia).',
  en: 'We reply during business hours (Mon–Fri, 8 a.m.–6 p.m. Colombia time).',
};

const DEFAULT_WA_MESSAGE = {
  es: 'Hola, quiero automatizar ',
  en: 'Hi, I want to automate ',
};

export function whatsappUrl(message: string = DEFAULT_WA_MESSAGE.es): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function whatsappUrlFor(lang: 'es' | 'en', context?: string): string {
  const base = DEFAULT_WA_MESSAGE[lang];
  return whatsappUrl(context ? `${base}${context}` : base);
}

export function mailtoUrl(subject = 'Quiero automatizar mi empresa'): string {
  const body =
    'Hola equipo de DreamboatSoft,\n\n' +
    'Empresa:\nQué quiero automatizar:\nHerramientas que usamos hoy:\n\n' +
    `Si prefieren una reunión, también puedo agendar aquí: ${CALENDAR_URL}\n`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function calendarUrl(location: string): string {
  const sep = CALENDAR_URL.includes('?') ? '&' : '?';
  return `${CALENDAR_URL}${sep}utm_source=dreamboatsoft.com&utm_medium=cta&utm_content=${encodeURIComponent(location)}`;
}

export type CtaChannel = 'whatsapp' | 'calendar' | 'email';

// Medición compartida: un solo listener delegado que registra cada clic sobre un elemento con
// data-cta="whatsapp|calendar|email" y data-cta-location="...". Envía el evento `cta_click` a GA4
// (gtag) y lo deja en el dataLayer para crear activadores/conversiones en GTM.
// La SPA lo instala desde main.tsx; las páginas estáticas reciben su código fuente con toString(),
// así que debe ser autocontenido (sin referencias a nada fuera de la función).
export function installCtaTracking(): void {
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as Element | null;
      const el = target && target.closest ? target.closest('[data-cta]') : null;
      if (!el) return;
      const params = {
        cta_channel: el.getAttribute('data-cta'),
        cta_location: el.getAttribute('data-cta-location') || 'unknown',
        page_path: location.pathname,
      };
      const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
      w.dataLayer = w.dataLayer || [];
      if (typeof w.gtag === 'function') w.gtag('event', 'cta_click', params);
      w.dataLayer.push({ event: 'cta_click', ...params });
    },
    true
  );
  // Reunión realmente agendada en el widget de Calendly (no solo el clic): mejor señal de cliente real.
  window.addEventListener('message', (e) => {
    const data = e.data as { event?: string } | null;
    if (e.origin !== 'https://calendly.com' || !data || typeof data.event !== 'string') return;
    if (data.event !== 'calendly.event_scheduled') return;
    const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    const params = { cta_channel: 'calendar', page_path: location.pathname };
    w.dataLayer = w.dataLayer || [];
    if (typeof w.gtag === 'function') w.gtag('event', 'calendly_scheduled', params);
    w.dataLayer.push({ event: 'calendly_scheduled', ...params });
  });
}
