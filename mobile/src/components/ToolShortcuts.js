import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import VehicleTypeIcon from './VehicleTypeIcon';

// The tools of the road, within reach of the first screen.
const TOOLS = [
  { screen: 'VanLog', icon: 'book-outline', labelKey: 'nav.vanLog' },
  { screen: 'Supplies', icon: 'cart-outline', labelKey: 'nav.supplies' },
  { screen: 'PackingChecklist', icon: 'briefcase-outline', labelKey: 'nav.packingChecklist' },
  { screen: 'LifeDiary', icon: 'journal-outline', labelKey: 'nav.lifeDiary' },
  { screen: 'Vehicle', labelKey: 'nav.vehicle' },
];

const ToolShortcuts = ({ navigation }) => {
  const { t } = useTranslation();

  return (
    <View style={styles.tools}>
      {TOOLS.map(({ screen, icon, labelKey }) => (
        <TouchableOpacity key={screen} style={styles.tool} onPress={() => navigation.navigate(screen)} accessibilityRole="button">
          {icon ? <Ionicons name={icon} size={22} color="#B5501B" /> : <VehicleTypeIcon type="camper_van" size={22} color="#B5501B" />}
          <Text style={styles.toolText} numberOfLines={2}>{t(labelKey)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

// Three to a row, as on the narrow web: five in one row leave too little room for
// "Suministros" or "Reiselisten" on a phone. Each grows to fill its row, small phones included.
const TOOL_MIN_WIDTH = '28%';

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tool: {
    flexBasis: TOOL_MIN_WIDTH, flexGrow: 1, alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 2,
    borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12,
  },
  // Two lines: "Listas de viaje" and "Lebenstagebuch" do not fit on one at this width.
  toolText: { fontSize: 11, fontWeight: '600', color: '#374151', textAlign: 'center', minHeight: 28 },
});

export default ToolShortcuts;
