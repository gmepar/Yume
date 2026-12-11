import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, clamp, useAnimatedStyle, useReducedMotion, useSharedValue, withDecay, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import type { DreamBiome } from '../analysis';
import { formatEntryDate, getDreamTitle } from '../journal/presentation';
import { colors, compactFontScale, fonts, radii, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { findRealmPin, realmHeight, realmWidth, type arrangeRealm, type RealmPin } from './layout';
import { RealmTopography } from './RealmTopography';

type RealmGroups = ReturnType<typeof arrangeRealm>;

const minZoom = 1;
const maxZoom = 6;
const tapSlop = 12;

function travel(base: number, container: number, zoom: number) {
  'worklet';
  return Math.max(0, (base * zoom - container) / 2);
}

function sealDiameter(spacing: number, unit: number) {
  return Math.min(spacing * unit * 0.76, 26);
}

const SealPin = memo(function SealPin({ pin, unit, zoom, onSelect }: {
  pin: RealmPin;
  unit: number;
  zoom: SharedValue<number>;
  onSelect: (id: string) => void;
}) {
  const diameter = sealDiameter(pin.spacing, unit);
  // Pins grow more slowly than their separation, so zooming exposes crowded seals.
  const magnification = useAnimatedStyle(() => ({ transform: [{ scale: 1 / Math.sqrt(zoom.value) }] }));
  const top = pin.y * unit - diameter / 2;
  const left = pin.x * unit - diameter / 2;
  return (
    <Animated.View
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${getDreamTitle(pin.entry)}, ${formatEntryDate(pin.entry)}`}
      accessibilityHint="Opens a preview of this dream."
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={({ nativeEvent }) => { if (nativeEvent.actionName === 'activate') onSelect(pin.entry.id); }}
      pointerEvents="none"
      style={[styles.pin, { top, left, width: diameter, height: diameter }, magnification]}
    >
      <View style={[styles.seal, !pin.entry.analysis && styles.pendingSeal]}>
        <Text allowFontScaling={false} style={[styles.glyph, { fontSize: diameter * 0.56, lineHeight: diameter * 0.79 }]}>夢</Text>
      </View>
    </Animated.View>
  );
});

export function RealmCanvas({ groups, filter, resetSignal, caption, filterBar, onSelect }: {
  groups: RealmGroups;
  filter: DreamBiome | 'All';
  resetSignal: number;
  caption: string;
  filterBar: ReactNode;
  onSelect: (id: string) => void;
}) {
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const { width: frameWidth, height: frameHeight } = viewport;
  const centerY = frameHeight / 2;
  const unit = Math.min(frameWidth / realmWidth, frameHeight / realmHeight);
  const mapWidth = realmWidth * unit;
  const mapHeight = realmHeight * unit;
  const reducedMotion = useReducedMotion();

  const zoom = useSharedValue(minZoom);
  const mapX = useSharedValue(0);
  const mapY = useSharedValue(0);
  const pinchActive = useSharedValue(false);
  const pinchZoom = useSharedValue(minZoom);
  const anchorX = useSharedValue(0);
  const anchorY = useSharedValue(0);

  const counts = useMemo(() => new Map(groups.map(({ region, pins }) => [region.biome, pins.length])), [groups]);
  const pins = useMemo(() => groups.flatMap(({ region, pins: regionPins }) => filter === 'All' || filter === region.biome ? regionPins : []), [filter, groups]);
  const targets = useMemo(() => pins.map(({ entry, x, y, spacing }) => ({ id: entry.id, x, y, diameter: sealDiameter(spacing, unit) })), [pins, unit]);
  const focusedRegion = groups.find(({ region }) => region.biome === filter)?.region;

  useEffect(() => {
    if (!unit) return;
    const next = focusedRegion ? 1.85 : minZoom;
    const boundX = travel(mapWidth, frameWidth, next);
    const boundY = travel(mapHeight, frameHeight, next);
    const targetX = focusedRegion ? clamp((realmWidth / 2 - focusedRegion.x) * unit * next, -boundX, boundX) : 0;
    const targetY = focusedRegion ? clamp((realmHeight / 2 - focusedRegion.y) * unit * next, -boundY, boundY) : 0;
    const timing = { duration: 330 };
    zoom.value = withTiming(next, timing);
    mapX.value = withTiming(targetX, timing);
    mapY.value = withTiming(targetY, timing);
  }, [focusedRegion, frameHeight, frameWidth, mapHeight, mapWidth, mapX, mapY, resetSignal, unit, zoom]);

  const pan = usePanGesture({
    minDistance: tapSlop,
    averageTouches: true,
    onActivate: () => {
      'worklet';
      if (pinchActive.value) return;
      cancelAnimation(zoom);
      cancelAnimation(mapX);
      cancelAnimation(mapY);
    },
    onUpdate: ({ numberOfPointers, changeX, changeY }) => {
      'worklet';
      if (numberOfPointers > 1 || pinchActive.value) return;
      const boundX = travel(mapWidth, frameWidth, zoom.value);
      const boundY = travel(mapHeight, frameHeight, zoom.value);
      mapX.value = clamp(mapX.value + changeX, -boundX, boundX);
      mapY.value = clamp(mapY.value + changeY, -boundY, boundY);
    },
    onDeactivate: ({ canceled, velocityX, velocityY }) => {
      'worklet';
      if (canceled || pinchActive.value || reducedMotion) return;
      const boundX = travel(mapWidth, frameWidth, zoom.value);
      const boundY = travel(mapHeight, frameHeight, zoom.value);
      if (boundX > 0) mapX.value = withDecay({ velocity: velocityX, clamp: [-boundX, boundX], deceleration: 0.991 });
      if (boundY > 0) mapY.value = withDecay({ velocity: velocityY, clamp: [-boundY, boundY], deceleration: 0.991 });
    },
  });

  const pinch = usePinchGesture({
    onActivate: ({ focalX, focalY }) => {
      'worklet';
      cancelAnimation(zoom);
      cancelAnimation(mapX);
      cancelAnimation(mapY);
      pinchActive.value = true;
      pinchZoom.value = zoom.value;
      // Store the map point under the fingertips before the canvas changes scale.
      anchorX.value = (focalX - frameWidth / 2 - mapX.value) / zoom.value;
      anchorY.value = (focalY - centerY - mapY.value) / zoom.value;
    },
    onUpdate: ({ scale, focalX, focalY }) => {
      'worklet';
      if (!pinchActive.value) return;
      const next = clamp(pinchZoom.value * scale, minZoom, maxZoom);
      const boundX = travel(mapWidth, frameWidth, next);
      const boundY = travel(mapHeight, frameHeight, next);
      zoom.value = next;
      mapX.value = clamp(focalX - frameWidth / 2 - anchorX.value * next, -boundX, boundX);
      mapY.value = clamp(focalY - centerY - anchorY.value * next, -boundY, boundY);
    },
    onFinalize: () => { 'worklet'; pinchActive.value = false; },
  });
  // Resolve taps on the stationary viewport so transformed native children never compete with the pan.
  const tap = useTapGesture({
    maxDistance: tapSlop - 1,
    enabled: unit > 0 && targets.length > 0,
    onDeactivate: ({ x, y, canceled }) => {
      'worklet';
      if (canceled || pinchActive.value) return;
      const scale = unit * zoom.value;
      const mapPointX = realmWidth / 2 + (x - frameWidth / 2 - mapX.value) / scale;
      const mapPointY = realmHeight / 2 + (y - centerY - mapY.value) / scale;
      const id = findRealmPin(targets, mapPointX, mapPointY, sizes.iconButton / (2 * scale), Math.sqrt(zoom.value) / scale);
      if (id) scheduleOnRN(onSelect, id);
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, tap);

  const camera = useAnimatedStyle(() => ({
    transform: [{ translateX: mapX.value }, { translateY: mapY.value }, { scale: zoom.value }],
  }));

  function changeZoom(factor: number) {
    scheduleOnUI(() => {
      'worklet';
      const current = zoom.value;
      const next = clamp(current * factor, minZoom, maxZoom);
      const boundX = travel(mapWidth, frameWidth, next);
      const boundY = travel(mapHeight, frameHeight, next);
      const timing = { duration: 280 };
      zoom.value = withTiming(next, timing);
      mapX.value = withTiming(clamp(mapX.value * next / current, -boundX, boundX), timing);
      mapY.value = withTiming(clamp(mapY.value * next / current, -boundY, boundY), timing);
    });
  }

  return (
    <View style={styles.container}>
      <View style={styles.filters}>{filterBar}</View>
      <View
        style={styles.viewport}
        onLayout={({ nativeEvent: { layout } }) => setViewport((current) => current.width === layout.width && current.height === layout.height ? current : layout)}
      >
        <GestureDetector gesture={gesture}>
          <View style={StyleSheet.absoluteFill} collapsable={false}>
            {unit > 0 && (
              <Animated.View style={[styles.scroll, {
                width: mapWidth,
                height: mapHeight,
                left: (frameWidth - mapWidth) / 2,
                top: centerY - mapHeight / 2,
              }, camera]}>
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <RealmTopography width={mapWidth} height={mapHeight} counts={counts} filter={filter} />
                </View>
                {pins.map((pin) => <SealPin key={pin.entry.id} pin={pin} unit={unit} zoom={zoom} onSelect={onSelect} />)}
              </Animated.View>
            )}
          </View>
        </GestureDetector>
      </View>
      <View style={styles.console}>
        <Text maxFontSizeMultiplier={compactFontScale} style={styles.caption}>{caption}</Text>
        <View style={styles.zoomControls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Zoom out on Realm" onPress={() => changeZoom(1 / 1.4)}
            style={({ pressed }) => [styles.zoomButton, styles.zoomMinus, pressed && styles.zoomPressed]}>
            <Minus size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Zoom in on Realm" onPress={() => changeZoom(1.4)}
            style={({ pressed }) => [styles.zoomButton, pressed && styles.zoomPressed]}>
            <Plus size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, borderRadius: radii.card, overflow: 'hidden', borderWidth: stroke.hairline, borderColor: colors.hairline, backgroundColor: colors.charcoal },
  viewport: { flex: 1, overflow: 'hidden', backgroundColor: colors.charcoal },
  filters: { paddingVertical: spacing.sm },
  scroll: { position: 'absolute' },
  pin: { position: 'absolute', zIndex: 1 },
  seal: {
    flex: 1,
    borderWidth: stroke.hairline,
    borderColor: colors.hairline,
    borderRadius: spacing.xs,
    backgroundColor: colors.shu,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  pendingSeal: { backgroundColor: colors.ink, borderColor: colors.shuSoft },
  glyph: { color: colors.washi, fontFamily: fonts.serifBold },
  console: { borderTopWidth: stroke.hairline, borderTopColor: colors.hairline, backgroundColor: colors.charcoal, flexDirection: 'row', alignItems: 'center', minHeight: sizes.iconButton },
  caption: { ...typography.meta, flex: 1, paddingHorizontal: spacing.cardGap, paddingVertical: spacing.sm },
  zoomControls: { flexDirection: 'row', borderLeftWidth: stroke.hairline, borderLeftColor: colors.hairline },
  zoomButton: { width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center' },
  zoomMinus: { borderRightWidth: stroke.hairline, borderRightColor: colors.hairline },
  zoomPressed: { backgroundColor: colors.ink },
});
