-- ============================================================
-- Seed: van routes of the official ToBeATraveller accounts
-- The app is for van life: Explore, the "By van" filter and the
-- featured trips need routes by van, not city breaks. Adds five
-- routes by stages and makes the city trips of the official
-- accounts and TBAT1 private (kept, not deleted).
-- Safe to run again: a route that is there is left as it is,
-- and one that was deleted is created again.
-- created_at is set by hand to order Explore, which shows the
-- newest first: Spain, then the rest of Europe, then the world.
-- Photos: Unsplash, free under the Unsplash License.
-- ============================================================

BEGIN;

-- ── 1. 7 Days on the Portuguese Coast by Van: Lisbon to Sagres (TBAT2) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000001') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000001',
  (SELECT id FROM users WHERE email = 'tobeatraveller+2@gmail.com'),
  '7 Days on the Portuguese Coast by Van: Lisbon to Sagres',
  'The wild Atlantic side of Portugal, slowly and by van: about 330 km from Lisbon to the south-west tip of Europe, past cliffs, surf beaches and fishing villages. After the first day the drives are short, leaving time for the Rota Vicentina trails and a swim. Sleep on campsites or motorhome service areas (ASA): the whole coast is a natural park, and overnighting in a van anywhere else there can be fined.',
  'Costa Vicentina', 'Costa Vicentina, Portugal', 37.52, -8.79, 'PT',
  '2026-04-11', '2026-04-17',
  'https://images.unsplash.com/photo-1779052833040-9a231e2721ff?w=800&h=533&auto=format&fit=crop&crop=focalpoint&fp-y=0.62',
  650.00, 'EUR', 2, NULL, true, 7, 'camper_van',
  '2026-12-10 16:55:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000101', 'Serra da Arrábida', 'Serra da Arrábida, Setúbal, Portugal', 38.479000, -8.981000, 'nature'),
('b0000002-0000-0000-0000-000000000102', 'Setúbal to Tróia ferry', 'Setúbal Ferry Terminal, Setúbal, Portugal', 38.518000, -8.893000, 'transport'),
('b0000002-0000-0000-0000-000000000103', 'Campsite in Porto Covo', 'Porto Covo, Sines, Portugal', 37.854500, -8.788000, 'camping'),
('b0000002-0000-0000-0000-000000000104', 'Porto Covo', 'Porto Covo, Sines, Portugal', 37.852700, -8.792800, 'city'),
('b0000002-0000-0000-0000-000000000105', 'Ilha do Pessegueiro', 'Ilha do Pessegueiro, Porto Covo, Portugal', 37.833300, -8.792000, 'island'),
('b0000002-0000-0000-0000-000000000106', 'Campsite in Vila Nova de Milfontes', 'Vila Nova de Milfontes, Odemira, Portugal', 37.727000, -8.780000, 'camping'),
('b0000002-0000-0000-0000-000000000107', 'Vila Nova de Milfontes', 'Vila Nova de Milfontes, Odemira, Portugal', 37.725300, -8.782600, 'city'),
('b0000002-0000-0000-0000-000000000108', 'Fishermen''s Trail to Almograve', 'Rota Vicentina, Almograve, Portugal', 37.699000, -8.795000, 'activity'),
('b0000002-0000-0000-0000-000000000109', 'Campsite in Zambujeira do Mar', 'Zambujeira do Mar, Odemira, Portugal', 37.527000, -8.783000, 'camping'),
('b0000002-0000-0000-0000-000000000110', 'Zambujeira do Mar', 'Zambujeira do Mar, Odemira, Portugal', 37.525400, -8.785800, 'beach'),
('b0000002-0000-0000-0000-000000000111', 'Praia de Odeceixe', 'Praia de Odeceixe, Aljezur, Portugal', 37.440500, -8.798300, 'beach'),
('b0000002-0000-0000-0000-000000000112', 'Campsite near Aljezur', 'Aljezur, Faro, Portugal', 37.319000, -8.803000, 'camping'),
('b0000002-0000-0000-0000-000000000113', 'Aljezur Castle', 'Castelo de Aljezur, Aljezur, Portugal', 37.318600, -8.805000, 'monument'),
('b0000002-0000-0000-0000-000000000114', 'Praia da Arrifana', 'Praia da Arrifana, Aljezur, Portugal', 37.293000, -8.866000, 'beach'),
('b0000002-0000-0000-0000-000000000116', 'Praia da Bordeira', 'Praia da Bordeira, Carrapateira, Portugal', 37.196600, -8.904000, 'beach'),
('b0000002-0000-0000-0000-000000000117', 'Campsite in Sagres', 'Sagres, Vila do Bispo, Portugal', 37.010000, -8.930000, 'camping'),
('b0000002-0000-0000-0000-000000000118', 'Sagres Fortress', 'Fortaleza de Sagres, Sagres, Portugal', 37.001200, -8.947500, 'monument'),
('b0000002-0000-0000-0000-000000000119', 'Cabo de São Vicente', 'Cabo de São Vicente, Vila do Bispo, Portugal', 37.023000, -8.996000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000101', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 38.479000 AND longitude = -8.981000), 0, 1, 'Leave Lisbon early and cross the Arrábida ridge: limestone cliffs over turquoise water. Stop at the viewpoints rather than driving down to the beaches; the road down is narrow and parking is scarce.'),
('c0000002-0000-0000-0000-000000000102', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 38.518000 AND longitude = -8.893000), 1, 1, 'The ferry to Tróia saves the long drive round the Sado estuary, home to a resident group of dolphins. Vans pay by length, so check the fare for yours.'),
('c0000002-0000-0000-0000-000000000103', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.854500 AND longitude = -8.788000), 2, 1, 'Day 1: about 170 km, the longest of the trip. Fill the water tank and empty grey water here; every campsite on this coast has a service point.'),
('c0000002-0000-0000-0000-000000000104', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.852700 AND longitude = -8.792800), 0, 2, 'A white village of fishermen over small coves. Coffee in the square, then walk south along the cliff path.'),
('c0000002-0000-0000-0000-000000000105', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.833300 AND longitude = -8.792000), 1, 2, 'An islet with the ruins of a fort, facing a second fort on the shore. The beach in front is sheltered on windy days.'),
('c0000002-0000-0000-0000-000000000106', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.727000 AND longitude = -8.780000), 2, 2, 'Day 2: about 25 km. Several campsites on the edge of town; book ahead in August.'),
('c0000002-0000-0000-0000-000000000107', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.725300 AND longitude = -8.782600), 0, 3, 'Where the Mira river meets the sea: swim in the calm river beach when the Atlantic is rough.'),
('c0000002-0000-0000-0000-000000000108', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.699000 AND longitude = -8.795000), 1, 3, 'A sandy stretch of the Rota Vicentina along the cliff edge, about 15 km. Walk it one way and take a taxi back to the van.'),
('c0000002-0000-0000-0000-000000000109', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.527000 AND longitude = -8.783000), 2, 3, 'Day 3: about 30 km. Sunset from the cliff above the beach, a few steps from the campsite.'),
('c0000002-0000-0000-0000-000000000110', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.525400 AND longitude = -8.785800), 0, 4, 'Grilled fish at the harbour of Entrada da Barca, just north of the village.'),
('c0000002-0000-0000-0000-000000000111', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.440500 AND longitude = -8.798300), 1, 4, 'A river loops into the sea here: warm river water on one side, surf on the other. Park up in the village and walk down.'),
('c0000002-0000-0000-0000-000000000112', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.319000 AND longitude = -8.803000), 2, 4, 'Day 4: about 40 km. Aljezur has supermarkets on the main road: stock up for the last days.'),
('c0000002-0000-0000-0000-000000000113', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.318600 AND longitude = -8.805000), 0, 5, 'A short climb to the ruins of the Moorish castle, with the whole valley below.'),
('c0000002-0000-0000-0000-000000000114', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.293000 AND longitude = -8.866000), 1, 5, 'A curved bay under high cliffs and one of the best places on the coast for a first surf lesson.'),
('c0000002-0000-0000-0000-000000000115', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.319000 AND longitude = -8.803000), 2, 5, 'Day 5: about 25 km there and back. Second night in the same place, without moving the van.'),
('c0000002-0000-0000-0000-000000000116', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.196600 AND longitude = -8.904000), 0, 6, 'Dunes, a lagoon and a wide empty beach. The cliff-top road round Carrapateira has the best viewpoints of the trip.'),
('c0000002-0000-0000-0000-000000000117', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.010000 AND longitude = -8.930000), 1, 6, 'Day 6: about 45 km. Last refill of water and last emptying before the end of the route.'),
('c0000002-0000-0000-0000-000000000118', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.001200 AND longitude = -8.947500), 0, 7, 'A walled headland over the ocean, tied to the age of the great sea voyages.'),
('c0000002-0000-0000-0000-000000000119', 'a0000002-0000-0000-0000-000000000001', (SELECT id FROM places WHERE latitude = 37.023000 AND longitude = -8.996000), 1, 7, 'The south-west corner of Europe. Come for the sunset, with a jacket: the wind here is strong.');
END IF;
END
$route$;

-- ── 2. 5 Days in Cabo de Gata by Van: Desert Coves and Winter Sun (TBAT3) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000002') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000002',
  (SELECT id FROM users WHERE email = 'tobeatraveller+3@gmail.com'),
  '5 Days in Cabo de Gata by Van: Desert Coves and Winter Sun',
  'Europe''s driest corner is the van escape for February: mild, sunny winter days, volcanic coves and white villages, about 180 km from Almería to Mojácar. The whole coast is the Cabo de Gata-Níjar Natural Park, where sleeping in a van outside campsites is not allowed, so the route moves between the campsites of San José and Las Negras.',
  'Cabo de Gata', 'Cabo de Gata-Níjar Natural Park, Almería, Spain', 36.82, -2.07, 'ES',
  '2026-02-14', '2026-02-18',
  'https://images.unsplash.com/photo-1784296113695-2d24ef33e939?w=800&h=533&auto=format&fit=crop',
  450.00, 'EUR', 2, NULL, true, 5, 'camper_van',
  '2026-12-10 16:56:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000201', 'Alcazaba of Almería', 'Alcazaba de Almería, Almería, Spain', 36.841400, -2.470600, 'monument'),
('b0000002-0000-0000-0000-000000000202', 'Salinas de Cabo de Gata', 'Salinas de Cabo de Gata, Almería, Spain', 36.757000, -2.212000, 'nature'),
('b0000002-0000-0000-0000-000000000203', 'Cabo de Gata Lighthouse', 'Faro de Cabo de Gata, Almería, Spain', 36.722000, -2.193000, 'nature'),
('b0000002-0000-0000-0000-000000000204', 'Campsite in San José', 'San José, Níjar, Spain', 36.768000, -2.108000, 'camping'),
('b0000002-0000-0000-0000-000000000205', 'Playa de los Genoveses', 'Playa de los Genoveses, San José, Spain', 36.744500, -2.121500, 'beach'),
('b0000002-0000-0000-0000-000000000206', 'Playa de Mónsul', 'Playa de Mónsul, San José, Spain', 36.733000, -2.144000, 'beach'),
('b0000002-0000-0000-0000-000000000208', 'La Isleta del Moro', 'La Isleta del Moro, Níjar, Spain', 36.816000, -2.050000, 'city'),
('b0000002-0000-0000-0000-000000000209', 'Rodalquilar gold mines', 'Rodalquilar, Níjar, Spain', 36.847000, -2.040000, 'monument'),
('b0000002-0000-0000-0000-000000000210', 'Campsite in Las Negras', 'Las Negras, Níjar, Spain', 36.877000, -2.008000, 'camping'),
('b0000002-0000-0000-0000-000000000211', 'Walk to Cala de San Pedro', 'Cala de San Pedro, Níjar, Spain', 36.899000, -1.996000, 'activity'),
('b0000002-0000-0000-0000-000000000212', 'Agua Amarga', 'Agua Amarga, Níjar, Spain', 36.939000, -1.936000, 'beach'),
('b0000002-0000-0000-0000-000000000214', 'Mojácar', 'Mojácar, Almería, Spain', 37.140500, -1.851500, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000201', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.841400 AND longitude = -2.470600), 0, 1, 'Start with the Moorish fortress above the city, then fill the fridge before heading into the park, where shops are few.'),
('c0000002-0000-0000-0000-000000000202', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.757000 AND longitude = -2.212000), 1, 1, 'Salt pans where flamingos spend the winter. The hides along the road are free.'),
('c0000002-0000-0000-0000-000000000203', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.722000 AND longitude = -2.193000), 2, 1, 'Volcanic reefs below the lighthouse. The coast road ends here: reach San José round the inland road.'),
('c0000002-0000-0000-0000-000000000204', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.768000 AND longitude = -2.108000), 3, 1, 'Day 1: about 75 km. Water and emptying at the campsite.'),
('c0000002-0000-0000-0000-000000000205', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.744500 AND longitude = -2.121500), 0, 2, 'A wide bay with dunes and no buildings, along a dirt road. In summer the road closes to cars once the car park is full; in winter you drive straight in.'),
('c0000002-0000-0000-0000-000000000206', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.733000 AND longitude = -2.144000), 1, 2, 'Grey sand, a lava rock in the middle of the beach and a dune to climb.'),
('c0000002-0000-0000-0000-000000000207', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.768000 AND longitude = -2.108000), 2, 2, 'Day 2: about 20 km there and back. Second night in the same place.'),
('c0000002-0000-0000-0000-000000000208', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.816000 AND longitude = -2.050000), 0, 3, 'A fishing village on a rock. Lunch on fish of the day by the water.'),
('c0000002-0000-0000-0000-000000000209', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.847000 AND longitude = -2.040000), 1, 3, 'The ruins of a gold mine abandoned in the 1960s, on a hillside you can walk up.'),
('c0000002-0000-0000-0000-000000000210', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.877000 AND longitude = -2.008000), 2, 3, 'Day 3: about 30 km. A small campsite a short walk from the beach.'),
('c0000002-0000-0000-0000-000000000211', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.899000 AND longitude = -1.996000), 0, 4, 'No road reaches this cove: about an hour each way on the coastal path from Las Negras. Take water; there is a spring by the beach but no shop.'),
('c0000002-0000-0000-0000-000000000212', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.939000 AND longitude = -1.936000), 1, 4, 'A quiet village beach for the afternoon, about 20 km away by road.'),
('c0000002-0000-0000-0000-000000000213', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 36.877000 AND longitude = -2.008000), 2, 4, 'Day 4: about 40 km there and back. Last full service of water and emptying.'),
('c0000002-0000-0000-0000-000000000214', 'a0000002-0000-0000-0000-000000000002', (SELECT id FROM places WHERE latitude = 37.140500 AND longitude = -1.851500), 0, 5, 'Day 5: about 40 km. A white hill village to end the route, with views over the coast you have just driven.');
END IF;
END
$route$;

-- ── 3. 6 Days on France's Atlantic Coast by Van: Dune du Pilat to the Basque Country (TBAT4) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000003') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000003',
  (SELECT id FROM users WHERE email = 'tobeatraveller+4@gmail.com'),
  '6 Days on France''s Atlantic Coast by Van: Dune du Pilat to the Basque Country',
  'September on the Atlantic: warm sea, surf and the summer crowds gone. About 260 km from Arcachon Bay, through the pine forests of the Landes, to the Basque coast. France is an easy country for vans: most towns have an aire de camping-car with water and a place to empty. Height barriers keep vans out of many beach car parks, so park in the aires and walk or cycle to the sand.',
  'Côte Atlantique', 'Atlantic Coast, Nouvelle-Aquitaine, France', 44, -1.3, 'FR',
  '2026-09-12', '2026-09-17',
  'https://images.unsplash.com/photo-1792265391846-05403bfc6467?w=800&h=533&auto=format&fit=crop&crop=focalpoint&fp-x=0.72&fp-y=0.62&fp-z=1.6',
  600.00, 'EUR', 2, NULL, true, 6, 'camper_van',
  '2026-12-10 16:54:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000301', 'Oyster huts of Arcachon Bay', 'Gujan-Mestras, Gironde, France', 44.645000, -1.068000, 'local_tip'),
('b0000002-0000-0000-0000-000000000302', 'Dune du Pilat', 'Dune du Pilat, La Teste-de-Buch, France', 44.589300, -1.212800, 'nature'),
('b0000002-0000-0000-0000-000000000303', 'Campsite at the Dune du Pilat', 'La Teste-de-Buch, Gironde, France', 44.580000, -1.211000, 'camping'),
('b0000002-0000-0000-0000-000000000304', 'Landes forest cycle path', 'Biscarrosse, Landes, France', 44.443000, -1.250000, 'activity'),
('b0000002-0000-0000-0000-000000000305', 'Mimizan Plage', 'Mimizan Plage, Landes, France', 44.214000, -1.297000, 'beach'),
('b0000002-0000-0000-0000-000000000306', 'Aire de camping-car in Mimizan', 'Mimizan Plage, Landes, France', 44.212000, -1.292000, 'camping'),
('b0000002-0000-0000-0000-000000000307', 'Hossegor', 'Hossegor, Landes, France', 43.665000, -1.444000, 'beach'),
('b0000002-0000-0000-0000-000000000308', 'Aire de camping-car in Seignosse', 'Seignosse, Landes, France', 43.690000, -1.430000, 'camping'),
('b0000002-0000-0000-0000-000000000309', 'Rocher de la Vierge', 'Rocher de la Vierge, Biarritz, France', 43.484000, -1.565000, 'monument'),
('b0000002-0000-0000-0000-000000000310', 'Grande Plage of Biarritz', 'Grande Plage, Biarritz, France', 43.483000, -1.559000, 'beach'),
('b0000002-0000-0000-0000-000000000311', 'Aire de camping-car in Biarritz', 'Biarritz, Pyrénées-Atlantiques, France', 43.470000, -1.570000, 'camping'),
('b0000002-0000-0000-0000-000000000312', 'Saint-Jean-de-Luz', 'Saint-Jean-de-Luz, Pyrénées-Atlantiques, France', 43.388500, -1.663000, 'city'),
('b0000002-0000-0000-0000-000000000313', 'Corniche Basque', 'Corniche Basque, Urrugne, France', 43.380000, -1.710000, 'nature'),
('b0000002-0000-0000-0000-000000000314', 'Campsite near Saint-Jean-de-Luz', 'Saint-Jean-de-Luz, Pyrénées-Atlantiques, France', 43.395000, -1.650000, 'camping'),
('b0000002-0000-0000-0000-000000000315', 'La Rhune rack railway', 'Col de Saint-Ignace, Sare, France', 43.333000, -1.605000, 'activity')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000301', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 44.645000 AND longitude = -1.068000), 0, 1, 'Oysters and a glass of white wine at a farmer''s hut in one of the ports of Gujan-Mestras.'),
('c0000002-0000-0000-0000-000000000302', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 44.589300 AND longitude = -1.212800), 1, 1, 'The tallest sand dune in Europe, over 100 m high. Climb it at sunset for the view over the bay and the ocean.'),
('c0000002-0000-0000-0000-000000000303', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 44.580000 AND longitude = -1.211000), 2, 1, 'Day 1: about 30 km. Several campsites sit at the foot of the dune.'),
('c0000002-0000-0000-0000-000000000304', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 44.443000 AND longitude = -1.250000), 0, 2, 'A flat cycle path runs through the pines along the whole coast: bikes on the back of the van are worth it here.'),
('c0000002-0000-0000-0000-000000000305', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 44.214000 AND longitude = -1.297000), 1, 2, 'A long surf beach backed by dunes.'),
('c0000002-0000-0000-0000-000000000306', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 44.212000 AND longitude = -1.292000), 2, 2, 'Day 2: about 80 km. Water and grey-water emptying at the borne.'),
('c0000002-0000-0000-0000-000000000307', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.665000 AND longitude = -1.444000), 0, 3, 'One of the best-known surf spots in Europe; on calm days, swim in the salt lake behind the town instead.'),
('c0000002-0000-0000-0000-000000000308', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.690000 AND longitude = -1.430000), 1, 3, 'Day 3: about 90 km. Book a surf lesson for the next morning.'),
('c0000002-0000-0000-0000-000000000309', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.484000 AND longitude = -1.565000), 0, 4, 'A rock in the waves joined to the shore by a footbridge, at the heart of Biarritz.'),
('c0000002-0000-0000-0000-000000000310', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.483000 AND longitude = -1.559000), 1, 4, 'The town beach under the old palace hotel.'),
('c0000002-0000-0000-0000-000000000311', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.470000 AND longitude = -1.570000), 2, 4, 'Day 4: about 30 km. In town, leave the van at the aire and go round by bus or on foot.'),
('c0000002-0000-0000-0000-000000000312', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.388500 AND longitude = -1.663000), 0, 5, 'A Basque fishing port with a sheltered beach and the best gâteau basque on the route.'),
('c0000002-0000-0000-0000-000000000313', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.380000 AND longitude = -1.710000), 1, 5, 'The cliff road from Saint-Jean-de-Luz to Hendaye, with layers of rock running into the sea.'),
('c0000002-0000-0000-0000-000000000314', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.395000 AND longitude = -1.650000), 2, 5, 'Day 5: about 30 km. Fill up and empty before the last day inland.'),
('c0000002-0000-0000-0000-000000000315', 'a0000002-0000-0000-0000-000000000003', (SELECT id FROM places WHERE latitude = 43.333000 AND longitude = -1.605000), 0, 6, 'Day 6: about 15 km. A wooden train climbs to the top of La Rhune, on the border with Spain, with the whole coast below. It runs from spring to autumn.');
END IF;
END
$route$;

-- ── 4. 6 Days Through the Dolomites by Van: Passes, Lakes and Mountain Huts (TBAT5) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000004') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000004',
  (SELECT id FROM users WHERE email = 'tobeatraveller+5@gmail.com'),
  '6 Days Through the Dolomites by Van: Passes, Lakes and Mountain Huts',
  'The great Dolomite passes by van, from Bolzano to Lago di Braies: about 240 km of hairpins between pale peaks, alpine lakes and huts serving strudel. Go in early summer or September. The passes are steep, so use low gears on the way down. Wild camping is banned across the region, but every valley has campsites with water and emptying.',
  'Dolomites', 'Dolomites, Italy', 46.55, 11.95, 'IT',
  '2026-07-04', '2026-07-09',
  'https://images.unsplash.com/photo-1663806232064-3b0385cc4819?w=800&h=533&auto=format&fit=crop',
  700.00, 'EUR', 2, NULL, true, 6, 'camper_van',
  '2026-12-10 16:52:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000401', 'Lago di Carezza', 'Lago di Carezza, Nova Levante, Italy', 46.409300, 11.575500, 'nature'),
('b0000002-0000-0000-0000-000000000402', 'Canazei', 'Canazei, Val di Fassa, Italy', 46.476900, 11.770000, 'city'),
('b0000002-0000-0000-0000-000000000403', 'Campsite in Canazei', 'Canazei, Val di Fassa, Italy', 46.474000, 11.763000, 'camping'),
('b0000002-0000-0000-0000-000000000404', 'Passo Pordoi', 'Passo Pordoi, Italy', 46.487800, 11.812400, 'nature'),
('b0000002-0000-0000-0000-000000000405', 'Campsite in Alta Badia', 'Colfosco, Alta Badia, Italy', 46.553000, 11.855000, 'camping'),
('b0000002-0000-0000-0000-000000000406', 'Passo Gardena', 'Passo Gardena, Italy', 46.549400, 11.807900, 'nature'),
('b0000002-0000-0000-0000-000000000407', 'Seceda', 'Seceda, Ortisei, Italy', 46.599000, 11.724000, 'activity'),
('b0000002-0000-0000-0000-000000000409', 'Passo Falzarego', 'Passo Falzarego, Italy', 46.519000, 12.009000, 'nature'),
('b0000002-0000-0000-0000-000000000410', 'Cortina d''Ampezzo', 'Cortina d''Ampezzo, Italy', 46.540500, 12.135700, 'city'),
('b0000002-0000-0000-0000-000000000411', 'Campsite near Cortina', 'Cortina d''Ampezzo, Italy', 46.560000, 12.130000, 'camping'),
('b0000002-0000-0000-0000-000000000412', 'Lago di Misurina', 'Lago di Misurina, Auronzo di Cadore, Italy', 46.581500, 12.254500, 'nature'),
('b0000002-0000-0000-0000-000000000413', 'Tre Cime di Lavaredo', 'Rifugio Auronzo, Auronzo di Cadore, Italy', 46.612500, 12.295000, 'activity'),
('b0000002-0000-0000-0000-000000000414', 'Campsite near Dobbiaco', 'Dobbiaco, Italy', 46.730000, 12.220000, 'camping'),
('b0000002-0000-0000-0000-000000000415', 'Lago di Braies', 'Lago di Braies, Braies, Italy', 46.694500, 12.085500, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000401', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.409300 AND longitude = 11.575500), 0, 1, 'A small green lake under the Latemar peaks, a short walk from the road.'),
('c0000002-0000-0000-0000-000000000402', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.476900 AND longitude = 11.770000), 1, 1, 'The main village of Val di Fassa, at the foot of the passes.'),
('c0000002-0000-0000-0000-000000000403', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.474000 AND longitude = 11.763000), 2, 1, 'Day 1: about 50 km from Bolzano. Water and emptying at the campsite.'),
('c0000002-0000-0000-0000-000000000404', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.487800 AND longitude = 11.812400), 0, 2, 'A cable car climbs from the pass to Sass Pordoi, at almost 3,000 m.'),
('c0000002-0000-0000-0000-000000000405', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.553000 AND longitude = 11.855000), 1, 2, 'Day 2: about 30 km over Passo Pordoi and Passo Campolongo.'),
('c0000002-0000-0000-0000-000000000406', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.549400 AND longitude = 11.807900), 0, 3, 'The pass between Alta Badia and Val Gardena, under the walls of the Sella group.'),
('c0000002-0000-0000-0000-000000000407', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.599000 AND longitude = 11.724000), 1, 3, 'Take the cable car from Ortisei to the jagged ridge of Seceda and walk back down past the huts.'),
('c0000002-0000-0000-0000-000000000408', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.553000 AND longitude = 11.855000), 2, 3, 'Day 3: about 60 km there and back. Second night in the same place.'),
('c0000002-0000-0000-0000-000000000409', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.519000 AND longitude = 12.009000), 0, 4, 'A cable car goes up to Lagazuoi, with First World War tunnels in the rock.'),
('c0000002-0000-0000-0000-000000000410', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.540500 AND longitude = 12.135700), 1, 4, 'A walk down the main street and a coffee in the square.'),
('c0000002-0000-0000-0000-000000000411', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.560000 AND longitude = 12.130000), 2, 4, 'Day 4: about 40 km.'),
('c0000002-0000-0000-0000-000000000412', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.581500 AND longitude = 12.254500), 0, 5, 'A lake in a wide valley, with the Tre Cime behind it.'),
('c0000002-0000-0000-0000-000000000413', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.612500 AND longitude = 12.295000), 1, 5, 'A toll road climbs to Rifugio Auronzo; it costs more for campers. The walk round the three peaks takes about three hours.'),
('c0000002-0000-0000-0000-000000000414', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.730000 AND longitude = 12.220000), 2, 5, 'Day 5: about 45 km. Last full service of water and emptying.'),
('c0000002-0000-0000-0000-000000000415', 'a0000002-0000-0000-0000-000000000004', (SELECT id FROM places WHERE latitude = 46.694500 AND longitude = 12.085500), 0, 6, 'Day 6: about 15 km. In high summer the road is closed by day unless you have booked a slot, so come early or late.');
END IF;
END
$route$;

-- ── 5. 8 Days Through Norway's Fjords by Van: Bergen to Ålesund (TBAT2) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000005') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000005',
  (SELECT id FROM users WHERE email = 'tobeatraveller+2@gmail.com'),
  '8 Days Through Norway''s Fjords by Van: Bergen to Ålesund',
  'Fjords, glaciers and waterfalls under the light June nights: about 850 km from Bergen to Ålesund on some of the most beautiful roads in Europe, with ferries in between. Campsites and motorhome areas (bobilplass) are everywhere, and many petrol stations have water and a dump station. Some lay-bys ban overnight stays, so check the signs. Ferries and tolls charge by vehicle length.',
  'Fjord Norway', 'Western Norway, Norway', 61.4, 6.6, 'NO',
  '2026-06-13', '2026-06-20',
  'https://images.unsplash.com/photo-1794173194825-c5c42351bc2d?w=800&h=533&auto=format&fit=crop',
  1400.00, 'EUR', 2, NULL, true, 8, 'camper_van',
  '2026-12-10 16:47:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000501', 'Bryggen', 'Bryggen, Bergen, Norway', 60.397500, 5.324000, 'monument'),
('b0000002-0000-0000-0000-000000000502', 'Steinsdalsfossen', 'Steinsdalsfossen, Norheimsund, Norway', 60.371700, 6.115800, 'nature'),
('b0000002-0000-0000-0000-000000000503', 'Campsite on the Hardangerfjord', 'Norheimsund, Kvam, Norway', 60.375000, 6.150000, 'camping'),
('b0000002-0000-0000-0000-000000000504', 'Vøringsfossen', 'Vøringsfossen, Eidfjord, Norway', 60.427000, 7.251000, 'nature'),
('b0000002-0000-0000-0000-000000000505', 'Campsite in Eidfjord', 'Eidfjord, Norway', 60.467000, 7.070000, 'camping'),
('b0000002-0000-0000-0000-000000000506', 'Flåm Railway', 'Flåm Station, Flåm, Norway', 60.863000, 7.113000, 'activity'),
('b0000002-0000-0000-0000-000000000507', 'Campsite in Flåm', 'Flåm, Aurland, Norway', 60.860000, 7.115000, 'camping'),
('b0000002-0000-0000-0000-000000000508', 'Stegastein', 'Stegastein Viewpoint, Aurland, Norway', 60.908000, 7.212000, 'nature'),
('b0000002-0000-0000-0000-000000000509', 'Lærdal Tunnel', 'Lærdal Tunnel, Lærdal, Norway', 61.040000, 7.400000, 'transport'),
('b0000002-0000-0000-0000-000000000510', 'Campsite in Sogndal', 'Sogndal, Norway', 61.229000, 7.100000, 'camping'),
('b0000002-0000-0000-0000-000000000511', 'Briksdalsbreen', 'Briksdalsbreen, Stryn, Norway', 61.664000, 6.827000, 'nature'),
('b0000002-0000-0000-0000-000000000512', 'Campsite in the Briksdal valley', 'Briksdal, Olden, Norway', 61.680000, 6.815000, 'camping'),
('b0000002-0000-0000-0000-000000000513', 'Loen Skylift', 'Loen Skylift, Loen, Norway', 61.872000, 6.850000, 'activity'),
('b0000002-0000-0000-0000-000000000514', 'Lovatnet', 'Lovatnet, Loen, Norway', 61.818000, 6.920000, 'nature'),
('b0000002-0000-0000-0000-000000000515', 'Campsite in Loen', 'Loen, Stryn, Norway', 61.870000, 6.860000, 'camping'),
('b0000002-0000-0000-0000-000000000516', 'Dalsnibba', 'Dalsnibba, Stranda, Norway', 62.048000, 7.277000, 'nature'),
('b0000002-0000-0000-0000-000000000517', 'Geiranger', 'Geiranger, Stranda, Norway', 62.100800, 7.205900, 'city'),
('b0000002-0000-0000-0000-000000000518', 'Campsite in Geiranger', 'Geiranger, Stranda, Norway', 62.100000, 7.200000, 'camping'),
('b0000002-0000-0000-0000-000000000519', 'Eagle Road', 'Ørnevegen, Geiranger, Norway', 62.126000, 7.195000, 'nature'),
('b0000002-0000-0000-0000-000000000520', 'Trollstigen', 'Trollstigen, Rauma, Norway', 62.457300, 7.669300, 'nature'),
('b0000002-0000-0000-0000-000000000521', 'Ålesund', 'Ålesund, Norway', 62.472300, 6.154900, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000501', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 60.397500 AND longitude = 5.324000), 0, 1, 'The old wooden wharf of Bergen. Shop for food here: prices in the fjord villages are higher.'),
('c0000002-0000-0000-0000-000000000502', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 60.371700 AND longitude = 6.115800), 1, 1, 'A waterfall you can walk behind, right next to the road.'),
('c0000002-0000-0000-0000-000000000503', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 60.375000 AND longitude = 6.150000), 2, 1, 'Day 1: about 80 km.'),
('c0000002-0000-0000-0000-000000000504', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 60.427000 AND longitude = 7.251000), 0, 2, 'A waterfall falling over 180 m into a canyon, seen from footbridges at the top.'),
('c0000002-0000-0000-0000-000000000505', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 60.467000 AND longitude = 7.070000), 1, 2, 'Day 2: about 120 km, crossing the Hardanger Bridge.'),
('c0000002-0000-0000-0000-000000000506', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 60.863000 AND longitude = 7.113000), 0, 3, 'One of the steepest railways in the world, from the fjord up to the mountains and back.'),
('c0000002-0000-0000-0000-000000000507', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 60.860000 AND longitude = 7.115000), 1, 3, 'Day 3: about 150 km via Voss.'),
('c0000002-0000-0000-0000-000000000508', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 60.908000 AND longitude = 7.212000), 0, 4, 'A platform hanging 650 m above the Aurlandsfjord, up a narrow road from Aurland.'),
('c0000002-0000-0000-0000-000000000509', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 61.040000 AND longitude = 7.400000), 1, 4, 'The longest road tunnel in the world, 24.5 km, with lit caves along the way to break the drive.'),
('c0000002-0000-0000-0000-000000000510', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 61.229000 AND longitude = 7.100000), 2, 4, 'Day 4: about 80 km, with the short ferry from Fodnes to Mannheller.'),
('c0000002-0000-0000-0000-000000000511', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 61.664000 AND longitude = 6.827000), 0, 5, 'An arm of the Jostedal glacier, about an hour''s walk up the valley from the car park.'),
('c0000002-0000-0000-0000-000000000512', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 61.680000 AND longitude = 6.815000), 1, 5, 'Day 5: about 150 km. A campsite under the glacier, with the river running past.'),
('c0000002-0000-0000-0000-000000000513', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 61.872000 AND longitude = 6.850000), 0, 6, 'A cable car from the fjord to Mount Hoven, over 1,000 m above.'),
('c0000002-0000-0000-0000-000000000514', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 61.818000 AND longitude = 6.920000), 1, 6, 'A green glacier lake at the end of a quiet valley road.'),
('c0000002-0000-0000-0000-000000000515', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 61.870000 AND longitude = 6.860000), 2, 6, 'Day 6: about 30 km. Fill the water tank and empty before the mountain road.'),
('c0000002-0000-0000-0000-000000000516', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 62.048000 AND longitude = 7.277000), 0, 7, 'A toll road climbs to a viewpoint about 1,500 m above the Geirangerfjord.'),
('c0000002-0000-0000-0000-000000000517', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 62.100800 AND longitude = 7.205900), 1, 7, 'The village at the end of the Geirangerfjord, a UNESCO World Heritage site.'),
('c0000002-0000-0000-0000-000000000518', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 62.100000 AND longitude = 7.200000), 2, 7, 'Day 7: about 100 km over the mountain.'),
('c0000002-0000-0000-0000-000000000519', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 62.126000 AND longitude = 7.195000), 0, 8, 'Eleven hairpins above Geiranger with a view down the whole fjord.'),
('c0000002-0000-0000-0000-000000000520', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 62.457300 AND longitude = 7.669300), 1, 8, 'A mountain road of hairpins and waterfalls, open from about late May to October.'),
('c0000002-0000-0000-0000-000000000521', 'a0000002-0000-0000-0000-000000000005', (SELECT id FROM places WHERE latitude = 62.472300 AND longitude = 6.154900), 2, 8, 'Day 8: about 220 km, with the ferry from Eidsdal to Linge. End the route in a town rebuilt in Art Nouveau style.');
END IF;
END
$route$;

-- ── The city trips go private once the van routes are public ──

-- By id: running the seed again cannot hide a trip made public later.
UPDATE itineraries
SET is_public = false, updated_at = NOW()
WHERE is_public = true
  AND id IN (
    '3921c5f4-54e2-4529-8d58-8a049a63399c',
    'a0000001-0000-0000-0000-000000000001',
    'a0000001-0000-0000-0000-000000000002',
    'a0000001-0000-0000-0000-000000000003',
    'a0000001-0000-0000-0000-000000000004',
    'a0000001-0000-0000-0000-000000000005',
    'a0000001-0000-0000-0000-000000000006',
    'a0000001-0000-0000-0000-000000000007',
    'a0000001-0000-0000-0000-000000000008',
    'a0000001-0000-0000-0000-000000000009',
    'a0000001-0000-0000-0000-000000000010',
    'a0000001-0000-0000-0000-000000000011',
    'a0000001-0000-0000-0000-000000000012',
    'a0000001-0000-0000-0000-000000000013',
    'a0000001-0000-0000-0000-000000000014'
  );

COMMIT;
