import { MaterialCommunityIcons } from '@expo/vector-icons';

const ICONS = { camper_van: 'van-utility', converted_van: 'hammer', motorhome: 'rv-truck', car: 'car-side' };

const VehicleTypeIcon = ({ type, size = 18, color }) => <MaterialCommunityIcons name={ICONS[type]} size={size} color={color} />;

export default VehicleTypeIcon;
