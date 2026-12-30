import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { legalLastUpdated, selectIsAuthenticated } from '@tobeatraveller/shared';
import { RichText } from '../../components/RichText';
import { COLORS, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';

const onInternalLink = (navigation, isAuthenticated) => (href) => {
  if (href === '/terms') navigation.navigate('Terms');
  if (href === '/settings') navigation.navigate(isAuthenticated ? 'Settings' : 'Login');
};

const PrivacyPolicyScreen = ({ navigation }) => {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const lp = (key, vars) => t(`legalPrivacy.${key}`, vars);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.back}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="chevron-back" size={24} color={THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{lp('documentTitle')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
        <Text style={styles.meta}>{lp('lastUpdated', { date: legalLastUpdated(i18n.resolvedLanguage) })}</Text>

        <Section title={lp('s1Title')}>
          <RichText text={lp('s1Body')} style={styles.p} linkStyle={styles.link} />
        </Section>
        <Section title={lp('s2Title')}>
          <Text style={styles.p}>{lp('s2Intro')}</Text>
          {lp('s2Items', { returnObjects: true }).map((item, i) => (
            <Bullet key={i}><RichText text={item} style={styles.bulletText} boldStyle={styles.bold} /></Bullet>
          ))}
        </Section>
        <Section title={lp('s3Title')}>
          <Text style={styles.p}>{lp('s3Intro')}</Text>
          {lp('s3Items', { returnObjects: true }).map((item, i) => <Bullet key={i}><Text style={styles.bulletText}>{item}</Text></Bullet>)}
          <Text style={styles.p}>{lp('s3Body2')}</Text>
          <Text style={styles.p}>{lp('s3Body3')}</Text>
        </Section>
        <Section title={lp('s4Title')}>
          <Text style={styles.p}>{lp('s4Intro')}</Text>
          {lp('s4Items', { returnObjects: true }).map((item, i) => (
            <Bullet key={i}>
              <RichText text={item} style={styles.bulletText} boldStyle={styles.bold} linkStyle={styles.link} />
            </Bullet>
          ))}
        </Section>
        <Section title={lp('s5Title')}>
          <Text style={styles.p}>{lp('s5Body')}</Text>
        </Section>
        <Section title={lp('s6Title')}>
          <Text style={styles.p}>{lp('s6Intro')}</Text>
          {lp('s6Items', { returnObjects: true }).map((item, i) => (
            <Bullet key={i}><RichText text={item} style={styles.bulletText} boldStyle={styles.bold} /></Bullet>
          ))}
          <RichText
            text={lp('s6Body2')}
            style={styles.p}
            linkStyle={styles.link}
            onInternalLink={onInternalLink(navigation, isAuthenticated)}
          />
          <RichText text={lp('s6Body3')} style={styles.p} linkStyle={styles.link} />
        </Section>
        <Section title={lp('s7Title')}>
          {lp('s7Body', { returnObjects: true }).map((p, i) => <Text key={i} style={styles.p}>{p}</Text>)}
        </Section>
        <Section title={lp('s8Title')}>
          <Text style={styles.p}>{lp('s8Body')}</Text>
        </Section>
        <Section title={lp('s9Title')}>
          <Text style={styles.p}>{lp('s9Body')}</Text>
        </Section>
        <Section title={lp('s10Title')}>
          <Text style={styles.p}>{lp('s10Body')}</Text>
        </Section>
        <Section title={lp('s11Title')}>
          <RichText
            text={lp('s11Body')}
            style={styles.p}
            linkStyle={styles.link}
            onInternalLink={onInternalLink(navigation, isAuthenticated)}
          />
        </Section>

        <TouchableOpacity onPress={() => navigation.navigate('Terms')} style={styles.footerLink}>
          <Text style={styles.footerLinkText}>{lp('footerTermsLink')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const Section = ({ title, children }) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {children}
  </View>
);

const Bullet = ({ children }) => (
  <View style={styles.bulletRow}>
    <Text style={styles.bulletDot}>•</Text>
    <View style={{ flex: 1 }}>{children}</View>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.page },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14,
  },
  back: { width: TOUCH_SIZE, height: TOUCH_SIZE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: TEXT.page, fontWeight: '700', color: THEME.text },

  body: { padding: 20 },
  meta: { fontSize: TEXT.label, color: THEME.secondary, marginBottom: 20 },

  section: { marginBottom: 22 },
  sectionTitle: { fontSize: TEXT.card, fontWeight: '700', color: THEME.text, marginBottom: 8 },
  p: { fontSize: TEXT.body, color: THEME.paragraph, lineHeight: 22, marginBottom: 8 },
  bold: { fontWeight: '700', color: THEME.text },
  link: { color: COLORS.accent, fontWeight: '600' },

  bulletRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  bulletDot: { fontSize: TEXT.small, color: THEME.secondary },
  bulletText: { fontSize: TEXT.small, color: THEME.paragraph, lineHeight: 20 },

  footerLink: { alignItems: 'center', marginTop: 12, paddingVertical: 10 },
  footerLinkText: { color: COLORS.accent, fontWeight: '600', fontSize: TEXT.small },
});

export default PrivacyPolicyScreen;
