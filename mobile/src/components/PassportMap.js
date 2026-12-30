import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { MAP_COUNTRY_STATES, passportMap } from '@tobeatraveller/shared';
import { COLORS, RADIUS, TEXT, THEME } from '../utils/styles';

// Same colours as the web map (client/src/components/passport/PassportMap.scss).
const PRIVATE_FILL = '#7FA3A6';
const BORDER_WIDTH = 0.4;
const DECLARED_BORDER_WIDTH = 0.8;
const DECLARED_DASH = '2,1.5';
const DOT_RADIUS = 3;

const FILL = {
  [MAP_COUNTRY_STATES.VISITED]: COLORS.accent,
  [MAP_COUNTRY_STATES.PRIVATE]: PRIVATE_FILL,
  [MAP_COUNTRY_STATES.DECLARED]: THEME.surface,
};
const LEGEND = [
  { state: MAP_COUNTRY_STATES.VISITED, labelKey: 'passport.mapVisited' },
  { state: MAP_COUNTRY_STATES.PRIVATE, labelKey: 'passport.mapPrivate' },
  { state: MAP_COUNTRY_STATES.DECLARED, labelKey: 'passport.mapDeclared' },
];

const countryStroke = (state) => (state === MAP_COUNTRY_STATES.DECLARED
  ? { stroke: COLORS.accent, strokeWidth: DECLARED_BORDER_WIDTH, strokeDasharray: DECLARED_DASH }
  : { stroke: THEME.accentLight, strokeWidth: BORDER_WIDTH });

// The world with the passport's countries painted in, as on the web. The
// list of country stamps says the same in text, so for screen readers the
// map is a single image with how many are painted.
const PassportMap = ({ passport }) => {
  const { t } = useTranslation();
  const map = useMemo(() => passportMap(passport), [passport]);
  const painted = map.countries.filter(country => country.state);
  const states = new Set(painted.map(country => country.state));

  return (
    <View style={styles.container}>
      <View style={styles.panel} accessible accessibilityRole="image" accessibilityLabel={t('passport.mapLabel', { count: painted.length })}>
        <Svg width="100%" style={{ aspectRatio: map.width / map.height }} viewBox={`0 0 ${map.width} ${map.height}`}>
          {map.countries.map(({ code, d, state }) => d && (
            <Path key={code} testID={`map-country-${code}`} d={d} fill={FILL[state] ?? THEME.surface} {...countryStroke(state)} />
          ))}
          {painted.filter(country => country.dot).map(({ code, dot, state }) => (
            <Circle
              key={`${code}-dot`}
              testID={`map-dot-${code}`}
              cx={dot[0]}
              cy={dot[1]}
              r={DOT_RADIUS}
              fill={FILL[state]}
              stroke={COLORS.accent}
              strokeWidth={DECLARED_BORDER_WIDTH}
            />
          ))}
        </Svg>
      </View>
      {states.size > 0 && (
        <View style={styles.legend}>
          {LEGEND.filter(({ state }) => states.has(state)).map(({ state, labelKey }) => (
            <View key={state} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: FILL[state] }, state === MAP_COUNTRY_STATES.DECLARED && styles.swatchDeclared]} />
              <Text style={styles.legendText}>{t(labelKey)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginTop: 12 },
  panel: { padding: 12, borderRadius: RADIUS.card, backgroundColor: THEME.accentLight },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 6, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 11, height: 11, borderRadius: 3 },
  swatchDeclared: { borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.accent },
  legendText: { fontSize: TEXT.label, color: THEME.secondary },
});

// Hundreds of outlines: redrawn only when the passport changes, not on
// every change elsewhere on the screen (opening a sheet, a dialog...).
export default memo(PassportMap);
