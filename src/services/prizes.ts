import { isAdmin } from '@/utils/admin'
import { supabaseAdmin } from '@/supabase-admin'

// Solo servidor: depende de astro:env/server, así que la build falla si algo del cliente lo importa.
// Premios de la edición 2026, uno por casilla: deben coincidir con las bases legales
export interface Prize {
  title: string
  category: string
  description: string
  details: { title: string; items: string[] }[]
  conditions: string[]
}

const PRIZES: Prize[] = [
  {
    title: 'El simulador de conducción definitivo',
    category: 'Equipamiento Pro',
    description: 'Un simulador de conducción de altas prestaciones, diseñado para disfrutar de una experiencia de conducción virtual.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Un sistema completo de simulación compuesto por estructura o cockpit, asiento, volante, pedales y accesorios de conducción.',
          'Fanatec CSL Cockpit + CSL DD 5 Nm Ready2Race – Pack.',
        ],
      },
    ],
    conditions: [
      'El premio se entregará en España, en la dirección indicada por el ganador.',
      'La instalación, montaje y configuración no estarán incluidos salvo indicación expresa en la descripción definitiva.',
      'El espacio necesario para utilizar el simulador será responsabilidad del ganador.',
      'El premio no incluye ordenador, consola ni pantalla, salvo que formen parte expresamente del pack indicado.',
    ],
  },
  {
    title: 'Pack Pokémon TCG',
    category: 'Drops Épicos',
    description: 'Un lote de productos oficiales de Pokémon Trading Card Game (TCG), destinado a aficionados y coleccionistas.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Una selección de productos Pokémon TCG originales, nuevos y precintados.',
          'Referencias y cantidades: pack valorado en 500 €.',
        ],
      },
    ],
    conditions: [
      'Los productos se entregarán según la composición definitiva anunciada.',
      'No se garantiza la obtención de cartas concretas, raras o de un valor determinado al abrir sobres, al tratarse de contenido aleatorio.',
    ],
  },
  {
    title: 'Apple Watch Ultra 3',
    category: 'Tu mejor Versión',
    description: 'Un Apple Watch Ultra 3.',
    details: [{ title: 'Incluye', items: ['Un Apple Watch Ultra 3 nuevo, en su embalaje original.'] }],
    conditions: [
      'El color, la talla de correa y otras características se concretarán en la descripción definitiva.',
      'La cobertura estará sujeta a las condiciones contractuales del proveedor y a los requisitos de activación y elegibilidad correspondientes.',
    ],
  },
  {
    title: 'Una noche privada en un observatorio para dos',
    category: 'Planes Increíbles',
    description: 'Una experiencia de observación astronómica privada para dos (2) personas en un observatorio.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Acceso a una sesión privada de observación astronómica.',
          'Experiencia guiada por personal especializado.',
          'Alojamiento para dos personas.',
        ],
      },
    ],
    conditions: [
      'La fecha dependerá de la disponibilidad del observatorio y de las condiciones meteorológicas.',
      'Si las condiciones impiden la observación, se acordará una nueva fecha conforme a las condiciones del proveedor.',
      'Los desplazamientos y demás gastos no especificados quedan excluidos.',
    ],
  },
  {
    title: 'Vive La Velada para dos',
    category: 'Gigante Noble',
    description: 'Una experiencia especial para dos (2) personas en una edición de La Velada del Año que se celebre durante 2027.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Acceso al evento para dos personas.',
          'Una experiencia especial vinculada a la celebración del evento.',
          'La edición, fecha y localidad se comunicarán conforme al calendario oficial del organizador.',
        ],
      },
    ],
    conditions: [
      'El premio estará sujeto a la celebración efectiva del evento, sus normas de acceso, restricciones organizativas y disponibilidad.',
      'El acceso a camerinos, zonas restringidas, encuentros con participantes o con Ibai Llanos y otras actividades adicionales únicamente estará incluido cuando se confirme expresamente.',
      'No se incluyen gastos de transporte, desplazamiento, alojamiento, dietas ni otros gastos personales.',
      'En caso de cancelación definitiva del evento o imposibilidad justificada de ofrecer la experiencia, SALAD BRANDS podrá sustituir el premio por otro de características similares y valor económico equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'F1 Hospitality de Madrid para dos',
    category: 'Planes Increíbles',
    description:
      'Una experiencia VIP de hospitalidad oficial para dos (2) personas en el Gran Premio de España de Fórmula 1 de 2027, que se celebrará en el circuito MADRING de Madrid.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Dos (2) entradas con el paquete oficial de hospitalidad La Terminal, con acceso durante dos días: sábado 11 y domingo 12 de septiembre de 2027.',
          'Acceso a la tribuna exclusiva de La Terminal, ubicada junto a las curvas 18 y 19 del circuito MADRING.',
          'Servicio de restauración durante las jornadas de acceso, incluyendo desayuno, almuerzo, aperitivos y bebidas conforme a las condiciones del paquete oficial.',
          'Acceso a las zonas de entretenimiento, simuladores, exposiciones y actividades incluidas en La Terminal.',
        ],
      },
    ],
    conditions: [
      'Las entradas estarán sujetas a las condiciones del organizador oficial y del proveedor autorizado.',
      'El premio incluye exclusivamente los accesos y servicios correspondientes al paquete de hospitalidad contratado.',
      'No se incluyen acceso al paddock, encuentros con pilotos, visitas a boxes ni otras experiencias adicionales salvo confirmación expresa.',
      'No se incluyen vuelos, alojamiento, transporte, desplazamientos ni gastos personales.',
      'En caso de cancelación o imposibilidad justificada de celebración del evento, SALAD BRANDS podrá ofrecer una experiencia alternativa de características similares y valor económico equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'Todo tu entretenimiento durante un año',
    category: 'Drops Épicos',
    description: 'Un paquete de tres (3) suscripciones a servicios de entretenimiento digital durante doce (12) meses.',
    details: [
      {
        title: 'Incluye',
        items: [
          'DAZN Premium: suscripción de doce (12) meses.',
          'Disney+ Premium: suscripción de doce (12) meses.',
          'Spotify Premium Individual: suscripción de doce (12) meses.',
        ],
      },
    ],
    conditions: [
      'Las suscripciones tendrán una duración de doce (12) meses cada una, a partir de su activación, conforme a las condiciones de cada proveedor.',
      'Los servicios podrán requerir la creación de cuentas personales, métodos de pago válidos, dispositivos compatibles, conexión a internet y la aceptación de las condiciones de uso de cada plataforma.',
      'SALAD BRANDS asumirá exclusivamente el coste correspondiente a los doce (12) meses de suscripción de los planes indicados.',
      'No se incluyen compras adicionales, contenidos de pago por visión, alquileres, consumos extraordinarios ni otros servicios no incluidos en los planes contratados.',
      'Las renovaciones posteriores al periodo premiado no estarán cubiertas por SALAD BRANDS. Cualquier renovación automática y su eventual cancelación se regirán por las condiciones del proveedor, que se comunicarán al ganador.',
      'La disponibilidad del contenido estará sujeta al catálogo, las condiciones y las restricciones territoriales de cada plataforma.',
    ],
  },
  {
    title: 'Maldivas para dos',
    category: 'Planes Increíbles',
    description: 'Un viaje para dos (2) personas a las islas Maldivas.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Vuelos de ida y vuelta desde Madrid o Barcelona, en clase turista.',
          'Seis (6) noches de alojamiento en un hotel o resort de categoría mínima de 4 estrellas o equivalente, en régimen de alojamiento y desayuno.',
          'Traslados de ida y vuelta entre el aeropuerto de llegada en Maldivas y el hotel o resort, mediante el transporte organizado por el proveedor.',
        ],
      },
    ],
    conditions: [
      'El premio podrá disfrutarse hasta el 31 de diciembre de 2027.',
      'Las fechas de viaje estarán sujetas a disponibilidad de vuelos, del proveedor y del alojamiento. Quedan excluidas las fechas de alta ocupación o temporada especial que se indiquen expresamente en las condiciones de reserva.',
      'La reserva deberá solicitarse con una antelación mínima de cuatro (4) meses respecto a la fecha de salida deseada.',
      'El desplazamiento hasta el aeropuerto de salida en Madrid o Barcelona será responsabilidad de los ganadores.',
      'Quedan excluidos los gastos personales, comidas y bebidas no incluidas en el régimen contratado, excursiones, visados, seguros de viaje, tasas turísticas y cualquier otro servicio no expresamente incluido en el premio.',
      'En caso de indisponibilidad, cancelación o imposibilidad sobrevenida por causas justificadas, SALAD BRANDS podrá ofrecer un viaje alternativo de características similares y valor equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'Patinete eléctrico top',
    category: 'Equipamiento Pro',
    description: 'Un patinete eléctrico de altas prestaciones para movilidad personal.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Un (1) patinete eléctrico Segway Ninebot MAX G3 E, nuevo y en su embalaje original.',
          'Pantalla TFT a color, ruedas de 11 pulgadas y sistema de frenado de disco delantero y trasero.',
          'Batería integrada y sistema de carga original suministrado por el fabricante.',
          'Accesorios estándar incluidos de fábrica.',
        ],
      },
    ],
    conditions: [
      'El premio se entregará en España, en la dirección indicada por el ganador.',
      'La autonomía indicada corresponde a condiciones de ensayo del fabricante y podrá variar según el peso del usuario, la velocidad, el terreno, la temperatura y las condiciones de utilización.',
      'No se incluyen casco, ropa de protección, candados, seguros, mantenimiento, reparaciones ni accesorios adicionales no suministrados de serie.',
      'El ganador será responsable de cumplir la normativa vigente de circulación de vehículos de movilidad personal, incluidos los requisitos de registro, identificación y aseguramiento que resulten exigibles.',
      'La garantía del producto estará sujeta a la normativa de consumo aplicable.',
      'En caso de indisponibilidad sobrevenida del modelo indicado, SALAD BRANDS podrá ofrecer un patinete eléctrico de características similares y valor económico equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'Set de LEGO valorado en 3.000 €',
    category: 'Drops Épicos',
    description: 'Un lote de sets LEGO originales, con un valor comercial conjunto de tres mil euros (3.000 €).',
    details: [
      {
        title: 'Incluye',
        items: [
          'Una selección de sets LEGO nuevos y precintados, cuya composición será comunicada por SALAD BRANDS en la descripción definitiva.',
        ],
      },
    ],
    conditions: [
      'El valor conjunto del lote será de 3.000 €, calculado según los precios de venta al público de referencia especificados por el Organizador.',
      'Podrán sustituirse referencias individuales que dejen de estar disponibles por otras de valor equivalente o superior, sin reducir el valor total comprometido.',
    ],
  },
  {
    title: 'Cine privado para ti y tus amigos',
    category: 'Planes Increíbles',
    description:
      'Una sesión privada de cine para el ganador y sus amigos o familiares, en una sala de cine situada en España, reservada en exclusiva para disfrutar de una película.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Reserva exclusiva de una sala de cine durante una (1) sesión.',
          'Acceso para el ganador y hasta 20 acompañantes.',
          'Proyección de una película seleccionada entre los títulos disponibles y autorizados por el operador.',
          'Uso de las instalaciones y equipamiento audiovisual de la sala durante la sesión contratada.',
        ],
      },
    ],
    conditions: [
      'El premio podrá disfrutarse durante el año 2027, sujeto a disponibilidad del proveedor.',
      'La reserva deberá solicitarse con una antelación mínima de dos (2) meses respecto a la fecha deseada.',
      'SALAD BRANDS seleccionará el cine y la sala entre los establecimientos disponibles en España que ofrezcan este servicio, respetando las características esenciales del premio.',
      'La elección de la película estará limitada al catálogo autorizado por el proveedor. No se garantiza el estreno ni la proyección de una película concreta.',
      'La fecha, horario y ubicación estarán sujetos a disponibilidad y a las condiciones del operador.',
      'No se incluyen desplazamientos, aparcamiento, comida, bebidas, servicios de restauración ni otros gastos personales.',
      'Los asistentes deberán respetar las normas de acceso, comportamiento y seguridad del establecimiento.',
    ],
  },
  {
    title: 'Art Toy 1/1 firmado por Ibai Llanos',
    category: 'Gigante Noble',
    description: 'Una pieza artística exclusiva tipo Art Toy, edición única 1/1, firmada por Ibai Llanos.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Una figura o pieza artística de edición única.',
          'Firma de Ibai Llanos.',
          'Certificado de autenticidad.',
          'Autor, materiales y dimensiones.',
        ],
      },
    ],
    conditions: [
      'Se entregará la pieza física descrita, sin transmisión de derechos de propiedad intelectual, explotación comercial, imagen o reproducción.',
      'No se garantiza su valoración futura ni su posible revalorización en el mercado del coleccionismo.',
    ],
  },
  {
    title: 'Un año para aprender lo que quieras',
    category: 'Tu mejor Versión',
    description:
      'Un programa de formación online por un valor máximo de setecientos euros (700 €), para que el ganador pueda acceder a cursos y contenidos educativos durante un periodo de hasta doce (12) meses.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Plataforma o proveedor educativo.',
          'Plan de acceso o presupuesto formativo.',
          'Duración máxima: doce (12) meses.',
        ],
      },
    ],
    conditions: [
      'El premio estará limitado al catálogo y servicios incluidos en la modalidad contratada.',
      'Quedan excluidos títulos oficiales, certificaciones adicionales, matrículas, materiales y servicios no expresamente incluidos.',
      'La disponibilidad de cursos dependerá del proveedor.',
    ],
  },
  {
    title: 'Tu año de sneakers: 2.000 € en zapatillas',
    category: 'Drops Épicos',
    description: 'Dos mil euros (2.000 €) para adquirir zapatillas deportivas.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Tarjetas Regalo digitales Foot Locker por un importe total acumulado de 2.000 €.',
          'Posibilidad de adquirir zapatillas de las marcas y modelos disponibles en Foot Locker España.',
          'Libertad para utilizar el saldo en distintas compras, hasta agotarlo, conforme a las condiciones del emisor.',
        ],
      },
    ],
    conditions: [
      'Las Tarjetas Regalo podrán utilizarse en tiendas físicas Foot Locker de España y en su tienda online española, conforme a las condiciones del emisor.',
      'Las tarjetas no tienen fecha de caducidad, de acuerdo con las condiciones vigentes del emisor.',
      'El ganador será responsable de seleccionar los productos, tallas y modelos, y de gestionar directamente sus compras.',
      'Los artículos estarán sujetos a disponibilidad de existencias, tallas y precios establecidos por Foot Locker.',
      'Las tarjetas podrán utilizarse en diferentes transacciones, sin necesidad de consumir su saldo en una única compra.',
      'Las tarjetas no podrán canjearse por dinero en efectivo ni utilizarse para adquirir otras tarjetas regalo.',
      'Una vez entregadas, la custodia y utilización de las tarjetas corresponderá al ganador. En caso de pérdida o robo, se aplicarán las condiciones del emisor.',
      'SALAD BRANDS no asumirá gastos adicionales al importe total de las tarjetas entregadas, sin perjuicio de sus obligaciones legales y fiscales conforme a las bases de la promoción.',
    ],
  },
  {
    title: 'Moto eléctrica NIU RQi Sport',
    category: 'Equipamiento Pro',
    description:
      'Una motocicleta eléctrica NIU RQi Sport, 100 % eléctrica, con una velocidad máxima de 110 km/h, autonomía aproximada de 95 a 105 km y sistema de doble batería extraíble.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Una (1) motocicleta eléctrica NIU RQi Sport nueva.',
          'Dos baterías extraíbles originales y cargador suministrado por el fabricante.',
          'Equipamiento de serie, incluyendo frenos ABS, control de tracción y pantalla digital TFT.',
          'Impuestos de adquisición, gastos de matriculación y puesta a disposición del vehículo en España.',
        ],
      },
    ],
    conditions: [
      'La motocicleta se entregará nueva y matriculada en España, a nombre del ganador, a través del concesionario o distribuidor designado por SALAD BRANDS.',
      'El color y los acabados estarán sujetos a disponibilidad del fabricante o concesionario.',
      'El ganador deberá disponer del permiso de conducción legalmente exigible para utilizar la motocicleta. La ausencia de dicho permiso no dará derecho a sustituir el premio por dinero en efectivo.',
      'El premio no incluye seguro obligatorio de circulación, casco, guantes, ropa de protección, accesorios adicionales, mantenimiento, recargas eléctricas ni otros gastos posteriores a la entrega.',
      'El ganador deberá facilitar la documentación necesaria para la matriculación y entrega del vehículo.',
      'En caso de indisponibilidad sobrevenida del modelo indicado, SALAD BRANDS podrá ofrecer otra motocicleta eléctrica de características similares y valor económico equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'Coche tipo MINI',
    category: 'Drops Épicos',
    description:
      'Coche MINI Cooper E, 100 % eléctrico, 3 puertas, 184 CV (135 kW) y 300 km de autonomía. Transmisión 1-speed-automático.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Vehículo MINI Cooper E.',
          'Cargador eléctrico MINI Wallbox.',
          'Impuestos y gastos de matriculación.',
          'No incluye la instalación del cargador (MINI Wallbox).',
        ],
      },
    ],
    conditions: [
      'El vehículo se entregará matriculado en España, a nombre del ganador, a través del concesionario o distribuidor designado por SALAD BRANDS.',
      'El color y los acabados estarán sujetos a disponibilidad del fabricante o concesionario.',
      'El premio incluye el cargador MINI Wallbox, pero no su instalación, adaptación eléctrica, permisos ni gastos asociados.',
      'No se incluyen seguro obligatorio de circulación, mantenimiento, recargas eléctricas ni gastos posteriores a la entrega.',
      'El ganador deberá facilitar la documentación necesaria para la matriculación y transferencia del vehículo.',
      'En caso de indisponibilidad sobrevenida del modelo, SALAD BRANDS podrá ofrecer un vehículo de características similares y valor económico equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'Semana de esquí para dos',
    category: 'Planes Increíbles',
    description:
      'Una estancia de siete (7) días y seis (6) noches para dos (2) personas en una estación de esquí situada en España, con alojamiento y forfaits incluidos.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Seis (6) noches de alojamiento para dos personas en habitación doble, en un hotel de categoría mínima de tres (3) estrellas o equivalente.',
          'Régimen de alojamiento y desayuno.',
          'Forfaits de esquí para dos (2) personas durante cinco (5) días.',
          'Acceso a las pistas y remontes de la estación seleccionada, conforme a las condiciones del forfait contratado.',
        ],
      },
    ],
    conditions: [
      'El premio podrá disfrutarse durante la temporada de esquí 2026-2027, hasta el cierre de la estación seleccionada.',
      'La reserva deberá solicitarse con una antelación mínima de dos (2) meses respecto a la fecha de llegada deseada.',
      'La estación de esquí y el alojamiento serán seleccionados por SALAD BRANDS entre las opciones disponibles en territorio español, respetando las características esenciales del premio.',
      'Las fechas estarán sujetas a disponibilidad de alojamiento, apertura de las instalaciones y condiciones meteorológicas y operativas de la estación.',
      'El premio no incluye desplazamientos hasta la estación de esquí, transporte local, alquiler o adquisición de material de esquí o snowboard, ropa técnica o de abrigo, botas, esquís, tablas, bastones, cascos, guantes, gafas, protecciones ni cualquier otro elemento de equipación personal necesario para realizar la actividad.',
      'Tampoco se incluyen clases de esquí, seguros de esquí, comidas y bebidas no comprendidas en el régimen contratado, actividades adicionales ni otros gastos personales o servicios no expresamente indicados en la descripción del premio.',
      'Los ganadores serán responsables de disponer, por sus propios medios y a su cargo, de toda la ropa, material y equipamiento necesarios para disfrutar de la experiencia, cumpliendo los requisitos de seguridad establecidos por la estación de esquí.',
      'Los participantes deberán respetar las normas de seguridad de la estación y cumplir las condiciones de acceso y utilización de las instalaciones.',
      'En caso de cierre de pistas, falta de nieve o imposibilidad justificada de disfrutar la actividad, SALAD BRANDS podrá ofrecer otras fechas o una estación alternativa de características similares y valor equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'iPhone Duo',
    category: 'Equipamiento Pro',
    description:
      'Un smartphone Apple iPhone Duo de 256 GB, con diseño plegable, pantalla OLED Super Retina XDR de 7,6 pulgadas, chip A20 Pro y conectividad 5G.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Un (1) Apple iPhone Duo de 256 GB de almacenamiento.',
          'Color blanco estelar o cielo nocturno, según disponibilidad.',
          'Dispositivo nuevo, en su embalaje original, con los accesorios estándar suministrados por el fabricante.',
        ],
      },
    ],
    conditions: [
      'El premio se entregará en España, en la dirección indicada por el ganador.',
      'El color del dispositivo estará sujeto a disponibilidad en el momento de la adquisición.',
      'En caso de falta de disponibilidad del modelo indicado, SALAD BRANDS podrá sustituirlo por otro dispositivo de características y valor equivalentes o superiores, conforme a las bases legales de la promoción.',
      'No se incluyen contratos de telefonía, líneas móviles, tarifas de datos, seguros adicionales, fundas ni accesorios no suministrados de serie por el fabricante.',
      'La garantía y el servicio técnico estarán sujetos a la normativa de consumo vigente y a las condiciones de garantía del fabricante.',
    ],
  },
  {
    title: 'Vive una experiencia de fútbol de Primera División',
    category: 'Planes Increíbles',
    description:
      'Una experiencia de fútbol para asistir a un partido de un equipo de la Primera División española, con un valor máximo de quinientos euros (500 €).',
    details: [
      {
        title: 'Incluye',
        items: [
          'Entradas para asistir a un partido de fútbol de Primera División española.',
          'Posibilidad de seleccionar un equipo y partido entre las opciones disponibles, hasta un importe máximo de 500 €.',
        ],
      },
    ],
    conditions: [
      'El premio podrá disfrutarse durante el año 2027, sujeto al calendario oficial de competición y a la disponibilidad de entradas.',
      'La elección del equipo, partido, estadio y categoría de las entradas estará sujeta a disponibilidad y al presupuesto máximo establecido.',
      'SALAD BRANDS gestionará la adquisición de las entradas, hasta un importe total máximo de 500 €.',
      'No se garantiza la asistencia a un equipo, partido, competición o encuentro específico.',
      'No se incluyen desplazamientos, alojamiento, comidas, bebidas ni otros gastos personales.',
      'El premio no podrá canjearse por dinero en efectivo y cualquier importe no utilizado no será reembolsable.',
      'En caso de indisponibilidad o imposibilidad justificada de realizar la experiencia, SALAD BRANDS podrá ofrecer una alternativa de características similares y valor equivalente, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'Puenting para dos',
    category: 'Planes Increíbles',
    description:
      'Una experiencia de puenting para dos (2) personas en España, mediante un bono regalo de aventura que permitirá disfrutar de la emoción de realizar un salto desde un puente en una de las ubicaciones disponibles.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Una experiencia de puenting para dos (2) personas, con un salto individual por participante.',
          'Equipamiento de seguridad necesario para realizar la actividad.',
          'Supervisión e instrucciones de monitores especializados.',
          'Bono regalo para canjear en una de las localizaciones disponibles del proveedor en España.',
        ],
      },
    ],
    conditions: [
      'El premio se entregará mediante bono regalo físico o digital, con las condiciones y periodo de validez establecidos por su emisor.',
      'El ganador será responsable de seleccionar la ubicación, gestionar la reserva y coordinar la fecha de realización de la actividad directamente con el proveedor.',
      'La experiencia estará sujeta a disponibilidad, condiciones meteorológicas y requisitos de seguridad del operador.',
      'Los participantes deberán cumplir los requisitos de edad, peso, salud y aptitud física establecidos por el operador.',
      'No se incluyen desplazamientos, alojamiento, comidas, fotografías, vídeos ni otros servicios adicionales no expresamente contemplados en el bono.',
      'SALAD BRANDS no será responsable de accidentes o perjuicios derivados de actuaciones negligentes de los participantes o del incumplimiento de las instrucciones de seguridad, salvo en los supuestos en que legalmente le corresponda responsabilidad.',
      'En caso de indisponibilidad definitiva del servicio por causas justificadas, SALAD BRANDS podrá ofrecer una experiencia alternativa de características similares y valor equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'Un finde en Canarias para ti y cuatro amigos',
    category: 'Planes Increíbles',
    description:
      'Una escapada de fin de semana a Lanzarote (Islas Canarias) para cinco (5) personas, con vuelos y alojamiento incluidos durante tres (3) días y dos (2) noches.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Vuelos de ida y vuelta para cinco (5) personas desde Madrid o Barcelona hasta Lanzarote, en clase turista.',
          'Dos (2) noches de alojamiento para cinco personas en un hotel de categoría mínima de cuatro (4) estrellas o equivalente.',
          'Alojamiento en régimen de alojamiento y desayuno.',
          'Distribución de habitaciones según disponibilidad del establecimiento, garantizando plazas de alojamiento para los cinco viajeros.',
          'Tasas aéreas obligatorias incluidas en los billetes.',
        ],
      },
    ],
    conditions: [
      'El viaje podrá disfrutarse hasta el 31 de diciembre de 2027, sujeto a disponibilidad de vuelos, alojamientos y proveedores.',
      'La reserva deberá solicitarse con una antelación mínima de cuatro (4) meses respecto a la fecha de salida deseada.',
      'La escapada se realizará preferentemente durante un fin de semana, según disponibilidad de vuelos y alojamientos.',
      'SALAD BRANDS determinará las compañías aéreas, hoteles y proveedores necesarios para organizar el viaje, respetando las características esenciales del premio.',
      'No se incluyen desplazamientos hasta el aeropuerto de salida en Madrid o Barcelona, traslados entre el aeropuerto de Lanzarote y el hotel, equipaje facturado, comidas y bebidas no comprendidas en el régimen contratado, actividades, excursiones ni gastos personales.',
      'Todos los viajeros deberán disponer de documentación válida y cumplir las condiciones de transporte y alojamiento de los proveedores.',
      'En caso de cancelación, indisponibilidad sobrevenida o imposibilidad justificada de realizar el viaje, SALAD BRANDS podrá ofrecer una alternativa de características similares y valor económico equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: '12 conciertos en un año',
    category: 'Planes Increíbles',
    description:
      'Un paquete de Tarjetas Regalo Ticketmaster por un valor total de dos mil cuatrocientos euros (2.400 €), para que el ganador pueda elegir y disfrutar de los conciertos que desee durante un periodo de doce (12) meses.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Tarjetas Regalo Ticketmaster por un importe total acumulado de 2.400 €.',
          'Libertad para seleccionar los conciertos y eventos disponibles para compra con Tarjetas Regalo en Ticketmaster España.',
          'Posibilidad de utilizar el saldo en diferentes compras hasta agotarlo o alcanzar su fecha de caducidad.',
        ],
      },
    ],
    conditions: [
      'Las Tarjetas Regalo tendrán una validez de doce (12) meses desde su activación, conforme a las condiciones del emisor.',
      'El ganador será responsable de seleccionar los eventos, gestionar sus reservas y adquirir directamente las entradas mediante Ticketmaster España.',
      'Las entradas estarán sujetas a disponibilidad, aforo, precios y condiciones establecidos por los organizadores de cada evento.',
      'El premio no garantiza la asistencia a doce conciertos concretos ni a un número mínimo de eventos. El número de conciertos dependerá del precio de las entradas seleccionadas por el ganador.',
      'Las tarjetas podrán utilizarse únicamente en eventos y servicios que admitan esta modalidad de pago en Ticketmaster España.',
      'No se incluyen desplazamientos, alojamiento, dietas ni otros gastos relacionados con la asistencia a los eventos.',
      'Las tarjetas no podrán canjearse por dinero en efectivo. El saldo no utilizado al finalizar su periodo de validez caducará conforme a las condiciones del emisor.',
      'Una vez entregadas las tarjetas, su conservación, utilización y gestión corresponderá al ganador, sin perjuicio de las garantías y derechos legalmente aplicables.',
    ],
  },
  {
    title: 'Ruta 66 en Mustang durante 17 días para dos',
    category: 'Planes Increíbles',
    description:
      'Un viaje de diecisiete (17) días para dos (2) personas por la mítica Ruta 66 de Estados Unidos, recorriendo parte del país al volante de un Ford Mustang, Chevrolet Camaro o vehículo deportivo de categoría equivalente.',
    details: [
      {
        title: 'Incluye',
        items: [
          'Vuelos internacionales de ida y vuelta desde Madrid o Barcelona, en clase turista, con equipaje facturado.',
          'Quince (15) noches de alojamiento para dos personas en habitación doble, en hoteles y moteles seleccionados a lo largo del recorrido.',
          'Alquiler de un vehículo deportivo tipo Ford Mustang o Chevrolet Camaro, o similar, durante las etapas por carretera.',
          'Seguro del vehículo con cobertura de daños y responsabilidad civil, conforme a las condiciones de la compañía de alquiler.',
          'Desayunos en los alojamientos que incluyan este servicio.',
          'Seguro básico de viaje con cobertura de asistencia médica.',
          'Itinerario de viaje y recomendaciones para recorrer los principales puntos de interés de la Ruta 66.',
        ],
      },
      {
        title: 'Itinerario previsto',
        items: [
          'El recorrido tendrá su inicio en Los Ángeles (California) y finalizará en Chicago (Illinois), pasando por Las Vegas, la zona del Gran Cañón, Arizona, Nuevo México, Texas, Oklahoma, Misuri e Illinois.',
        ],
      },
    ],
    conditions: [
      'El viaje podrá disfrutarse durante el año 2027, sujeto a disponibilidad de vuelos, hoteles, vehículos y proveedores.',
      'La reserva deberá solicitarse con una antelación mínima de cuatro (4) meses respecto a la fecha de salida deseada.',
      'SALAD BRANDS determinará los proveedores, alojamientos, compañías aéreas y empresa de alquiler de vehículos, pudiendo organizar el viaje mediante una agencia de viajes habilitada, respetando las características esenciales del premio.',
      'El conductor deberá disponer de un permiso de conducción válido y cumplir los requisitos de edad, antigüedad del permiso, documentación y garantía establecidos por la empresa de alquiler.',
      'El alquiler estará sujeto a las condiciones del proveedor, incluida la posible exigencia de tarjeta de crédito y depósito o garantía reembolsable.',
      'El modelo concreto del vehículo estará sujeto a disponibilidad, garantizando un vehículo deportivo de categoría equivalente.',
      'La distribución de las noches, etapas y alojamientos podrá adaptarse por razones operativas, manteniendo los destinos principales y la duración global del viaje.',
      'No se incluyen combustible, peajes, aparcamientos no incluidos en los alojamientos, comidas y bebidas no especificadas, excursiones, entradas a parques nacionales, actividades opcionales, gastos personales ni seguros complementarios contratados voluntariamente.',
      'Tampoco se incluyen los desplazamientos hasta el aeropuerto de salida en Madrid o Barcelona, las autorizaciones de entrada en Estados Unidos (ESTA o visado, según corresponda), las tasas locales y los posibles suplementos de alojamiento.',
      'La tasa de devolución del vehículo en una localidad distinta a la de recogida, cuando resulte aplicable, será asumida por el ganador, siempre que su importe y condiciones se hayan informado previamente.',
      'Los ganadores deberán disponer de pasaportes válidos y cumplir los requisitos migratorios exigidos por las autoridades estadounidenses.',
      'En caso de cancelación o imposibilidad sobrevenida por causas justificadas, SALAD BRANDS podrá ofrecer una alternativa de características similares y valor económico equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
  {
    title: 'Vuelta al mundo para dos, 15 días',
    category: 'Premio Legendario',
    description:
      'Un viaje de vuelta al mundo para dos (2) personas, con una duración aproximada de quince (15) días, visitando Londres (Reino Unido), Auckland (Nueva Zelanda), las islas Fiyi y Los Ángeles (Estados Unidos).',
    details: [
      {
        title: 'Incluye',
        items: [
          'Vuelos internacionales de ida y vuelta desde Madrid o Barcelona, en clase turista.',
          'Vuelos y conexiones aéreas necesarios para completar el itinerario entre los cuatro destinos.',
          'Alojamiento para dos (2) personas en habitación doble en hoteles de categoría mínima de tres (3) estrellas o equivalente.',
          'Estancias en Londres, Auckland, Fiyi y Los Ángeles, según el itinerario organizado.',
          'Seguro de viaje con las coberturas que se especifiquen en la documentación definitiva del premio.',
        ],
      },
    ],
    conditions: [
      'El viaje podrá disfrutarse durante el año 2027, sujeto a disponibilidad de vuelos, alojamientos y proveedores.',
      'La reserva deberá solicitarse con una antelación mínima de cuatro (4) meses respecto a la fecha de salida deseada.',
      'SALAD BRANDS determinará los proveedores, compañías aéreas, alojamientos y conexiones necesarios para organizar el viaje, pudiendo contratar los servicios mediante una o varias agencias de viajes o proveedores autorizados, respetando las características esenciales del premio y la normativa aplicable.',
      'El orden de visita de los destinos, la distribución de las noches y las conexiones aéreas podrán adaptarse en función de la disponibilidad y las condiciones operativas, siempre que se mantengan los cuatro destinos anunciados y una duración global equivalente.',
      'No se incluyen los desplazamientos hasta el aeropuerto de salida en Madrid o Barcelona ni los traslados entre aeropuertos y alojamientos en los destinos visitados.',
      'Quedan excluidos los gastos personales, comidas y bebidas no incluidas en el alojamiento contratado, excursiones, actividades opcionales, visados, autorizaciones electrónicas de entrada, tasas locales y cualquier otro servicio no expresamente incluido.',
      'Los ganadores deberán disponer de pasaportes válidos y cumplir los requisitos de entrada y tránsito de los países visitados.',
      'En caso de cancelación, indisponibilidad sobrevenida o imposibilidad justificada de realizar el viaje, SALAD BRANDS podrá ofrecer una alternativa de características similares y valor económico equivalente o superior, conforme a las bases legales de la promoción.',
    ],
  },
]

export const getPrize = (day: number): Prize | undefined => PRIZES[day - 1]

// Lo ve quien tiene un calendario registrado o es admin
export async function canSeePrizes(userId: string | undefined): Promise<boolean> {
  if (!userId) return false
  if (isAdmin(userId)) return true
  const { count } = await supabaseAdmin
    .from('coupons')
    .select('*', { count: 'exact', head: true })
    .eq('used_by', userId)
    .eq('is_used', true)
  return (count ?? 0) > 0
}
