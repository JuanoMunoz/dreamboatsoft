import { useEffect, useRef, useState } from 'react';
import { CALENDAR_URL } from './contact.ts';

const WIDGET_SRC = 'https://assets.calendly.com/assets/external/widget.js';

type CalendlyApi = { initInlineWidget: (opts: { url: string; parentElement: HTMLElement }) => void };

let scriptPromise: Promise<void> | null = null;
function loadCalendly(): Promise<void> {
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = WIDGET_SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('No se pudo cargar Calendly'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/**
 * Widget inline de Calendly. El script (~pesado) se carga solo cuando la sección se acerca al viewport,
 * y los colores siguen el tema claro/oscuro del sitio.
 */
export default function CalendlyEmbed({ isDark, fallbackLabel }: { isDark: boolean; fallbackLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    let cancelled = false;
    const colors = isDark
      ? 'background_color=111010&text_color=fbfbfb&primary_color=c74060'
      : 'background_color=ffffff&text_color=000000&primary_color=c74060';
    const url = `${CALENDAR_URL}?hide_gdpr_banner=1&${colors}&utm_source=dreamboatsoft.com&utm_medium=embed&utm_content=contact_section`;
    loadCalendly()
      .then(() => {
        if (cancelled) return;
        const api = (window as unknown as { Calendly?: CalendlyApi }).Calendly;
        if (!api) throw new Error('Calendly no disponible');
        el.innerHTML = '';
        api.initInlineWidget({ url, parentElement: el });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [visible, isDark]);

  return (
    <div>
      <div ref={ref} className="w-full rounded-lg overflow-hidden" style={{ height: 700 }} />
      {failed && (
        <a
          href={CALENDAR_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-cta="calendar"
          data-cta-location="embed_fallback"
          className="block text-center text-sm font-bold underline text-[#cd326c]"
        >
          {fallbackLabel}
        </a>
      )}
    </div>
  );
}
