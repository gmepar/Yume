import { AudioLines, Check, Cloud, Moon, Sparkles } from '../src/ui/icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { isDreamCloudEnabled, type DreamPersona } from '../src/features/analysis';
import { useYumeStore } from '../src/store/useYumeStore';
import { colors, compactFontScale, radii, sizes, spacing, stroke, typography } from '../src/theme/tokens';
import { pageText, Surface } from '../src/ui/primitives';
import { ExportControls } from '../src/features/journal/ExportControls';
import { VoiceControls } from '../src/features/call/VoiceControls';
import { StackPage } from '../src/ui/StackPage';

const personas = [
  { id: 'zen', name: 'Zen Listener', description: 'A calm presence with room to pause.', Icon: Moon },
  { id: 'baku', name: 'Baku Spirit', description: 'A curious companion who listens for the unusual details.', Icon: Sparkles },
] satisfies Array<{ id: DreamPersona; name: string; description: string; Icon: typeof Moon }>;

export default function SettingsScreen() {
  const persona = useYumeStore((state) => state.persona);
  const setPersona = useYumeStore((state) => state.setPersona);

  return (
    <StackPage title="Settings">
      <View style={styles.layout}>
        <Surface><VoiceControls /></Surface>
        <Surface style={styles.panel}>
          <View style={styles.heading}><AudioLines size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} /><Text maxFontSizeMultiplier={compactFontScale} style={pageText.section}>Call persona</Text></View>
          <View style={styles.choices}>
            {personas.map(({ id, name, description, Icon }) => {
              const checked = persona === id;
              return (
                <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked }} onPress={() => setPersona(id)}
                  style={[styles.choice, checked && styles.selected]}>
                  <View pointerEvents="none" style={styles.icon}><Icon color={checked ? colors.washi : colors.stone} size={sizes.navIcon} strokeWidth={1.5} /></View>
                  <View style={styles.choiceCopy}><Text maxFontSizeMultiplier={compactFontScale} style={pageText.label}>{name}</Text><Text style={pageText.body}>{description}</Text></View>
                  <View pointerEvents="none" style={[styles.radio, checked && styles.checked]}>{checked && <Check size={spacing.cardGap} color={colors.sumi} strokeWidth={1.8} />}</View>
                </Pressable>
              );
            })}
          </View>
        </Surface>
        <Surface style={styles.panel}>
          <View style={styles.heading}><Cloud size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} /><Text maxFontSizeMultiplier={compactFontScale} style={pageText.section}>Dream storage</Text></View>
          <Text style={pageText.body}>{isDreamCloudEnabled ? 'Yume saves dreams on this device first. The cloud service adds analysis and syncs entries when connected.' : 'Your journal and dream readings stay on this device.'}</Text>
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.value}>{isDreamCloudEnabled ? 'Cloud configured' : 'On-device journal'}</Text>
        </Surface>
        <ExportControls />
      </View>
    </StackPage>
  );
}

const styles = StyleSheet.create({
  layout: { gap: spacing.cardGap },
  panel: { gap: spacing.md },
  heading: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  choices: { gap: spacing.cardGap },
  choice: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.cardGap, minHeight: sizes.action, backgroundColor: colors.sumi, borderRadius: radii.panel, borderWidth: stroke.hairline, borderColor: colors.hairline },
  selected: { backgroundColor: colors.ink },
  choiceCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
  icon: { width: sizes.navIcon, alignItems: 'center', justifyContent: 'center' },
  radio: { width: sizes.navIcon, height: sizes.navIcon, borderRadius: radii.pill, borderWidth: stroke.hairline, borderColor: colors.stone, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.washi, borderColor: colors.washi },
  value: typography.meta,
});
