import { Calendar, Clock } from 'lucide-react';
import { useI18n } from './i18n';
import { CALENDAR_ANCHOR, mailtoUrl, whatsappUrlFor, RESPONSE_TIME } from './contact.ts';

export function WhatsAppIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35M12.04 21.5h-.01a9.43 9.43 0 0 1-4.8-1.32l-.35-.2-3.57.93.96-3.48-.23-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44a9.4 9.4 0 0 1 6.68 2.77 9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.45 9.44M20.08 3.9A11.3 11.3 0 0 0 12.04.57C5.77.57.66 5.67.66 11.95c0 2 .52 3.96 1.52 5.68L.57 23.5l6.02-1.58a11.36 11.36 0 0 0 5.44 1.39h.01c6.27 0 11.38-5.1 11.38-11.38 0-3.04-1.18-5.9-3.34-8.04" />
    </svg>
  );
}

type Props = {
  /** Identifica la sección para la medición (data-cta-location). */
  location: string;
  /** Contexto que se agrega al mensaje prellenado: "Hola, quiero automatizar <context>". */
  waContext?: string;
  align?: 'center' | 'start';
};

/**
 * Trío de contacto con jerarquía fija:
 * WhatsApp (botón sólido, manda) › Calendly 30 min (solo borde) › correo (enlace de texto).
 */
export default function ContactCtas({ location, waContext, align = 'center' }: Props) {
  const { t, lang } = useI18n();
  const items = align === 'center' ? 'items-center text-center' : 'items-start text-left';

  return (
    <div className={`flex flex-col ${items} gap-3 w-full sm:w-auto`}>
      <div className="flex flex-col sm:flex-row w-full sm:w-auto gap-3">
        <a
          href={whatsappUrlFor(lang, waContext ?? t.contactCta.waDefaultContext)}
          target="_blank"
          rel="noopener noreferrer"
          data-cta="whatsapp"
          data-cta-location={location}
          className="px-7 py-4 rounded-lg bg-[#d01926] hover:bg-[#cd326c] text-[#fbfbfb] font-bold uppercase tracking-wider text-sm shadow-lg hover:scale-[1.02] transition-all flex items-center justify-center gap-2.5"
        >
          <WhatsAppIcon className="w-5 h-5" />
          <span>{t.contactCta.whatsapp}</span>
        </a>
        <a
          href={CALENDAR_ANCHOR}
          data-cta="calendar"
          data-cta-location={location}
          className="px-7 py-4 rounded-lg border-2 border-[#cd326c] text-[#000000] dark:text-[#fbfbfb] hover:bg-[#cd326c]/10 font-bold uppercase tracking-wider text-sm transition-all flex items-center justify-center gap-2 bg-transparent"
        >
          <Calendar className="w-4 h-4 text-[#cd326c]" />
          <span>{t.contactCta.calendar}</span>
        </a>
      </div>
      <a
        href={mailtoUrl()}
        data-cta="email"
        data-cta-location={location}
        className="text-sm font-semibold text-gray-600 dark:text-slate-400 underline underline-offset-4 decoration-[#cd326c]/50 hover:text-[#cd326c] transition-colors"
      >
        {t.contactCta.email}
      </a>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-slate-400">
        <Clock className="w-3.5 h-3.5 text-[#cd326c] shrink-0" />
        <span>{RESPONSE_TIME[lang]}</span>
      </p>
    </div>
  );
}
