import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { colors } from '../../theme/tokens';
import type { SymbolId } from './symbolDeck';

const ink = {
  sky: colors.ink, wash: '#252932', deep: colors.charcoal, leaf: '#353A43', paper: colors.muted, crest: '#3B383E',
};

type Palette = Record<keyof typeof ink, string>;

const palettes: Record<SymbolId, Palette> = {
  water: { sky: '#223239', wash: '#40535A', deep: '#263C47', leaf: '#526A72', paper: '#C2C4B0', crest: '#A85446' },
  flight: { sky: '#3E3432', wash: '#69554B', deep: '#2A2928', leaf: '#9C7965', paper: '#E0D0B5', crest: '#A45644' },
  chased: { sky: '#372E2A', wash: '#56433C', deep: '#24211F', leaf: '#6D5044', paper: '#C4A483', crest: '#9A4A3B' },
  falling: { sky: '#41332B', wash: '#684A3B', deep: '#2D2422', leaf: '#97604A', paper: '#D3AF83', crest: '#A64835' },
  teeth: { sky: '#3D3434', wash: '#645055', deep: '#2C262B', leaf: '#8F746E', paper: '#DED1B9', crest: '#A25749' },
  'lost-keys': { sky: '#373427', wash: '#59513A', deep: '#2B2A22', leaf: '#7D7050', paper: '#DDC695', crest: '#9F573F' },
  stranger: { sky: '#292D36', wash: '#444E57', deep: '#212329', leaf: '#647078', paper: '#C7C0AF', crest: '#9B5148' },
  mirror: { sky: '#302B38', wash: '#4E4354', deep: '#28242D', leaf: '#786575', paper: '#CAC0BB', crest: '#9D514A' },
  forest: { sky: '#333B32', wash: '#4E5E49', deep: '#252F28', leaf: '#68775D', paper: '#CBD0AE', crest: '#A05241' },
  fire: { sky: '#3E2B25', wash: '#654035', deep: '#2F2421', leaf: '#955741', paper: '#E0B982', crest: '#B2533C' },
};

function Woodblock({ id, palette: p }: { id: SymbolId; palette: Palette }) {
  switch (id) {
    case 'water':
      return (
        <G>
          <Path d="M0 120Q27 74 62 84T132 48V151H0Z" fill={p.wash} />
          <Path d="M0 119Q23 86 38 86Q58 83 61 67Q81 76 73 90Q62 104 51 100Q70 121 91 108Q113 94 128 86V151H0Z" fill={p.leaf} />
          <Path d="M0 128Q25 95 44 95Q60 95 60 79Q73 89 55 103Q45 110 31 108Q54 121 74 123T128 101V150H0Z" fill={p.deep} />
          <Path d="M7 124Q28 101 44 100Q61 99 64 86M10 135Q36 114 56 123T98 125Q114 121 122 111M22 140Q48 129 66 134T103 134" fill="none" stroke={p.paper} strokeWidth={1.2} strokeLinecap="round" opacity={0.72} />
          <Circle cx="79" cy="81" r="1.45" fill={p.paper} opacity={0.7} /><Circle cx="85" cy="86" r="1" fill={p.paper} opacity={0.42} />
        </G>
      );
    case 'flight':
      return (
        <G>
          <Path d="M0 119Q38 104 66 116T128 105V150H0Z" fill={p.deep} opacity={0.78} />
          <Path d="M13 84Q38 56 61 81Q80 57 113 51Q100 68 83 77L94 75Q86 86 69 91L64 100L54 103L57 91Q40 77 13 84Z" fill={p.paper} />
          <Path d="M65 90Q69 77 77 77Q83 76 86 80L80 82Q76 82 72 90Z" fill={p.paper} />
          <Circle cx="80" cy="79.5" r="1.6" fill={p.crest} />
          <Path d="M19 54Q31 45 43 52Q50 41 64 38M31 66Q39 60 46 65Q49 60 57 57M17 126Q48 120 73 127T117 125" fill="none" stroke={p.paper} strokeWidth={1.15} strokeLinecap="round" opacity={0.56} />
        </G>
      );
    case 'chased':
      return (
        <G>
          <Path d="M0 150V116Q28 103 58 109Q89 114 128 98V150Z" fill={p.deep} />
          <Path d="M13 111Q34 99 43 81Q49 68 62 72L82 79Q96 69 101 65L101 76L112 80L104 88L85 87L74 99L55 98Q41 112 34 112L40 103L26 113Z" fill={p.paper} />
          <Path d="M45 87Q35 93 29 82M22 124L37 117M7 132L22 126M49 123L64 113M72 121L91 112" stroke={p.leaf} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <Path d="M87 85L99 84" stroke={p.crest} strokeWidth={1.2} opacity={0.7} />
        </G>
      );
    case 'falling':
      return (
        <G>
          <Path d="M0 133Q44 112 73 129T128 117V150H0Z" fill={p.deep} />
          <Path d="M36 46Q80 52 82 78Q83 97 63 101Q49 105 44 93" fill="none" stroke={p.paper} strokeWidth={1} strokeLinecap="round" opacity={0.63} />
          <Path d="M28 74Q47 71 55 82Q61 73 69 67Q68 82 78 91L72 94Q73 103 77 111L66 107Q62 116 62 123Q56 113 52 107L44 110Q45 101 43 96Q35 91 28 74Z" fill={p.crest} stroke={p.leaf} strokeWidth={1} />
          <Path d="M50 88Q60 101 63 128M45 96L56 97L65 87M50 106L60 107L68 102" fill="none" stroke={p.paper} strokeWidth={0.85} strokeLinecap="round" opacity={0.63} />
          <Path d="M94 102Q106 98 107 104Q103 112 95 109Z" fill={p.paper} opacity={0.53} />
        </G>
      );
    case 'teeth':
      return (
        <G>
          <Ellipse cx="65" cy="106" rx="40" ry="17" fill={p.deep} opacity={0.82} />
          <Path d="M40 47Q52 42 63 51Q75 46 86 50Q99 62 88 85Q82 94 80 108Q77 119 71 116Q66 110 66 99Q64 91 60 96L56 109Q54 121 48 116Q39 109 39 96Q28 77 32 64Q33 54 40 47Z" fill={p.paper} />
          <Path d="M41 57Q53 47 64 55Q72 53 83 56M36 74Q41 86 51 90Q62 84 70 90Q78 94 86 81M40 96L48 105M74 100L78 92" fill="none" stroke={p.leaf} strokeWidth={1.25} strokeLinecap="round" opacity={0.72} />
          <Path d="M20 124Q39 122 54 127T103 124M37 132Q54 129 77 132" stroke={p.leaf} strokeWidth={1} fill="none" />
        </G>
      );
    case 'lost-keys':
      return (
        <G>
          <Path d="M31 12Q28 26 42 39Q65 53 53 68" fill="none" stroke={p.crest} strokeWidth={3.7} strokeLinecap="round" />
          <Path d="M28 21Q48 25 60 45Q65 56 51 67" fill="none" stroke={p.paper} strokeWidth={1.15} strokeLinecap="round" opacity={0.7} />
          <Path d="M48 61A17 17 0 0 1 69 78L95 108L91 114L85 113L81 108L76 111L72 106L76 102L57 86A17 17 0 1 1 48 61ZM50 69A8 8 0 1 0 54 84A8 8 0 0 0 50 69Z" fill={p.paper} fillRule="evenodd" />
          <Path d="M64 82L90 110M26 114Q38 107 53 113Q69 118 77 115M50 128Q74 133 103 125" fill="none" stroke={p.leaf} strokeWidth={1.2} opacity={0.9} strokeLinecap="round" />
        </G>
      );
    case 'stranger':
      return (
        <G>
          <Path d="M0 132Q39 122 61 132Q92 141 128 119V150H0Z" fill={p.deep} />
          <Path d="M53 64Q57 56 66 55Q77 55 83 65L88 80L111 88Q91 95 68 89Q44 88 30 79L49 76Z" fill={p.paper} />
          <Path d="M60 83Q55 97 40 102L34 126H97L89 103Q80 97 78 88L80 79Z" fill={p.deep} />
          <Path d="M51 104Q62 99 67 110Q76 106 87 104M7 117Q33 108 49 116M86 121Q101 116 127 119" fill="none" stroke={p.leaf} strokeWidth={1.4} strokeLinecap="round" />
          <Path d="M43 79Q64 83 86 81" fill="none" stroke={p.crest} strokeWidth={1.6} />
        </G>
      );
    case 'mirror':
      return (
        <G>
          <Path d="M0 134Q44 109 68 127T128 114V150H0Z" fill={p.deep} />
          <Path d="M60 94L58 125H71L69 94Z" fill={p.crest} stroke={p.paper} strokeWidth={1.25} />
          <Ellipse cx="65" cy="71" rx="31" ry="35" fill={p.leaf} stroke={p.paper} strokeWidth={1.6} />
          <Ellipse cx="65" cy="71" rx="26" ry="29" fill={p.deep} stroke={p.wash} strokeWidth={1.25} />
          <Path d="M48 58Q64 50 81 54Q76 60 70 66L84 61M46 77Q58 69 74 71L63 78L82 76M54 91L75 83" fill="none" stroke={p.paper} opacity={0.65} strokeWidth={1.05} strokeLinecap="round" />
          <Circle cx="91" cy="101" r="1.6" fill={p.paper} /><Circle cx="36" cy="99" r="1" fill={p.leaf} />
        </G>
      );
    case 'forest':
      return (
        <G>
          <Path d="M0 101L28 82L56 92L77 73L128 102V150H0Z" fill={p.wash} />
          <Path d="M0 123Q31 95 57 113T128 97V150H0Z" fill={p.deep} />
          <Path d="M29 48L17 72H22L11 87H19L7 104H26V118H31V105H49L39 91H43L32 73H36Z" fill={p.leaf} />
          <Path d="M80 36L69 65H76L61 85H70L56 107H77V122H82V108H107L91 90H98L83 67H90Z" fill={p.paper} />
          <Path d="M80 54L80 108M68 98L79 91L92 100M71 84L79 76L88 85M18 132L49 120L72 127L105 118" fill="none" stroke={p.deep} strokeWidth={1.25} strokeLinecap="round" opacity={0.68} />
        </G>
      );
    case 'fire':
      return (
        <G>
          <Path d="M0 129Q36 111 69 121T128 118V150H0Z" fill={p.deep} />
          <Path d="M65 47Q80 66 79 81Q85 77 88 71Q99 89 94 106Q88 125 64 126Q38 122 35 102Q33 87 45 74Q44 84 49 86Q49 68 65 47Z" fill={p.crest} />
          <Path d="M65 78Q77 91 75 101Q80 101 83 96Q86 110 76 116Q66 125 55 116Q47 108 53 98Q54 102 58 102Q57 92 65 78Z" fill={p.paper} opacity={0.96} />
          <Path d="M43 128L61 122L85 131M44 132L66 126L89 132M58 40L61 45M88 54L86 60" stroke={p.leaf} strokeWidth={2} fill="none" strokeLinecap="round" />
          <Circle cx="48" cy="58" r="1.5" fill={p.paper} opacity={0.58} /><Circle cx="91" cy="69" r="1.1" fill={p.paper} opacity={0.57} />
        </G>
      );
  }
}

const engraving = Array.from({ length: 18 }, (_, index) => {
  const x = 3 + (index * 37) % 120;
  const y = 5 + (index * 29) % 137;
  return { x, y, width: (index % 6) * 2 + 3 };
});

export function HanafudaMotif({ id, locked }: { id: SymbolId; locked: boolean }) {
  const p = locked ? ink : palettes[id];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 128 150" preserveAspectRatio="xMidYMid slice" accessible={false}>
      <Rect width="128" height="150" fill={p.sky} />
      <Path d="M0 62Q34 48 58 54T128 45V64Q93 73 65 65T0 75ZM0 92Q38 75 63 86T128 77V88Q93 96 63 93T0 103Z" fill={p.wash} opacity={0.46} />
      <Circle cx="90" cy="43" r="18" fill={p.crest} opacity={0.66} />
      <Woodblock id={id} palette={p} />
      {engraving.map(({ x, y, width }) => (
        <Path key={`${x},${y}`} d={`M${x} ${y}l${width} -0.45`} stroke={p.paper} opacity={0.13} strokeWidth={0.6} strokeLinecap="round" />
      ))}
      <Rect x="7" y="7" width="114" height="136" rx="1" fill="none" stroke={p.paper} strokeWidth={0.65} opacity={0.35} />
    </Svg>
  );
}

export function KintsugiCracks() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 160 300" preserveAspectRatio="none" accessible={false}>
      <Path d="M139 0L138 11L145 19L142 27L151 37L160 39M145 19L157 21L160 18M12 300L15 288L9 280L17 270L13 262L0 258M15 288L27 285L29 277" fill="none" stroke={colors.kintsugi} strokeWidth={1} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
