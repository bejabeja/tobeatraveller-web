import { Component } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { COLORS, RADIUS, TEXT, THEME, TOUCH_SIZE } from '../utils/styles';
import { Ionicons } from '@expo/vector-icons';

const ErrorFallback = ({ onRetry }) => {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Ionicons name="alert-circle-outline" size={36} color={THEME.secondary} />
      <Text style={styles.title} accessibilityRole="header">{t('errors.title')}</Text>
      <Text style={styles.message}>{t('errors.somethingWrong')}</Text>
      <TouchableOpacity style={styles.btn} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.btnText}>{t('common.retry')}</Text>
      </TouchableOpacity>
    </View>
  );
};

// A screen that fails to draw would otherwise leave the app blank with no way out.
class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('A screen failed to render', error);
  }

  retry = () => this.setState({ failed: false });

  render() {
    if (this.state.failed) return <ErrorFallback onRetry={this.retry} />;
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: THEME.page },
  title: { marginTop: 12, fontSize: TEXT.page, fontWeight: '700', color: THEME.text, marginBottom: 8, textAlign: 'center' },
  message: { fontSize: TEXT.body, color: THEME.secondary, textAlign: 'center', marginBottom: 24 },
  btn: { backgroundColor: COLORS.primary, borderRadius: RADIUS.control, minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: 28 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: TEXT.body },
});

export default ErrorBoundary;
