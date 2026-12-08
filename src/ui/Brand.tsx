import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts } from '../theme/tokens';

export function Brand() {
  return (
    <View style={styles.brand}>
      <View style={styles.seal}>
        <Svg width={26} height={26} viewBox="0 0 26 26" accessible={false}>
          <Path d="M15.5 4.4a8.6 8.6 0 1 0 6 12.8A8.2 8.2 0 0 1 15.5 4.4Z" fill="none" stroke={colors.washi} strokeWidth={1.25} strokeLinejoin="round" />
          <Circle cx="19.9" cy="7.4" r="1.1" fill={colors.washi} />
        </Svg>
      </View>
      <Text style={styles.wordmark}>Yume</Text>
      <Text style={styles.kanji}>夢</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  seal: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#923D30', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#AF5747' },
  wordmark: { fontFamily: fonts.serifBold, fontSize: 27, lineHeight: 36, color: colors.washi },
  kanji: { fontFamily: fonts.serif, color: '#A99C86', fontSize: 15, paddingTop: 4 },
});
