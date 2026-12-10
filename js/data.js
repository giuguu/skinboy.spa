/* =====================================================================
   SkinBody Spa — DATOS INICIALES
   ---------------------------------------------------------------------
   Todo lo que aparece aquí se puede modificar después desde el
   Panel de Administración (admin.html), sin tocar código.

   IMÁGENES: cada imagen apunta a un archivo dentro de la carpeta /img.
   Para cambiar una foto basta con guardar tu fotografía con el MISMO
   nombre (por ejemplo img/servicios/limpieza-profunda.jpg) o subirla
   desde el panel de administración. Mientras el archivo no exista se
   muestra un recuadro beige indicando el nombre que debe tener.
   ===================================================================== */

const DEFAULT_DATA = {
  version: 1,

  /* ---------- Configuración general ---------- */
  settings: {
    spaName: "SkinBody Spa",
    heroTitle: "Tu piel, tu cuerpo, tu momento",
    heroSubtitle: "Tratamientos faciales y corporales con atención personalizada en Santiago y La Serena.",
    heroImage: "img/hero.jpg",
    heroImage2: "img/inicio-facial.jpg",      // foto redonda pequeña de la portada
    aboutImage: "img/instalaciones.jpg",
    whyImage1: "img/galeria/instalaciones-2.jpg", // sección "¿Por qué SkinBody?"
    whyImage2: "img/inicio-productos.jpg",
    ctaImage: "img/inicio-cta.jpg",           // fondo del banner "Tu piel merece lo mejor"
    aboutText: "En SkinBody Spa creemos que cada piel y cada cuerpo son únicos. Por eso evaluamos cada caso de forma personalizada y trabajamos con tecnología y productos profesionales para lograr resultados reales, en un espacio cálido, tranquilo y pensado para ti.",
    whatsapp: "56900000000",              // número con código de país, sin + ni espacios
    whatsappMessage: "Hola SkinBody Spa, tengo una consulta 😊",
    instagram: "https://instagram.com/",
    facebook: "https://facebook.com/",
    tiktok: "https://tiktok.com/",
    email: "contacto@skinbodyspa.cl",
    depositAmount: 5000,                  // abono obligatorio para reservar
    holdMinutes: 15,                      // minutos que la hora queda bloqueada mientras la clienta paga
    slotStep: 30,                         // cada cuántos minutos se ofrecen horarios
    minAdvanceMinutes: 60,                // anticipación mínima para reservar online
    reviewsAutoPublish: false             // false = las reseñas web esperan aprobación
  },

  /* ---------- 1. Sucursales ---------- */
  branches: [
    {
      id: "santiago",
      name: "Santiago",
      address: "Av. Ejemplo 1234, Of. 56, Providencia, Santiago",
      mapUrl: "https://maps.google.com/?q=Providencia+Santiago",
      open: "10:00",
      close: "19:00",
      weekdays: [1, 2, 3, 4, 5, 6],        // 0=domingo, 1=lunes … 6=sábado
      boxes: 1,                            // ¡un solo box! (punto 5 del requerimiento)
      image: "img/sucursal-santiago.jpg",
      closedDates: []
    },
    {
      id: "laserena",
      name: "La Serena",
      address: "Calle Ejemplo 567, La Serena",
      mapUrl: "https://maps.google.com/?q=La+Serena",
      open: "10:00",
      close: "19:00",
      weekdays: [1, 2, 3, 4, 5, 6],
      boxes: 1,
      image: "img/sucursal-laserena.jpg",
      closedDates: []
    }
  ],

  /* ---------- 4. Profesionales ---------- */
  professionals: [
    {
      id: "pro-directora",
      name: "Directora SkinBody",
      title: "Cosmetóloga · Fundadora",
      bio: "Fundadora de SkinBody Spa. Especialista en tratamientos faciales y corporales.",
      photo: "img/profesionales/directora.jpg",
      branches: ["santiago", "laserena"],
      role: "admin",
      pin: "1234",
      active: true
    },
    {
      id: "pro-santiago",
      name: "Profesional Santiago",
      title: "Cosmetóloga",
      bio: "Próximamente se incorpora a nuestro equipo en Santiago.",
      photo: "img/profesionales/profesional-santiago.jpg",
      branches: ["santiago"],
      role: "pro",
      pin: "2222",
      active: true
    },
    {
      id: "pro-laserena",
      name: "Profesional La Serena",
      title: "Cosmetóloga",
      bio: "Parte de nuestro equipo en La Serena.",
      photo: "img/profesionales/profesional-laserena.jpg",
      branches: ["laserena"],
      role: "pro",
      pin: "3333",
      active: true
    }
  ],

  /* ---------- 6. Disponibilidad independiente por sucursal ----------
     Clave: "idProfesional|idSucursal"
     mode:  "always"    -> disponible todos los días hábiles
            "monthDays" -> disponible sólo entre fromDay y toDay de cada mes
            "never"     -> no disponible (salvo excepciones "open")
     exceptions: rangos de fechas que bloquean ("block") o habilitan ("open")
  ------------------------------------------------------------------- */
  availability: {
    "pro-directora|santiago": { mode: "monthDays", fromDay: 11, toDay: 31, weekdays: [1,2,3,4,5,6], start: "10:00", end: "19:00", exceptions: [] },
    "pro-directora|laserena": { mode: "monthDays", fromDay: 1,  toDay: 10, weekdays: [1,2,3,4,5,6], start: "10:00", end: "19:00", exceptions: [] },
    "pro-santiago|santiago":  { mode: "always", fromDay: 1, toDay: 31, weekdays: [1,2,3,4,5,6], start: "10:00", end: "19:00", exceptions: [] },
    "pro-laserena|laserena":  { mode: "always", fromDay: 1, toDay: 31, weekdays: [1,2,3,4,5,6], start: "10:00", end: "19:00", exceptions: [] }
  },

  /* ---------- 2. Servicios y tratamientos ---------- */
  categories: [
    { id: "limpiezas", name: "Limpiezas faciales", image: "img/servicios/limpieza-profunda.jpg", description: "Todas nuestras variedades de limpieza para cada tipo de piel." },
    { id: "faciales",  name: "Tratamientos faciales", image: "img/servicios/dermapen.jpg", description: "Dermapen, peeling, radiofrecuencia y más." },
    { id: "corporales", name: "Tratamientos corporales", image: "img/inicio-corporal.jpg", description: "Sesiones individuales, evaluaciones, tratamientos y packs." }
  ],

  services: [
    // Limpiezas faciales
    { id: "s-limp-basica", category: "limpiezas", type: "Limpieza", name: "Limpieza facial básica", price: 25000, duration: 60, sessions: 1,
      description: "Ideal para mantener la piel sana y luminosa.",
      includes: ["Diagnóstico de piel", "Doble limpieza", "Exfoliación", "Vapor ozono", "Extracción suave", "Mascarilla", "Protector solar"],
      image: "img/servicios/limpieza-basica.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-limp-profunda", category: "limpiezas", type: "Limpieza", name: "Limpieza facial profunda", price: 35000, duration: 75, sessions: 1,
      description: "Limpieza completa con extracción de comedones y alta frecuencia.",
      includes: ["Diagnóstico de piel", "Doble limpieza", "Peeling ultrasónico", "Extracción profunda", "Alta frecuencia", "Mascarilla según tipo de piel", "Hidratación + FPS"],
      image: "img/servicios/limpieza-profunda.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-limp-acne", category: "limpiezas", type: "Limpieza", name: "Limpieza para piel acneica", price: 38000, duration: 75, sessions: 1,
      description: "Protocolo especial para pieles grasas o con tendencia acneica.",
      includes: ["Limpieza seborreguladora", "Extracción", "Alta frecuencia", "Mascarilla purificante", "Hidratación oil-free"],
      image: "img/servicios/limpieza-acne.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-limp-hidra", category: "limpiezas", type: "Limpieza", name: "Limpieza + hidratación profunda", price: 40000, duration: 75, sessions: 1,
      description: "Limpieza profunda con ampolla y mascarilla hidratante.",
      includes: ["Limpieza profunda", "Ampolla de ácido hialurónico", "Masaje facial", "Mascarilla hidratante", "Protector solar"],
      image: "img/servicios/limpieza-hidratacion.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-limp-dermaplaning", category: "limpiezas", type: "Limpieza", name: "Limpieza + dermaplaning", price: 45000, duration: 90, sessions: 1,
      description: "Exfoliación mecánica que deja la piel suave y uniforme.",
      includes: ["Limpieza profunda", "Dermaplaning", "Mascarilla calmante", "Hidratación + FPS"],
      image: "img/servicios/limpieza-dermaplaning.jpg", branches: ["santiago", "laserena"], active: true },

    // Tratamientos faciales
    { id: "s-dermapen", category: "faciales", type: "Tratamiento", name: "Dermapen", price: 55000, duration: 60, sessions: 1,
      description: "Microagujas para estimular colágeno: cicatrices, poros y textura.",
      includes: ["Limpieza previa", "Dermapen con activo", "Mascarilla calmante", "Indicaciones post tratamiento"],
      image: "img/servicios/dermapen.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-peeling", category: "faciales", type: "Tratamiento", name: "Peeling químico", price: 45000, duration: 45, sessions: 1,
      description: "Renovación celular para manchas, textura y luminosidad.",
      includes: ["Evaluación", "Limpieza", "Aplicación de peeling", "Neutralización", "Protector solar"],
      image: "img/servicios/peeling.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-rf-facial", category: "faciales", type: "Tratamiento", name: "Radiofrecuencia facial", price: 35000, duration: 45, sessions: 1,
      description: "Efecto tensor y reafirmante, estimula colágeno y elastina.",
      includes: ["Limpieza", "Radiofrecuencia", "Masaje", "Hidratación"],
      image: "img/servicios/radiofrecuencia-facial.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-vitc", category: "faciales", type: "Tratamiento", name: "Tratamiento vitamina C", price: 38000, duration: 60, sessions: 1,
      description: "Antioxidante e iluminador para pieles opacas.",
      includes: ["Limpieza", "Exfoliación", "Vitamina C", "Mascarilla", "Protector solar"],
      image: "img/servicios/vitamina-c.jpg", branches: ["santiago", "laserena"], active: true },

    // Tratamientos corporales
    { id: "s-eval-corporal", category: "corporales", type: "Evaluación", name: "Evaluación corporal", price: 10000, duration: 30, sessions: 1,
      description: "Evaluación personalizada para definir tu plan de tratamiento.",
      includes: ["Entrevista", "Medición", "Plan de tratamiento recomendado"],
      image: "img/servicios/evaluacion-corporal.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-masaje-reductor", category: "corporales", type: "Sesión individual", name: "Masaje reductor", price: 28000, duration: 60, sessions: 1,
      description: "Moldea la figura y ayuda a reducir medidas.",
      includes: ["Masaje reductor", "Productos reductores"],
      image: "img/servicios/masaje-reductor.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-drenaje", category: "corporales", type: "Sesión individual", name: "Drenaje linfático", price: 30000, duration: 60, sessions: 1,
      description: "Disminuye retención de líquidos y mejora la circulación.",
      includes: ["Drenaje linfático manual"],
      image: "img/servicios/drenaje-linfatico.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-rf-corporal", category: "corporales", type: "Tratamiento", name: "Radiofrecuencia corporal", price: 32000, duration: 45, sessions: 1,
      description: "Reafirma la piel y mejora la flacidez.",
      includes: ["Radiofrecuencia corporal", "Masaje de cierre"],
      image: "img/servicios/radiofrecuencia-corporal.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-pack-reductor", category: "corporales", type: "Pack", name: "Pack reductor 10 sesiones", price: 250000, duration: 60, sessions: 10,
      description: "Plan completo de 10 sesiones combinando técnicas reductoras.",
      includes: ["10 sesiones", "Evaluación inicial", "Control de medidas"],
      image: "img/servicios/pack-reductor.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "s-pack-rf", category: "corporales", type: "Pack", name: "Pack radiofrecuencia 6 sesiones", price: 165000, duration: 45, sessions: 6,
      description: "6 sesiones de radiofrecuencia corporal para resultados visibles.",
      includes: ["6 sesiones", "Control de avance"],
      image: "img/servicios/pack-radiofrecuencia.jpg", branches: ["santiago", "laserena"], active: true }
  ],

  /* ---------- Promociones ---------- */
  promotions: [
    { id: "promo-1", title: "Primera limpieza -15%", description: "Si es tu primera visita, obtén un 15% de descuento en cualquier limpieza facial.",
      image: "img/promociones/promo-1.jpg", branches: ["santiago", "laserena"], active: true },
    { id: "promo-2", title: "Pack corporal + evaluación gratis", description: "Al contratar cualquier pack corporal, tu evaluación es gratis.",
      image: "img/promociones/promo-2.jpg", branches: ["santiago", "laserena"], active: true }
  ],

  /* ---------- Galería (trabajos, tratamientos, instalaciones, resultados) ---------- */
  gallery: [
    { id: "g1", title: "Nuestro box", category: "Instalaciones", image: "img/galeria/instalaciones-1.jpg" },
    { id: "g2", title: "Recepción", category: "Instalaciones", image: "img/galeria/instalaciones-2.jpg" },
    { id: "g3", title: "Limpieza facial", category: "Tratamientos", image: "img/galeria/tratamiento-1.jpg" },
    { id: "g4", title: "Dermapen", category: "Tratamientos", image: "img/galeria/tratamiento-2.jpg" },
    { id: "g5", title: "Antes y después", category: "Resultados", image: "img/galeria/resultado-1.jpg" },
    { id: "g6", title: "Antes y después", category: "Resultados", image: "img/galeria/resultado-2.jpg" }
  ],

  /* ---------- 7. Reseñas ---------- */
  reviews: [
    { id: "r1", name: "Francisca M.", service: "Limpieza facial profunda", rating: 5, text: "Excelente atención, mi piel quedó increíble. El lugar es precioso y muy tranquilo.", approved: true, source: "manual" },
    { id: "r2", name: "Javiera R.", service: "Pack reductor 10 sesiones", rating: 5, text: "Vi resultados desde la tercera sesión. Súper profesionales y puntuales.", approved: true, source: "manual" },
    { id: "r3", name: "Constanza P.", service: "Dermapen", rating: 5, text: "Me explicaron todo el procedimiento y los cuidados. ¡Mis marcas de acné han mejorado muchísimo!", approved: true, source: "manual" }
  ],

  /* ---------- Datos operativos (se llenan con el uso) ---------- */
  bookings: [],
  blocks: [],          // bloqueos manuales de horas
  clients: [],
  notifications: []
};
