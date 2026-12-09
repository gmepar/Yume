import { AudioLines, Check, Cloud, Moon, Sparkles } from '../../src/ui/icons';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { isDreamCloudEnabled, type DreamPersona } from '../../src/features/analysis';
import { useYumeStore } from '../../src/store/useYumeStore';
import { colors, opacity, radii, sizes, spacing, stroke, typography } from '../../src/theme/tokens';
import { Page, PageTitle, pageText, Surface } from '../../src/ui/primitives';

const personas = [
  { id: 'zen', name: 'Zen Listener', description: 'A calm presence with room to pause.', Icon: Moon },
  { id: 'baku', name: 'Baku Spirit', description: 'A curious companion who listens for the unusual details.', Icon: Sparkles },
] satisfies Array<{ id: DreamPersona; name: string; description: string; Icon: typeof Moon }>;

export default function SettingsScreen() {
  const { width } = useWindowDimensions();
  const persona = useYumeStore((state) => state.persona);
  const setPersona = useYumeStore((state) => state.setPersona);

  return (
    <Page maxWidth={900}>
      <PageTitle title="Settings" description="Make the wake-up call feel right for you." />
      <View style={[styles.layout, width >= 870 && styles.layoutWide]}>
        <Surface style={styles.panel}>
          <View style={styles.heading}><AudioLines size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} /><Text style={pageText.section}>Call persona</Text></View>
          <View style={styles.choices}>
            {personas.map(({ id, name, description, Icon }) => {
              const checked = persona === id;
              return (
                <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked }} onPress={() => setPersona(id)}
                  style={({ pressed }) => [styles.choice, checked && styles.selected, pressed && styles.pressed]}>
                  <View style={styles.icon}><Icon color={checked ? colors.washi : colors.stone} size={sizes.navIcon} strokeWidth={1.5} /></View>
                  <View style={styles.choiceCopy}><Text style={pageText.label}>{name}</Text><Text style={pageText.body}>{description}</Text></View>
                  <View style={[styles.radio, checked && styles.checked]}>{checked && <Check size={spacing.cardGap} color={colors.sumi} strokeWidth={1.8} />}</View>
                </Pressable>
              );
            })}
          </View>
        </Surface>
        <View style={styles.details}>
          <Surface style={styles.panel}>
            <View style={styles.heading}><AudioLines size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} /><Text style={pageText.section}>Voice</Text></View>
            <Text style={pageText.body}>Yume speaks softly in English. After saying good morning, she leaves room for you to remember.</Text>
          </Surface>
          <Surface style={styles.panel}>
            <View style={styles.heading}><Cloud size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} /><Text style={pageText.section}>Dream storage</Text></View>
            <Text style={pageText.body}>{isDreamCloudEnabled ? 'Your recordings are saved here first. Yume uses your private cloud journal to process and sync them when connected.' : 'Your journal stays on this device. Try a sample call to preview the analysis.'}</Text>
            <Text style={styles.value}>{isDreamCloudEnabled ? 'Cloud configured' : 'Local journal · Demo analysis'}</Text>
          </Surface>
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  layout: { gap: spacing.cardGap },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.gutter },
  panel: { flex: 1, gap: spacing.md },
  details: { flex: 1, gap: spacing.cardGap },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  choices: { gap: spacing.cardGap },
  choice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.cardGap, minHeight: sizes.action, backgroundColor: colors.sumi, borderRadius: radii.panel, borderWidth: stroke.hairline, borderColor: colors.hairline },
  selected: { backgroundColor: colors.ink },
  choiceCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  icon: { width: sizes.navIcon, alignItems: 'center', justifyContent: 'center' },
  radio: { width: sizes.navIcon, height: sizes.navIcon, borderRadius: radii.pill, borderWidth: stroke.hairline, borderColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.washi, borderColor: colors.washi },
  value: typography.meta,
  pressed: { opacity: opacity.pressed },
});
