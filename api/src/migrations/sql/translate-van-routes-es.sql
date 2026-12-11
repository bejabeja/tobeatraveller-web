-- ============================================================
-- Spanish version of the official routes by van in Spain and
-- Portugal (seed-van-routes.sql, seed-more-van-routes.sql), shown
-- to whoever uses the app in Spanish; the rest keep the original.
-- Safe to run again, and meant to be run again after the route
-- seeds bring back a deleted route: a route that is not there is
-- skipped, and a translation that is there is brought up to date.
-- Named to sort after the seed-*.sql files, so migrate.js applies
-- it once the routes exist.
-- ============================================================

BEGIN;

INSERT INTO itinerary_translations (itinerary_id, language, title, description, location_label)
SELECT itineraries.id, 'es', translation.title, translation.description, translation.location_label
FROM (VALUES
('a0000002-0000-0000-0000-000000000001', '7 días por la costa de Portugal en furgo: de Lisboa a Sagres', 'La costa atlántica más salvaje de Portugal, sin prisa y en furgo: unos 330 km desde Lisboa hasta el extremo suroeste de Europa, entre acantilados, playas de surf y pueblos de pescadores. Pasado el primer día las etapas son cortas y queda tiempo para los senderos de la Rota Vicentina y para bañarse. Duerme en campings o en áreas de servicio para autocaravanas (ASA): toda la costa es parque natural y pernoctar en furgo en cualquier otro sitio puede costarte una multa.', 'Costa Vicentina, Portugal'),
('a0000002-0000-0000-0000-000000000002', '5 días en Cabo de Gata en furgo: calas del desierto y sol de invierno', 'El rincón más seco de Europa es la escapada en furgo para febrero: días de invierno suaves y soleados, calas volcánicas y pueblos blancos, unos 180 km de Almería a Mojácar. Toda la costa es el Parque Natural Cabo de Gata-Níjar, donde no se puede dormir en furgo fuera de los campings, así que la ruta se mueve entre los campings de San José y Las Negras.', 'Parque Natural Cabo de Gata-Níjar, Almería, España'),
('a0000002-0000-0000-0000-000000000008', '7 días por Asturias en furgo: pueblos marineros, sidra y Picos de Europa', 'La España verde en furgo, de la costa a la montaña: pueblos marineros en calas, sidra escanciada desde lo alto y las cumbres de caliza de los Picos de Europa, unos 400 km de Oviedo a Llanes. Junio y septiembre tienen días largos y menos gente. En España una furgo puede pasar la noche aparcada donde se permite aparcar, siempre que no saque nada (ni toldo ni sillas), pero muchos ayuntamientos lo prohíben: mira las señales o usa campings y áreas de autocaravanas.', 'Asturias, España'),
('a0000002-0000-0000-0000-000000000009', '6 días por Galicia en furgo: de las Rías Baixas a la Costa da Morte', 'Galicia en furgo: las rías resguardadas con su marisco y su albariño, Santiago de Compostela y la salvaje Costa da Morte, donde el Camino acaba en el mar, unos 400 km de Vigo a A Coruña. A finales del verano el mar está más templado, y el tiempo cambia rápido todo el año: lleva ropa de abrigo. En España una furgo puede pasar la noche aparcada donde se permite aparcar, siempre que no saque nada (ni toldo ni sillas), pero muchos aparcamientos de playa lo prohíben: usa campings y áreas de autocaravanas.', 'Galicia, España'),
('a0000002-0000-0000-0000-000000000010', '5 días por los pueblos blancos de Andalucía en furgo: Grazalema y Ronda', 'Pueblos blancos sobre tajos y en las sierras de Cádiz y Málaga, en furgo: unos 350 km de Sevilla a El Torcal, por la Sierra de Grazalema, Ronda y el Caminito del Rey. Ve en primavera u otoño: en el interior, en verano se pasa a menudo de 40 °C. Las carreteras de montaña son estrechas y con muchas curvas, bien para una furgo y lentas para una autocaravana grande. En España una furgo puede pasar la noche aparcada donde se permite aparcar, siempre que no saque nada (ni toldo ni sillas); hay campings y áreas de autocaravanas de sobra.', 'Andalucía, España'),
('a0000002-0000-0000-0000-000000000011', '7 días por el Pirineo en furgo: Ordesa, Aínsa y la Val d''Aran', 'Valles altos, pueblos de piedra y las mejores excursiones del Pirineo, en furgo: unos 450 km de Huesca a la Val d''Aran pasando por Ordesa, Aínsa y Benasque. Julio y agosto son la temporada de los senderos de alta montaña; aun así, las noches son frescas. En verano las carreteras de entrada a Ordesa y a la cabecera del valle de Benasque se cierran a los vehículos particulares y funcionan autobuses lanzadera, así que deja la furgo en los campings de abajo.', 'Pirineo de Aragón y Cataluña, España')
) AS translation (itinerary_id, title, description, location_label)
JOIN itineraries ON itineraries.id = translation.itinerary_id::uuid
ON CONFLICT (itinerary_id, language) DO UPDATE
SET title = EXCLUDED.title, description = EXCLUDED.description, location_label = EXCLUDED.location_label;

INSERT INTO itinerary_place_translations (itinerary_place_id, language, title, description)
SELECT itinerary_places.id, 'es', translation.title, translation.description
FROM (VALUES
('c0000002-0000-0000-0000-000000000101', 'Serra da Arrábida', 'Sal pronto de Lisboa y cruza la sierra de Arrábida: acantilados de caliza sobre un agua turquesa. Para en los miradores en vez de bajar a las playas; la carretera de bajada es estrecha y casi no hay sitio para aparcar.'),
('c0000002-0000-0000-0000-000000000102', 'Ferri de Setúbal a Tróia', 'El ferri a Tróia te ahorra la larga vuelta por el estuario del Sado, donde vive un grupo de delfines. Las furgos pagan según su longitud: mira la tarifa de la tuya.'),
('c0000002-0000-0000-0000-000000000103', 'Camping en Porto Covo', 'Día 1: unos 170 km, la etapa más larga del viaje. Llena el depósito de agua y vacía las grises aquí; todos los campings de esta costa tienen punto de servicio.'),
('c0000002-0000-0000-0000-000000000104', 'Porto Covo', 'Un pueblo blanco de pescadores sobre pequeñas calas. Un café en la plaza y luego paseo hacia el sur por el camino del acantilado.'),
('c0000002-0000-0000-0000-000000000105', 'Ilha do Pessegueiro', 'Un islote con las ruinas de un fuerte, frente a otro fuerte en la orilla. La playa de enfrente está resguardada los días de viento.'),
('c0000002-0000-0000-0000-000000000106', 'Camping en Vila Nova de Milfontes', 'Día 2: unos 25 km. Hay varios campings a las afueras del pueblo; en agosto, reserva.'),
('c0000002-0000-0000-0000-000000000107', 'Vila Nova de Milfontes', 'Donde el río Mira llega al mar: báñate en la playa del río, tranquila, cuando el Atlántico está bravo.'),
('c0000002-0000-0000-0000-000000000108', 'Ruta de los Pescadores hasta Almograve', 'Un tramo de arena de la Rota Vicentina al borde del acantilado, de unos 15 km. Hazlo en un sentido y vuelve a la furgo en taxi.'),
('c0000002-0000-0000-0000-000000000109', 'Camping en Zambujeira do Mar', 'Día 3: unos 30 km. Atardecer desde el acantilado sobre la playa, a dos pasos del camping.'),
('c0000002-0000-0000-0000-000000000110', 'Zambujeira do Mar', 'Pescado a la brasa en el puerto de Entrada da Barca, justo al norte del pueblo.'),
('c0000002-0000-0000-0000-000000000111', 'Praia de Odeceixe', 'Aquí un río hace una curva antes de llegar al mar: agua templada de río a un lado y olas al otro. Aparca en el pueblo y baja andando.'),
('c0000002-0000-0000-0000-000000000112', 'Camping cerca de Aljezur', 'Día 4: unos 40 km. Aljezur tiene supermercados en la carretera principal: haz compra para los últimos días.'),
('c0000002-0000-0000-0000-000000000113', 'Castillo de Aljezur', 'Una subida corta hasta las ruinas del castillo árabe, con todo el valle a tus pies.'),
('c0000002-0000-0000-0000-000000000114', 'Praia da Arrifana', 'Una bahía curva bajo acantilados altos y uno de los mejores sitios de la costa para tu primera clase de surf.'),
('c0000002-0000-0000-0000-000000000115', 'Camping cerca de Aljezur', 'Día 5: unos 25 km ida y vuelta. Segunda noche en el mismo sitio, sin mover la furgo.'),
('c0000002-0000-0000-0000-000000000116', 'Praia da Bordeira', 'Dunas, una laguna y una playa ancha y vacía. La carretera por lo alto del acantilado en torno a Carrapateira tiene los mejores miradores del viaje.'),
('c0000002-0000-0000-0000-000000000117', 'Camping en Sagres', 'Día 6: unos 45 km. Última carga de agua y último vaciado antes del final de la ruta.'),
('c0000002-0000-0000-0000-000000000118', 'Fortaleza de Sagres', 'Un cabo amurallado sobre el océano, ligado a la época de los grandes viajes por mar.'),
('c0000002-0000-0000-0000-000000000119', 'Cabo de São Vicente', 'La esquina suroeste de Europa. Ven al atardecer y con chaqueta: aquí el viento sopla fuerte.'),
('c0000002-0000-0000-0000-000000000201', 'Alcazaba de Almería', 'Empieza por la fortaleza árabe sobre la ciudad y llena la nevera antes de entrar en el parque, donde hay pocas tiendas.'),
('c0000002-0000-0000-0000-000000000202', 'Salinas de Cabo de Gata', 'Salinas donde pasan el invierno los flamencos. Los observatorios junto a la carretera son gratis.'),
('c0000002-0000-0000-0000-000000000203', 'Faro de Cabo de Gata', 'Arrecifes volcánicos bajo el faro. La carretera de la costa acaba aquí: a San José se llega por la carretera del interior.'),
('c0000002-0000-0000-0000-000000000204', 'Camping en San José', 'Día 1: unos 75 km. Agua y vaciado en el camping.'),
('c0000002-0000-0000-0000-000000000205', 'Playa de los Genoveses', 'Una bahía amplia con dunas y sin edificios, por un camino de tierra. En verano cierran el paso a los coches cuando se llena el aparcamiento; en invierno entras sin problema.'),
('c0000002-0000-0000-0000-000000000206', 'Playa de Mónsul', 'Arena gris, una roca de lava en mitad de la playa y una duna para subir.'),
('c0000002-0000-0000-0000-000000000207', 'Camping en San José', 'Día 2: unos 20 km ida y vuelta. Segunda noche en el mismo sitio.'),
('c0000002-0000-0000-0000-000000000208', 'La Isleta del Moro', 'Un pueblo de pescadores sobre una roca. Come pescado del día junto al agua.'),
('c0000002-0000-0000-0000-000000000209', 'Minas de oro de Rodalquilar', 'Las ruinas de una mina de oro abandonada en los años sesenta, en una ladera que se puede subir a pie.'),
('c0000002-0000-0000-0000-000000000210', 'Camping en Las Negras', 'Día 3: unos 30 km. Un camping pequeño a un paseo de la playa.'),
('c0000002-0000-0000-0000-000000000211', 'Paseo a la Cala de San Pedro', 'A esta cala no llega ninguna carretera: cerca de una hora por trayecto por el sendero de la costa desde Las Negras. Lleva agua; junto a la playa hay una fuente, pero ninguna tienda.'),
('c0000002-0000-0000-0000-000000000212', 'Agua Amarga', 'Una playa de pueblo tranquila para la tarde, a unos 20 km por carretera.'),
('c0000002-0000-0000-0000-000000000213', 'Camping en Las Negras', 'Día 4: unos 40 km ida y vuelta. Último servicio completo de agua y vaciado.'),
('c0000002-0000-0000-0000-000000000214', 'Mojácar', 'Día 5: unos 40 km. Un pueblo blanco en lo alto de un cerro para acabar la ruta, con vistas a la costa que acabas de recorrer.'),
('c0000002-0000-0000-0000-000000000801', 'Oviedo', 'Empieza por la catedral y una sidrería de la calle Gascona, donde escancian la sidra desde lo alto para despertarla.'),
('c0000002-0000-0000-0000-000000000802', 'Cudillero', 'Casas de colores en forma de anfiteatro alrededor de un pequeño puerto pesquero. Aparca arriba; las calles de bajada son demasiado estrechas para una furgo.'),
('c0000002-0000-0000-0000-000000000803', 'Camping cerca de Cudillero', 'Día 1: unos 60 km.'),
('c0000002-0000-0000-0000-000000000804', 'Playa del Silencio', 'Una cala de cantos rodados bajo acantilados verdes, por un sendero empinado desde el aparcamiento.'),
('c0000002-0000-0000-0000-000000000805', 'Luarca', 'La villa blanca de la costa verde: un puerto de barcas pintadas y un cementerio en el cabo, sobre él.'),
('c0000002-0000-0000-0000-000000000806', 'Camping en Luarca', 'Día 2: unos 45 km.'),
('c0000002-0000-0000-0000-000000000807', 'Cimadevilla', 'El antiguo barrio de pescadores de Gijón, con la escultura Elogio del Horizonte en el cerro sobre el mar.'),
('c0000002-0000-0000-0000-000000000808', 'Área de autocaravanas en Gijón', 'Día 3: unos 110 km, casi todos por autovía.'),
('c0000002-0000-0000-0000-000000000809', 'Lastres', 'Un pueblo marinero colgado sobre su puerto, de los más bonitos de la costa.'),
('c0000002-0000-0000-0000-000000000810', 'Ribadesella', 'Donde el río Sella llega al mar. Reserva con tiempo la cueva de Tito Bustillo y sus pinturas paleolíticas.'),
('c0000002-0000-0000-0000-000000000811', 'Camping en Ribadesella', 'Día 4: unos 70 km.'),
('c0000002-0000-0000-0000-000000000812', 'Puente de Cangas de Onís', 'Un puente medieval, al que llaman romano, con la cruz de Asturias colgando del arco.'),
('c0000002-0000-0000-0000-000000000813', 'Lagos de Covadonga', 'Dos lagos glaciares en lo alto de los Picos de Europa. En verano y en festivos la carretera de subida está cerrada de día a los vehículos particulares: deja la furgo en Cangas de Onís y sube en autobús.'),
('c0000002-0000-0000-0000-000000000814', 'Camping cerca de Cangas de Onís', 'Día 5: unos 50 km.'),
('c0000002-0000-0000-0000-000000000815', 'Ruta del Cares', 'Un camino tallado en las paredes de un desfiladero, de unos 12 km por trayecto de Poncebos a Caín. Llega hasta donde quieras y vuelve; lleva agua y crema solar.'),
('c0000002-0000-0000-0000-000000000816', 'Cueva del queso de Cabrales', 'Prueba el Cabrales, un queso azul fuerte que madura en cuevas de caliza.'),
('c0000002-0000-0000-0000-000000000817', 'Camping en Arenas de Cabrales', 'Día 6: unos 35 km. Carga agua y vacía aquí.'),
('c0000002-0000-0000-0000-000000000818', 'Bufones de Pría', 'Agujeros en el acantilado que rugen y lanzan agua cuando el mar está bravo. No pases de las vallas.'),
('c0000002-0000-0000-0000-000000000819', 'Cubos de la Memoria', 'Día 7: unos 40 km. El espigón del puerto de Llanes, pintado en bloques de colores por el artista Agustín Ibarrola, para acabar la ruta.'),
('c0000002-0000-0000-0000-000000000901', 'Islas Cíes', 'De Vigo salen barcos a estas islas de arena blanca. Las visitas están limitadas: pide la autorización gratuita de la Xunta y luego reserva el barco.'),
('c0000002-0000-0000-0000-000000000902', 'Camping cerca de Vigo', 'Día 1: empieza en Vigo y deja la furgo en el camping mientras visitas las islas.'),
('c0000002-0000-0000-0000-000000000903', 'Combarro', 'Un pueblo marinero de hórreos de piedra levantados en la misma orilla.'),
('c0000002-0000-0000-0000-000000000904', 'Cambados', 'La cuna del albariño, el vino blanco de las Rías Baixas: pruébalo en una bodega si no eres tú quien conduce.'),
('c0000002-0000-0000-0000-000000000905', 'Camping cerca de O Grove', 'Día 2: unos 70 km.'),
('c0000002-0000-0000-0000-000000000906', 'Catedral de Santiago de Compostela', 'Donde termina el Camino de Santiago. Deja la furgo en el área de autocaravanas, fuera del casco antiguo, y entra andando.'),
('c0000002-0000-0000-0000-000000000907', 'Área de autocaravanas en Santiago', 'Día 3: unos 75 km.'),
('c0000002-0000-0000-0000-000000000908', 'Cascada del Ézaro', 'El río Xallas acaba en una cascada que cae casi sobre la playa.'),
('c0000002-0000-0000-0000-000000000909', 'Cabo Fisterra', 'El faro del final del Camino, que se creía el fin del mundo. Quédate a ver el atardecer sobre el Atlántico.'),
('c0000002-0000-0000-0000-000000000910', 'Camping cerca de Fisterra', 'Día 4: unos 100 km.'),
('c0000002-0000-0000-0000-000000000911', 'Santuario de la Virxe da Barca', 'Una iglesia sobre las rocas de Muxía, azotada por las olas de la Costa da Morte.'),
('c0000002-0000-0000-0000-000000000912', 'Cabo Vilán', 'Un faro sobre una punta de granito y, cerca, el Cementerio de los Ingleses, donde están enterrados los marineros de un buque de la armada británica que naufragó frente a la costa en 1890.'),
('c0000002-0000-0000-0000-000000000913', 'Camping cerca de Camariñas', 'Día 5: unos 60 km.'),
('c0000002-0000-0000-0000-000000000914', 'Torre de Hércules', 'Día 6: unos 100 km. Un faro romano que sigue funcionando casi dos mil años después, para acabar la ruta.'),
('c0000002-0000-0000-0000-000000001001', 'Arcos de la Frontera', 'El primer pueblo blanco, al borde de un tajo sobre el río Guadalete. El casco antiguo es empinado y estrecho: aparca abajo y sube andando.'),
('c0000002-0000-0000-0000-000000001002', 'Camping en Arcos de la Frontera', 'Día 1: unos 90 km desde Sevilla.'),
('c0000002-0000-0000-0000-000000001003', 'Grazalema', 'Un pueblo de montaña en uno de los rincones más lluviosos de España; de ahí el verde de sus cerros.'),
('c0000002-0000-0000-0000-000000001004', 'Zahara de la Sierra', 'Un pueblo bajo la torre de un castillo árabe, sobre un embalse turquesa. El puerto desde Grazalema sube en curvas muy cerradas.'),
('c0000002-0000-0000-0000-000000001005', 'Camping cerca de Grazalema', 'Día 2: unos 60 km.'),
('c0000002-0000-0000-0000-000000001006', 'Setenil de las Bodegas', 'Casas metidas en la roca de un tajo, con calles que pasan bajo el saliente.'),
('c0000002-0000-0000-0000-000000001007', 'Puente Nuevo de Ronda', 'El puente sobre el Tajo, de casi 100 m de hondo. Baja por el sendero que pasa por debajo para la mejor vista.'),
('c0000002-0000-0000-0000-000000001008', 'Área de autocaravanas en Ronda', 'Día 3: unos 50 km.'),
('c0000002-0000-0000-0000-000000001009', 'Júzcar', 'Un pueblo blanco del valle del Genal que pintaron de azul para una película en 2011 y así se quedó.'),
('c0000002-0000-0000-0000-000000001010', 'Camping en El Chorro', 'Día 4: unos 120 km, al valle del Genal y vuelta pasando por Ronda.'),
('c0000002-0000-0000-0000-000000001011', 'Caminito del Rey', 'Una pasarela clavada en las paredes del desfiladero de los Gaitanes, de unos 8 km a pie. Compra las entradas por internet, con mucha antelación en primavera.'),
('c0000002-0000-0000-0000-000000001012', 'El Torcal de Antequera', 'Día 5: unos 40 km. Caliza que el viento y la lluvia han convertido en torres y laberintos; haz el sendero corto para acabar la ruta.'),
('c0000002-0000-0000-0000-000000001101', 'Castillo de Loarre', 'Un castillo románico del siglo XI sobre una roca encima de la llanura, de los mejor conservados de Europa.'),
('c0000002-0000-0000-0000-000000001102', 'Ciudadela de Jaca', 'Una fortaleza en forma de estrella con ciervos pastando en el foso.'),
('c0000002-0000-0000-0000-000000001103', 'Área de autocaravanas en Jaca', 'Día 1: unos 110 km desde Huesca.'),
('c0000002-0000-0000-0000-000000001104', 'Monasterio de San Juan de la Peña', 'Un monasterio construido bajo una roca que sobresale, con un claustro románico a su sombra.'),
('c0000002-0000-0000-0000-000000001105', 'Camping en Torla', 'Día 2: unos 90 km. Torla es la puerta de Ordesa.'),
('c0000002-0000-0000-0000-000000001106', 'Cola de Caballo en Ordesa', 'La excursión clásica por el valle de Ordesa, pasando cascadas hasta la Cola de Caballo, unos 17 km ida y vuelta. En verano solo se entra en el autobús lanzadera desde Torla.'),
('c0000002-0000-0000-0000-000000001107', 'Camping en Torla', 'Día 3: sin conducir. Segunda noche en el mismo sitio.'),
('c0000002-0000-0000-0000-000000001108', 'Aínsa', 'Un pueblo medieval con una plaza mayor porticada y vistas al Monte Perdido.'),
('c0000002-0000-0000-0000-000000001109', 'Camping cerca de Aínsa', 'Día 4: unos 50 km.'),
('c0000002-0000-0000-0000-000000001110', 'Benasque', 'Un pueblo de montaña al pie del Aneto, el pico más alto del Pirineo, al que se llega por el estrecho congosto de Ventamillo.'),
('c0000002-0000-0000-0000-000000001111', 'Forau de Aiguallut', 'Una cascada que se pierde en un sumidero; el agua vuelve a salir al otro lado de las montañas, en la Val d''Aran. En verano un autobús te deja al principio del camino.'),
('c0000002-0000-0000-0000-000000001112', 'Camping en el valle de Benasque', 'Día 5: unos 80 km.'),
('c0000002-0000-0000-0000-000000001113', 'Vielha', 'La capital de la Val d''Aran, donde se habla aranés, una variedad del occitano.'),
('c0000002-0000-0000-0000-000000001114', 'Camping cerca de Vielha', 'Día 6: unos 110 km, por el túnel de Vielha. Carga agua y vacía aquí.'),
('c0000002-0000-0000-0000-000000001115', 'Port de la Bonaigua', 'Día 7: unos 25 km valle arriba. Un puerto a más de 2.000 m con toda la Val d''Aran a tus pies, para acabar la ruta.')
) AS translation (itinerary_place_id, title, description)
JOIN itinerary_places ON itinerary_places.id = translation.itinerary_place_id::uuid
ON CONFLICT (itinerary_place_id, language) DO UPDATE
SET title = EXCLUDED.title, description = EXCLUDED.description;

COMMIT;
