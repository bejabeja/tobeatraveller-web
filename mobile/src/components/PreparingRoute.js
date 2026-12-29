import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { COLORS, FIELD_BOX } from '../utils/styles';

const PREPARING_STEPS = ['preparingPlaces', 'preparingDays', 'preparingNights'];
const LAST_STEP = PREPARING_STEPS.length - 1;
// The API does not say how far it is: the steps are ticked by the time a route usually takes.
const STEP_MS = 6000;
const TURN_MS = 2400;
const DONE_COLOR = '#2E7D4F';

// The brand's symbol, as on the web (client PreparingRoute.jsx), drawn on a 200 x 200 square.
const SYMBOL_SIZE = 140;
const SCALE = SYMBOL_SIZE / 200;
const DOT_SIZE = 15 * SCALE;
const ROUTE_DOTS = [[92, 133.9], [111.8, 123.1], [103.6, 104.8], [83.8, 94.3], [95.5, 76.9]];
const DOT_DELAY = 0.08;

const RouteSymbol = () => {
  const turn = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: TURN_MS, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [turn]);

  return (
    <View style={styles.symbol} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {!reduceMotion && (
        <Animated.View
          style={[styles.wave, {
            opacity: turn.interpolate({ inputRange: [0, 0.46, 1], outputRange: [0, 0.35, 0] }),
            transform: [{ scale: turn.interpolate({ inputRange: [0, 0.46, 1], outputRange: [1, 1, 1.45] }) }],
          }]}
        />
      )}
      <Svg width={SYMBOL_SIZE} height={SYMBOL_SIZE} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
        <Circle cx="100" cy="100" r="100" fill={COLORS.primary} />
        <Circle cx="58" cy="140" r="17" fill={COLORS.bg} />
        <Circle cx="138" cy="62" r="21" fill="none" stroke={COLORS.bg} strokeWidth="13" />
      </Svg>
      {ROUTE_DOTS.map(([cx, cy], index) => {
        const start = 0.02 + index * DOT_DELAY;
        const inputRange = [0, start, start + 0.1, 0.75, 0.9, 1];
        return (
          <Animated.View
            key={cx}
            style={[styles.dot, {
              left: cx * SCALE - DOT_SIZE / 2,
              top: cy * SCALE - DOT_SIZE / 2,
              opacity: turn.interpolate({ inputRange, outputRange: [0, 0, 1, 1, 0, 0] }),
              transform: reduceMotion ? [] : [{ scale: turn.interpolate({ inputRange, outputRange: [0.2, 0.2, 1, 1, 1, 1] }) }],
            }]}
          />
        );
      })}
    </View>
  );
};

const PreparingRoute = ({ destinationName, onCancel }) => {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(0);

  // The last one is never ticked: it goes on until the route comes and takes the place of this screen.
  useEffect(() => {
    if (currentStep === LAST_STEP) return undefined;
    const timer = setTimeout(() => setCurrentStep(currentStep + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [currentStep]);

  return (
    <View style={styles.root}>
      <RouteSymbol />
      <Text style={styles.title} accessibilityRole="header">{t('planTrip.preparingTitle', { destination: destinationName })}</Text>
      <View style={styles.steps}>
        {PREPARING_STEPS.map((step, index) => (
          <View key={step} style={styles.step}>
            <View style={styles.mark}>
              {index < currentStep && <Ionicons name="checkmark-circle" size={24} color={DONE_COLOR} />}
              {index === currentStep && <ActivityIndicator size="small" color={COLORS.accent} />}
              {index > currentStep && <View style={styles.markNext} />}
            </View>
            <Text style={[styles.stepText, index <= currentStep && styles.stepTextReached, index === currentStep && styles.stepTextCurrent]}>
              {t(`planTrip.${step}`)}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.wait} accessibilityLiveRegion="polite">{t('planTrip.preparingWait')}</Text>
      <TouchableOpacity style={styles.cancel} onPress={onCancel} accessibilityRole="button">
        <Text style={styles.cancelText}>{t('common.cancel')}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  symbol: { width: SYMBOL_SIZE, height: SYMBOL_SIZE, marginBottom: 12 },
  wave: { ...StyleSheet.absoluteFillObject, borderRadius: SYMBOL_SIZE / 2, backgroundColor: COLORS.primary },
  dot: { position: 'absolute', width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2, backgroundColor: COLORS.bg },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  steps: { gap: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepText: { flexShrink: 1, fontSize: 15, color: COLORS.textSub },
  stepTextReached: { color: COLORS.text },
  stepTextCurrent: { fontWeight: '600' },
  mark: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  markNext: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: FIELD_BOX.borderColor },
  wait: { fontSize: 14, color: COLORS.textSub, textAlign: 'center' },
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20 },
  cancelText: { fontSize: 15, fontWeight: '600', color: COLORS.textSub },
});

export default PreparingRoute;
