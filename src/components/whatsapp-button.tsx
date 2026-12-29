import { getDict } from "@/lib/i18n/server";
import { whatsappUrl } from "@/lib/store";
import { WhatsAppIcon } from "./icons";

export async function WhatsAppButton() {
  const t = await getDict();
  return (
    <aside aria-label={t.header.quickContact}>
      <a
        href={whatsappUrl(t.header.whatsappHello)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t.common.whatsappUs}
        className="storefront-float fixed right-4 bottom-4 z-30 flex size-14 items-center justify-center rounded-full bg-whatsapp text-white shadow-lg shadow-black/20 transition-transform hover:scale-105 active:scale-95 sm:right-6 sm:bottom-6"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        <WhatsAppIcon className="size-7" />
      </a>
    </aside>
  );
}
