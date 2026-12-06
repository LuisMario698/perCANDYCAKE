export type Lang = "es" | "en";

const dict = {
  banner: {
    es: "Demo de ViBE para Candy Cake · no es el sitio oficial · los pedidos llegan a un teléfono de prueba",
    en: "ViBE demo for Candy Cake · not the official site · orders go to a test phone",
  },
  "nav.menu": { es: "Menú", en: "Menu" },
  "nav.queue": { es: "Fila", en: "Waitlist" },
  "nav.reserve": { es: "Reservar", en: "Book a table" },
  "nav.bag": { es: "Bolsa", en: "Bag" },
  "lang.switch": { es: "English", en: "Español" },
  "offline.title": { es: "Sin conexión", en: "You're offline" },
  "offline.body": {
    es: "Esta página necesita internet. El menú sí abre sin señal si ya lo habías visto.",
    en: "This page needs internet. The menu still opens offline if you've seen it before.",
  },
  "offline.cta": { es: "Ver el menú", en: "See the menu" },
  "offline.banner": { es: "Sin conexión, reintentando…", en: "Offline, retrying…" },
  "common.loading": { es: "Cargando…", en: "Loading…" },
  "common.retry": { es: "Reintentar", en: "Try again" },
  "common.close": { es: "Cerrar", en: "Close" },
  "common.cancel": { es: "Cancelar", en: "Cancel" },
  "menu.search": { es: "Buscar en el menú", en: "Search the menu" },
  "menu.searchEmpty": { es: "Nada coincide con tu búsqueda. Prueba con otra palabra.", en: "Nothing matches. Try another word." },
  "menu.from": { es: "desde", en: "from" },
  "menu.askPrice": { es: "Precio en tienda", en: "Price in store" },
  "menu.soldOut": { es: "Agotado", en: "Sold out" },
  "menu.add": { es: "Agregar", en: "Add" },
  "menu.loadError": { es: "No pudimos cargar el menú. Revisa tu conexión.", en: "We couldn't load the menu. Check your connection." },
  "menu.queueCta": { es: "Fila virtual", en: "Join the waitlist" },
  "menu.reserveCta": { es: "Reservar mesa", en: "Book a table" },
  "menu.categories": { es: "Categorías", en: "Categories" },
  "badge.signature": { es: "Signature", en: "Signature" },
  "badge.favorito": { es: "Favorito", en: "Favorite" },
  "badge.nuevo": { es: "Nuevo", en: "New" },
  "badge.ninos": { es: "Para niños", en: "Kids' pick" },
  "badge.ligero": { es: "Ligero", en: "Light" },
  "add.choose": { es: "Elige una opción", en: "Choose an option" },
  "add.chooseError": { es: "Elige una opción para continuar.", en: "Choose an option to continue." },
  "add.size": { es: "Tamaño", en: "Size" },
  "add.qty": { es: "Cantidad", en: "Quantity" },
  "add.less": { es: "Quitar uno", en: "One less" },
  "add.more": { es: "Agregar uno", en: "One more" },
  "add.note": { es: "Nota para la cocina (opcional)", en: "Note for the kitchen (optional)" },
  "add.notePh": { es: "Ej. sin cebolla", en: "E.g. no onion" },
  "add.cakeNote": { es: "Mensaje en el pastel (opcional, sin costo)", en: "Message on the cake (optional, free)" },
  "add.cakeNotePh": { es: "Ej. ¡Feliz cumple, Ana!", en: "E.g. Happy birthday, Ana!" },
  "add.later": { es: "Fuera de horario ahora: puedes pedirlo para más tarde.", en: "Not served right now: you can order it for later." },
  "add.submit": { es: "Agregar a la bolsa", en: "Add to bag" },
  "bag.title": { es: "Tu bolsa", en: "Your bag" },
  "bag.open": { es: "Ver bolsa", en: "View bag" },
  "bag.empty": { es: "Tu bolsa está vacía. Agrega algo del menú.", en: "Your bag is empty. Add something from the menu." },
  "bag.total": { es: "Total", en: "Total" },
  "bag.remove": { es: "Quitar", en: "Remove" },
  "bag.pickup": { es: "Para llevar", en: "Pickup" },
  "bag.delivery": { es: "A domicilio", en: "Delivery" },
  "bag.name": { es: "Nombre", en: "Name" },
  "bag.phone": { es: "Teléfono de WhatsApp", en: "WhatsApp phone" },
  "bag.phoneHint": { es: "10 dígitos, por ejemplo 638 116 5691", en: "10 digits, e.g. 638 116 5691" },
  "bag.pickupTime": { es: "¿A qué hora pasas?", en: "Pickup time" },
  "bag.address": { es: "Dirección", en: "Address" },
  "bag.references": { es: "Referencias (opcional)", en: "Landmarks (optional)" },
  "bag.maps": { es: "Enlace de ubicación (opcional)", en: "Location link (optional)" },
  "bag.cakeDate": { es: "¿Para cuándo es el pastel?", en: "When do you need the cake?" },
  "bag.cake48": { es: "Para eventos grandes, pide con 48 horas. Confirmamos disponibilidad por WhatsApp.", en: "For big events, order 48 hours ahead. We confirm availability on WhatsApp." },
  "bag.payWith": { es: "¿Con cuánto pagas? (opcional)", en: "Paying with (optional)" },
  "bag.payHint": { es: "Pago solo en efectivo. Te llevamos el cambio.", en: "Cash only. We'll bring change." },
  "bag.notes": { es: "Notas del pedido (opcional)", en: "Order notes (optional)" },
  "bag.send": { es: "Enviar pedido por WhatsApp", en: "Send order on WhatsApp" },
  "bag.sentTitle": { es: "¿Ya enviaste el pedido en WhatsApp?", en: "Did you send the order on WhatsApp?" },
  "bag.sentBody": { es: "Si ya lo mandaste, vacía la bolsa. Si no se abrió WhatsApp, vuelve a intentarlo.", en: "If it went through, empty your bag. If WhatsApp didn't open, try again." },
  "bag.clear": { es: "Sí, vaciar la bolsa", en: "Yes, empty my bag" },
  "bag.back": { es: "Volver a la bolsa", en: "Back to my bag" },
  "err.name": { es: "Escribe tu nombre.", en: "Enter your name." },
  "err.phone": { es: "Escribe un teléfono de 10 dígitos.", en: "Enter a 10-digit phone number." },
  "err.pickupTime": { es: "Elige la hora en que pasas.", en: "Choose a pickup time." },
  "err.address": { es: "Escribe la dirección de entrega.", en: "Enter the delivery address." },
  "err.cakeDate": { es: "Elige fecha y hora para el pastel, desde hoy.", en: "Choose a date and time for the cake, from today on." },
  "err.payWith": { es: "Debe ser igual o mayor al total.", en: "Must be at least the total." },
  "page.back": { es: "Volver al menú", en: "Back to menu" },
  "res.title": { es: "Reserva tu mesa", en: "Book a table" },
  "res.lead": { es: "Para la tarde y la noche, de 1:00 a 9:00 p.m. Te confirmamos por WhatsApp.", en: "For afternoon and evening, 1:00 to 9:00 p.m. We confirm on WhatsApp." },
  "res.morningTitle": { es: "Las mañanas son sin reservación", en: "Mornings are walk-in only" },
  "res.morningBody": { es: "De 7:30 a.m. a 1:00 p.m. atendemos por orden de llegada. Aparta tu lugar en la fila virtual y te avisamos por WhatsApp.", en: "From 7:30 a.m. to 1:00 p.m. we seat guests in order of arrival. Save your spot on the virtual waitlist and we'll text you on WhatsApp." },
  "res.morningCta": { es: "Unirme a la fila virtual", en: "Join the waitlist" },
  "res.date": { es: "Fecha", en: "Date" },
  "res.time": { es: "Hora", en: "Time" },
  "res.timePh": { es: "Elige una hora", en: "Choose a time" },
  "res.party": { es: "Personas", en: "Guests" },
  "res.partyPh": { es: "¿Cuántos son?", en: "How many?" },
  "res.party710": { es: "7 a 10", en: "7 to 10" },
  "res.party10": { es: "Más de 10", en: "More than 10" },
  "res.occasion": { es: "Ocasión", en: "Occasion" },
  "res.notes": { es: "Notas (opcional)", en: "Notes (optional)" },
  "res.notesPh": { es: "Silla para bebé, decoración, alergias…", en: "High chair, decorations, allergies…" },
  "res.send": { es: "Enviar reservación por WhatsApp", en: "Send booking on WhatsApp" },
  "res.sentTitle": { es: "Termina de enviar el mensaje en WhatsApp", en: "Finish sending the message on WhatsApp" },
  "res.sentBody": { es: "Tu reservación queda en firme cuando te contestemos por WhatsApp.", en: "Your booking is confirmed once we reply on WhatsApp." },
  "res.again": { es: "Hacer otra reservación", en: "Make another booking" },
  "err.date": { es: "Elige una fecha desde hoy.", en: "Choose a date from today on." },
  "err.time": { es: "Elige una hora entre 1:00 y 9:00 p.m.", en: "Choose a time between 1:00 and 9:00 p.m." },
  "err.party": { es: "Elige cuántas personas son.", en: "Choose how many guests." },
} satisfies Record<string, Record<Lang, string>>;

export type Key = keyof typeof dict;

export function t(lang: Lang, key: Key): string {
  return dict[key][lang] ?? dict[key].es;
}

/** obj[field + "_" + lang], con respaldo al español si falta la traducción. */
export function pick<T extends object>(obj: T, field: string, lang: Lang): string {
  const o = obj as Record<string, unknown>;
  const v = o[`${field}_${lang}`];
  return typeof v === "string" && v.trim() ? v : String(o[`${field}_es`] ?? "");
}

export function detectLang(stored: string | null, navigatorLang: string | undefined): Lang {
  if (stored === "es" || stored === "en") return stored;
  return navigatorLang?.toLowerCase().startsWith("en") ? "en" : "es";
}
