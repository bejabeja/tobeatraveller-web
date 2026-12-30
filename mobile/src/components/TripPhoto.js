import { Image, View } from 'react-native';
import { COLORS } from '../utils/styles';

// A trip's photo or, without one, plain petrol: never an empty box or
// an image fetched from somewhere else.
const TripPhoto = ({ uri, style }) => (uri
  ? <Image source={{ uri }} style={style} resizeMode="cover" />
  : <View style={[style, { backgroundColor: COLORS.accent }]} />
);

export default TripPhoto;
