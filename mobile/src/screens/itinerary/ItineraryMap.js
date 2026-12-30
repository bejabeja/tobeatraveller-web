import { useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, TEXT, THEME } from '../../utils/styles';

// Map only on native, react-native-maps doesn't support web
const MapView = Platform.OS !== 'web' ? require('react-native-maps').default : null;
const Marker  = Platform.OS !== 'web' ? require('react-native-maps').Marker  : null;
const Polyline = Platform.OS !== 'web' ? require('react-native-maps').Polyline : null;

const ROADS_CREDIT = 'Powered by Geoapify © OpenStreetMap';

// A stop typed by hand is saved at 0,0, and the API sends the coordinates as text: "0.000000".
export const isOnMap = ({ latitude, longitude }) => Boolean(Number(latitude) && Number(longitude));

const toCoordinate = ([latitude, longitude]) => ({ latitude, longitude });

// `roads` has the one that arrives at each place, in the same order.
const ItineraryMap = ({ places, roads, t }) => {
  const mapRef = useRef(null);
  const knownRoads = (roads ?? []).filter(Boolean);
  const validPlaces = places.filter(isOnMap);
  // Numbered as the list below is: by day, or by stop in a trip of one day.
  const isOneDay = new Set(places.map(({ dayNumber }) => dayNumber ?? 1)).size === 1;

  const initialRegion = (() => {
    if (validPlaces.length === 0) return null;
    const lats = validPlaces.map(p => parseFloat(p.latitude));
    const lons = validPlaces.map(p => parseFloat(p.longitude));
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    return {
      latitude: (minLat + maxLat) / 2,
      longitude: (minLon + maxLon) / 2,
      latitudeDelta: Math.max(maxLat - minLat, 0.02) * 1.4,
      longitudeDelta: Math.max(maxLon - minLon, 0.02) * 1.4,
    };
  })();

  if (!initialRegion || !MapView) return null;

  return (
    <View>
      <Text style={mapStyles.title}>{t('itinerary.tripArea')}</Text>
      <View style={mapStyles.container}>
        <MapView
          ref={mapRef}
          style={mapStyles.map}
          initialRegion={initialRegion}
          onMapReady={() => {
            if (validPlaces.length > 1) {
              mapRef.current?.fitToCoordinates(
                validPlaces.map(p => ({
                  latitude: parseFloat(p.latitude),
                  longitude: parseFloat(p.longitude),
                })),
                { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false }
              );
            }
          }}
        >
          {knownRoads.map((road, index) => (
            <Polyline key={`road-${index}`} coordinates={road.map(toCoordinate)} strokeColor={COLORS.accent} strokeWidth={4} />
          ))}
          {validPlaces.map((place, i) => (
            <Marker
              key={i}
              coordinate={{
                latitude: parseFloat(place.latitude),
                longitude: parseFloat(place.longitude),
              }}
              title={place.name}
            >
              <View style={mapStyles.marker}>
                <Text style={mapStyles.markerText}>{isOneDay ? places.indexOf(place) + 1 : place.dayNumber}</Text>
              </View>
            </Marker>
          ))}
        </MapView>
      </View>
      {knownRoads.length > 0 && <Text style={mapStyles.credit}>{ROADS_CREDIT}</Text>}
    </View>
  );
};

const mapStyles = StyleSheet.create({
  title: { fontSize: TEXT.section, fontWeight: '700', color: THEME.text, marginBottom: 12 },
  container: { borderRadius: RADIUS.card, overflow: 'hidden' },
  map: { width: '100%', height: 240 },
  credit: { marginTop: 4, fontSize: TEXT.label, color: THEME.secondary },
  marker: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: COLORS.primary, borderWidth: 2, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  markerText: { color: '#fff', fontSize: TEXT.label, fontWeight: '700' },
});

export default ItineraryMap;
