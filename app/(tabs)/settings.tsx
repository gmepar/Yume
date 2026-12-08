import { AudioLines, Check, Cloud, Languages, Moon, Sparkles } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { isDreamCloudEnabled, type DreamPersona } from '../../src/features/analysis';
import { useYumeStore } from '../../src/store/useYumeStore';
import { colors, fonts } from '../../src/theme/tokens';
import { Page, PageTitle, pageText, Surface } from '../../src/ui/primitives';

const personas = [
  { id: 'zen', name: 'Zen Listener', description: 'A calm presence with simple questions and room to pause.', Icon: Moon },
  { id: 'baku', name: 'Baku Spirit', description: 'A curious companion who listens for the unusual details.', Icon: Sparkles },
] satisfies Array<{ id: DreamPersona; name: string; description: string; Icon: typeof Moon }>;

function displayLanguage(locale: string) {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(locale) || locale;
  } catch {
    return locale;
  }
}

export default function SettingsScreen() {
  const { width } = useWindowDimensions();
  const persona = useYumeStore((state) => state.persona);
  const setPersona = useYumeStore((state) => state.setPersona);
  const voiceLocale = useYumeStore((state) => state.voiceLocale);

  return (
    <Page>
      <PageTitle title="Settings" description="Make the wake-up call feel right for you." />
      <View style={[styles.layout, width >= 870 && styles.layoutWide]}>
        <Surface style={styles.panel}>
          <View style={styles.heading}><AudioLines size={22} color={colors.kintsugi} strokeWidth={1.5} /><Text style={pageText.section}>Call persona</Text></View>
          <View style={styles.choices}>
            {personas.map(({ id, name, description, Icon }) => {
              const checked = persona === id;
              return (
                <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked }} onPress={() => setPersona(id)}
                  style={({ pressed }) => [styles.choice, checked && styles.selected, pressed && styles.pressed]}>
                  <View style={styles.icon}><Icon color={checked ? '#E6AC98' : colors.stone} size={21} strokeWidth={1.5} /></View>
                  <View style={styles.choiceCopy}><Text style={pageText.label}>{name}</Text><Text style={pageText.body}>{description}</Text></View>
                  <View style={[styles.radio, checked && styles.checked]}>{checked && <Check size={13} color="#F7D0BC" strokeWidth={1.8} />}</View>
                </Pressable>
              );
            })}
          </View>
        </Surface>
        <View style={styles.details}>
          <Surface style={styles.panel}>
            <View style={styles.heading}><Languages size={22} color={colors.kintsugi} strokeWidth={1.5} /><Text style={pageText.section}>Voice language</Text></View>
            <Text style={pageText.body}>Yume follows the language you speak and writes your analysis in the same language.</Text>
            <View style={styles.row}><Text style={pageText.label}>First greeting</Text><Text style={styles.value}>{displayLanguage(voiceLocale)}</Text></View>
            <View style={styles.row}><Text style={pageText.label}>App interface</Text><Text style={styles.value}>English</Text></View>
          </Surface>
          <Surface style={styles.panel}>
            <View style={styles.heading}><Cloud size={22} color={colors.kintsugi} strokeWidth={1.5} /><Text style={pageText.section}>Dream storage</Text></View>
            <Text style={pageText.body}>{isDreamCloudEnabled ? 'Your recordings are saved here first. Yume uses your private cloud journal to process and sync them when connected.' : 'Your journal stays on this device. Try a sample call to preview the analysis.'}</Text>
            <Text style={styles.value}>{isDreamCloudEnabled ? 'Cloud configured' : 'Local journal · Demo analysis'}</Text>
          </Surface>
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  layout: { gap: 15 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  panel: { flex: 1, gap: 14 },
  details: { flex: 1, gap: 15 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  choices: { gap: 9 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: colors.sumi, borderRadius: 9, borderWidth: 1, borderColor: colors.hairline },
  selected: { borderColor: '#704638', backgroundColor: '#31241F' },
  choiceCopy: { flex: 1, gap: 2 },
  icon: { width: 37, height: 37, borderRadius: 8, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 19, height: 19, borderRadius: 10, borderWidth: 1, borderColor: '#685E52', alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: '#783B31', borderColor: '#A65543' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 9 },
  value: { fontFamily: fonts.sansMedium, fontSize: 12, color: '#D4B480' },
  pressed: { opacity: 0.7 },
});
