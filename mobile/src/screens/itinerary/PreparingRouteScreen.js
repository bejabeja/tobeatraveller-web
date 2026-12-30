import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PreparingRoute from '../../components/PreparingRoute';
import { THEME } from '../../utils/styles';

const PreparingRouteScreen = ({ destinationName, onCancel }) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <PreparingRoute destinationName={destinationName} onCancel={onCancel} />
    </View>
  );
};

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: THEME.page } });

export default PreparingRouteScreen;
