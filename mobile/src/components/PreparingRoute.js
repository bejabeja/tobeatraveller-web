import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { COLORS } from '../utils/styles';

// The API does not say how far it is, so this tells what is being done, not what is finished.
const PREPARING_STEPS = ['preparingPlaces', 'preparingDays', 'preparingNights'];
const STEP_MS = 2400;
const TURN_MS = 2400;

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

  useEffect(() => {
    const timer = setInterval(() => setCurrentStep((step) => (step + 1) % PREPARING_STEPS.length), STEP_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <View style={styles.root}>
      <RouteSymbol />
      <Text style={styles.title} accessibilityRole="header">{t('planTrip.preparingTitle', { destination: destinationName })}</Text>
      <View style={styles.steps}>
        {PREPARING_STEPS.map((step, index) => (
          <Text key={step} style={[styles.step, index === currentStep && styles.stepCurrent]}>{t(`planTrip.${step}`)}</Text>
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
  steps: { gap: 8 },
  step: { fontSize: 15, color: COLORS.textSub, textAlign: 'center' },
  stepCurrent: { color: COLORS.accent },
  wait: { fontSize: 14, color: COLORS.textSub, textAlign: 'center' },
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20 },
  cancelText: { fontSize: 15, fontWeight: '600', color: COLORS.textSub },
});

export default PreparingRoute;
