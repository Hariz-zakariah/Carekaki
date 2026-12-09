// Services: every e-service, grouped, with a big "Just ask" entry to the assistant on top.
import { PageHeader, SectionTitle } from "../components/ui.jsx";
import ServiceGrid from "../components/ServiceGrid.jsx";
import { SERVICES, SERVICE_GROUPS } from "../components/services.js";
import { useAssistant } from "../components/assistant.jsx";
import { Icon } from "../components/icons.jsx";
import { LogoArc, LogoMark } from "../components/Logo.jsx";
import { useLang } from "../components/i18n.js";

export default function Services() {
  const assistant = useAssistant();
  const { t } = useLang();
  return (
    <>
      <PageHeader title={t("services")} back={null} />
      <div className="space-y-6 pt-3">
        {/* Opens Ask Carekaki, same as the floating button. */}
        <button
          onClick={() => assistant.setOpen(true)}
          className="bg-night relative flex w-full items-center gap-3.5 overflow-hidden rounded-3xl p-5 text-left text-white"
        >
          <LogoArc size={220} className="-right-16 -top-14" />
          <span className="relative flex h-15 w-15 flex-none items-center justify-center rounded-full bg-brand ring-2 ring-gold">
            <LogoMark size={44} onDark />
          </span>
          <span className="relative flex-1">
            <span className="block text-lg font-extrabold">{t("justAsk")}</span>
            <span className="block text-sm text-night-text">{t("justAskEg")}</span>
          </span>
          <span className="relative flex h-11 w-11 flex-none items-center justify-center rounded-full bg-gold text-ink">
            <Icon name="mic" size={22} />
          </span>
        </button>

        {SERVICE_GROUPS.map((g) => (
          <section key={g.id} className="space-y-3.5">
            <SectionTitle>{t(g.title)}</SectionTitle>
            <ServiceGrid items={SERVICES.filter((s) => s.group === g.id)} />
          </section>
        ))}
      </div>
    </>
  );
}
