-- ============================================================
-- Seed: more van routes
-- Two routes by van for @itspaula that follow the places of the
-- city trips of the account (Tuscany, Assisi, Japan), which go
-- private (kept, not deleted), and twenty routes by van on the
-- official accounts, from Asturias and Iceland to New Zealand,
-- Utah and Patagonia.
-- Safe to run again: a route that is there is left as it is,
-- and one that was deleted is created again.
-- created_at is set by hand to order Explore, which shows the
-- newest first: Spain, then the rest of Europe, then the world.
-- Photos: Unsplash, free under the Unsplash License.
-- ============================================================

BEGIN;

-- ── 6. 6 Days in Tuscany and Umbria by Van: Val d'Orcia to Assisi ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000006') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000006',
  (SELECT id FROM users WHERE username = 'itspaula'),
  '6 Days in Tuscany and Umbria by Van: Val d''Orcia to Assisi',
  'The Tuscany of postcards, slowly and by van: medieval towers, the cypresses of the Val d''Orcia, wine cellars and hot springs, then over into Umbria to end in Assisi, about 300 km from Florence. Spring and early autumn are the best seasons. Every historic centre is a ZTL, a limited traffic zone watched by cameras, so leave the van at the camper areas outside the walls; most have water and a place to empty.',
  'Tuscany', 'Tuscany and Umbria, Italy', 43.1, 11.6, 'IT',
  '2026-05-16', '2026-05-21',
  'https://images.unsplash.com/photo-1791117540962-530f1b84cc13?w=800&h=533&auto=format&fit=crop',
  650.00, 'EUR', 2, NULL, true, 6, 'camper_van',
  '2026-12-10 16:51:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000601', 'San Gimignano', 'San Gimignano, Siena, Italy', 43.467700, 11.043200, 'city'),
('b0000002-0000-0000-0000-000000000602', 'Camper area in San Gimignano', 'San Gimignano, Siena, Italy', 43.462000, 11.039000, 'camping'),
('b0000002-0000-0000-0000-000000000603', 'Monteriggioni', 'Monteriggioni, Siena, Italy', 43.389700, 11.223500, 'monument'),
('b0000002-0000-0000-0000-000000000604', 'Piazza del Campo', 'Piazza del Campo, Siena, Italy', 43.318400, 11.331600, 'city'),
('b0000002-0000-0000-0000-000000000605', 'Camper area in Siena', 'Siena, Italy', 43.333000, 11.320000, 'camping'),
('b0000002-0000-0000-0000-000000000606', 'San Quirico d''Orcia', 'San Quirico d''Orcia, Siena, Italy', 43.059000, 11.605000, 'city'),
('b0000002-0000-0000-0000-000000000607', 'Chapel of the Madonna di Vitaleta', 'Cappella della Madonna di Vitaleta, San Quirico d''Orcia, Italy', 43.047300, 11.634500, 'monument'),
('b0000002-0000-0000-0000-000000000608', 'Pienza', 'Pienza, Siena, Italy', 43.076700, 11.678800, 'city'),
('b0000002-0000-0000-0000-000000000609', 'Camper area in Pienza', 'Pienza, Siena, Italy', 43.079000, 11.674000, 'camping'),
('b0000002-0000-0000-0000-000000000610', 'Bagno Vignoni', 'Bagno Vignoni, Siena, Italy', 43.028000, 11.619000, 'nature'),
('b0000002-0000-0000-0000-000000000611', 'Montepulciano', 'Montepulciano, Siena, Italy', 43.092500, 11.780000, 'city'),
('b0000002-0000-0000-0000-000000000612', 'Camper area in Montepulciano', 'Montepulciano, Siena, Italy', 43.099000, 11.783000, 'camping'),
('b0000002-0000-0000-0000-000000000613', 'Cortona', 'Cortona, Arezzo, Italy', 43.275300, 11.985800, 'city'),
('b0000002-0000-0000-0000-000000000614', 'Lake Trasimeno', 'Passignano sul Trasimeno, Perugia, Italy', 43.185000, 12.137000, 'nature'),
('b0000002-0000-0000-0000-000000000615', 'Campsite on Lake Trasimeno', 'Passignano sul Trasimeno, Perugia, Italy', 43.188000, 12.130000, 'camping'),
('b0000002-0000-0000-0000-000000000616', 'Basilica of Saint Francis', 'Basilica di San Francesco, Assisi, Italy', 43.075000, 12.605000, 'monument'),
('b0000002-0000-0000-0000-000000000617', 'Rocca Maggiore', 'Rocca Maggiore, Assisi, Italy', 43.071800, 12.617000, 'monument')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000601', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.467700 AND longitude = 11.043200), 0, 1, 'The town of medieval towers. Leave the van below the walls and walk in: the old town is closed to traffic.'),
('c0000002-0000-0000-0000-000000000602', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.462000 AND longitude = 11.039000), 1, 1, 'Day 1: about 55 km from Florence. Most towns in Tuscany have an area di sosta for campers, many with water and a place to empty.'),
('c0000002-0000-0000-0000-000000000603', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.389700 AND longitude = 11.223500), 0, 2, 'A small village inside a complete ring of walls and towers, a short stop on the way to Siena.'),
('c0000002-0000-0000-0000-000000000604', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.318400 AND longitude = 11.331600), 1, 2, 'The shell-shaped square of Siena and its striped cathedral. Leave the van outside the walls; escalators climb from some car parks up to the centre.'),
('c0000002-0000-0000-0000-000000000605', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.333000 AND longitude = 11.320000), 2, 2, 'Day 2: about 45 km.'),
('c0000002-0000-0000-0000-000000000606', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.059000 AND longitude = 11.605000), 0, 3, 'A walled village in the heart of the Val d''Orcia, a UNESCO World Heritage landscape of bare hills and cypresses.'),
('c0000002-0000-0000-0000-000000000607', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.047300 AND longitude = 11.634500), 1, 3, 'The small chapel among cypresses seen on so many postcards, a short walk along a gravel track from the road.'),
('c0000002-0000-0000-0000-000000000608', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.076700 AND longitude = 11.678800), 2, 3, 'A Renaissance town rebuilt by a pope, with views over the whole valley. Buy pecorino, the local sheep''s cheese.'),
('c0000002-0000-0000-0000-000000000609', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.079000 AND longitude = 11.674000), 3, 3, 'Day 3: about 60 km.'),
('c0000002-0000-0000-0000-000000000610', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.028000 AND longitude = 11.619000), 0, 4, 'A village whose square is a pool of hot spring water. You can''t bathe in it, but the warm streams below the village are free.'),
('c0000002-0000-0000-0000-000000000611', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.092500 AND longitude = 11.780000), 1, 4, 'A hill town of wine cellars dug into the rock: taste the Vino Nobile, if you are not the one driving.'),
('c0000002-0000-0000-0000-000000000612', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.099000 AND longitude = 11.783000), 2, 4, 'Day 4: about 40 km. Fill the water tank and empty before crossing into Umbria.'),
('c0000002-0000-0000-0000-000000000613', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.275300 AND longitude = 11.985800), 0, 5, 'An Etruscan hill town over the Valdichiana. The streets are steep: wear good shoes.'),
('c0000002-0000-0000-0000-000000000614', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.185000 AND longitude = 12.137000), 1, 5, 'The largest lake in central Italy, with a ferry from Passignano to the fishing village on Isola Maggiore.'),
('c0000002-0000-0000-0000-000000000615', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.188000 AND longitude = 12.130000), 2, 5, 'Day 5: about 50 km. A lakeside campsite for the last night.'),
('c0000002-0000-0000-0000-000000000616', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.075000 AND longitude = 12.605000), 0, 6, 'Day 6: about 50 km. Two churches one on top of the other, covered in medieval frescoes. Park at the camper area below the town and walk up.'),
('c0000002-0000-0000-0000-000000000617', 'a0000002-0000-0000-0000-000000000006', (SELECT id FROM places WHERE latitude = 43.071800 AND longitude = 12.617000), 1, 6, 'The castle above Assisi, for the view over the Umbrian plain at sunset.');
END IF;
END
$route$;

-- ── 7. 8 Days in Hokkaido by Campervan: Lakes, Volcanoes and Lavender ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000007') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000007',
  (SELECT id FROM users WHERE username = 'itspaula'),
  '8 Days in Hokkaido by Campervan: Lakes, Volcanoes and Lavender',
  'Japan''s northern island is made for a campervan: cool summers, quiet roads, hot springs everywhere and campervans to rent in Sapporo. About 800 km in a loop from Sapporo past caldera lakes, volcanoes and the flower fields of Furano and Biei, at their best in July. Japan drives on the left and asks for an international driving permit or, for some countries, an official translation of the licence: check yours before booking.',
  'Hokkaido', 'Hokkaido, Japan', 43.2, 142.6, 'JP',
  '2026-07-11', '2026-07-18',
  'https://images.unsplash.com/photo-1694155011869-6ec870281cfa?w=800&h=533&auto=format&fit=crop',
  2200.00, 'EUR', 2, NULL, true, 8, 'camper_van',
  '2026-12-10 16:37:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000701', 'Otaru Canal', 'Otaru Canal, Otaru, Hokkaido, Japan', 43.198500, 141.002600, 'city'),
('b0000002-0000-0000-0000-000000000702', 'Campsite near Otaru', 'Otaru, Hokkaido, Japan', 43.190000, 140.990000, 'camping'),
('b0000002-0000-0000-0000-000000000703', 'Nikka Whisky Yoichi Distillery', 'Yoichi, Hokkaido, Japan', 43.188000, 140.790000, 'activity'),
('b0000002-0000-0000-0000-000000000704', 'Mount Yotei and Niseko', 'Niseko, Hokkaido, Japan', 42.860000, 140.700000, 'nature'),
('b0000002-0000-0000-0000-000000000705', 'Campsite in Niseko', 'Niseko, Hokkaido, Japan', 42.870000, 140.690000, 'camping'),
('b0000002-0000-0000-0000-000000000706', 'Lake Toya', 'Lake Toya, Hokkaido, Japan', 42.600000, 140.850000, 'nature'),
('b0000002-0000-0000-0000-000000000707', 'Showa-shinzan and Mount Usu', 'Showa-shinzan, Sobetsu, Hokkaido, Japan', 42.543000, 140.864000, 'nature'),
('b0000002-0000-0000-0000-000000000708', 'Campsite on Lake Toya', 'Toyako, Hokkaido, Japan', 42.570000, 140.820000, 'camping'),
('b0000002-0000-0000-0000-000000000709', 'Noboribetsu Hell Valley', 'Jigokudani, Noboribetsu, Hokkaido, Japan', 42.496000, 141.148000, 'nature'),
('b0000002-0000-0000-0000-000000000710', 'Campsite near Noboribetsu', 'Noboribetsu, Hokkaido, Japan', 42.460000, 141.100000, 'camping'),
('b0000002-0000-0000-0000-000000000711', 'Farm Tomita lavender fields', 'Nakafurano, Hokkaido, Japan', 43.418000, 142.427000, 'nature'),
('b0000002-0000-0000-0000-000000000712', 'Campsite in Furano', 'Furano, Hokkaido, Japan', 43.340000, 142.380000, 'camping'),
('b0000002-0000-0000-0000-000000000713', 'Shikisai-no-Oka', 'Shikisai-no-Oka, Biei, Hokkaido, Japan', 43.515000, 142.465000, 'nature'),
('b0000002-0000-0000-0000-000000000714', 'Blue Pond', 'Shirogane Blue Pond, Biei, Hokkaido, Japan', 43.495000, 142.614000, 'nature'),
('b0000002-0000-0000-0000-000000000715', 'Campsite in Biei', 'Biei, Hokkaido, Japan', 43.590000, 142.470000, 'camping'),
('b0000002-0000-0000-0000-000000000716', 'Asahikawa ramen', 'Asahikawa, Hokkaido, Japan', 43.770000, 142.365000, 'local_tip'),
('b0000002-0000-0000-0000-000000000717', 'Sounkyo Gorge', 'Sounkyo, Kamikawa, Hokkaido, Japan', 43.727000, 142.950000, 'nature'),
('b0000002-0000-0000-0000-000000000718', 'Campsite in Sounkyo', 'Sounkyo, Kamikawa, Hokkaido, Japan', 43.723000, 142.942000, 'camping'),
('b0000002-0000-0000-0000-000000000719', 'Sapporo', 'Sapporo, Hokkaido, Japan', 43.061800, 141.354500, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000701', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.198500 AND longitude = 141.002600), 0, 1, 'Pick up the campervan in Sapporo and drive to Otaru, an old port with stone warehouses along the canal and fresh seafood.'),
('c0000002-0000-0000-0000-000000000702', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.190000 AND longitude = 140.990000), 1, 1, 'Day 1: about 40 km. Besides campsites, RV Parks are paid spots for campervans with power and toilets; book them online.'),
('c0000002-0000-0000-0000-000000000703', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.188000 AND longitude = 140.790000), 0, 2, 'Stone buildings where Japanese whisky grew up. Book the tour ahead; whoever drives skips the tasting, as the limit at the wheel in Japan is practically zero.'),
('c0000002-0000-0000-0000-000000000704', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 42.860000 AND longitude = 140.700000), 1, 2, 'The volcano they call the Fuji of Hokkaido, with walks and onsen at its foot. Many baths still turn away tattoos, so ask first.'),
('c0000002-0000-0000-0000-000000000705', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 42.870000 AND longitude = 140.690000), 2, 2, 'Day 2: about 90 km.'),
('c0000002-0000-0000-0000-000000000706', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 42.600000 AND longitude = 140.850000), 0, 3, 'A round caldera lake with an island in the middle and fireworks over the water on summer nights.'),
('c0000002-0000-0000-0000-000000000707', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 42.543000 AND longitude = 140.864000), 1, 3, 'A volcano that rose from a wheat field in the 1940s; a ropeway climbs Mount Usu next to it.'),
('c0000002-0000-0000-0000-000000000708', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 42.570000 AND longitude = 140.820000), 2, 3, 'Day 3: about 50 km.'),
('c0000002-0000-0000-0000-000000000709', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 42.496000 AND longitude = 141.148000), 0, 4, 'Steaming vents and sulphur streams above an onsen town. Walk on to the Oyunuma river, where a warm stream makes a free footbath.'),
('c0000002-0000-0000-0000-000000000710', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 42.460000 AND longitude = 141.100000), 1, 4, 'Day 4: about 60 km. Roadside stations (michi-no-eki) have free parking and toilets open all night, fine for a rest on the long drive tomorrow, but not for camping.'),
('c0000002-0000-0000-0000-000000000711', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.418000 AND longitude = 142.427000), 0, 5, 'Lavender at its best in July, free to walk among, with lavender ice cream at the farm.'),
('c0000002-0000-0000-0000-000000000712', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.340000 AND longitude = 142.380000), 1, 5, 'Day 5: about 220 km, most of it on the expressway, the longest drive of the trip.'),
('c0000002-0000-0000-0000-000000000713', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.515000 AND longitude = 142.465000), 0, 6, 'Hills striped with flowers in every colour, from spring to autumn.'),
('c0000002-0000-0000-0000-000000000714', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.495000 AND longitude = 142.614000), 1, 6, 'A pond turned blue by the minerals of the hot springs upstream, with dead larches standing in the water.'),
('c0000002-0000-0000-0000-000000000715', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.590000 AND longitude = 142.470000), 2, 6, 'Day 6: about 40 km.'),
('c0000002-0000-0000-0000-000000000716', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.770000 AND longitude = 142.365000), 0, 7, 'Stop for a bowl of Asahikawa ramen, a soy-sauce broth made for cold winters.'),
('c0000002-0000-0000-0000-000000000717', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.727000 AND longitude = 142.950000), 1, 7, 'Cliffs and waterfalls in Daisetsuzan National Park; a ropeway climbs Mount Kurodake for walks above the tree line.'),
('c0000002-0000-0000-0000-000000000718', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.723000 AND longitude = 142.942000), 2, 7, 'Day 7: about 90 km. Empty grey water only at campsites and RV Parks, and do it here before returning the van.'),
('c0000002-0000-0000-0000-000000000719', 'a0000002-0000-0000-0000-000000000007', (SELECT id FROM places WHERE latitude = 43.061800 AND longitude = 141.354500), 0, 8, 'Day 8: about 220 km back by expressway. Return the campervan and end with miso ramen in Sapporo, where it was born.');
END IF;
END
$route$;

-- ── The other trips of the account go private ──

-- By id: running the seed again cannot hide a trip made public later.
UPDATE itineraries
SET is_public = false, updated_at = NOW()
WHERE is_public = true
  AND id IN (
    '5d6aafa8-24bc-4399-a888-026c6525b4bd',
    '64fe6bed-8e99-45d8-ac9c-43202ead3eee',
    'cb74e894-5c0a-4a83-8eba-9c2defc613a5'
  );


-- ── Routes of the official accounts ──

-- ── 8. 7 Days in Asturias by Van: Fishing Villages, Cider and the Picos de Europa (TBAT3) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000008') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000008',
  (SELECT id FROM users WHERE email = 'tobeatraveller+3@gmail.com'),
  '7 Days in Asturias by Van: Fishing Villages, Cider and the Picos de Europa',
  'Green Spain by van, from the coast to the mountains: fishing villages in coves, cider poured from high above the glass and the limestone peaks of the Picos de Europa, about 400 km from Oviedo to Llanes. June and September have long days and fewer crowds. In Spain a van may park overnight where parking is allowed, as long as nothing comes out of it (no awning or chairs), but many towns ban it: check the signs or use campsites and camper areas.',
  'Asturias', 'Asturias, Spain', 43.36, -5.85, 'ES',
  '2026-06-06', '2026-06-12',
  'https://images.unsplash.com/photo-1784117752490-8deafa232749?w=800&h=533&auto=format&fit=crop',
  600.00, 'EUR', 2, NULL, true, 7, 'camper_van',
  '2026-12-10 17:00:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000801', 'Oviedo', 'Oviedo, Asturias, Spain', 43.361400, -5.849400, 'city'),
('b0000002-0000-0000-0000-000000000802', 'Cudillero', 'Cudillero, Asturias, Spain', 43.563000, -6.146000, 'city'),
('b0000002-0000-0000-0000-000000000803', 'Campsite near Cudillero', 'Cudillero, Asturias, Spain', 43.556000, -6.155000, 'camping'),
('b0000002-0000-0000-0000-000000000804', 'Playa del Silencio', 'Playa del Silencio, Cudillero, Spain', 43.567000, -6.264000, 'beach'),
('b0000002-0000-0000-0000-000000000805', 'Luarca', 'Luarca, Asturias, Spain', 43.543200, -6.536300, 'city'),
('b0000002-0000-0000-0000-000000000806', 'Campsite in Luarca', 'Luarca, Asturias, Spain', 43.547000, -6.525000, 'camping'),
('b0000002-0000-0000-0000-000000000807', 'Cimadevilla', 'Cimadevilla, Gijón, Spain', 43.545000, -5.662000, 'city'),
('b0000002-0000-0000-0000-000000000808', 'Camper area in Gijón', 'Gijón, Asturias, Spain', 43.541000, -5.625000, 'camping'),
('b0000002-0000-0000-0000-000000000809', 'Lastres', 'Lastres, Colunga, Spain', 43.514000, -5.267000, 'city'),
('b0000002-0000-0000-0000-000000000810', 'Ribadesella', 'Ribadesella, Asturias, Spain', 43.462000, -5.059000, 'city'),
('b0000002-0000-0000-0000-000000000811', 'Campsite in Ribadesella', 'Ribadesella, Asturias, Spain', 43.456000, -5.070000, 'camping'),
('b0000002-0000-0000-0000-000000000812', 'Bridge of Cangas de Onís', 'Cangas de Onís, Asturias, Spain', 43.350000, -5.130000, 'monument'),
('b0000002-0000-0000-0000-000000000813', 'Lakes of Covadonga', 'Lagos de Covadonga, Cangas de Onís, Spain', 43.270000, -4.985000, 'nature'),
('b0000002-0000-0000-0000-000000000814', 'Campsite near Cangas de Onís', 'Cangas de Onís, Asturias, Spain', 43.347000, -5.115000, 'camping'),
('b0000002-0000-0000-0000-000000000815', 'Cares Trail', 'Poncebos, Cabrales, Spain', 43.256000, -4.830000, 'activity'),
('b0000002-0000-0000-0000-000000000816', 'Cabrales cheese cave', 'Arenas de Cabrales, Asturias, Spain', 43.302000, -4.816000, 'local_tip'),
('b0000002-0000-0000-0000-000000000817', 'Campsite in Arenas de Cabrales', 'Arenas de Cabrales, Asturias, Spain', 43.300000, -4.810000, 'camping'),
('b0000002-0000-0000-0000-000000000818', 'Bufones de Pría', 'Bufones de Pría, Llanes, Spain', 43.450000, -4.920000, 'nature'),
('b0000002-0000-0000-0000-000000000819', 'Cubes of Memory', 'Cubos de la Memoria, Llanes, Spain', 43.420000, -4.748000, 'monument')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000801', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.361400 AND longitude = -5.849400), 0, 1, 'Start with the cathedral and a cider house on Calle Gascona, where the cider is poured from high above the glass to wake it up.'),
('c0000002-0000-0000-0000-000000000802', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.563000 AND longitude = -6.146000), 1, 1, 'Coloured houses stacked like an amphitheatre around a small fishing harbour. Park at the top; the streets down are too narrow for a van.'),
('c0000002-0000-0000-0000-000000000803', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.556000 AND longitude = -6.155000), 2, 1, 'Day 1: about 60 km.'),
('c0000002-0000-0000-0000-000000000804', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.567000 AND longitude = -6.264000), 0, 2, 'A cove of pebbles under green cliffs, down a steep path from the car park.'),
('c0000002-0000-0000-0000-000000000805', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.543200 AND longitude = -6.536300), 1, 2, 'The white town of the green coast: a harbour of painted boats and a cemetery on the headland above it.'),
('c0000002-0000-0000-0000-000000000806', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.547000 AND longitude = -6.525000), 2, 2, 'Day 2: about 45 km.'),
('c0000002-0000-0000-0000-000000000807', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.545000 AND longitude = -5.662000), 0, 3, 'Gijón''s old fishermen''s quarter, with the Elogio del Horizonte sculpture on the hill above the sea.'),
('c0000002-0000-0000-0000-000000000808', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.541000 AND longitude = -5.625000), 1, 3, 'Day 3: about 110 km, most of it on the motorway.'),
('c0000002-0000-0000-0000-000000000809', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.514000 AND longitude = -5.267000), 0, 4, 'A fishing village hanging over its harbour, one of the prettiest on the coast.'),
('c0000002-0000-0000-0000-000000000810', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.462000 AND longitude = -5.059000), 1, 4, 'Where the Sella river meets the sea. Book ahead for the Tito Bustillo cave and its Palaeolithic paintings.'),
('c0000002-0000-0000-0000-000000000811', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.456000 AND longitude = -5.070000), 2, 4, 'Day 4: about 70 km.'),
('c0000002-0000-0000-0000-000000000812', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.350000 AND longitude = -5.130000), 0, 5, 'A medieval bridge, called Roman, with the Asturian cross hanging from its arch.'),
('c0000002-0000-0000-0000-000000000813', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.270000 AND longitude = -4.985000), 1, 5, 'Two glacial lakes high in the Picos de Europa. In summer and on holidays the road up is closed to private vehicles by day: leave the van in Cangas de Onís and take the bus.'),
('c0000002-0000-0000-0000-000000000814', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.347000 AND longitude = -5.115000), 2, 5, 'Day 5: about 50 km.'),
('c0000002-0000-0000-0000-000000000815', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.256000 AND longitude = -4.830000), 0, 6, 'A path cut into the walls of a gorge, about 12 km each way from Poncebos to Caín. Walk as far as you like and turn back; take water and sun cream.'),
('c0000002-0000-0000-0000-000000000816', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.302000 AND longitude = -4.816000), 1, 6, 'Taste Cabrales, a strong blue cheese matured in limestone caves.'),
('c0000002-0000-0000-0000-000000000817', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.300000 AND longitude = -4.810000), 2, 6, 'Day 6: about 35 km. Fill up with water and empty here.'),
('c0000002-0000-0000-0000-000000000818', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.450000 AND longitude = -4.920000), 0, 7, 'Blowholes in the cliffs that roar and spray when the sea is rough. Keep behind the fences.'),
('c0000002-0000-0000-0000-000000000819', 'a0000002-0000-0000-0000-000000000008', (SELECT id FROM places WHERE latitude = 43.420000 AND longitude = -4.748000), 1, 7, 'Day 7: about 40 km. The harbour wall of Llanes, painted in blocks of colour by the artist Agustín Ibarrola, to end the route.');
END IF;
END
$route$;

-- ── 9. 6 Days in Galicia by Van: Rías Baixas to the Costa da Morte (TBAT3) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000009') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000009',
  (SELECT id FROM users WHERE email = 'tobeatraveller+3@gmail.com'),
  '6 Days in Galicia by Van: Rías Baixas to the Costa da Morte',
  'Galicia by van: the sheltered rías with their seafood and Albariño, Santiago de Compostela and the wild Costa da Morte, where the Camino ends at the sea, about 400 km from Vigo to A Coruña. Late summer brings the warmest sea, and the weather changes fast all year, so pack layers. In Spain a van may park overnight where parking is allowed, as long as nothing comes out of it (no awning or chairs), but many beach car parks ban it: use campsites and camper areas.',
  'Galicia', 'Galicia, Spain', 42.9, -8.7, 'ES',
  '2026-08-22', '2026-08-27',
  'https://images.unsplash.com/photo-1744194309383-a0a042a21c3d?w=800&h=533&auto=format&fit=crop&crop=bottom',
  550.00, 'EUR', 2, NULL, true, 6, 'camper_van',
  '2026-12-10 16:57:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000000901', 'Cíes Islands', 'Illas Cíes, Vigo, Spain', 42.223000, -8.905000, 'island'),
('b0000002-0000-0000-0000-000000000902', 'Campsite near Vigo', 'Vigo, Pontevedra, Spain', 42.200000, -8.770000, 'camping'),
('b0000002-0000-0000-0000-000000000903', 'Combarro', 'Combarro, Poio, Spain', 42.431000, -8.706000, 'city'),
('b0000002-0000-0000-0000-000000000904', 'Cambados', 'Cambados, Pontevedra, Spain', 42.514000, -8.814000, 'local_tip'),
('b0000002-0000-0000-0000-000000000905', 'Campsite near O Grove', 'O Grove, Pontevedra, Spain', 42.490000, -8.860000, 'camping'),
('b0000002-0000-0000-0000-000000000906', 'Cathedral of Santiago de Compostela', 'Praza do Obradoiro, Santiago de Compostela, Spain', 42.880600, -8.544600, 'monument'),
('b0000002-0000-0000-0000-000000000907', 'Camper area in Santiago', 'Santiago de Compostela, A Coruña, Spain', 42.890000, -8.530000, 'camping'),
('b0000002-0000-0000-0000-000000000908', 'Ézaro waterfall', 'Fervenza do Ézaro, Dumbría, Spain', 42.910000, -9.125000, 'nature'),
('b0000002-0000-0000-0000-000000000909', 'Cape Finisterre', 'Cabo Fisterra, Fisterra, Spain', 42.882500, -9.271700, 'nature'),
('b0000002-0000-0000-0000-000000000910', 'Campsite near Fisterra', 'Fisterra, A Coruña, Spain', 42.910000, -9.260000, 'camping'),
('b0000002-0000-0000-0000-000000000911', 'Sanctuary of the Virxe da Barca', 'Muxía, A Coruña, Spain', 43.108000, -9.219000, 'monument'),
('b0000002-0000-0000-0000-000000000912', 'Cabo Vilán', 'Cabo Vilán, Camariñas, Spain', 43.160000, -9.210000, 'nature'),
('b0000002-0000-0000-0000-000000000913', 'Campsite near Camariñas', 'Camariñas, A Coruña, Spain', 43.130000, -9.180000, 'camping'),
('b0000002-0000-0000-0000-000000000914', 'Tower of Hercules', 'Torre de Hércules, A Coruña, Spain', 43.385800, -8.406500, 'monument')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000000901', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.223000 AND longitude = -8.905000), 0, 1, 'Ferries leave Vigo for these islands of white sand. Visitors are limited: get the free permit from the Galician government, then book the ferry.'),
('c0000002-0000-0000-0000-000000000902', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.200000 AND longitude = -8.770000), 1, 1, 'Day 1: start in Vigo and leave the van at the campsite while you visit the islands.'),
('c0000002-0000-0000-0000-000000000903', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.431000 AND longitude = -8.706000), 0, 2, 'A fishing village of stone granaries (hórreos) standing right on the shore.'),
('c0000002-0000-0000-0000-000000000904', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.514000 AND longitude = -8.814000), 1, 2, 'The home of Albariño, the white wine of the Rías Baixas: taste it at a winery, if you are not the one driving.'),
('c0000002-0000-0000-0000-000000000905', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.490000 AND longitude = -8.860000), 2, 2, 'Day 2: about 70 km.'),
('c0000002-0000-0000-0000-000000000906', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.880600 AND longitude = -8.544600), 0, 3, 'Where the Camino de Santiago ends. Leave the van at the camper area outside the old town and walk in.'),
('c0000002-0000-0000-0000-000000000907', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.890000 AND longitude = -8.530000), 1, 3, 'Day 3: about 75 km.'),
('c0000002-0000-0000-0000-000000000908', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.910000 AND longitude = -9.125000), 0, 4, 'The Xallas river ends in a waterfall that drops almost onto the beach.'),
('c0000002-0000-0000-0000-000000000909', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.882500 AND longitude = -9.271700), 1, 4, 'The lighthouse at the end of the Camino, once thought to be the end of the world. Stay for the sunset over the Atlantic.'),
('c0000002-0000-0000-0000-000000000910', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 42.910000 AND longitude = -9.260000), 2, 4, 'Day 4: about 100 km.'),
('c0000002-0000-0000-0000-000000000911', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 43.108000 AND longitude = -9.219000), 0, 5, 'A church on the rocks of Muxía, battered by the waves of the Costa da Morte.'),
('c0000002-0000-0000-0000-000000000912', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 43.160000 AND longitude = -9.210000), 1, 5, 'A lighthouse on a granite point and, nearby, the English Cemetery, where the sailors of a British navy ship that sank off the coast in 1890 are buried.'),
('c0000002-0000-0000-0000-000000000913', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 43.130000 AND longitude = -9.180000), 2, 5, 'Day 5: about 60 km.'),
('c0000002-0000-0000-0000-000000000914', 'a0000002-0000-0000-0000-000000000009', (SELECT id FROM places WHERE latitude = 43.385800 AND longitude = -8.406500), 0, 6, 'Day 6: about 100 km. A Roman lighthouse still working after almost two thousand years, to end the route.');
END IF;
END
$route$;

-- ── 10. 5 Days Through Andalusia's White Villages by Van: Grazalema and Ronda (TBAT3) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000010') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000010',
  (SELECT id FROM users WHERE email = 'tobeatraveller+3@gmail.com'),
  '5 Days Through Andalusia''s White Villages by Van: Grazalema and Ronda',
  'White villages on cliffs and in the mountains of Cádiz and Málaga, by van: about 350 km from Seville to El Torcal, through the Sierra de Grazalema, Ronda and the Caminito del Rey. Go in spring or autumn: inland, summer often goes over 40 °C. The mountain roads are narrow and winding, fine for a van and slow for a big motorhome. In Spain a van may park overnight where parking is allowed, as long as nothing comes out of it (no awning or chairs); campsites and camper areas are easy to find.',
  'Andalusia', 'Andalusia, Spain', 36.75, -5.3, 'ES',
  '2026-04-15', '2026-04-19',
  'https://images.unsplash.com/photo-1783683296154-79e2d6af72fb?w=800&h=533&auto=format&fit=crop',
  400.00, 'EUR', 2, NULL, true, 5, 'camper_van',
  '2026-12-10 16:58:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001001', 'Arcos de la Frontera', 'Arcos de la Frontera, Cádiz, Spain', 36.750500, -5.806000, 'city'),
('b0000002-0000-0000-0000-000000001002', 'Campsite in Arcos de la Frontera', 'Arcos de la Frontera, Cádiz, Spain', 36.760000, -5.790000, 'camping'),
('b0000002-0000-0000-0000-000000001003', 'Grazalema', 'Grazalema, Cádiz, Spain', 36.759000, -5.367000, 'city'),
('b0000002-0000-0000-0000-000000001004', 'Zahara de la Sierra', 'Zahara de la Sierra, Cádiz, Spain', 36.840000, -5.391000, 'city'),
('b0000002-0000-0000-0000-000000001005', 'Campsite near Grazalema', 'Grazalema, Cádiz, Spain', 36.762000, -5.360000, 'camping'),
('b0000002-0000-0000-0000-000000001006', 'Setenil de las Bodegas', 'Setenil de las Bodegas, Cádiz, Spain', 36.863000, -5.181000, 'city'),
('b0000002-0000-0000-0000-000000001007', 'Puente Nuevo of Ronda', 'Puente Nuevo, Ronda, Spain', 36.741000, -5.166000, 'monument'),
('b0000002-0000-0000-0000-000000001008', 'Camper area in Ronda', 'Ronda, Málaga, Spain', 36.730000, -5.160000, 'camping'),
('b0000002-0000-0000-0000-000000001009', 'Júzcar', 'Júzcar, Málaga, Spain', 36.623000, -5.172000, 'city'),
('b0000002-0000-0000-0000-000000001010', 'Campsite in El Chorro', 'El Chorro, Álora, Spain', 36.905000, -4.760000, 'camping'),
('b0000002-0000-0000-0000-000000001011', 'Caminito del Rey', 'Caminito del Rey, Ardales, Spain', 36.930000, -4.790000, 'activity'),
('b0000002-0000-0000-0000-000000001012', 'El Torcal de Antequera', 'El Torcal, Antequera, Spain', 36.953000, -4.544000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001001', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.750500 AND longitude = -5.806000), 0, 1, 'The first white village, on the edge of a cliff over the Guadalete river. The old town is steep and narrow: park below and walk up.'),
('c0000002-0000-0000-0000-000000001002', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.760000 AND longitude = -5.790000), 1, 1, 'Day 1: about 90 km from Seville.'),
('c0000002-0000-0000-0000-000000001003', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.759000 AND longitude = -5.367000), 0, 2, 'A mountain village in one of the rainiest corners of Spain, hence the green hills around it.'),
('c0000002-0000-0000-0000-000000001004', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.840000 AND longitude = -5.391000), 1, 2, 'A village under a Moorish castle tower, above a turquoise reservoir. The pass from Grazalema climbs in tight hairpins.'),
('c0000002-0000-0000-0000-000000001005', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.762000 AND longitude = -5.360000), 2, 2, 'Day 2: about 60 km.'),
('c0000002-0000-0000-0000-000000001006', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.863000 AND longitude = -5.181000), 0, 3, 'Houses built into the rock of a gorge, with streets running under the overhang.'),
('c0000002-0000-0000-0000-000000001007', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.741000 AND longitude = -5.166000), 1, 3, 'The bridge over the Tajo gorge, almost 100 m deep. Walk down the path below it for the best view.'),
('c0000002-0000-0000-0000-000000001008', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.730000 AND longitude = -5.160000), 2, 3, 'Day 3: about 50 km.'),
('c0000002-0000-0000-0000-000000001009', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.623000 AND longitude = -5.172000), 0, 4, 'A white village of the Genal valley that was painted blue for a film in 2011 and stayed that way.'),
('c0000002-0000-0000-0000-000000001010', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.905000 AND longitude = -4.760000), 1, 4, 'Day 4: about 120 km, to the Genal valley and back past Ronda.'),
('c0000002-0000-0000-0000-000000001011', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.930000 AND longitude = -4.790000), 0, 5, 'A walkway pinned to the walls of the Gaitanes gorge, about 8 km on foot. Book the tickets online, well ahead in spring.'),
('c0000002-0000-0000-0000-000000001012', 'a0000002-0000-0000-0000-000000000010', (SELECT id FROM places WHERE latitude = 36.953000 AND longitude = -4.544000), 1, 5, 'Day 5: about 40 km. Limestone shaped into stacks and mazes by wind and rain; walk the short trail to end the route.');
END IF;
END
$route$;

-- ── 11. 7 Days in the Spanish Pyrenees by Van: Ordesa, Aínsa and the Val d'Aran (TBAT4) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000011') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000011',
  (SELECT id FROM users WHERE email = 'tobeatraveller+4@gmail.com'),
  '7 Days in the Spanish Pyrenees by Van: Ordesa, Aínsa and the Val d''Aran',
  'High valleys, stone villages and the best walks of the Pyrenees, by van: about 450 km from Huesca to the Val d''Aran through Ordesa, Aínsa and Benasque. July and August are the season for the high trails; nights are cool even then. In summer the roads into Ordesa and to the head of the Benasque valley close to private vehicles and shuttle buses take over, so leave the van at the campsites below.',
  'Pyrenees', 'Aragon and Catalonia Pyrenees, Spain', 42.6, 0.2, 'ES',
  '2026-07-18', '2026-07-24',
  'https://images.unsplash.com/photo-1723124624319-b7b7cab1c391?w=800&h=533&auto=format&fit=crop',
  600.00, 'EUR', 2, NULL, true, 7, 'camper_van',
  '2026-12-10 16:59:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001101', 'Loarre Castle', 'Castillo de Loarre, Huesca, Spain', 42.326000, -0.612000, 'monument'),
('b0000002-0000-0000-0000-000000001102', 'Citadel of Jaca', 'Ciudadela de Jaca, Jaca, Spain', 42.570000, -0.555000, 'monument'),
('b0000002-0000-0000-0000-000000001103', 'Camper area in Jaca', 'Jaca, Huesca, Spain', 42.565000, -0.545000, 'camping'),
('b0000002-0000-0000-0000-000000001104', 'Monastery of San Juan de la Peña', 'San Juan de la Peña, Huesca, Spain', 42.508000, -0.673000, 'monument'),
('b0000002-0000-0000-0000-000000001105', 'Campsite in Torla', 'Torla-Ordesa, Huesca, Spain', 42.626000, -0.112000, 'camping'),
('b0000002-0000-0000-0000-000000001106', 'Horsetail Waterfall in Ordesa', 'Cola de Caballo, Ordesa y Monte Perdido National Park, Spain', 42.648000, -0.035000, 'activity'),
('b0000002-0000-0000-0000-000000001108', 'Aínsa', 'Aínsa, Huesca, Spain', 42.418000, 0.139000, 'city'),
('b0000002-0000-0000-0000-000000001109', 'Campsite near Aínsa', 'Aínsa, Huesca, Spain', 42.420000, 0.130000, 'camping'),
('b0000002-0000-0000-0000-000000001110', 'Benasque', 'Benasque, Huesca, Spain', 42.604000, 0.523000, 'city'),
('b0000002-0000-0000-0000-000000001111', 'Forau de Aiguallut', 'Forau de Aiguallut, Benasque, Spain', 42.660000, 0.650000, 'nature'),
('b0000002-0000-0000-0000-000000001112', 'Campsite in the Benasque valley', 'Benasque, Huesca, Spain', 42.620000, 0.530000, 'camping'),
('b0000002-0000-0000-0000-000000001113', 'Vielha', 'Vielha, Val d''Aran, Spain', 42.702000, 0.795000, 'city'),
('b0000002-0000-0000-0000-000000001114', 'Campsite near Vielha', 'Vielha, Lleida, Spain', 42.710000, 0.800000, 'camping'),
('b0000002-0000-0000-0000-000000001115', 'Bonaigua Pass', 'Port de la Bonaigua, Lleida, Spain', 42.663000, 0.980000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001101', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.326000 AND longitude = -0.612000), 0, 1, 'A Romanesque castle of the 11th century on a rock above the plain, one of the best kept in Europe.'),
('c0000002-0000-0000-0000-000000001102', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.570000 AND longitude = -0.555000), 1, 1, 'A star-shaped fortress with deer grazing in its moat.'),
('c0000002-0000-0000-0000-000000001103', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.565000 AND longitude = -0.545000), 2, 1, 'Day 1: about 110 km from Huesca.'),
('c0000002-0000-0000-0000-000000001104', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.508000 AND longitude = -0.673000), 0, 2, 'A monastery built under an overhanging rock, with a Romanesque cloister in its shadow.'),
('c0000002-0000-0000-0000-000000001105', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.626000 AND longitude = -0.112000), 1, 2, 'Day 2: about 90 km. Torla is the gateway to Ordesa.'),
('c0000002-0000-0000-0000-000000001106', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.648000 AND longitude = -0.035000), 0, 3, 'The classic walk up the Ordesa valley past waterfalls to the Cola de Caballo, about 17 km there and back. In summer the shuttle bus from Torla is the only way in.'),
('c0000002-0000-0000-0000-000000001107', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.626000 AND longitude = -0.112000), 1, 3, 'Day 3: no driving. Second night in the same place.'),
('c0000002-0000-0000-0000-000000001108', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.418000 AND longitude = 0.139000), 0, 4, 'A medieval village with an arcaded main square and views of Monte Perdido.'),
('c0000002-0000-0000-0000-000000001109', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.420000 AND longitude = 0.130000), 1, 4, 'Day 4: about 50 km.'),
('c0000002-0000-0000-0000-000000001110', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.604000 AND longitude = 0.523000), 0, 5, 'A mountain village at the foot of Aneto, the highest peak of the Pyrenees, reached through the narrow Ventamillo gorge.'),
('c0000002-0000-0000-0000-000000001111', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.660000 AND longitude = 0.650000), 1, 5, 'A waterfall that pours into a sinkhole; the water comes out again on the other side of the mountains, in the Val d''Aran. In summer a bus takes you to the start of the walk.'),
('c0000002-0000-0000-0000-000000001112', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.620000 AND longitude = 0.530000), 2, 5, 'Day 5: about 80 km.'),
('c0000002-0000-0000-0000-000000001113', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.702000 AND longitude = 0.795000), 0, 6, 'The main town of the Val d''Aran, where people speak Aranese, a form of Occitan.'),
('c0000002-0000-0000-0000-000000001114', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.710000 AND longitude = 0.800000), 1, 6, 'Day 6: about 110 km, through the Vielha tunnel. Fill up with water and empty here.'),
('c0000002-0000-0000-0000-000000001115', 'a0000002-0000-0000-0000-000000000011', (SELECT id FROM places WHERE latitude = 42.663000 AND longitude = 0.980000), 0, 7, 'Day 7: about 25 km up the valley. A pass at over 2,000 m with the whole Val d''Aran below, to end the route.');
END IF;
END
$route$;

-- ── 12. 8 Days on the North Coast 500 by Van: Scotland's Highland Loop (TBAT2) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000012') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000012',
  (SELECT id FROM users WHERE email = 'tobeatraveller+2@gmail.com'),
  '8 Days on the North Coast 500 by Van: Scotland''s Highland Loop',
  'The great loop of the Scottish Highlands from Inverness: about 830 km of sea lochs, white beaches and mountains. Much of the west is single-track road: pull into the passing places to let others by, and never park in them. Scotland''s right to wild camp covers tents, not vehicles, so sleep at campsites or places that welcome campervans. May and June bring long days and fewer midges than July and August.',
  'North Coast 500', 'Scottish Highlands, United Kingdom', 58, -4.6, 'GB',
  '2026-05-23', '2026-05-30',
  'https://images.unsplash.com/photo-1789043551093-9369708d16f8?w=800&h=533&auto=format&fit=crop',
  1300.00, 'EUR', 2, NULL, true, 8, 'camper_van',
  '2026-12-10 16:45:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001201', 'Bealach na Bà', 'Bealach na Bà, Applecross, United Kingdom', 57.420000, -5.700000, 'nature'),
('b0000002-0000-0000-0000-000000001202', 'Campsite in Applecross', 'Applecross, United Kingdom', 57.433000, -5.810000, 'camping'),
('b0000002-0000-0000-0000-000000001203', 'Torridon', 'Torridon, United Kingdom', 57.545000, -5.510000, 'nature'),
('b0000002-0000-0000-0000-000000001204', 'Campsite in Gairloch', 'Gairloch, United Kingdom', 57.728000, -5.690000, 'camping'),
('b0000002-0000-0000-0000-000000001205', 'Inverewe Garden', 'Inverewe Garden, Poolewe, United Kingdom', 57.775000, -5.597000, 'nature'),
('b0000002-0000-0000-0000-000000001206', 'Corrieshalloch Gorge', 'Corrieshalloch Gorge, United Kingdom', 57.756000, -5.022000, 'nature'),
('b0000002-0000-0000-0000-000000001207', 'Campsite in Ullapool', 'Ullapool, United Kingdom', 57.898000, -5.165000, 'camping'),
('b0000002-0000-0000-0000-000000001208', 'Achmelvich Beach', 'Achmelvich, United Kingdom', 58.170000, -5.305000, 'beach'),
('b0000002-0000-0000-0000-000000001209', 'Campsite at Achmelvich', 'Achmelvich, United Kingdom', 58.168000, -5.300000, 'camping'),
('b0000002-0000-0000-0000-000000001210', 'Kylesku Bridge', 'Kylesku, United Kingdom', 58.256000, -5.020000, 'monument'),
('b0000002-0000-0000-0000-000000001211', 'Smoo Cave', 'Smoo Cave, Durness, United Kingdom', 58.563000, -4.720000, 'nature'),
('b0000002-0000-0000-0000-000000001212', 'Campsite in Durness', 'Durness, United Kingdom', 58.570000, -4.745000, 'camping'),
('b0000002-0000-0000-0000-000000001213', 'Dunnet Head', 'Dunnet Head, United Kingdom', 58.671000, -3.377000, 'nature'),
('b0000002-0000-0000-0000-000000001214', 'Campsite near Dunnet', 'Dunnet, United Kingdom', 58.615000, -3.340000, 'camping'),
('b0000002-0000-0000-0000-000000001215', 'Duncansby Head', 'Duncansby Head, John o'' Groats, United Kingdom', 58.644000, -3.025000, 'nature'),
('b0000002-0000-0000-0000-000000001216', 'Dunrobin Castle', 'Dunrobin Castle, Golspie, United Kingdom', 57.982000, -3.945000, 'monument'),
('b0000002-0000-0000-0000-000000001217', 'Campsite in Dornoch', 'Dornoch, United Kingdom', 57.880000, -4.030000, 'camping'),
('b0000002-0000-0000-0000-000000001218', 'Chanonry Point', 'Chanonry Point, Fortrose, United Kingdom', 57.574000, -4.093000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001201', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.420000 AND longitude = -5.700000), 0, 1, 'A pass climbing to over 600 m in tight hairpins, signed as not advised for large vehicles or caravans. In a big motorhome, take the coast road round instead.'),
('c0000002-0000-0000-0000-000000001202', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.433000 AND longitude = -5.810000), 1, 1, 'Day 1: about 140 km from Inverness. Seafood at the inn by the bay.'),
('c0000002-0000-0000-0000-000000001203', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.545000 AND longitude = -5.510000), 0, 2, 'Steep sandstone mountains rising straight from the sea loch.'),
('c0000002-0000-0000-0000-000000001204', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.728000 AND longitude = -5.690000), 1, 2, 'Day 2: about 110 km.'),
('c0000002-0000-0000-0000-000000001205', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.775000 AND longitude = -5.597000), 0, 3, 'A garden of exotic plants that grow this far north thanks to the warm Gulf Stream.'),
('c0000002-0000-0000-0000-000000001206', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.756000 AND longitude = -5.022000), 1, 3, 'A deep, narrow gorge crossed by a swaying suspension bridge above the falls.'),
('c0000002-0000-0000-0000-000000001207', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.898000 AND longitude = -5.165000), 2, 3, 'Day 3: about 90 km.'),
('c0000002-0000-0000-0000-000000001208', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 58.170000 AND longitude = -5.305000), 0, 4, 'White sand and turquoise water that look nothing like Scotland, until you touch the water.'),
('c0000002-0000-0000-0000-000000001209', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 58.168000 AND longitude = -5.300000), 1, 4, 'Day 4: about 70 km. The road from Lochinver is single-track and slow.'),
('c0000002-0000-0000-0000-000000001210', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 58.256000 AND longitude = -5.020000), 0, 5, 'A curved bridge over the sea loch; watch for seals below.'),
('c0000002-0000-0000-0000-000000001211', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 58.563000 AND longitude = -4.720000), 1, 5, 'A sea cave with a waterfall inside, a short walk down from the road.'),
('c0000002-0000-0000-0000-000000001212', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 58.570000 AND longitude = -4.745000), 2, 5, 'Day 5: about 110 km. Fill the tank: fuel stations are few on the north coast.'),
('c0000002-0000-0000-0000-000000001213', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 58.671000 AND longitude = -3.377000), 0, 6, 'The most northerly point of mainland Britain, with puffins on the cliffs in early summer.'),
('c0000002-0000-0000-0000-000000001214', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 58.615000 AND longitude = -3.340000), 1, 6, 'Day 6: about 130 km.'),
('c0000002-0000-0000-0000-000000001215', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 58.644000 AND longitude = -3.025000), 0, 7, 'Sea stacks rising from the waves, a short walk past the lighthouse.'),
('c0000002-0000-0000-0000-000000001216', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.982000 AND longitude = -3.945000), 1, 7, 'A fairy-tale castle with formal gardens above the sea.'),
('c0000002-0000-0000-0000-000000001217', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.880000 AND longitude = -4.030000), 2, 7, 'Day 7: about 130 km.'),
('c0000002-0000-0000-0000-000000001218', 'a0000002-0000-0000-0000-000000000012', (SELECT id FROM places WHERE latitude = 57.574000 AND longitude = -4.093000), 0, 8, 'Day 8: about 80 km. The dolphins of the Moray Firth often feed off the point as the tide comes in. End in Inverness.');
END IF;
END
$route$;

-- ── 13. 10 Days Around Iceland by Campervan: The Ring Road (TBAT2) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000013') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000013',
  (SELECT id FROM users WHERE email = 'tobeatraveller+2@gmail.com'),
  '10 Days Around Iceland by Campervan: The Ring Road',
  'Waterfalls, black beaches, glaciers and volcanoes on the road round Iceland, plus the Snæfellsnes peninsula: about 1,900 km from Reykjavík and back. Summer gives almost endless daylight. Sleeping in a campervan outside campsites is not allowed, and campsites are everywhere. Rental vans may not go on the F-roads of the highlands. Check road.is and safetravel.is each morning, and open the doors carefully: the wind can bend them.',
  'Iceland', 'Iceland', 64.9, -18.6, 'IS',
  '2026-07-04', '2026-07-13',
  'https://images.unsplash.com/photo-1572368834884-8f400ca7d147?w=800&h=533&auto=format&fit=crop',
  3500.00, 'EUR', 2, NULL, true, 10, 'camper_van',
  '2026-12-10 16:44:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001301', 'Þingvellir', 'Þingvellir National Park, Iceland', 64.255900, -21.129900, 'nature'),
('b0000002-0000-0000-0000-000000001302', 'Geysir and Strokkur', 'Geysir, Iceland', 64.310400, -20.302400, 'nature'),
('b0000002-0000-0000-0000-000000001303', 'Gullfoss', 'Gullfoss, Iceland', 64.327100, -20.119900, 'nature'),
('b0000002-0000-0000-0000-000000001304', 'Campsite near Geysir', 'Haukadalur, Iceland', 64.310000, -20.290000, 'camping'),
('b0000002-0000-0000-0000-000000001305', 'Seljalandsfoss', 'Seljalandsfoss, Iceland', 63.615600, -19.988600, 'nature'),
('b0000002-0000-0000-0000-000000001306', 'Skógafoss', 'Skógafoss, Iceland', 63.532100, -19.511400, 'nature'),
('b0000002-0000-0000-0000-000000001307', 'Reynisfjara', 'Reynisfjara, Vík, Iceland', 63.404400, -19.044000, 'beach'),
('b0000002-0000-0000-0000-000000001308', 'Campsite in Vík', 'Vík í Mýrdal, Iceland', 63.419000, -19.000000, 'camping'),
('b0000002-0000-0000-0000-000000001309', 'Fjaðrárgljúfur', 'Fjaðrárgljúfur, Iceland', 63.771000, -18.172000, 'nature'),
('b0000002-0000-0000-0000-000000001310', 'Svartifoss', 'Svartifoss, Skaftafell, Iceland', 64.027500, -16.975000, 'nature'),
('b0000002-0000-0000-0000-000000001311', 'Campsite in Skaftafell', 'Skaftafell, Iceland', 64.016000, -16.970000, 'camping'),
('b0000002-0000-0000-0000-000000001312', 'Jökulsárlón', 'Jökulsárlón, Iceland', 64.048000, -16.179000, 'nature'),
('b0000002-0000-0000-0000-000000001313', 'Stokksnes', 'Stokksnes, Iceland', 64.247000, -14.970000, 'nature'),
('b0000002-0000-0000-0000-000000001314', 'Campsite in Höfn', 'Höfn, Iceland', 64.255000, -15.205000, 'camping'),
('b0000002-0000-0000-0000-000000001315', 'Djúpivogur', 'Djúpivogur, Iceland', 64.656000, -14.283000, 'city'),
('b0000002-0000-0000-0000-000000001316', 'Campsite in Egilsstaðir', 'Egilsstaðir, Iceland', 65.265000, -14.400000, 'camping'),
('b0000002-0000-0000-0000-000000001317', 'Dettifoss', 'Dettifoss, Iceland', 65.814700, -16.384600, 'nature'),
('b0000002-0000-0000-0000-000000001318', 'Mývatn Nature Baths', 'Mývatn, Iceland', 65.631000, -16.848000, 'activity'),
('b0000002-0000-0000-0000-000000001319', 'Campsite at Mývatn', 'Reykjahlíð, Iceland', 65.645000, -16.910000, 'camping'),
('b0000002-0000-0000-0000-000000001320', 'Húsavík', 'Húsavík, Iceland', 66.045000, -17.338000, 'activity'),
('b0000002-0000-0000-0000-000000001321', 'Goðafoss', 'Goðafoss, Iceland', 65.682800, -17.550000, 'nature'),
('b0000002-0000-0000-0000-000000001322', 'Campsite in Akureyri', 'Akureyri, Iceland', 65.670000, -18.100000, 'camping'),
('b0000002-0000-0000-0000-000000001323', 'Hvítserkur', 'Hvítserkur, Vatnsnes, Iceland', 65.606000, -20.637000, 'nature'),
('b0000002-0000-0000-0000-000000001324', 'Campsite in Hvammstangi', 'Hvammstangi, Iceland', 65.395000, -20.945000, 'camping'),
('b0000002-0000-0000-0000-000000001325', 'Kirkjufell', 'Kirkjufell, Grundarfjörður, Iceland', 64.942000, -23.307000, 'nature'),
('b0000002-0000-0000-0000-000000001326', 'Campsite in Grundarfjörður', 'Grundarfjörður, Iceland', 64.920000, -23.260000, 'camping'),
('b0000002-0000-0000-0000-000000001327', 'Arnarstapi', 'Arnarstapi, Iceland', 64.768000, -23.625000, 'nature'),
('b0000002-0000-0000-0000-000000001328', 'Reykjavík', 'Reykjavík, Iceland', 64.146600, -21.942600, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001301', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.255900 AND longitude = -21.129900), 0, 1, 'A rift valley where the North American and Eurasian plates pull apart, and the site of Iceland''s old parliament.'),
('c0000002-0000-0000-0000-000000001302', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.310400 AND longitude = -20.302400), 1, 1, 'Strokkur shoots boiling water into the air every few minutes.'),
('c0000002-0000-0000-0000-000000001303', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.327100 AND longitude = -20.119900), 2, 1, 'A two-step waterfall falling into a canyon.'),
('c0000002-0000-0000-0000-000000001304', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.310000 AND longitude = -20.290000), 3, 1, 'Day 1: about 120 km on the Golden Circle.'),
('c0000002-0000-0000-0000-000000001305', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 63.615600 AND longitude = -19.988600), 0, 2, 'A waterfall you can walk behind; bring a waterproof.'),
('c0000002-0000-0000-0000-000000001306', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 63.532100 AND longitude = -19.511400), 1, 2, 'A wide curtain of water; stairs climb to the top.'),
('c0000002-0000-0000-0000-000000001307', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 63.404400 AND longitude = -19.044000), 2, 2, 'A black sand beach with basalt columns. Its waves rush far up the sand without warning: stay well back from the water.'),
('c0000002-0000-0000-0000-000000001308', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 63.419000 AND longitude = -19.000000), 3, 2, 'Day 2: about 190 km.'),
('c0000002-0000-0000-0000-000000001309', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 63.771000 AND longitude = -18.172000), 0, 3, 'A winding canyon of mossy walls, with a path along its rim.'),
('c0000002-0000-0000-0000-000000001310', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.027500 AND longitude = -16.975000), 1, 3, 'A waterfall framed by black basalt columns, about 45 minutes on foot from the Skaftafell visitor centre.'),
('c0000002-0000-0000-0000-000000001311', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.016000 AND longitude = -16.970000), 2, 3, 'Day 3: about 140 km.'),
('c0000002-0000-0000-0000-000000001312', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.048000 AND longitude = -16.179000), 0, 4, 'A lagoon of icebergs broken off a glacier. Across the road, the ice washes up on the black sand of Diamond Beach.'),
('c0000002-0000-0000-0000-000000001313', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.247000 AND longitude = -14.970000), 1, 4, 'Black dunes under the peaks of Vestrahorn. The road crosses private land, with a small fee at the café.'),
('c0000002-0000-0000-0000-000000001314', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.255000 AND longitude = -15.205000), 2, 4, 'Day 4: about 150 km. Try the langoustine Höfn is known for.'),
('c0000002-0000-0000-0000-000000001315', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.656000 AND longitude = -14.283000), 0, 5, 'A fishing village of the East Fjords with a row of giant stone eggs along the harbour.'),
('c0000002-0000-0000-0000-000000001316', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 65.265000 AND longitude = -14.400000), 1, 5, 'Day 5: about 250 km through the East Fjords.'),
('c0000002-0000-0000-0000-000000001317', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 65.814700 AND longitude = -16.384600), 0, 6, 'One of the most powerful waterfalls in Europe, grey with glacial water. Take the paved road 862, on the west side.'),
('c0000002-0000-0000-0000-000000001318', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 65.631000 AND longitude = -16.848000), 1, 6, 'A milky blue geothermal lagoon, quieter than the Blue Lagoon.'),
('c0000002-0000-0000-0000-000000001319', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 65.645000 AND longitude = -16.910000), 2, 6, 'Day 6: about 200 km.'),
('c0000002-0000-0000-0000-000000001320', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 66.045000 AND longitude = -17.338000), 0, 7, 'The whale watching town of the north; humpbacks are common in summer.'),
('c0000002-0000-0000-0000-000000001321', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 65.682800 AND longitude = -17.550000), 1, 7, 'The waterfall of the gods, a short walk from the car park.'),
('c0000002-0000-0000-0000-000000001322', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 65.670000 AND longitude = -18.100000), 2, 7, 'Day 7: about 140 km. Last big supermarket for a few days.'),
('c0000002-0000-0000-0000-000000001323', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 65.606000 AND longitude = -20.637000), 0, 8, 'A basalt rock standing in the sea like a drinking troll, down a gravel road on the Vatnsnes peninsula.'),
('c0000002-0000-0000-0000-000000001324', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 65.395000 AND longitude = -20.945000), 1, 8, 'Day 8: about 230 km.'),
('c0000002-0000-0000-0000-000000001325', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.942000 AND longitude = -23.307000), 0, 9, 'The cone-shaped mountain with a waterfall in front, on the north coast of Snæfellsnes.'),
('c0000002-0000-0000-0000-000000001326', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.920000 AND longitude = -23.260000), 1, 9, 'Day 9: about 230 km.'),
('c0000002-0000-0000-0000-000000001327', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.768000 AND longitude = -23.625000), 0, 10, 'Basalt arches and cliffs full of seabirds, with a short coastal path to Hellnar.'),
('c0000002-0000-0000-0000-000000001328', 'a0000002-0000-0000-0000-000000000013', (SELECT id FROM places WHERE latitude = 64.146600 AND longitude = -21.942600), 1, 10, 'Day 10: about 280 km, round the tip of the peninsula and back. Return the van and end in the hot tubs of a city pool.');
END IF;
END
$route$;

-- ── 14. 8 Days Along the Croatian Coast by Van: Istria to Dubrovnik (TBAT5) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000014') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000014',
  (SELECT id FROM users WHERE email = 'tobeatraveller+5@gmail.com'),
  '8 Days Along the Croatian Coast by Van: Istria to Dubrovnik',
  'From the hill towns of Istria to the walls of Dubrovnik, by van: about 800 km of Adriatic coast, with stops at the lakes of Plitvice and the waterfalls of Krka. September brings a warm sea and fewer crowds. Sleeping in a van outside campsites is not allowed in Croatia and fines are common; campsites are plentiful, many on the water. Since 2022 the Pelješac Bridge takes you to Dubrovnik without crossing into Bosnia and Herzegovina.',
  'Croatian coast', 'Adriatic coast, Croatia', 44, 15.5, 'HR',
  '2026-09-19', '2026-09-26',
  'https://images.unsplash.com/photo-1766744360573-c18c305d9526?w=800&h=533&auto=format&fit=crop',
  1000.00, 'EUR', 2, NULL, true, 8, 'camper_van',
  '2026-12-10 16:49:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001401', 'Rovinj', 'Rovinj, Croatia', 45.081200, 13.638700, 'city'),
('b0000002-0000-0000-0000-000000001402', 'Campsite near Rovinj', 'Rovinj, Croatia', 45.065000, 13.655000, 'camping'),
('b0000002-0000-0000-0000-000000001403', 'Motovun', 'Motovun, Croatia', 45.336300, 13.828300, 'city'),
('b0000002-0000-0000-0000-000000001404', 'Campsite near Plitvice', 'Plitvička Jezera, Croatia', 44.920000, 15.620000, 'camping'),
('b0000002-0000-0000-0000-000000001405', 'Plitvice Lakes', 'Plitvice Lakes National Park, Croatia', 44.865400, 15.582000, 'nature'),
('b0000002-0000-0000-0000-000000001407', 'Sea Organ of Zadar', 'Morske orgulje, Zadar, Croatia', 44.117000, 15.220000, 'monument'),
('b0000002-0000-0000-0000-000000001408', 'Campsite near Zadar', 'Zadar, Croatia', 44.130000, 15.210000, 'camping'),
('b0000002-0000-0000-0000-000000001409', 'Krka National Park', 'Skradinski buk, Krka National Park, Croatia', 43.804000, 15.964000, 'nature'),
('b0000002-0000-0000-0000-000000001410', 'Cathedral of Šibenik', 'Cathedral of St James, Šibenik, Croatia', 43.737000, 15.889000, 'monument'),
('b0000002-0000-0000-0000-000000001411', 'Campsite near Šibenik', 'Šibenik, Croatia', 43.720000, 15.900000, 'camping'),
('b0000002-0000-0000-0000-000000001412', 'Trogir', 'Trogir, Croatia', 43.517000, 16.251000, 'city'),
('b0000002-0000-0000-0000-000000001413', 'Diocletian''s Palace', 'Diocletian''s Palace, Split, Croatia', 43.508100, 16.440200, 'monument'),
('b0000002-0000-0000-0000-000000001414', 'Campsite near Split', 'Stobreč, Split, Croatia', 43.504000, 16.525000, 'camping'),
('b0000002-0000-0000-0000-000000001415', 'Makarska Riviera', 'Makarska, Croatia', 43.297000, 17.017000, 'beach'),
('b0000002-0000-0000-0000-000000001416', 'Ston', 'Ston, Croatia', 42.838000, 17.697000, 'local_tip'),
('b0000002-0000-0000-0000-000000001417', 'Campsite near Ston', 'Ston, Croatia', 42.840000, 17.700000, 'camping'),
('b0000002-0000-0000-0000-000000001418', 'Walls of Dubrovnik', 'Dubrovnik City Walls, Croatia', 42.641000, 18.108000, 'monument')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001401', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 45.081200 AND longitude = 13.638700), 0, 1, 'Start in an Istrian fishing town of narrow lanes climbing to the church of Saint Euphemia.'),
('c0000002-0000-0000-0000-000000001402', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 45.065000 AND longitude = 13.655000), 1, 1, 'Day 1: start in Rovinj.'),
('c0000002-0000-0000-0000-000000001403', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 45.336300 AND longitude = 13.828300), 0, 2, 'A walled hill town above the Mirna valley, in truffle country: try them on pasta.'),
('c0000002-0000-0000-0000-000000001404', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 44.920000 AND longitude = 15.620000), 1, 2, 'Day 2: about 250 km, the longest drive of the trip.'),
('c0000002-0000-0000-0000-000000001405', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 44.865400 AND longitude = 15.582000), 0, 3, 'Sixteen terraced lakes joined by waterfalls, crossed on wooden walkways. In summer, buy a timed ticket online and arrive early.'),
('c0000002-0000-0000-0000-000000001406', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 44.920000 AND longitude = 15.620000), 1, 3, 'Day 3: no driving. Second night in the same place.'),
('c0000002-0000-0000-0000-000000001407', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 44.117000 AND longitude = 15.220000), 0, 4, 'Steps into the sea that play music as the waves push air through pipes; at dusk the Greeting to the Sun lights up beside them.'),
('c0000002-0000-0000-0000-000000001408', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 44.130000 AND longitude = 15.210000), 1, 4, 'Day 4: about 130 km.'),
('c0000002-0000-0000-0000-000000001409', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 43.804000 AND longitude = 15.964000), 0, 5, 'Waterfalls and pools on the Krka river. Swimming under the falls has been banned since 2021, but the walk is worth it.'),
('c0000002-0000-0000-0000-000000001410', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 43.737000 AND longitude = 15.889000), 1, 5, 'A stone cathedral with a frieze of 71 carved heads round its outer walls.'),
('c0000002-0000-0000-0000-000000001411', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 43.720000 AND longitude = 15.900000), 2, 5, 'Day 5: about 100 km.'),
('c0000002-0000-0000-0000-000000001412', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 43.517000 AND longitude = 16.251000), 0, 6, 'A small medieval town on an island joined to the mainland by a bridge.'),
('c0000002-0000-0000-0000-000000001413', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 43.508100 AND longitude = 16.440200), 1, 6, 'The palace of a Roman emperor, now the heart of Split, with homes and cafés inside its walls.'),
('c0000002-0000-0000-0000-000000001414', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 43.504000 AND longitude = 16.525000), 2, 6, 'Day 6: about 90 km.'),
('c0000002-0000-0000-0000-000000001415', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 43.297000 AND longitude = 17.017000), 0, 7, 'Pebble beaches under the wall of the Biokovo mountains.'),
('c0000002-0000-0000-0000-000000001416', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 42.838000 AND longitude = 17.697000), 1, 7, 'Medieval walls climbing the hills, and oysters farmed in the bay of Mali Ston.'),
('c0000002-0000-0000-0000-000000001417', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 42.840000 AND longitude = 17.700000), 2, 7, 'Day 7: about 190 km, over the Pelješac Bridge.'),
('c0000002-0000-0000-0000-000000001418', 'a0000002-0000-0000-0000-000000000014', (SELECT id FROM places WHERE latitude = 42.641000 AND longitude = 18.108000), 0, 8, 'Day 8: about 60 km. Walk the walls round the old town. Leave the van at a campsite and take the bus in: parking in the centre is scarce and expensive.');
END IF;
END
$route$;

-- ── 15. 6 Days in Provence by Van: Lavender Fields and the Gorges du Verdon (TBAT4) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000015') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000015',
  (SELECT id FROM users WHERE email = 'tobeatraveller+4@gmail.com'),
  '6 Days in Provence by Van: Lavender Fields and the Gorges du Verdon',
  'Lavender, ochre villages and the great canyon of the Verdon, by van: about 400 km from Avignon to the Calanques of Cassis. The lavender is in flower from late June to mid-July, before the harvest. Most villages have an aire de camping-car; in the Verdon and the Calanques, sleep only at campsites and aires. The canyon roads are narrow, with sheer drops: take them slowly.',
  'Provence', 'Provence, France', 43.8, 5.6, 'FR',
  '2026-06-27', '2026-07-02',
  'https://images.unsplash.com/photo-1600759487717-62bbb608106e?w=800&h=533&auto=format&fit=crop',
  650.00, 'EUR', 2, NULL, true, 6, 'camper_van',
  '2026-12-10 16:53:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001501', 'Palais des Papes', 'Palais des Papes, Avignon, France', 43.950800, 4.807500, 'monument'),
('b0000002-0000-0000-0000-000000001502', 'Sénanque Abbey', 'Abbaye de Sénanque, Gordes, France', 43.928000, 5.187000, 'monument'),
('b0000002-0000-0000-0000-000000001503', 'Campsite near Gordes', 'Gordes, Vaucluse, France', 43.910000, 5.200000, 'camping'),
('b0000002-0000-0000-0000-000000001504', 'Roussillon ochre trail', 'Sentier des Ocres, Roussillon, France', 43.902000, 5.295000, 'activity'),
('b0000002-0000-0000-0000-000000001505', 'Campsite near Apt', 'Apt, Vaucluse, France', 43.875000, 5.400000, 'camping'),
('b0000002-0000-0000-0000-000000001506', 'Valensole Plateau', 'Plateau de Valensole, France', 43.837000, 5.983000, 'nature'),
('b0000002-0000-0000-0000-000000001507', 'Moustiers-Sainte-Marie', 'Moustiers-Sainte-Marie, France', 43.846000, 6.221000, 'city'),
('b0000002-0000-0000-0000-000000001508', 'Campsite in Moustiers', 'Moustiers-Sainte-Marie, France', 43.843000, 6.215000, 'camping'),
('b0000002-0000-0000-0000-000000001509', 'Lac de Sainte-Croix', 'Lac de Sainte-Croix, France', 43.790000, 6.200000, 'activity'),
('b0000002-0000-0000-0000-000000001510', 'Route des Crêtes', 'Route des Crêtes, La Palud-sur-Verdon, France', 43.770000, 6.360000, 'nature'),
('b0000002-0000-0000-0000-000000001511', 'Campsite at La Palud-sur-Verdon', 'La Palud-sur-Verdon, France', 43.777000, 6.342000, 'camping'),
('b0000002-0000-0000-0000-000000001512', 'Cours Mirabeau', 'Cours Mirabeau, Aix-en-Provence, France', 43.527000, 5.447000, 'city'),
('b0000002-0000-0000-0000-000000001513', 'Campsite near Aix-en-Provence', 'Aix-en-Provence, France', 43.515000, 5.435000, 'camping'),
('b0000002-0000-0000-0000-000000001514', 'Calanques of Cassis', 'Port-Miou, Cassis, France', 43.208000, 5.514000, 'nature'),
('b0000002-0000-0000-0000-000000001515', 'Cap Canaille', 'Cap Canaille, Cassis, France', 43.200000, 5.550000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001501', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.950800 AND longitude = 4.807500), 0, 1, 'The palace of the popes who lived in Avignon in the 14th century, and the half bridge over the Rhône.'),
('c0000002-0000-0000-0000-000000001502', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.928000 AND longitude = 5.187000), 1, 1, 'A Cistercian abbey with a field of lavender in front, still home to monks.'),
('c0000002-0000-0000-0000-000000001503', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.910000 AND longitude = 5.200000), 2, 1, 'Day 1: about 45 km.'),
('c0000002-0000-0000-0000-000000001504', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.902000 AND longitude = 5.295000), 0, 2, 'A short path through cliffs of red and orange ochre; wear clothes you don''t mind staining.'),
('c0000002-0000-0000-0000-000000001505', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.875000 AND longitude = 5.400000), 1, 2, 'Day 2: about 30 km. A quiet day of villages in the Luberon.'),
('c0000002-0000-0000-0000-000000001506', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.837000 AND longitude = 5.983000), 0, 3, 'Rows of lavender as far as you can see. Walk along the edges, not into the rows: these are working farms.'),
('c0000002-0000-0000-0000-000000001507', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.846000 AND longitude = 6.221000), 1, 3, 'A village in a cleft of the cliff, with a star hanging on a chain above it.'),
('c0000002-0000-0000-0000-000000001508', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.843000 AND longitude = 6.215000), 2, 3, 'Day 3: about 110 km.'),
('c0000002-0000-0000-0000-000000001509', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.790000 AND longitude = 6.200000), 0, 4, 'Rent a kayak or a pedal boat at the bridge and paddle up into the mouth of the gorge.'),
('c0000002-0000-0000-0000-000000001510', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.770000 AND longitude = 6.360000), 1, 4, 'A loop of viewpoints along the rim of the Gorges du Verdon. Part of it is one way; check the direction at La Palud.'),
('c0000002-0000-0000-0000-000000001511', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.777000 AND longitude = 6.342000), 2, 4, 'Day 4: about 50 km.'),
('c0000002-0000-0000-0000-000000001512', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.527000 AND longitude = 5.447000), 0, 5, 'The plane-tree avenue of Aix, with mossy fountains, in the town Cézanne painted all his life.'),
('c0000002-0000-0000-0000-000000001513', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.515000 AND longitude = 5.435000), 1, 5, 'Day 5: about 130 km.'),
('c0000002-0000-0000-0000-000000001514', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.208000 AND longitude = 5.514000), 0, 6, 'Day 6: about 50 km. Limestone inlets of turquoise water: walk from Port-Miou or take a boat from the harbour. In summer some paths close on days of fire risk.'),
('c0000002-0000-0000-0000-000000001515', 'a0000002-0000-0000-0000-000000000015', (SELECT id FROM places WHERE latitude = 43.200000 AND longitude = 5.550000), 1, 6, 'Among the highest sea cliffs in Europe, on the cliff road from Cassis to La Ciotat, to end the route.');
END IF;
END
$route$;

-- ── 16. 7 Days Around Sardinia by Van: Turquoise Coves and Mountain Roads (TBAT5) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000016') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000016',
  (SELECT id FROM users WHERE email = 'tobeatraveller+5@gmail.com'),
  '7 Days Around Sardinia by Van: Turquoise Coves and Mountain Roads',
  'Sardinia by van, from the granite of Gallura to the cliffs of the Gulf of Orosei: about 650 km of coves, old towns and mountain roads, with ferries from Barcelona, Genoa, Livorno or Civitavecchia. September keeps the sea warm without the August crowds. Sleeping outside campsites and camper areas is banned in most coastal towns, and many beach car parks keep vans out with height barriers.',
  'Sardinia', 'Sardinia, Italy', 40.1, 9, 'IT',
  '2026-09-05', '2026-09-11',
  'https://images.unsplash.com/photo-1748520857422-6d146b1dbe9d?w=800&h=533&auto=format&fit=crop',
  900.00, 'EUR', 2, NULL, true, 7, 'camper_van',
  '2026-12-10 16:50:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001601', 'Capo Testa', 'Capo Testa, Santa Teresa Gallura, Italy', 41.242000, 9.145000, 'nature'),
('b0000002-0000-0000-0000-000000001602', 'Campsite near Santa Teresa Gallura', 'Santa Teresa Gallura, Italy', 41.230000, 9.190000, 'camping'),
('b0000002-0000-0000-0000-000000001603', 'La Maddalena Archipelago', 'La Maddalena, Italy', 41.213000, 9.408000, 'island'),
('b0000002-0000-0000-0000-000000001604', 'Campsite near Palau', 'Palau, Italy', 41.170000, 9.380000, 'camping'),
('b0000002-0000-0000-0000-000000001605', 'Castelsardo', 'Castelsardo, Italy', 40.914000, 8.712000, 'city'),
('b0000002-0000-0000-0000-000000001606', 'La Pelosa', 'Spiaggia della Pelosa, Stintino, Italy', 40.965000, 8.209000, 'beach'),
('b0000002-0000-0000-0000-000000001607', 'Campsite near Stintino', 'Stintino, Italy', 40.930000, 8.230000, 'camping'),
('b0000002-0000-0000-0000-000000001608', 'Neptune''s Grotto', 'Grotta di Nettuno, Alghero, Italy', 40.560000, 8.163000, 'nature'),
('b0000002-0000-0000-0000-000000001609', 'Alghero', 'Alghero, Italy', 40.558000, 8.319000, 'city'),
('b0000002-0000-0000-0000-000000001610', 'Campsite near Alghero', 'Alghero, Italy', 40.580000, 8.310000, 'camping'),
('b0000002-0000-0000-0000-000000001611', 'Coast road to Bosa', 'Alghero to Bosa coast road, Italy', 40.450000, 8.420000, 'nature'),
('b0000002-0000-0000-0000-000000001612', 'Orgosolo', 'Orgosolo, Italy', 40.205000, 9.355000, 'city'),
('b0000002-0000-0000-0000-000000001613', 'Campsite near Oliena', 'Oliena, Italy', 40.270000, 9.400000, 'camping'),
('b0000002-0000-0000-0000-000000001614', 'Cala Gonone', 'Cala Gonone, Dorgali, Italy', 40.280000, 9.630000, 'beach'),
('b0000002-0000-0000-0000-000000001615', 'Cala Goloritzé', 'Cala Goloritzé, Baunei, Italy', 40.110000, 9.690000, 'beach'),
('b0000002-0000-0000-0000-000000001616', 'Campsite in Cala Gonone', 'Cala Gonone, Dorgali, Italy', 40.285000, 9.620000, 'camping'),
('b0000002-0000-0000-0000-000000001617', 'Orientale Sarda road', 'SS125 Orientale Sarda, Baunei, Italy', 40.030000, 9.600000, 'nature'),
('b0000002-0000-0000-0000-000000001618', 'Red rocks of Arbatax', 'Rocce Rosse, Arbatax, Italy', 39.936000, 9.709000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001601', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 41.242000 AND longitude = 9.145000), 0, 1, 'Granite rocks worn into strange shapes round a lighthouse at the northern tip of the island.'),
('c0000002-0000-0000-0000-000000001602', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 41.230000 AND longitude = 9.190000), 1, 1, 'Day 1: about 70 km from the ferry at Olbia.'),
('c0000002-0000-0000-0000-000000001603', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 41.213000 AND longitude = 9.408000), 0, 2, 'Take the ferry from Palau to the islands of the national park, or a boat tour to the coves.'),
('c0000002-0000-0000-0000-000000001604', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 41.170000 AND longitude = 9.380000), 1, 2, 'Day 2: about 30 km.'),
('c0000002-0000-0000-0000-000000001605', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.914000 AND longitude = 8.712000), 0, 3, 'A medieval town on a rock above the sea, known for its woven baskets.'),
('c0000002-0000-0000-0000-000000001606', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.965000 AND longitude = 8.209000), 1, 3, 'Shallow turquoise water facing an old watchtower. In summer visitors are limited: book the beach online and lay a mat under your towel.'),
('c0000002-0000-0000-0000-000000001607', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.930000 AND longitude = 8.230000), 2, 3, 'Day 3: about 150 km.'),
('c0000002-0000-0000-0000-000000001608', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.560000 AND longitude = 8.163000), 0, 4, 'A sea cave at Capo Caccia, reached by 654 steps down the cliff or by boat from Alghero.'),
('c0000002-0000-0000-0000-000000001609', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.558000 AND longitude = 8.319000), 1, 4, 'A walled town where some people still speak a form of Catalan.'),
('c0000002-0000-0000-0000-000000001610', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.580000 AND longitude = 8.310000), 2, 4, 'Day 4: about 70 km.'),
('c0000002-0000-0000-0000-000000001611', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.450000 AND longitude = 8.420000), 0, 5, 'A road along the cliffs with griffon vultures circling above, ending at Bosa''s coloured houses on the Temo river.'),
('c0000002-0000-0000-0000-000000001612', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.205000 AND longitude = 9.355000), 1, 5, 'A mountain town of the Barbagia with its walls covered in political murals.'),
('c0000002-0000-0000-0000-000000001613', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.270000 AND longitude = 9.400000), 2, 5, 'Day 5: about 190 km across the island, the longest drive of the trip.'),
('c0000002-0000-0000-0000-000000001614', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.280000 AND longitude = 9.630000), 0, 6, 'Boats leave the harbour for the coves of the Gulf of Orosei that no road reaches, Cala Luna among them.'),
('c0000002-0000-0000-0000-000000001615', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.110000 AND longitude = 9.690000), 1, 6, 'A cove under a limestone spire, by boat or on foot from the Golgo plateau, about an hour down. In summer entry on foot is limited and paid.'),
('c0000002-0000-0000-0000-000000001616', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.285000 AND longitude = 9.620000), 2, 6, 'Day 6: about 40 km. Fill up with water and empty here.'),
('c0000002-0000-0000-0000-000000001617', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 40.030000 AND longitude = 9.600000), 0, 7, 'Day 7: about 90 km on one of the most beautiful roads in Italy, through the mountains above the Gulf of Orosei.'),
('c0000002-0000-0000-0000-000000001618', 'a0000002-0000-0000-0000-000000000016', (SELECT id FROM places WHERE latitude = 39.936000 AND longitude = 9.709000), 1, 7, 'Red porphyry rocks rising from the sea by the harbour, to end the route.');
END IF;
END
$route$;

-- ── 17. 10 Days in Morocco by Van: Atlas Passes and the Sahara in Winter (TBAT4) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000017') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000017',
  (SELECT id FROM users WHERE email = 'tobeatraveller+4@gmail.com'),
  '10 Days in Morocco by Van: Atlas Passes and the Sahara in Winter',
  'The winter escape of European vanlifers: about 1,400 km from the port of Tanger Med to Marrakech, by the blue town of Chefchaouen, the medina of Fes, the dunes of Merzouga and the gorges of the Atlas. Campsites are cheap and everywhere. Check that your insurance covers Morocco, keep the van''s temporary import papers from the border, slow down at the many police checks and avoid driving at night. Snow can close the high passes.',
  'Morocco', 'Morocco', 31.8, -5.5, 'MA',
  '2026-01-10', '2026-01-19',
  'https://images.unsplash.com/photo-1729442045650-8753bd2e6d93?w=800&h=533&auto=format&fit=crop',
  900.00, 'EUR', 2, NULL, true, 10, 'camper_van',
  '2026-12-10 16:43:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001701', 'Chefchaouen', 'Chefchaouen, Morocco', 35.168800, -5.263600, 'city'),
('b0000002-0000-0000-0000-000000001702', 'Campsite in Chefchaouen', 'Chefchaouen, Morocco', 35.175000, -5.260000, 'camping'),
('b0000002-0000-0000-0000-000000001703', 'Campsite in Fes', 'Fes, Morocco', 34.000000, -4.970000, 'camping'),
('b0000002-0000-0000-0000-000000001704', 'Medina of Fes', 'Fes el Bali, Fes, Morocco', 34.064000, -4.973000, 'city'),
('b0000002-0000-0000-0000-000000001706', 'Ifrane', 'Ifrane, Morocco', 33.527000, -5.110000, 'city'),
('b0000002-0000-0000-0000-000000001707', 'Cedar forest of Azrou', 'Cedar forest, Azrou, Morocco', 33.420000, -5.170000, 'nature'),
('b0000002-0000-0000-0000-000000001708', 'Campsite in Midelt', 'Midelt, Morocco', 32.680000, -4.740000, 'camping'),
('b0000002-0000-0000-0000-000000001709', 'Ziz Gorges', 'Ziz Gorges, Morocco', 32.100000, -4.400000, 'nature'),
('b0000002-0000-0000-0000-000000001710', 'Campsite at Merzouga', 'Merzouga, Morocco', 31.090000, -4.010000, 'camping'),
('b0000002-0000-0000-0000-000000001711', 'Erg Chebbi dunes', 'Erg Chebbi, Merzouga, Morocco', 31.150000, -3.980000, 'activity'),
('b0000002-0000-0000-0000-000000001713', 'Todra Gorge', 'Todra Gorge, Tinghir, Morocco', 31.590000, -5.590000, 'nature'),
('b0000002-0000-0000-0000-000000001714', 'Campsite in the Todra Gorge', 'Tinghir, Morocco', 31.570000, -5.590000, 'camping'),
('b0000002-0000-0000-0000-000000001715', 'Dadès Gorge', 'Dadès Gorge, Morocco', 31.540000, -5.930000, 'nature'),
('b0000002-0000-0000-0000-000000001716', 'Campsite in the Dadès valley', 'Boumalne Dadès, Morocco', 31.450000, -5.980000, 'camping'),
('b0000002-0000-0000-0000-000000001717', 'Aït Ben Haddou', 'Aït Ben Haddou, Morocco', 31.047000, -7.129000, 'monument'),
('b0000002-0000-0000-0000-000000001718', 'Campsite near Aït Ben Haddou', 'Aït Ben Haddou, Morocco', 31.040000, -7.130000, 'camping'),
('b0000002-0000-0000-0000-000000001719', 'Tizi n''Tichka Pass', 'Tizi n''Tichka, Morocco', 31.287000, -7.382000, 'nature'),
('b0000002-0000-0000-0000-000000001720', 'Jemaa el-Fna', 'Jemaa el-Fna, Marrakech, Morocco', 31.625800, -7.989200, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001701', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 35.168800 AND longitude = -5.263600), 0, 1, 'The blue town of the Rif mountains. The campsite is on the hill just above the medina.'),
('c0000002-0000-0000-0000-000000001702', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 35.175000 AND longitude = -5.260000), 1, 1, 'Day 1: about 120 km from the ferry at Tanger Med.'),
('c0000002-0000-0000-0000-000000001703', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 34.000000 AND longitude = -4.970000), 0, 2, 'Day 2: about 200 km.'),
('c0000002-0000-0000-0000-000000001704', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 34.064000 AND longitude = -4.973000), 0, 3, 'A maze of thousands of lanes, with the Chouara tanneries seen from the terraces above. An official guide saves hours of getting lost.'),
('c0000002-0000-0000-0000-000000001705', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 34.000000 AND longitude = -4.970000), 1, 3, 'Day 3: no driving; a taxi takes you to the medina.'),
('c0000002-0000-0000-0000-000000001706', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 33.527000 AND longitude = -5.110000), 0, 4, 'A town of sloping roofs built in an alpine style, often under snow in winter.'),
('c0000002-0000-0000-0000-000000001707', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 33.420000 AND longitude = -5.170000), 1, 4, 'Atlas cedars where Barbary macaques come down to the road. Don''t feed them.'),
('c0000002-0000-0000-0000-000000001708', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 32.680000 AND longitude = -4.740000), 2, 4, 'Day 4: about 200 km over the Middle Atlas.'),
('c0000002-0000-0000-0000-000000001709', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 32.100000 AND longitude = -4.400000), 0, 5, 'The road follows a river cutting through the mountains, past palm groves and mud-brick villages.'),
('c0000002-0000-0000-0000-000000001710', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.090000 AND longitude = -4.010000), 1, 5, 'Day 5: about 250 km. Campsites and inns at the foot of the dunes have parking for vans.'),
('c0000002-0000-0000-0000-000000001711', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.150000 AND longitude = -3.980000), 0, 6, 'Dunes of orange sand up to about 150 m high. Ride out at sunset and sleep in a desert camp; the van stays at the campsite.'),
('c0000002-0000-0000-0000-000000001712', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.090000 AND longitude = -4.010000), 1, 6, 'Day 6: no driving.'),
('c0000002-0000-0000-0000-000000001713', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.590000 AND longitude = -5.590000), 0, 7, 'A narrow canyon with walls about 300 m high and a stream at the bottom.'),
('c0000002-0000-0000-0000-000000001714', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.570000 AND longitude = -5.590000), 1, 7, 'Day 7: about 190 km.'),
('c0000002-0000-0000-0000-000000001715', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.540000 AND longitude = -5.930000), 0, 8, 'A road climbing out of the gorge in a famous stack of hairpins, with rocks shaped like fingers along the valley.'),
('c0000002-0000-0000-0000-000000001716', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.450000 AND longitude = -5.980000), 1, 8, 'Day 8: about 120 km.'),
('c0000002-0000-0000-0000-000000001717', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.047000 AND longitude = -7.129000), 0, 9, 'A fortified village of earth on a hill, seen in many films.'),
('c0000002-0000-0000-0000-000000001718', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.040000 AND longitude = -7.130000), 1, 9, 'Day 9: about 160 km, past Ouarzazate.'),
('c0000002-0000-0000-0000-000000001719', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.287000 AND longitude = -7.382000), 0, 10, 'Day 10: about 190 km. The road over the High Atlas at about 2,260 m, slow and winding, before dropping to Marrakech.'),
('c0000002-0000-0000-0000-000000001720', 'a0000002-0000-0000-0000-000000000017', (SELECT id FROM places WHERE latitude = 31.625800 AND longitude = -7.989200), 1, 10, 'End in the great square of Marrakech at dusk. Leave the van at a guarded campsite outside the city and take a taxi in.');
END IF;
END
$route$;


-- ── Around the world ──

-- ── 18. 10 Days on New Zealand's South Island by Campervan: Glaciers, Fiords and Mount Cook (TBAT2) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000018') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000018',
  (SELECT id FROM users WHERE email = 'tobeatraveller+2@gmail.com'),
  '10 Days on New Zealand''s South Island by Campervan: Glaciers, Fiords and Mount Cook',
  'A loop of the South Island by campervan, about 2,000 km from Christchurch: the wild West Coast, glaciers in the rainforest, Wanaka and Queenstown, Milford Sound and the lakes under Aoraki/Mount Cook. February and March bring settled weather and fewer crowds than January. Drive on the left. Freedom camping is only allowed in a vehicle certified self-contained; otherwise use the DOC campsites and holiday parks, and book the popular ones ahead.',
  'South Island', 'South Island, New Zealand', -44, 170.5, 'NZ',
  '2026-02-14', '2026-02-23',
  'https://images.unsplash.com/photo-1647456938715-e901991dffd7?w=800&h=533&auto=format&fit=crop',
  1200.00, 'EUR', 2, NULL, true, 10, 'camper_van',
  '2026-12-10 16:42:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001801', 'Arthur''s Pass', 'Arthur''s Pass, Canterbury, New Zealand', -42.942000, 171.562000, 'nature'),
('b0000002-0000-0000-0000-000000001802', 'Punakaiki Pancake Rocks', 'Punakaiki, West Coast, New Zealand', -42.113000, 171.327000, 'nature'),
('b0000002-0000-0000-0000-000000001803', 'Campsite in Punakaiki', 'Punakaiki, West Coast, New Zealand', -42.108000, 171.336000, 'camping'),
('b0000002-0000-0000-0000-000000001804', 'Hokitika Gorge', 'Hokitika Gorge, West Coast, New Zealand', -42.956000, 171.017000, 'nature'),
('b0000002-0000-0000-0000-000000001805', 'Campsite in Franz Josef', 'Franz Josef / Waiau, West Coast, New Zealand', -43.388000, 170.183000, 'camping'),
('b0000002-0000-0000-0000-000000001806', 'Franz Josef Glacier Valley Walk', 'Franz Josef Glacier, West Coast, New Zealand', -43.425000, 170.180000, 'activity'),
('b0000002-0000-0000-0000-000000001807', 'Lake Matheson', 'Lake Matheson, Fox Glacier, New Zealand', -43.440000, 169.966000, 'nature'),
('b0000002-0000-0000-0000-000000001808', 'Campsite near Haast', 'Haast, West Coast, New Zealand', -43.881000, 169.042000, 'camping'),
('b0000002-0000-0000-0000-000000001809', 'Blue Pools', 'Blue Pools, Haast Pass, New Zealand', -44.159000, 169.273000, 'nature'),
('b0000002-0000-0000-0000-000000001810', 'That Wanaka Tree', 'Wanaka, Otago, New Zealand', -44.699500, 169.134500, 'nature'),
('b0000002-0000-0000-0000-000000001811', 'Campsite in Wanaka', 'Wanaka, Otago, New Zealand', -44.693000, 169.120000, 'camping'),
('b0000002-0000-0000-0000-000000001812', 'Crown Range Road', 'Crown Range, Otago, New Zealand', -44.960000, 168.950000, 'nature'),
('b0000002-0000-0000-0000-000000001813', 'Queenstown', 'Queenstown, Otago, New Zealand', -45.031200, 168.662600, 'city'),
('b0000002-0000-0000-0000-000000001814', 'Campsite in Queenstown', 'Queenstown, Otago, New Zealand', -45.028000, 168.645000, 'camping'),
('b0000002-0000-0000-0000-000000001815', 'Lake Te Anau', 'Te Anau, Southland, New Zealand', -45.414500, 167.718000, 'nature'),
('b0000002-0000-0000-0000-000000001816', 'Campsite in Te Anau', 'Te Anau, Southland, New Zealand', -45.410000, 167.725000, 'camping'),
('b0000002-0000-0000-0000-000000001817', 'Homer Tunnel', 'Milford Road, Fiordland, New Zealand', -44.760000, 168.084000, 'transport'),
('b0000002-0000-0000-0000-000000001818', 'Milford Sound', 'Milford Sound / Piopiotahi, New Zealand', -44.671900, 167.925600, 'nature'),
('b0000002-0000-0000-0000-000000001820', 'Lindis Pass', 'Lindis Pass, Otago, New Zealand', -44.585000, 169.647000, 'nature'),
('b0000002-0000-0000-0000-000000001821', 'Campsite in Twizel', 'Twizel, Canterbury, New Zealand', -44.258000, 170.100000, 'camping'),
('b0000002-0000-0000-0000-000000001822', 'Lake Pukaki', 'Lake Pukaki, Canterbury, New Zealand', -44.188000, 170.152000, 'nature'),
('b0000002-0000-0000-0000-000000001823', 'Hooker Valley Track', 'Aoraki/Mount Cook National Park, New Zealand', -43.704000, 170.102000, 'activity'),
('b0000002-0000-0000-0000-000000001824', 'White Horse Hill Campground', 'Aoraki/Mount Cook National Park, New Zealand', -43.719000, 170.095000, 'camping'),
('b0000002-0000-0000-0000-000000001825', 'Church of the Good Shepherd', 'Lake Tekapo, Canterbury, New Zealand', -44.004500, 170.477300, 'monument'),
('b0000002-0000-0000-0000-000000001826', 'Christchurch', 'Christchurch, Canterbury, New Zealand', -43.532100, 172.636200, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001801', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -42.942000 AND longitude = 171.562000), 0, 1, 'The road over the Southern Alps from Christchurch. Watch out for the kea, cheeky mountain parrots that chew the rubber off parked vans.'),
('c0000002-0000-0000-0000-000000001802', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -42.113000 AND longitude = 171.327000), 1, 1, 'Limestone stacked like pancakes, with blowholes that spout at high tide: check the tide times and come then.'),
('c0000002-0000-0000-0000-000000001803', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -42.108000 AND longitude = 171.336000), 2, 1, 'Day 1: about 250 km.'),
('c0000002-0000-0000-0000-000000001804', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -42.956000 AND longitude = 171.017000), 0, 2, 'A swing bridge over water of a milky turquoise, coloured by the rock flour that the glaciers grind.'),
('c0000002-0000-0000-0000-000000001805', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -43.388000 AND longitude = 170.183000), 1, 2, 'Day 2: about 240 km.'),
('c0000002-0000-0000-0000-000000001806', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -43.425000 AND longitude = 170.180000), 0, 3, 'A walk up the valley to a view of the glacier, which has shrunk a long way back up the mountain. Only guided heli-hikes go onto the ice.'),
('c0000002-0000-0000-0000-000000001807', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -43.440000 AND longitude = 169.966000), 1, 3, 'On a calm morning the lake mirrors Aoraki/Mount Cook and Mount Tasman. Walk the loop early, before the wind.'),
('c0000002-0000-0000-0000-000000001808', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -43.881000 AND longitude = 169.042000), 2, 3, 'Day 3: about 150 km, along the coast. Sandflies bite at dusk: bring repellent.'),
('c0000002-0000-0000-0000-000000001809', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.159000 AND longitude = 169.273000), 0, 4, 'A short walk through beech forest to clear blue pools under a swing bridge, on the climb to the Haast Pass.'),
('c0000002-0000-0000-0000-000000001810', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.699500 AND longitude = 169.134500), 1, 4, 'A willow growing out of the lake, the most photographed tree in the country. Come at sunrise.'),
('c0000002-0000-0000-0000-000000001811', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.693000 AND longitude = 169.120000), 2, 4, 'Day 4: about 140 km.'),
('c0000002-0000-0000-0000-000000001812', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.960000 AND longitude = 168.950000), 0, 5, 'The highest main road in New Zealand, from Wanaka to Queenstown, with a lookout over the Wakatipu basin before the hairpins down.'),
('c0000002-0000-0000-0000-000000001813', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -45.031200 AND longitude = 168.662600), 1, 5, 'The gondola up Bob''s Peak, bungy jumps and boats on Lake Wakatipu. Parking for a van is scarce in the centre: leave it at the campsite.'),
('c0000002-0000-0000-0000-000000001814', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -45.028000 AND longitude = 168.645000), 2, 5, 'Day 5: about 70 km.'),
('c0000002-0000-0000-0000-000000001815', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -45.414500 AND longitude = 167.718000), 0, 6, 'The gateway to Fiordland. In the evening, boats cross the lake to caves lit by glowworms.'),
('c0000002-0000-0000-0000-000000001816', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -45.410000 AND longitude = 167.725000), 1, 6, 'Day 6: about 170 km. Fill the tank here: there is no fuel along the Milford Road.'),
('c0000002-0000-0000-0000-000000001817', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.760000 AND longitude = 168.084000), 0, 7, 'A single-lane tunnel through the mountain, with traffic lights in summer. Kea wait at the entrance.'),
('c0000002-0000-0000-0000-000000001818', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.671900 AND longitude = 167.925600), 1, 7, 'A boat trip on the fiord, under cliffs and waterfalls that pour straight into the sea. Rain only makes the waterfalls bigger.'),
('c0000002-0000-0000-0000-000000001819', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -45.410000 AND longitude = 167.725000), 2, 7, 'Day 7: about 240 km there and back.'),
('c0000002-0000-0000-0000-000000001820', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.585000 AND longitude = 169.647000), 0, 8, 'Hills of golden tussock on the long road from Otago to the Mackenzie Basin.'),
('c0000002-0000-0000-0000-000000001821', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.258000 AND longitude = 170.100000), 1, 8, 'Day 8: about 360 km, the longest day.'),
('c0000002-0000-0000-0000-000000001822', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.188000 AND longitude = 170.152000), 0, 9, 'The road to Mount Cook runs along a lake of glacier blue, with the highest peak in the country at the end of it.'),
('c0000002-0000-0000-0000-000000001823', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -43.704000 AND longitude = 170.102000), 1, 9, 'About three hours there and back over three swing bridges, to a lake with icebergs under Aoraki/Mount Cook. Flat and easy.'),
('c0000002-0000-0000-0000-000000001824', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -43.719000 AND longitude = 170.095000), 2, 9, 'Day 9: about 70 km. A campsite of the national park at the start of the track, under the glaciers.'),
('c0000002-0000-0000-0000-000000001825', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -44.004500 AND longitude = 170.477300), 0, 10, 'A small stone church on the shore of Lake Tekapo, in a dark sky reserve: stay for the stars if you can.'),
('c0000002-0000-0000-0000-000000001826', 'a0000002-0000-0000-0000-000000000018', (SELECT id FROM places WHERE latitude = -43.532100 AND longitude = 172.636200), 1, 10, 'Day 10: about 330 km from Mount Cook, to end the loop where it began.');
END IF;
END
$route$;

-- ── 19. 6 Days on the Great Ocean Road by Campervan: Twelve Apostles and the Grampians (TBAT4) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000019') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000019',
  (SELECT id FROM users WHERE email = 'tobeatraveller+4@gmail.com'),
  '6 Days on the Great Ocean Road by Campervan: Twelve Apostles and the Grampians',
  'Australia''s most famous coastal drive by campervan: surf beaches, koalas in the gum trees and the limestone stacks of the Twelve Apostles, then inland to the Grampians, about 900 km in a loop from Melbourne. March and April are mild and quieter than summer. Drive on the left. Camping by the road is banned along the Great Ocean Road: stay at caravan parks and national park campgrounds, booked ahead.',
  'Great Ocean Road', 'Great Ocean Road, Victoria, Australia', -38.68, 143.39, 'AU',
  '2026-03-21', '2026-03-26',
  'https://images.unsplash.com/photo-1714475483804-03f3bea8c91e?w=800&h=533&auto=format&fit=crop',
  650.00, 'EUR', 2, NULL, true, 6, 'camper_van',
  '2026-12-10 16:36:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000001901', 'Bells Beach', 'Bells Beach, Torquay, Australia', -38.370000, 144.283000, 'beach'),
('b0000002-0000-0000-0000-000000001902', 'Memorial Arch', 'Eastern View, Great Ocean Road, Australia', -38.462000, 144.040000, 'monument'),
('b0000002-0000-0000-0000-000000001903', 'Campsite in Lorne', 'Lorne, Victoria, Australia', -38.542000, 143.974000, 'camping'),
('b0000002-0000-0000-0000-000000001904', 'Kennett River', 'Kennett River, Victoria, Australia', -38.667000, 143.861000, 'nature'),
('b0000002-0000-0000-0000-000000001905', 'Cape Otway Lightstation', 'Cape Otway, Victoria, Australia', -38.856000, 143.512000, 'monument'),
('b0000002-0000-0000-0000-000000001906', 'Johanna Beach Campground', 'Great Otway National Park, Victoria, Australia', -38.761000, 143.373000, 'camping'),
('b0000002-0000-0000-0000-000000001907', 'Twelve Apostles', 'Port Campbell National Park, Victoria, Australia', -38.665000, 143.105000, 'nature'),
('b0000002-0000-0000-0000-000000001908', 'Loch Ard Gorge', 'Port Campbell National Park, Victoria, Australia', -38.646000, 143.070000, 'beach'),
('b0000002-0000-0000-0000-000000001909', 'Campsite in Port Campbell', 'Port Campbell, Victoria, Australia', -38.619000, 142.996000, 'camping'),
('b0000002-0000-0000-0000-000000001910', 'London Arch', 'Port Campbell National Park, Victoria, Australia', -38.621000, 142.932000, 'nature'),
('b0000002-0000-0000-0000-000000001911', 'Bay of Islands', 'Bay of Islands Coastal Park, Victoria, Australia', -38.581000, 142.830000, 'nature'),
('b0000002-0000-0000-0000-000000001912', 'Port Fairy', 'Port Fairy, Victoria, Australia', -38.383000, 142.237000, 'city'),
('b0000002-0000-0000-0000-000000001913', 'Campsite in Port Fairy', 'Port Fairy, Victoria, Australia', -38.380000, 142.230000, 'camping'),
('b0000002-0000-0000-0000-000000001914', 'Tower Hill', 'Tower Hill Wildlife Reserve, Victoria, Australia', -38.317000, 142.365000, 'nature'),
('b0000002-0000-0000-0000-000000001915', 'The Pinnacle', 'Grampians National Park, Victoria, Australia', -37.158000, 142.491000, 'activity'),
('b0000002-0000-0000-0000-000000001916', 'Campsite in Halls Gap', 'Halls Gap, Victoria, Australia', -37.137000, 142.519000, 'camping'),
('b0000002-0000-0000-0000-000000001917', 'MacKenzie Falls', 'Grampians National Park, Victoria, Australia', -37.105000, 142.415000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000001901', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.370000 AND longitude = 144.283000), 0, 1, 'A surf beach of big swells, home since 1962 to the longest-running surf contest in the world, held every Easter.'),
('c0000002-0000-0000-0000-000000001902', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.462000 AND longitude = 144.040000), 1, 1, 'The wooden arch that honours the soldiers back from the First World War who built the road.'),
('c0000002-0000-0000-0000-000000001903', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.542000 AND longitude = 143.974000), 2, 1, 'Day 1: about 150 km from Melbourne.'),
('c0000002-0000-0000-0000-000000001904', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.667000 AND longitude = 143.861000), 0, 2, 'Look up in the gum trees along Grey River Road: wild koalas sleep in the branches.'),
('c0000002-0000-0000-0000-000000001905', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.856000 AND longitude = 143.512000), 1, 2, 'The oldest surviving lighthouse on the Australian mainland, lit in 1848.'),
('c0000002-0000-0000-0000-000000001906', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.761000 AND longitude = 143.373000), 2, 2, 'Day 2: about 130 km. A national park campground behind a wild beach: book online.'),
('c0000002-0000-0000-0000-000000001907', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.665000 AND longitude = 143.105000), 0, 3, 'Limestone stacks standing in the sea, fewer than twelve now that the waves have brought some down. Come at sunset, when the tour buses have gone.'),
('c0000002-0000-0000-0000-000000001908', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.646000 AND longitude = 143.070000), 1, 3, 'A gorge named after a ship that sank here in 1878: of the 54 people on board, two survived.'),
('c0000002-0000-0000-0000-000000001909', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.619000 AND longitude = 142.996000), 2, 3, 'Day 3: about 50 km.'),
('c0000002-0000-0000-0000-000000001910', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.621000 AND longitude = 142.932000), 0, 4, 'It was London Bridge until the arch joining it to the shore fell in 1990 and left two visitors stranded on the far side.'),
('c0000002-0000-0000-0000-000000001911', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.581000 AND longitude = 142.830000), 1, 4, 'Quieter stacks and coves at the western end of the road, often with nobody else there.'),
('c0000002-0000-0000-0000-000000001912', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.383000 AND longitude = 142.237000), 2, 4, 'An old whaling town of cottages, with a lighthouse on Griffiths Island, where shearwaters fly home at dusk from September to April.'),
('c0000002-0000-0000-0000-000000001913', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.380000 AND longitude = 142.230000), 3, 4, 'Day 4: about 110 km.'),
('c0000002-0000-0000-0000-000000001914', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -38.317000 AND longitude = 142.365000), 0, 5, 'An extinct volcano with a lake inside, where emus and koalas wander by the paths.'),
('c0000002-0000-0000-0000-000000001915', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -37.158000 AND longitude = 142.491000), 1, 5, 'A sandstone lookout over Halls Gap and the valley, about two hours there and back from the Sundial car park.'),
('c0000002-0000-0000-0000-000000001916', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -37.137000 AND longitude = 142.519000), 2, 5, 'Day 5: about 190 km. Kangaroos graze on the town oval in the evening.'),
('c0000002-0000-0000-0000-000000001917', 'a0000002-0000-0000-0000-000000000019', (SELECT id FROM places WHERE latitude = -37.105000 AND longitude = 142.415000), 0, 6, 'Day 6: the steep path down to the biggest falls of the Grampians, then about 260 km back to Melbourne.');
END IF;
END
$route$;

-- ── 20. 8 Days Around Tasmania by Campervan: Cradle Mountain to the Bay of Fires (TBAT2) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000020') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000020',
  (SELECT id FROM users WHERE email = 'tobeatraveller+2@gmail.com'),
  '8 Days Around Tasmania by Campervan: Cradle Mountain to the Bay of Fires',
  'Tasmania by campervan, about 1,000 km from Devonport, where the ferry from Geelong lands with the van, to Hobart: Cradle Mountain, the white sand and orange rocks of the Bay of Fires, Wineglass Bay and the convict past of Port Arthur. December to March is the warm season. Drive on the left, and not at dusk, when wallabies and wombats cross the roads. The national parks need a Parks Pass; free camps and campgrounds are easy to find.',
  'Tasmania', 'Tasmania, Australia', -42, 146.6, 'AU',
  '2026-02-08', '2026-02-15',
  'https://images.unsplash.com/photo-1672817048788-796c16a602d0?w=800&h=533&auto=format&fit=crop',
  1100.00, 'EUR', 2, NULL, true, 8, 'camper_van',
  '2026-12-10 16:35:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000002001', 'Spirit of Tasmania', 'Devonport, Tasmania, Australia', -41.179000, 146.365000, 'transport'),
('b0000002-0000-0000-0000-000000002002', 'Campsite at Cradle Mountain', 'Cradle Mountain, Tasmania, Australia', -41.588000, 145.930000, 'camping'),
('b0000002-0000-0000-0000-000000002003', 'Dove Lake', 'Cradle Mountain-Lake St Clair National Park, Australia', -41.654000, 145.962000, 'activity'),
('b0000002-0000-0000-0000-000000002004', 'Cataract Gorge', 'Launceston, Tasmania, Australia', -41.444000, 147.122000, 'nature'),
('b0000002-0000-0000-0000-000000002005', 'Campsite in Launceston', 'Launceston, Tasmania, Australia', -41.450000, 147.150000, 'camping'),
('b0000002-0000-0000-0000-000000002006', 'Bay of Fires', 'Binalong Bay, Tasmania, Australia', -41.253000, 148.310000, 'beach'),
('b0000002-0000-0000-0000-000000002007', 'Cosy Corner Campground', 'Bay of Fires Conservation Area, Tasmania, Australia', -41.218000, 148.292000, 'camping'),
('b0000002-0000-0000-0000-000000002008', 'Wineglass Bay Lookout', 'Freycinet National Park, Tasmania, Australia', -42.113000, 148.299000, 'activity'),
('b0000002-0000-0000-0000-000000002009', 'Campsite near Coles Bay', 'Coles Bay, Tasmania, Australia', -42.126000, 148.284000, 'camping'),
('b0000002-0000-0000-0000-000000002010', 'Tessellated Pavement', 'Eaglehawk Neck, Tasmania, Australia', -43.014000, 147.940000, 'nature'),
('b0000002-0000-0000-0000-000000002011', 'Campsite on the Tasman Peninsula', 'Port Arthur, Tasmania, Australia', -43.140000, 147.840000, 'camping'),
('b0000002-0000-0000-0000-000000002012', 'Port Arthur Historic Site', 'Port Arthur, Tasmania, Australia', -43.148000, 147.851000, 'monument'),
('b0000002-0000-0000-0000-000000002013', 'Campsite in Hobart', 'Hobart, Tasmania, Australia', -42.835000, 147.300000, 'camping'),
('b0000002-0000-0000-0000-000000002014', 'Salamanca Market', 'Salamanca Place, Hobart, Australia', -42.888000, 147.332000, 'local_tip'),
('b0000002-0000-0000-0000-000000002015', 'kunanyi / Mount Wellington', 'kunanyi / Mount Wellington, Hobart, Australia', -42.896000, 147.237000, 'nature'),
('b0000002-0000-0000-0000-000000002017', 'Russell Falls', 'Mount Field National Park, Tasmania, Australia', -42.681000, 146.715000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000002001', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -41.179000 AND longitude = 146.365000), 0, 1, 'The ferry from Geelong lands in Devonport. Book the van early in summer, and leave fresh fruit and vegetables behind: they are not allowed in.'),
('c0000002-0000-0000-0000-000000002002', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -41.588000 AND longitude = 145.930000), 1, 1, 'Day 1: about 90 km.'),
('c0000002-0000-0000-0000-000000002003', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -41.654000 AND longitude = 145.962000), 0, 2, 'About two hours around the lake under Cradle Mountain. Private cars cannot drive to the lake by day: take the shuttle bus from the visitor centre.'),
('c0000002-0000-0000-0000-000000002004', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -41.444000 AND longitude = 147.122000), 1, 2, 'A gorge a short walk from the centre of Launceston, with a chairlift over the river and a free swimming pool in the park.'),
('c0000002-0000-0000-0000-000000002005', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -41.450000 AND longitude = 147.150000), 2, 2, 'Day 2: about 150 km.'),
('c0000002-0000-0000-0000-000000002006', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -41.253000 AND longitude = 148.310000), 0, 3, 'White sand and granite boulders covered in orange lichen, along the coast north of Binalong Bay.'),
('c0000002-0000-0000-0000-000000002007', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -41.218000 AND longitude = 148.292000), 1, 3, 'Day 3: about 170 km. Free campsites right behind the beach, with no drinking water: bring your own.'),
('c0000002-0000-0000-0000-000000002008', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -42.113000 AND longitude = 148.299000), 0, 4, 'A climb of about an hour and a half there and back to the lookout over the curved bay. Go on down to the beach if your legs allow.'),
('c0000002-0000-0000-0000-000000002009', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -42.126000 AND longitude = 148.284000), 1, 4, 'Day 4: about 140 km. The campground of the national park is given out by ballot for the summer holidays.'),
('c0000002-0000-0000-0000-000000002010', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -43.014000 AND longitude = 147.940000), 0, 5, 'Rock on the shore cracked into tiles as if laid by hand. Come at low tide.'),
('c0000002-0000-0000-0000-000000002011', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -43.140000 AND longitude = 147.840000), 1, 5, 'Day 5: about 210 km.'),
('c0000002-0000-0000-0000-000000002012', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -43.148000 AND longitude = 147.851000), 0, 6, 'The ruins of a prison for convicts sent from Britain, now a World Heritage site. The ticket includes a short boat trip on the harbour.'),
('c0000002-0000-0000-0000-000000002013', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -42.835000 AND longitude = 147.300000), 1, 6, 'Day 6: about 95 km.'),
('c0000002-0000-0000-0000-000000002014', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -42.888000 AND longitude = 147.332000), 0, 7, 'Every Saturday, a market of Tasmanian food and crafts in front of old sandstone warehouses.'),
('c0000002-0000-0000-0000-000000002015', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -42.896000 AND longitude = 147.237000), 1, 7, 'A road up to the summit, 1,271 m above the city, for the view over Hobart and the Derwent. It can be cold even in summer.'),
('c0000002-0000-0000-0000-000000002016', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -42.835000 AND longitude = 147.300000), 2, 7, 'Day 7: about 45 km.'),
('c0000002-0000-0000-0000-000000002017', 'a0000002-0000-0000-0000-000000000020', (SELECT id FROM places WHERE latitude = -42.681000 AND longitude = 146.715000), 0, 8, 'Day 8: about 75 km. A short walk through tree ferns to falls in tiers, in one of the oldest national parks in Australia, to end the route.');
END IF;
END
$route$;

-- ── 21. 9 Days Through Utah's National Parks by Van: Zion to Monument Valley (TBAT3) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000021') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000021',
  (SELECT id FROM users WHERE email = 'tobeatraveller+3@gmail.com'),
  '9 Days Through Utah''s National Parks by Van: Zion to Monument Valley',
  'The red rock of the American Southwest by van, about 1,450 km from Las Vegas to Page: Zion, Bryce Canyon, Scenic Byway 12, Capitol Reef, Arches and Canyonlands near Moab, and Monument Valley. Spring and autumn are best; in summer it often passes 38 °C. In the parks you sleep only at campgrounds, booked months ahead; on much of the public BLM land around them free camping is allowed for up to 14 days. An America the Beautiful pass covers the national parks.',
  'Utah', 'Utah, United States', 38, -111, 'US',
  '2026-10-03', '2026-10-11',
  'https://images.unsplash.com/photo-1526763025764-2a8073a0cd43?w=800&h=533&auto=format&fit=crop',
  900.00, 'EUR', 2, NULL, true, 9, 'camper_van',
  '2026-12-10 16:40:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000002101', 'Springdale', 'Springdale, Utah, United States', 37.188900, -112.998600, 'local_tip'),
('b0000002-0000-0000-0000-000000002102', 'Watchman Campground', 'Zion National Park, Utah, United States', 37.199000, -112.986000, 'camping'),
('b0000002-0000-0000-0000-000000002103', 'Angels Landing', 'Zion National Park, Utah, United States', 37.259300, -112.951000, 'activity'),
('b0000002-0000-0000-0000-000000002104', 'The Narrows', 'Temple of Sinawava, Zion National Park, Utah, United States', 37.285100, -112.947600, 'activity'),
('b0000002-0000-0000-0000-000000002106', 'Zion-Mount Carmel Tunnel', 'Zion National Park, Utah, United States', 37.213100, -112.940700, 'transport'),
('b0000002-0000-0000-0000-000000002107', 'Sunset Point', 'Bryce Canyon National Park, Utah, United States', 37.622700, -112.166000, 'nature'),
('b0000002-0000-0000-0000-000000002108', 'North Campground', 'Bryce Canyon National Park, Utah, United States', 37.635000, -112.166500, 'camping'),
('b0000002-0000-0000-0000-000000002109', 'Scenic Byway 12', 'Boulder, Utah, United States', 37.840000, -111.430000, 'nature'),
('b0000002-0000-0000-0000-000000002110', 'Fruita', 'Capitol Reef National Park, Utah, United States', 38.283000, -111.247000, 'local_tip'),
('b0000002-0000-0000-0000-000000002111', 'Fruita Campground', 'Capitol Reef National Park, Utah, United States', 38.282200, -111.248900, 'camping'),
('b0000002-0000-0000-0000-000000002112', 'Goblin Valley State Park', 'Goblin Valley, Utah, United States', 38.565000, -110.707000, 'park'),
('b0000002-0000-0000-0000-000000002113', 'Campsite near Moab', 'Moab, Utah, United States', 38.600000, -109.570000, 'camping'),
('b0000002-0000-0000-0000-000000002114', 'Delicate Arch', 'Arches National Park, Utah, United States', 38.743600, -109.499300, 'activity'),
('b0000002-0000-0000-0000-000000002116', 'Mesa Arch', 'Canyonlands National Park, Utah, United States', 38.389100, -109.868000, 'nature'),
('b0000002-0000-0000-0000-000000002117', 'Dead Horse Point', 'Dead Horse Point State Park, Utah, United States', 38.471000, -109.741000, 'park'),
('b0000002-0000-0000-0000-000000002119', 'Forrest Gump Point', 'US-163, Monument Valley, Utah, United States', 37.101700, -109.988900, 'nature'),
('b0000002-0000-0000-0000-000000002120', 'Monument Valley Tribal Park', 'Monument Valley, Utah, United States', 36.983000, -110.112000, 'park'),
('b0000002-0000-0000-0000-000000002121', 'Campsite in Monument Valley', 'Monument Valley, Utah, United States', 36.986000, -110.116000, 'camping'),
('b0000002-0000-0000-0000-000000002122', 'Horseshoe Bend', 'Page, Arizona, United States', 36.879000, -111.510400, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000002101', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.188900 AND longitude = -112.998600), 0, 1, 'The town at the gate of Zion, with outfitters, groceries and a free shuttle to the park.'),
('c0000002-0000-0000-0000-000000002102', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.199000 AND longitude = -112.986000), 1, 1, 'Day 1: about 270 km from Las Vegas. A campground at the mouth of the canyon; book it as soon as your dates open.'),
('c0000002-0000-0000-0000-000000002103', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.259300 AND longitude = -112.951000), 0, 2, 'A narrow ridge climbed holding a chain, with drops on both sides; the last part needs a permit from the lottery. The canyon road is closed to private cars most of the year: the free park shuttle stops at every trail.'),
('c0000002-0000-0000-0000-000000002104', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.285100 AND longitude = -112.947600), 1, 2, 'Walk up the Virgin River itself, between walls hundreds of metres high. Rent shoes and a stick in Springdale and check the flood forecast first.'),
('c0000002-0000-0000-0000-000000002105', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.199000 AND longitude = -112.986000), 2, 2, 'Day 2: no driving, the shuttle does it.'),
('c0000002-0000-0000-0000-000000002106', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.213100 AND longitude = -112.940700), 0, 3, 'A tunnel of 1930 on the road east. Vehicles 3.4 m tall or 2.4 m wide or more, most motorhomes, need a paid escort that closes it to oncoming traffic.'),
('c0000002-0000-0000-0000-000000002107', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.622700 AND longitude = -112.166000), 1, 3, 'An amphitheatre of orange rock spires, the hoodoos. Walk down among them on the Navajo Loop and back up the Queens Garden trail.'),
('c0000002-0000-0000-0000-000000002108', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.635000 AND longitude = -112.166500), 2, 3, 'Day 3: about 140 km. Bryce is high, about 2,400 m: October nights go below freezing.'),
('c0000002-0000-0000-0000-000000002109', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.840000 AND longitude = -111.430000), 0, 4, 'One of the great roads of the United States, through Escalante and over the Hogback, a ridge with drops on both sides and no guardrail.'),
('c0000002-0000-0000-0000-000000002110', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.283000 AND longitude = -111.247000), 1, 4, 'Orchards planted by Mormon pioneers, where you can pick fruit in season, and small pies sold at the Gifford Homestead.'),
('c0000002-0000-0000-0000-000000002111', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.282200 AND longitude = -111.248900), 2, 4, 'Day 4: about 200 km.'),
('c0000002-0000-0000-0000-000000002112', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.565000 AND longitude = -110.707000), 0, 5, 'A valley of mushroom-shaped rocks where you can wander freely among them.'),
('c0000002-0000-0000-0000-000000002113', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.600000 AND longitude = -109.570000), 1, 5, 'Day 5: about 230 km. Around Moab, free camping on BLM land is only allowed at the marked sites.'),
('c0000002-0000-0000-0000-000000002114', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.743600 AND longitude = -109.499300), 0, 6, 'The arch on the Utah licence plates, at the end of a climb of about 5 km there and back over bare rock. Check whether the park needs a timed entry ticket on your dates.'),
('c0000002-0000-0000-0000-000000002115', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.600000 AND longitude = -109.570000), 1, 6, 'Day 6: about 60 km.'),
('c0000002-0000-0000-0000-000000002116', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.389100 AND longitude = -109.868000), 0, 7, 'A short walk to an arch on the edge of the cliff that glows red when the sun rises behind it.'),
('c0000002-0000-0000-0000-000000002117', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.471000 AND longitude = -109.741000), 1, 7, 'A bend of the Colorado River about 600 m below the viewpoint.'),
('c0000002-0000-0000-0000-000000002118', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 38.600000 AND longitude = -109.570000), 2, 7, 'Day 7: about 110 km.'),
('c0000002-0000-0000-0000-000000002119', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 37.101700 AND longitude = -109.988900), 0, 8, 'The long straight road towards the buttes, where Forrest stops running in the film. Pull over safely: people stand in the road for the photo.'),
('c0000002-0000-0000-0000-000000002120', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 36.983000 AND longitude = -110.112000), 1, 8, 'A Navajo park. The 27 km dirt road among the buttes is rough and many rental contracts forbid it: book a tour with a Navajo guide instead.'),
('c0000002-0000-0000-0000-000000002121', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 36.986000 AND longitude = -110.116000), 2, 8, 'Day 8: about 240 km.'),
('c0000002-0000-0000-0000-000000002122', 'a0000002-0000-0000-0000-000000000021', (SELECT id FROM places WHERE latitude = 36.879000 AND longitude = -111.510400), 0, 9, 'Day 9: about 200 km, over the border into Arizona. A short walk to the cliff above a loop of the Colorado River, to end the route. From Page, Las Vegas is about 440 km.');
END IF;
END
$route$;

-- ── 22. 6 Days on the Icefields Parkway by Campervan: Banff to Jasper (TBAT5) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000022') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000022',
  (SELECT id FROM users WHERE email = 'tobeatraveller+5@gmail.com'),
  '6 Days on the Icefields Parkway by Campervan: Banff to Jasper',
  'The Canadian Rockies by campervan, about 600 km from Calgary: Banff, Lake Louise and Moraine Lake, Yoho, then the Icefields Parkway past glaciers and blue lakes to Jasper. Go from mid-June to September, when the campgrounds are open; in late September the larches turn gold. A Parks Canada pass is needed. Sleep only at campgrounds, not in pull-outs, and never feed or approach the wildlife: bears and elk cross the road.',
  'Canadian Rockies', 'Banff and Jasper, Alberta, Canada', 52, -116.8, 'CA',
  '2026-09-19', '2026-09-24',
  'https://images.unsplash.com/photo-1644579137224-ed7c897488be?w=800&h=533&auto=format&fit=crop',
  850.00, 'EUR', 2, NULL, true, 6, 'camper_van',
  '2026-12-10 16:39:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000002201', 'Banff Avenue', 'Banff, Alberta, Canada', 51.178400, -115.570800, 'city'),
('b0000002-0000-0000-0000-000000002202', 'Tunnel Mountain Village Campground', 'Banff, Alberta, Canada', 51.190000, -115.533000, 'camping'),
('b0000002-0000-0000-0000-000000002203', 'Johnston Canyon', 'Bow Valley Parkway, Alberta, Canada', 51.245400, -115.839500, 'activity'),
('b0000002-0000-0000-0000-000000002204', 'Lake Louise Campground', 'Lake Louise, Alberta, Canada', 51.420000, -116.179000, 'camping'),
('b0000002-0000-0000-0000-000000002205', 'Moraine Lake', 'Banff National Park, Alberta, Canada', 51.321700, -116.186000, 'nature'),
('b0000002-0000-0000-0000-000000002206', 'Lake Louise', 'Banff National Park, Alberta, Canada', 51.416500, -116.218000, 'nature'),
('b0000002-0000-0000-0000-000000002208', 'Emerald Lake', 'Yoho National Park, British Columbia, Canada', 51.443300, -116.532000, 'nature'),
('b0000002-0000-0000-0000-000000002209', 'Takakkaw Falls', 'Yoho National Park, British Columbia, Canada', 51.500700, -116.479700, 'nature'),
('b0000002-0000-0000-0000-000000002211', 'Peyto Lake', 'Icefields Parkway, Alberta, Canada', 51.725300, -116.509700, 'nature'),
('b0000002-0000-0000-0000-000000002212', 'Athabasca Glacier', 'Columbia Icefield, Alberta, Canada', 52.214000, -117.233000, 'nature'),
('b0000002-0000-0000-0000-000000002213', 'Wilcox Creek Campground', 'Icefields Parkway, Alberta, Canada', 52.228000, -117.188000, 'camping'),
('b0000002-0000-0000-0000-000000002214', 'Sunwapta Falls', 'Jasper National Park, Alberta, Canada', 52.532000, -117.644000, 'nature'),
('b0000002-0000-0000-0000-000000002215', 'Athabasca Falls', 'Jasper National Park, Alberta, Canada', 52.664000, -117.884000, 'nature')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000002201', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.178400 AND longitude = -115.570800), 0, 1, 'The main street of a mountain town inside the national park, with Cascade Mountain at the end of it.'),
('c0000002-0000-0000-0000-000000002202', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.190000 AND longitude = -115.533000), 1, 1, 'Day 1: about 130 km from Calgary. Book on the Parks Canada site the day reservations open.'),
('c0000002-0000-0000-0000-000000002203', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.245400 AND longitude = -115.839500), 0, 2, 'Catwalks bolted to the canyon walls lead to two waterfalls. Come early: by mid-morning the car park is full.'),
('c0000002-0000-0000-0000-000000002204', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.420000 AND longitude = -116.179000), 1, 2, 'Day 2: about 60 km, by the Bow Valley Parkway. Part of the campground is only for hard-sided vehicles, because of the bears.'),
('c0000002-0000-0000-0000-000000002205', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.321700 AND longitude = -116.186000), 0, 3, 'A lake of a blue that hardly looks real, under ten peaks. The road is closed to private vehicles: take the Parks Canada shuttle, booked ahead.'),
('c0000002-0000-0000-0000-000000002206', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.416500 AND longitude = -116.218000), 1, 3, 'Walk along the shore, or about 3.5 km uphill to the Lake Agnes Tea House, a log cabin above the lake.'),
('c0000002-0000-0000-0000-000000002207', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.420000 AND longitude = -116.179000), 2, 3, 'Day 3: the shuttle does the driving.'),
('c0000002-0000-0000-0000-000000002208', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.443300 AND longitude = -116.532000), 0, 4, 'A green lake with canoes to rent, just over the border into British Columbia.'),
('c0000002-0000-0000-0000-000000002209', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.500700 AND longitude = -116.479700), 1, 4, 'One of the tallest falls in Canada. The road up has tight switchbacks: no trailers, and vehicles over 7 m cannot get round them.'),
('c0000002-0000-0000-0000-000000002210', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.420000 AND longitude = -116.179000), 2, 4, 'Day 4: about 100 km there and back.'),
('c0000002-0000-0000-0000-000000002211', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 51.725300 AND longitude = -116.509700), 0, 5, 'A lake shaped, some say, like a wolf''s head, seen from a viewpoint a short walk above the road.'),
('c0000002-0000-0000-0000-000000002212', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 52.214000 AND longitude = -117.233000), 1, 5, 'A short trail to the foot of the glacier, past signs marking where the ice reached in past years. Do not walk onto it without a guide: it hides crevasses.'),
('c0000002-0000-0000-0000-000000002213', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 52.228000 AND longitude = -117.188000), 2, 5, 'Day 5: about 130 km. Most of the parkway has no phone signal, and fuel only at Saskatchewan Crossing.'),
('c0000002-0000-0000-0000-000000002214', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 52.532000 AND longitude = -117.644000), 0, 6, 'A river squeezed through a slot in the limestone, a few steps from the car park.'),
('c0000002-0000-0000-0000-000000002215', 'a0000002-0000-0000-0000-000000000022', (SELECT id FROM places WHERE latitude = 52.664000 AND longitude = -117.884000), 1, 6, 'Day 6: about 80 km, and 30 km more to Jasper, to end the route. Falls that thunder through a narrow gorge; from Jasper, Calgary is about 420 km back down the parkway.');
END IF;
END
$route$;

-- ── 23. 7 Days on California's Highway 1 by Van: San Francisco to Los Angeles (TBAT3) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000023') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000023',
  (SELECT id FROM users WHERE email = 'tobeatraveller+3@gmail.com'),
  '7 Days on California''s Highway 1 by Van: San Francisco to Los Angeles',
  'The Pacific coast of California by van, about 800 km from the Golden Gate to Santa Monica: lighthouses, Monterey, the cliffs of Big Sur, elephant seals and the beaches of Malibu. May and September to October have the clearest skies; June and July often bring fog. Landslides close parts of the road in Big Sur some years: check Caltrans before you go. Sleeping in a vehicle on the street is banned in many coastal towns: book state park campgrounds up to six months ahead.',
  'California Coast', 'Highway 1, California, United States', 35.9, -121.4, 'US',
  '2026-09-12', '2026-09-18',
  'https://images.unsplash.com/photo-1628132261867-adef36952a3d?w=800&h=533&auto=format&fit=crop',
  900.00, 'EUR', 2, NULL, true, 7, 'camper_van',
  '2026-12-10 16:41:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000002301', 'Golden Gate Bridge', 'Battery Spencer, Sausalito, United States', 37.832400, -122.483000, 'monument'),
('b0000002-0000-0000-0000-000000002302', 'Pigeon Point Lighthouse', 'Pescadero, California, United States', 37.182000, -122.394000, 'monument'),
('b0000002-0000-0000-0000-000000002303', 'Campsite near Santa Cruz', 'Santa Cruz, California, United States', 36.980000, -121.940000, 'camping'),
('b0000002-0000-0000-0000-000000002304', 'Monterey Bay Aquarium', 'Cannery Row, Monterey, United States', 36.618200, -121.901900, 'activity'),
('b0000002-0000-0000-0000-000000002305', 'Point Lobos', 'Carmel-by-the-Sea, California, United States', 36.516000, -121.939000, 'park'),
('b0000002-0000-0000-0000-000000002306', 'Campsite near Carmel', 'Carmel-by-the-Sea, California, United States', 36.530000, -121.880000, 'camping'),
('b0000002-0000-0000-0000-000000002307', 'Bixby Creek Bridge', 'Big Sur, California, United States', 36.371500, -121.901700, 'monument'),
('b0000002-0000-0000-0000-000000002308', 'Pfeiffer Beach', 'Big Sur, California, United States', 36.238000, -121.816000, 'beach'),
('b0000002-0000-0000-0000-000000002309', 'Pfeiffer Big Sur State Park', 'Big Sur, California, United States', 36.249000, -121.784000, 'camping'),
('b0000002-0000-0000-0000-000000002310', 'McWay Falls', 'Julia Pfeiffer Burns State Park, California, United States', 36.158000, -121.672000, 'nature'),
('b0000002-0000-0000-0000-000000002311', 'Elephant Seal Vista Point', 'Piedras Blancas, San Simeon, United States', 35.663000, -121.258000, 'nature'),
('b0000002-0000-0000-0000-000000002312', 'Campsite near San Simeon', 'San Simeon, California, United States', 35.596000, -121.124000, 'camping'),
('b0000002-0000-0000-0000-000000002313', 'Hearst Castle', 'San Simeon, California, United States', 35.685000, -121.166000, 'monument'),
('b0000002-0000-0000-0000-000000002314', 'Morro Rock', 'Morro Bay, California, United States', 35.370000, -120.867000, 'nature'),
('b0000002-0000-0000-0000-000000002315', 'Campsite in Morro Bay', 'Morro Bay, California, United States', 35.350000, -120.840000, 'camping'),
('b0000002-0000-0000-0000-000000002316', 'Santa Barbara', 'Santa Barbara, California, United States', 34.420800, -119.698200, 'city'),
('b0000002-0000-0000-0000-000000002317', 'Campsite near Carpinteria', 'Carpinteria, California, United States', 34.392000, -119.518000, 'camping'),
('b0000002-0000-0000-0000-000000002318', 'El Matador Beach', 'Malibu, California, United States', 34.038000, -118.875000, 'beach'),
('b0000002-0000-0000-0000-000000002319', 'Santa Monica Pier', 'Santa Monica, California, United States', 34.010000, -118.496000, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000002301', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 37.832400 AND longitude = -122.483000), 0, 1, 'The bridge seen from the Marin side, with the city behind it. Fog often hides the towers in the morning.'),
('c0000002-0000-0000-0000-000000002302', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 37.182000 AND longitude = -122.394000), 1, 1, 'One of the tallest lighthouses on the west coast of the United States, above coves where whales pass.'),
('c0000002-0000-0000-0000-000000002303', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 36.980000 AND longitude = -121.940000), 2, 1, 'Day 1: about 140 km.'),
('c0000002-0000-0000-0000-000000002304', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 36.618200 AND longitude = -121.901900), 0, 2, 'An aquarium with a kelp forest taller than a house; sea otters swim in the bay outside.'),
('c0000002-0000-0000-0000-000000002305', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 36.516000 AND longitude = -121.939000), 1, 2, 'Coves of green water and cypress trees on the rocks. The car park inside is small: come early or park by the highway.'),
('c0000002-0000-0000-0000-000000002306', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 36.530000 AND longitude = -121.880000), 2, 2, 'Day 2: about 90 km.'),
('c0000002-0000-0000-0000-000000002307', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 36.371500 AND longitude = -121.901700), 0, 3, 'A concrete arch of 1932 over a canyon by the sea, the picture of Big Sur. Park only in the marked pull-outs.'),
('c0000002-0000-0000-0000-000000002308', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 36.238000 AND longitude = -121.816000), 1, 3, 'Sand streaked with purple and a rock with a keyhole that the sunset shines through in winter. The road down is narrow and closed to trailers and large motorhomes.'),
('c0000002-0000-0000-0000-000000002309', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 36.249000 AND longitude = -121.784000), 2, 3, 'Day 3: about 50 km. A campground among the redwoods by the river.'),
('c0000002-0000-0000-0000-000000002310', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 36.158000 AND longitude = -121.672000), 0, 4, 'A waterfall that drops onto a beach no one may reach, seen from a short path.'),
('c0000002-0000-0000-0000-000000002311', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 35.663000 AND longitude = -121.258000), 1, 4, 'Hundreds of elephant seals on the beach, thousands in winter, a few steps from the car park and free.'),
('c0000002-0000-0000-0000-000000002312', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 35.596000 AND longitude = -121.124000), 2, 4, 'Day 4: about 130 km of the slowest and most beautiful part of the road.'),
('c0000002-0000-0000-0000-000000002313', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 35.685000 AND longitude = -121.166000), 0, 5, 'The hilltop palace of a newspaper magnate, reached by the park''s own bus. Book the tour ahead.'),
('c0000002-0000-0000-0000-000000002314', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 35.370000 AND longitude = -120.867000), 1, 5, 'A volcanic plug rising from the harbour, where peregrine falcons nest.'),
('c0000002-0000-0000-0000-000000002315', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 35.350000 AND longitude = -120.840000), 2, 5, 'Day 5: about 60 km.'),
('c0000002-0000-0000-0000-000000002316', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 34.420800 AND longitude = -119.698200), 0, 6, 'Red roofs and white walls under the mountains, and a long wooden pier, Stearns Wharf.'),
('c0000002-0000-0000-0000-000000002317', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 34.392000 AND longitude = -119.518000), 1, 6, 'Day 6: about 170 km.'),
('c0000002-0000-0000-0000-000000002318', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 34.038000 AND longitude = -118.875000), 0, 7, 'Sea stacks and caves at the foot of a cliff path.'),
('c0000002-0000-0000-0000-000000002319', 'a0000002-0000-0000-0000-000000000023', (SELECT id FROM places WHERE latitude = 34.010000 AND longitude = -118.496000), 1, 7, 'Day 7: about 130 km. The end of Route 66 and of this route, with a Ferris wheel over the sea.');
END IF;
END
$route$;

-- ── 24. 10 Days on Chile's Carretera Austral by Van: Fjords, Glaciers and the Marble Caves (TBAT3) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000024') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000024',
  (SELECT id FROM users WHERE email = 'tobeatraveller+3@gmail.com'),
  '10 Days on Chile''s Carretera Austral by Van: Fjords, Glaciers and the Marble Caves',
  'Patagonia by van along the Carretera Austral, about 1,100 km from Puerto Montt to Caleta Tortel: ferries between fjords, the hanging glacier of Queulat, Coyhaique, Cerro Castillo and the Marble Caves of Lago General Carrera. Go from December to March. Much of the road is gravel: drive slowly, carry a spare tyre and fill up wherever you can. Book the ferries ahead in summer. Wild camping is common; on private land, ask first.',
  'Carretera Austral', 'Aysén, Chile', -45.4, -72.4, 'CL',
  '2026-01-10', '2026-01-19',
  'https://images.unsplash.com/photo-1706983470039-179718ed9e3e?w=800&h=533&auto=format&fit=crop',
  1000.00, 'EUR', 2, NULL, true, 10, 'camper_van',
  '2026-12-10 16:38:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000002401', 'La Arena ferry', 'La Arena, Los Lagos, Chile', -41.687000, -72.650000, 'transport'),
('b0000002-0000-0000-0000-000000002402', 'Hornopirén', 'Hornopirén, Los Lagos, Chile', -41.965300, -72.466400, 'city'),
('b0000002-0000-0000-0000-000000002403', 'Campsite in Hornopirén', 'Hornopirén, Los Lagos, Chile', -41.960000, -72.460000, 'camping'),
('b0000002-0000-0000-0000-000000002404', 'Ferry to Caleta Gonzalo', 'Caleta Gonzalo, Los Lagos, Chile', -42.563600, -72.602500, 'transport'),
('b0000002-0000-0000-0000-000000002405', 'Cascadas Escondidas', 'Parque Nacional Pumalín, Chile', -42.578000, -72.585000, 'nature'),
('b0000002-0000-0000-0000-000000002406', 'Campsite at Caleta Gonzalo', 'Parque Nacional Pumalín, Chile', -42.566000, -72.599000, 'camping'),
('b0000002-0000-0000-0000-000000002407', 'Chaitén Volcano', 'Parque Nacional Pumalín, Chile', -42.793000, -72.628000, 'activity'),
('b0000002-0000-0000-0000-000000002408', 'Chaitén', 'Chaitén, Los Lagos, Chile', -42.918600, -72.708600, 'city'),
('b0000002-0000-0000-0000-000000002409', 'Campsite near Chaitén', 'Chaitén, Los Lagos, Chile', -42.910000, -72.700000, 'camping'),
('b0000002-0000-0000-0000-000000002410', 'Puyuhuapi', 'Puerto Puyuhuapi, Aysén, Chile', -44.325600, -72.554700, 'city'),
('b0000002-0000-0000-0000-000000002411', 'Campsite in Puyuhuapi', 'Puerto Puyuhuapi, Aysén, Chile', -44.320000, -72.560000, 'camping'),
('b0000002-0000-0000-0000-000000002412', 'Queulat Hanging Glacier', 'Parque Nacional Queulat, Chile', -44.465000, -72.556000, 'nature'),
('b0000002-0000-0000-0000-000000002413', 'Campsite in Queulat', 'Parque Nacional Queulat, Chile', -44.460000, -72.565000, 'camping'),
('b0000002-0000-0000-0000-000000002414', 'Coyhaique', 'Coyhaique, Aysén, Chile', -45.571200, -72.068500, 'city'),
('b0000002-0000-0000-0000-000000002415', 'Campsite in Coyhaique', 'Coyhaique, Aysén, Chile', -45.560000, -72.050000, 'camping'),
('b0000002-0000-0000-0000-000000002416', 'Cerro Castillo', 'Villa Cerro Castillo, Aysén, Chile', -46.122200, -72.156400, 'nature'),
('b0000002-0000-0000-0000-000000002417', 'Campsite in Villa Cerro Castillo', 'Villa Cerro Castillo, Aysén, Chile', -46.120000, -72.150000, 'camping'),
('b0000002-0000-0000-0000-000000002418', 'Marble Caves', 'Lago General Carrera, Aysén, Chile', -46.649700, -72.612200, 'activity'),
('b0000002-0000-0000-0000-000000002419', 'Campsite in Puerto Río Tranquilo', 'Puerto Río Tranquilo, Aysén, Chile', -46.623300, -72.674700, 'camping'),
('b0000002-0000-0000-0000-000000002420', 'Confluence of the Baker and the Nef', 'Río Baker, Aysén, Chile', -47.105000, -72.790000, 'nature'),
('b0000002-0000-0000-0000-000000002421', 'Cochrane', 'Cochrane, Aysén, Chile', -47.253600, -72.573300, 'city'),
('b0000002-0000-0000-0000-000000002422', 'Campsite in Cochrane', 'Cochrane, Aysén, Chile', -47.250000, -72.580000, 'camping'),
('b0000002-0000-0000-0000-000000002423', 'Caleta Tortel', 'Caleta Tortel, Aysén, Chile', -47.795800, -73.535300, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000002401', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -41.687000 AND longitude = -72.650000), 0, 1, 'The first of the ferries, a short crossing of the Reloncaví estuary, about 45 km from Puerto Montt.'),
('c0000002-0000-0000-0000-000000002402', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -41.965300 AND longitude = -72.466400), 1, 1, 'A village at the foot of a volcano, where the road runs out and the long ferry begins.'),
('c0000002-0000-0000-0000-000000002403', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -41.960000 AND longitude = -72.460000), 2, 1, 'Day 1: about 110 km.'),
('c0000002-0000-0000-0000-000000002404', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -42.563600 AND longitude = -72.602500), 0, 2, 'Two ferries with a short road between them, about five hours through the fjords. Book ahead.'),
('c0000002-0000-0000-0000-000000002405', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -42.578000 AND longitude = -72.585000), 1, 2, 'A walk through the rainforest to hidden waterfalls, in the park that Douglas and Kris Tompkins gave to Chile.'),
('c0000002-0000-0000-0000-000000002406', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -42.566000 AND longitude = -72.599000), 2, 2, 'Day 2: a few kilometres after the ferry. The park campsites have shelters against the rain.'),
('c0000002-0000-0000-0000-000000002407', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -42.793000 AND longitude = -72.628000), 0, 3, 'A steep climb of about two hours to the rim of a volcano that erupted in 2008 and buried the town below in ash.'),
('c0000002-0000-0000-0000-000000002408', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -42.918600 AND longitude = -72.708600), 1, 3, 'The town rebuilt after the eruption: stock up here, the next shops are far apart.'),
('c0000002-0000-0000-0000-000000002409', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -42.910000 AND longitude = -72.700000), 2, 3, 'Day 3: about 60 km.'),
('c0000002-0000-0000-0000-000000002410', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -44.325600 AND longitude = -72.554700), 0, 4, 'A village on a fjord founded by German settlers in 1935, with hot springs across the water.'),
('c0000002-0000-0000-0000-000000002411', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -44.320000 AND longitude = -72.560000), 1, 4, 'Day 4: about 200 km, much of it on gravel.'),
('c0000002-0000-0000-0000-000000002412', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -44.465000 AND longitude = -72.556000), 0, 5, 'A glacier hanging over a cliff, with a waterfall pouring from it. The trail to the viewpoint starts over a hanging bridge, about three hours there and back.'),
('c0000002-0000-0000-0000-000000002413', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -44.460000 AND longitude = -72.565000), 1, 5, 'Day 5: about 25 km. The national park campsite is by the trail.'),
('c0000002-0000-0000-0000-000000002414', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -45.571200 AND longitude = -72.068500), 0, 6, 'The only real city on the road: supermarkets, mechanics and cash machines. Stock up for the south.'),
('c0000002-0000-0000-0000-000000002415', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -45.560000 AND longitude = -72.050000), 1, 6, 'Day 6: about 230 km, paved for most of it.'),
('c0000002-0000-0000-0000-000000002416', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -46.122200 AND longitude = -72.156400), 0, 7, 'A peak shaped like a castle, above the hairpins of the Cuesta del Diablo. Hikers climb to the glacier lake below it in a long day.'),
('c0000002-0000-0000-0000-000000002417', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -46.120000 AND longitude = -72.150000), 1, 7, 'Day 7: about 95 km. South of here the road turns to gravel again.'),
('c0000002-0000-0000-0000-000000002418', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -46.649700 AND longitude = -72.612200), 0, 8, 'Caves of blue and white marble carved by the lake, visited by boat or kayak from Puerto Río Tranquilo. Go in the calm of the morning.'),
('c0000002-0000-0000-0000-000000002419', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -46.623300 AND longitude = -72.674700), 1, 8, 'Day 8: about 120 km, along the shore of Lago General Carrera.'),
('c0000002-0000-0000-0000-000000002420', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -47.105000 AND longitude = -72.790000), 0, 9, 'A short path to where two rivers meet, one turquoise and one grey with glacier silt.'),
('c0000002-0000-0000-0000-000000002421', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -47.253600 AND longitude = -72.573300), 1, 9, 'A small town to refuel and stock up before the end of the road.'),
('c0000002-0000-0000-0000-000000002422', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -47.250000 AND longitude = -72.580000), 2, 9, 'Day 9: about 120 km.'),
('c0000002-0000-0000-0000-000000002423', 'a0000002-0000-0000-0000-000000000024', (SELECT id FROM places WHERE latitude = -47.795800 AND longitude = -73.535300), 0, 10, 'Day 10: about 125 km. A village with no streets, only cypress boardwalks around the fjord, to end the route. Leave the van at the car park at the top.');
END IF;
END
$route$;

-- ── 25. 8 Days on South Africa's Garden Route by Campervan: Cape Town to Tsitsikamma (TBAT4) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000025') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000025',
  (SELECT id FROM users WHERE email = 'tobeatraveller+4@gmail.com'),
  '8 Days on South Africa''s Garden Route by Campervan: Cape Town to Tsitsikamma',
  'South Africa by campervan, about 950 km from Cape Town: Chapman''s Peak, the penguins of Boulders Beach, whales off Hermanus and the southern tip of Africa, then the lagoons and forests of the Garden Route to Tsitsikamma. September to November brings whales and spring flowers. Drive on the left. Sleep at campsites and caravan parks rather than by the road, keep nothing on view in the van, and keep the doors shut near the baboons of Cape Point.',
  'Garden Route', 'Western Cape, South Africa', -34, 21.5, 'ZA',
  '2026-10-10', '2026-10-17',
  'https://images.unsplash.com/photo-1673690129045-a6ad0b657e88?w=800&h=533&auto=format&fit=crop',
  700.00, 'EUR', 2, NULL, true, 8, 'camper_van',
  '2026-12-10 16:34:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000002501', 'Table Mountain', 'Cape Town, South Africa', -33.948600, 18.402000, 'nature'),
('b0000002-0000-0000-0000-000000002502', 'Chapman''s Peak Drive', 'Hout Bay, Cape Town, South Africa', -34.087000, 18.360000, 'nature'),
('b0000002-0000-0000-0000-000000002503', 'Campsite near Kommetjie', 'Kommetjie, Cape Town, South Africa', -34.139000, 18.330000, 'camping'),
('b0000002-0000-0000-0000-000000002504', 'Cape Point', 'Table Mountain National Park, South Africa', -34.356800, 18.497000, 'nature'),
('b0000002-0000-0000-0000-000000002505', 'Boulders Beach', 'Simon''s Town, South Africa', -34.197500, 18.451700, 'beach'),
('b0000002-0000-0000-0000-000000002506', 'Campsite near Simon''s Town', 'Simon''s Town, South Africa', -34.170000, 18.430000, 'camping'),
('b0000002-0000-0000-0000-000000002507', 'Clarence Drive', 'Gordon''s Bay, South Africa', -34.260000, 18.850000, 'nature'),
('b0000002-0000-0000-0000-000000002508', 'Hermanus Cliff Path', 'Hermanus, South Africa', -34.418700, 19.234500, 'nature'),
('b0000002-0000-0000-0000-000000002509', 'Campsite in Hermanus', 'Hermanus, South Africa', -34.410000, 19.260000, 'camping'),
('b0000002-0000-0000-0000-000000002510', 'Cape Agulhas', 'Agulhas National Park, South Africa', -34.833500, 20.003000, 'nature'),
('b0000002-0000-0000-0000-000000002511', 'Campsite in Struisbaai', 'Struisbaai, South Africa', -34.800000, 20.050000, 'camping'),
('b0000002-0000-0000-0000-000000002512', 'Swellendam', 'Swellendam, South Africa', -34.023100, 20.441700, 'city'),
('b0000002-0000-0000-0000-000000002513', 'Campsite in Wilderness', 'Wilderness National Park, South Africa', -33.985000, 22.615000, 'camping'),
('b0000002-0000-0000-0000-000000002514', 'Wilderness lagoons', 'Wilderness, South Africa', -33.994000, 22.580000, 'activity'),
('b0000002-0000-0000-0000-000000002515', 'Knysna Heads', 'Knysna, South Africa', -34.082000, 23.062000, 'nature'),
('b0000002-0000-0000-0000-000000002516', 'Campsite in Knysna', 'Knysna, South Africa', -34.040000, 23.050000, 'camping'),
('b0000002-0000-0000-0000-000000002517', 'Robberg Nature Reserve', 'Plettenberg Bay, South Africa', -34.098000, 23.383000, 'activity'),
('b0000002-0000-0000-0000-000000002518', 'Campsite in Plettenberg Bay', 'Plettenberg Bay, South Africa', -34.052700, 23.371600, 'camping'),
('b0000002-0000-0000-0000-000000002519', 'Storms River Mouth', 'Tsitsikamma, Garden Route National Park, South Africa', -34.021000, 23.899000, 'activity')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000002501', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -33.948600 AND longitude = 18.402000), 0, 1, 'The cable car to the flat top of the mountain above the city. It stops when the wind blows hard: check before going up.'),
('c0000002-0000-0000-0000-000000002502', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.087000 AND longitude = 18.360000), 1, 1, 'A toll road cut into the cliffs between Hout Bay and Noordhoek, with pull-outs over the sea. It closes in bad weather, when rocks fall.'),
('c0000002-0000-0000-0000-000000002503', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.139000 AND longitude = 18.330000), 2, 1, 'Day 1: about 45 km.'),
('c0000002-0000-0000-0000-000000002504', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.356800 AND longitude = 18.497000), 0, 2, 'Cliffs at the tip of the Cape Peninsula, with an old lighthouse above them. Keep windows and doors shut: the baboons open cars to look for food.'),
('c0000002-0000-0000-0000-000000002505', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.197500 AND longitude = 18.451700), 1, 2, 'A colony of African penguins among granite boulders, seen from boardwalks.'),
('c0000002-0000-0000-0000-000000002506', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.170000 AND longitude = 18.430000), 2, 2, 'Day 2: about 70 km.'),
('c0000002-0000-0000-0000-000000002507', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.260000 AND longitude = 18.850000), 0, 3, 'A coastal road around False Bay from Gordon''s Bay to Kleinmond, as fine as Chapman''s Peak and with no toll.'),
('c0000002-0000-0000-0000-000000002508', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.418700 AND longitude = 19.234500), 1, 3, 'Southern right whales come close to the shore from June to November, and the path along the cliffs is the best seat.'),
('c0000002-0000-0000-0000-000000002509', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.410000 AND longitude = 19.260000), 2, 3, 'Day 3: about 140 km.'),
('c0000002-0000-0000-0000-000000002510', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.833500 AND longitude = 20.003000), 0, 4, 'The southernmost tip of Africa, where a marker shows the official line between the Atlantic and the Indian Ocean.'),
('c0000002-0000-0000-0000-000000002511', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.800000 AND longitude = 20.050000), 1, 4, 'Day 4: about 140 km.'),
('c0000002-0000-0000-0000-000000002512', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.023100 AND longitude = 20.441700), 0, 5, 'One of the oldest towns in South Africa, with Cape Dutch houses under the mountains, a good stop to stretch your legs.'),
('c0000002-0000-0000-0000-000000002513', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -33.985000 AND longitude = 22.615000), 1, 5, 'Day 5: about 380 km, the longest day, mostly on the N2.'),
('c0000002-0000-0000-0000-000000002514', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -33.994000 AND longitude = 22.580000), 0, 6, 'Paddle a canoe up the Touws River and walk on to a waterfall in the forest on the Giant Kingfisher Trail.'),
('c0000002-0000-0000-0000-000000002515', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.082000 AND longitude = 23.062000), 1, 6, 'Two sandstone cliffs guarding the mouth of the lagoon. Try the local oysters in town.'),
('c0000002-0000-0000-0000-000000002516', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.040000 AND longitude = 23.050000), 2, 6, 'Day 6: about 45 km.'),
('c0000002-0000-0000-0000-000000002517', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.098000 AND longitude = 23.383000), 0, 7, 'A walk on a peninsula with seals and dunes, from two to four hours depending on the loop.'),
('c0000002-0000-0000-0000-000000002518', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.052700 AND longitude = 23.371600), 1, 7, 'Day 7: about 40 km.'),
('c0000002-0000-0000-0000-000000002519', 'a0000002-0000-0000-0000-000000000025', (SELECT id FROM places WHERE latitude = -34.021000 AND longitude = 23.899000), 0, 8, 'Day 8: about 70 km. A walk through the forest to the suspension bridge over the river mouth, to end the route. Cape Town is about 610 km back along the N2.');
END IF;
END
$route$;

-- ── 26. 8 Days Around the Peloponnese by Van: Nafplio, Monemvasia and the Mani (TBAT5) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000026') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000026',
  (SELECT id FROM users WHERE email = 'tobeatraveller+5@gmail.com'),
  '8 Days Around the Peloponnese by Van: Nafplio, Monemvasia and the Mani',
  'Greece by van, about 1,200 km in a loop from Athens: the Corinth Canal, Nafplio and the theatre of Epidaurus, the rock of Monemvasia, the tower villages of the Mani, the beaches of Messinia and ancient Olympia. May, June and September are warm without the heat and crowds of August. Wild camping is not allowed in Greece, though often tolerated: campsites are many, cheap and often right on the beach.',
  'Peloponnese', 'Peloponnese, Greece', 37.3, 22.3, 'GR',
  '2026-05-30', '2026-06-06',
  'https://images.unsplash.com/photo-1681118143040-e81720f92a27?w=800&h=533&auto=format&fit=crop',
  650.00, 'EUR', 2, NULL, true, 8, 'camper_van',
  '2026-12-10 16:48:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000002601', 'Corinth Canal', 'Isthmus of Corinth, Greece', 37.933000, 22.985000, 'monument'),
('b0000002-0000-0000-0000-000000002602', 'Nafplio', 'Nafplio, Argolida, Greece', 37.567500, 22.801700, 'city'),
('b0000002-0000-0000-0000-000000002603', 'Campsite near Tolo', 'Tolo, Argolida, Greece', 37.520000, 22.860000, 'camping'),
('b0000002-0000-0000-0000-000000002604', 'Theatre of Epidaurus', 'Epidaurus, Argolida, Greece', 37.596000, 23.079000, 'monument'),
('b0000002-0000-0000-0000-000000002606', 'Monemvasia', 'Monemvasia, Laconia, Greece', 36.687200, 23.056700, 'city'),
('b0000002-0000-0000-0000-000000002607', 'Campsite near Monemvasia', 'Monemvasia, Laconia, Greece', 36.710000, 23.040000, 'camping'),
('b0000002-0000-0000-0000-000000002608', 'Dimitrios Shipwreck', 'Valtaki Beach, Gythio, Greece', 36.790000, 22.562000, 'beach'),
('b0000002-0000-0000-0000-000000002609', 'Gythio', 'Gythio, Laconia, Greece', 36.759000, 22.568000, 'city'),
('b0000002-0000-0000-0000-000000002610', 'Campsite near Gythio', 'Mavrovouni, Gythio, Greece', 36.730000, 22.550000, 'camping'),
('b0000002-0000-0000-0000-000000002611', 'Diros Caves', 'Pyrgos Dirou, Mani, Greece', 36.637000, 22.380000, 'activity'),
('b0000002-0000-0000-0000-000000002612', 'Areopoli', 'Areopoli, Mani, Greece', 36.666700, 22.383300, 'city'),
('b0000002-0000-0000-0000-000000002613', 'Campsite near Kardamyli', 'Kardamyli, Messinia, Greece', 36.888000, 22.233000, 'camping'),
('b0000002-0000-0000-0000-000000002614', 'Voidokilia Beach', 'Voidokilia, Messinia, Greece', 36.965000, 21.664000, 'beach'),
('b0000002-0000-0000-0000-000000002615', 'Campsite near Gialova', 'Gialova, Messinia, Greece', 36.950000, 21.700000, 'camping'),
('b0000002-0000-0000-0000-000000002616', 'Methoni Castle', 'Methoni, Messinia, Greece', 36.816000, 21.706000, 'monument'),
('b0000002-0000-0000-0000-000000002617', 'Campsite in Olympia', 'Olympia, Elis, Greece', 37.645000, 21.620000, 'camping'),
('b0000002-0000-0000-0000-000000002618', 'Ancient Olympia', 'Olympia, Elis, Greece', 37.638300, 21.630000, 'monument')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000002601', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 37.933000 AND longitude = 22.985000), 0, 1, 'A cut about 6 km long through the rock, with walls up to about 90 m high, opened in 1893. Stop at the old bridge to look down.'),
('c0000002-0000-0000-0000-000000002602', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 37.567500 AND longitude = 22.801700), 1, 1, 'The first capital of modern Greece, with Venetian walls and the Palamidi fortress, about 900 steps above the town.'),
('c0000002-0000-0000-0000-000000002603', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 37.520000 AND longitude = 22.860000), 2, 1, 'Day 1: about 150 km from Athens.'),
('c0000002-0000-0000-0000-000000002604', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 37.596000 AND longitude = 23.079000), 0, 2, 'A theatre of the 4th century BC, so well built that a coin dropped on the stage is heard from the top row. Plays are still staged here in summer.'),
('c0000002-0000-0000-0000-000000002605', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 37.520000 AND longitude = 22.860000), 1, 2, 'Day 2: about 70 km there and back.'),
('c0000002-0000-0000-0000-000000002606', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.687200 AND longitude = 23.056700), 0, 3, 'A Byzantine town hidden on the far side of a rock in the sea, reached by a causeway. Cars cannot go in: walk through the single gate.'),
('c0000002-0000-0000-0000-000000002607', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.710000 AND longitude = 23.040000), 1, 3, 'Day 3: about 200 km.'),
('c0000002-0000-0000-0000-000000002608', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.790000 AND longitude = 22.562000), 0, 4, 'A rusting cargo ship stranded on the beach since 1981.'),
('c0000002-0000-0000-0000-000000002609', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.759000 AND longitude = 22.568000), 1, 4, 'A fishing harbour with tavernas on the water, joined to the islet of Kranai, where Paris and Helen are said to have spent their first night.'),
('c0000002-0000-0000-0000-000000002610', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.730000 AND longitude = 22.550000), 2, 4, 'Day 4: about 90 km.'),
('c0000002-0000-0000-0000-000000002611', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.637000 AND longitude = 22.380000), 0, 5, 'A boat ride through flooded caves full of stalactites, then a short walk out.'),
('c0000002-0000-0000-0000-000000002612', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.666700 AND longitude = 22.383300), 1, 5, 'The stone tower houses of the Mani, built by clans for their feuds.'),
('c0000002-0000-0000-0000-000000002613', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.888000 AND longitude = 22.233000), 2, 5, 'Day 5: about 100 km, on a winding road above the sea.'),
('c0000002-0000-0000-0000-000000002614', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.965000 AND longitude = 21.664000), 0, 6, 'A perfect half circle of sand, with a cave above it said to be that of King Nestor. Park behind the dunes.'),
('c0000002-0000-0000-0000-000000002615', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.950000 AND longitude = 21.700000), 1, 6, 'Day 6: about 130 km.'),
('c0000002-0000-0000-0000-000000002616', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 36.816000 AND longitude = 21.706000), 0, 7, 'A Venetian fortress on the sea, with a small tower on an islet at its tip.'),
('c0000002-0000-0000-0000-000000002617', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 37.645000 AND longitude = 21.620000), 1, 7, 'Day 7: about 160 km.'),
('c0000002-0000-0000-0000-000000002618', 'a0000002-0000-0000-0000-000000000026', (SELECT id FROM places WHERE latitude = 37.638300 AND longitude = 21.630000), 0, 8, 'Day 8: the site of the ancient Olympic Games, with the stadium where you can still run the track, to end the route. Athens is about 300 km away.');
END IF;
END
$route$;

-- ── 27. 6 Days in the Lofoten Islands by Van: Reine to Henningsvær (TBAT2) ──

DO $route$
BEGIN
IF NOT EXISTS (SELECT 1 FROM itineraries WHERE id = 'a0000002-0000-0000-0000-000000000027') THEN
INSERT INTO itineraries (id, user_id, title, description, location_name, location_label, latitude, longitude, location_country_code, start_date, end_date, photo_url, budget, currency, number_of_people, category, is_public, total_days, vehicle_type, created_at)
VALUES (
  'a0000002-0000-0000-0000-000000000027',
  (SELECT id FROM users WHERE email = 'tobeatraveller+2@gmail.com'),
  '6 Days in the Lofoten Islands by Van: Reine to Henningsvær',
  'The Arctic by van: fishing villages of red cabins under granite peaks, white beaches and the midnight sun, about 270 km from Moskenes, where the ferry from Bodø lands, to Svolvær. From late May to mid-July the sun never sets; August is warmer. Book the ferry for the van ahead in summer. Many places ban overnight parking because of the crowds: use campsites, and empty the toilet only at dump stations.',
  'Lofoten', 'Lofoten, Norway', 68.15, 13.8, 'NO',
  '2026-06-20', '2026-06-25',
  'https://images.unsplash.com/photo-1527004013197-933c4bb611b3?w=800&h=533&auto=format&fit=crop',
  950.00, 'EUR', 2, NULL, true, 6, 'camper_van',
  '2026-12-10 16:46:00+00'
);

INSERT INTO places (id, title, label, latitude, longitude, category) VALUES
('b0000002-0000-0000-0000-000000002701', 'Ferry from Bodø', 'Moskenes, Lofoten, Norway', 67.898000, 13.050000, 'transport'),
('b0000002-0000-0000-0000-000000002702', 'Å', 'Å i Lofoten, Norway', 67.879400, 12.979200, 'city'),
('b0000002-0000-0000-0000-000000002703', 'Campsite near Moskenes', 'Moskenes, Lofoten, Norway', 67.895000, 13.056000, 'camping'),
('b0000002-0000-0000-0000-000000002704', 'Reinebringen', 'Reine, Lofoten, Norway', 67.933000, 13.079000, 'activity'),
('b0000002-0000-0000-0000-000000002705', 'Hamnøy', 'Hamnøy, Lofoten, Norway', 67.948000, 13.131000, 'city'),
('b0000002-0000-0000-0000-000000002706', 'Sakrisøy', 'Sakrisøy, Lofoten, Norway', 67.940700, 13.113700, 'local_tip'),
('b0000002-0000-0000-0000-000000002708', 'Nusfjord', 'Nusfjord, Lofoten, Norway', 68.035000, 13.350000, 'city'),
('b0000002-0000-0000-0000-000000002709', 'Ramberg Beach', 'Ramberg, Lofoten, Norway', 68.089000, 13.230000, 'beach'),
('b0000002-0000-0000-0000-000000002710', 'Campsite in Ramberg', 'Ramberg, Lofoten, Norway', 68.087000, 13.238000, 'camping'),
('b0000002-0000-0000-0000-000000002711', 'Haukland Beach', 'Haukland, Vestvågøy, Norway', 68.197000, 13.540000, 'beach'),
('b0000002-0000-0000-0000-000000002712', 'Unstad', 'Unstad, Vestvågøy, Norway', 68.267000, 13.580000, 'sport'),
('b0000002-0000-0000-0000-000000002713', 'Campsite near Unstad', 'Unstad, Vestvågøy, Norway', 68.265000, 13.585000, 'camping'),
('b0000002-0000-0000-0000-000000002714', 'Lofotr Viking Museum', 'Borg, Vestvågøy, Norway', 68.247000, 13.788000, 'monument'),
('b0000002-0000-0000-0000-000000002715', 'Henningsvær', 'Henningsvær, Lofoten, Norway', 68.154000, 14.203000, 'city'),
('b0000002-0000-0000-0000-000000002716', 'Campsite near Henningsvær', 'Henningsvær, Lofoten, Norway', 68.180000, 14.200000, 'camping'),
('b0000002-0000-0000-0000-000000002717', 'Svolvær', 'Svolvær, Lofoten, Norway', 68.234300, 14.568300, 'city')
ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING;

INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES
('c0000002-0000-0000-0000-000000002701', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 67.898000 AND longitude = 13.050000), 0, 1, 'About three hours across the open sea to Moskenes. The crossing can be rough: take something for seasickness.'),
('c0000002-0000-0000-0000-000000002702', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 67.879400 AND longitude = 12.979200), 1, 1, 'The village at the very end of the road, with a museum of stockfish, the cod dried on wooden racks all over the islands.'),
('c0000002-0000-0000-0000-000000002703', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 67.895000 AND longitude = 13.056000), 2, 1, 'Day 1: about 10 km from the ferry.'),
('c0000002-0000-0000-0000-000000002704', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 67.933000 AND longitude = 13.079000), 0, 2, 'Stone steps laid by Sherpas, about 1,500 of them, up to the view over Reine and its fjords. Steep: allow two to three hours there and back.'),
('c0000002-0000-0000-0000-000000002705', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 67.948000 AND longitude = 13.131000), 1, 2, 'The red fishermen''s cabins (rorbuer) on the rocks, seen from the bridge.'),
('c0000002-0000-0000-0000-000000002706', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 67.940700 AND longitude = 13.113700), 2, 2, 'A little island of yellow cabins, with a fish shop selling fish cakes and smoked salmon.'),
('c0000002-0000-0000-0000-000000002707', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 67.895000 AND longitude = 13.056000), 3, 2, 'Day 2: about 30 km.'),
('c0000002-0000-0000-0000-000000002708', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.035000 AND longitude = 13.350000), 0, 3, 'One of the oldest and best kept fishing villages in Norway, with a small entry fee in summer.'),
('c0000002-0000-0000-0000-000000002709', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.089000 AND longitude = 13.230000), 1, 3, 'White sand and green water that look Caribbean, at a temperature that does not.'),
('c0000002-0000-0000-0000-000000002710', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.087000 AND longitude = 13.238000), 2, 3, 'Day 3: about 50 km.'),
('c0000002-0000-0000-0000-000000002711', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.197000 AND longitude = 13.540000), 0, 4, 'A wide bay between mountains. Walk the old road round the headland to Uttakleiv for the midnight sun.'),
('c0000002-0000-0000-0000-000000002712', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.267000 AND longitude = 13.580000), 1, 4, 'An Arctic surf beach, with wetsuits and boards to rent at the surf camp.'),
('c0000002-0000-0000-0000-000000002713', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.265000 AND longitude = 13.585000), 2, 4, 'Day 4: about 70 km.'),
('c0000002-0000-0000-0000-000000002714', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.247000 AND longitude = 13.788000), 0, 5, 'A Viking chieftain''s longhouse, 83 m long, rebuilt where the original was found.'),
('c0000002-0000-0000-0000-000000002715', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.154000 AND longitude = 14.203000), 1, 5, 'A fishing village spread over small islands, with a football pitch on the rocks at the edge of the sea.'),
('c0000002-0000-0000-0000-000000002716', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.180000 AND longitude = 14.200000), 2, 5, 'Day 5: about 80 km.'),
('c0000002-0000-0000-0000-000000002717', 'a0000002-0000-0000-0000-000000000027', (SELECT id FROM places WHERE latitude = 68.234300 AND longitude = 14.568300), 0, 6, 'Day 6: about 25 km. The main town of the islands, under the two horns of the Svolværgeita rock, to end the route. From here the E10 crosses to the mainland without a ferry.');
END IF;
END
$route$;

COMMIT;
