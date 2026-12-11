import { MessageCircle } from "lucide-react";

export function WhatsAppFloatingButton({
    phone = "573001234567",
    message = "Hola ArteTours Medellín, quiero información sobre los tours disponibles.",
}) {
    const cleanPhone = String(phone).replace(/\D/g, "");
    const href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;

    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Contactar soporte por WhatsApp"
            title="¿Necesitas ayuda? Escríbenos por WhatsApp"
            className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white px-4 py-3 shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
        >
            <MessageCircle className="h-5 w-5 fill-white/20" />
            <span className="hidden sm:inline text-sm font-semibold">WhatsApp</span>
        </a>
    );
}
