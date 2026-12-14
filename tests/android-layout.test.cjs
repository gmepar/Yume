const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { Children, cloneElement } = require('react');
const { PNG } = require('pngjs');
const ts = require('typescript');
const { load } = require('./load.cjs');

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const text = path => readFileSync(path, 'utf8');

test('Tracked source and documentation contain no Georgian characters', () => {
  for (const path of tracked) {
    const bytes = readFileSync(path);
    if (!bytes.includes(0)) assert.doesNotMatch(bytes.toString(), /[\u10A0-\u10FF]/u, path);
  }
});

test('README opens with the direct APK link and omits development tooling', () => {
  const readme = text('README.md');
  assert.doesNotMatch(readme, /\b(?:expo|eas|metro)\b/i);
  assert.ok(readme.split(/^##\s/m)[0].includes('https://github.com/gmepar/Yume/releases/download/latest-apk/Yume.apk'));
});

test('Native screens bypass CSS interop and supply direct styles to touch targets', () => {
  for (const path of ['babel.config.js', 'metro.config.js', 'package.json', 'tsconfig.json']) {
    assert.doesNotMatch(text(path), /nativewind|react-native-css-interop|tailwindcss/i, path);
  }
  for (const path of tracked.filter(path => /^(app|src)\/.*\.tsx?$/.test(path))) {
    const source = text(path);
    assert.doesNotMatch(source, /from\s+['"]nativewind|import\s+['"].*\.css['"]/, path);
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    function inspect(node) {
      if (ts.isJsxAttribute(node)) {
        const key = node.name.getText(file);
        assert.notEqual(key, 'className', path);
        if (key === 'style' && node.initializer && ts.isJsxExpression(node.initializer)) {
          const value = node.initializer.expression;
          if (value) assert.ok(!ts.isArrowFunction(value) && !ts.isFunctionExpression(value), path + ' contains a style callback');
        }
      }
      ts.forEachChild(node, inspect);
    }
    inspect(file);
  }
});

// Render the real components' JSX with only the native hosts, router, and live state stubbed.
const device = { width: 360, bottom: 0 };
const state = { hydrated: true, entries: [], alarm: { hour: 7, minute: 0, enabled: false, weekdays: [1, 3] } };
const mocks = {
  react: { useEffect() {}, useMemo: run => run(), useRef: current => ({ current }), useState: init => [typeof init === 'function' ? init() : init] },
  'expo-router': { DarkTheme: { colors: {} }, Link: 'Link', ThemeProvider: 'ThemeProvider', useRouter: () => ({}) },
  'expo-router/js-tabs': { Tabs: Object.assign(function Tabs() {}, { Screen: 'Screen' }) },
  'react-native': {
    StyleSheet: { create: value => value }, useWindowDimensions: () => device,
    Pressable: 'Pressable', ScrollView: 'ScrollView', Switch: 'Switch', Text: 'Text', View: 'View',
  },
  'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView', useSafeAreaInsets: () => device },
  'react-native-svg': {},
  '../../src/components/FirstLaunch': { FirstLaunch: 'FirstLaunch' },
  '../../src/ui/Brand': { Brand: 'Brand' },
  '../../src/ui/icons': new Proxy({}, { get: (_, key) => key }),
  '../../src/store/useYumeStore': { useYumeStore: select => select(state), trackedDates: () => new Set(), currentStreak: () => 0 },
  '../../src/features/alarm/AlarmAccessBanner': { AlarmAccessBanner: 'AlarmAccessBanner' },
  '../../src/features/alarm/saveWakeAlarm': {},
};
const TabLayout = load(resolve('app/(tabs)/_layout.tsx'), {
  ...mocks,
  // Expo Router calls tabBar(props) inside a context consumer, outside a component render.
  'react-native-safe-area-context': {
    SafeAreaView: 'SafeAreaView',
    useSafeAreaInsets() { assert.fail('Tab bar must use the router insets prop. Hooks are invalid in its callback.'); },
  },
}).default;
const Rest = load(resolve('app/(tabs)/index.tsx'), mocks).default;
const children = element => Children.toArray(element.props.children);
const render = element => element.type(element.props);
const flatten = styles => Object.assign({}, ...[styles].flat(Infinity).filter(Boolean));
const styleOf = element => flatten(element.props.style);

function tabControls(bottom) {
  const [header, tabs] = children(TabLayout().props.children);
  const routes = children(tabs).map(({ props }) => ({ name: props.name, key: props.name }));
  const nav = tabs.props.tabBar({ state: { routes, index: 0 }, insets: { top: 0, right: 0, bottom, left: 0 } });
  return { header, nav };
}

test('Cold-start tab bar renders with router insets without calling hooks in the render callback', () => {
  assert.equal(styleOf(tabControls(34).nav).paddingBottom, 34);
  assert.equal(styleOf(tabControls(0).nav).paddingBottom, 12);
});

function controls() {
  const { header, nav } = tabControls(device.bottom);
  const scroll = render(Rest());
  const page = scroll.props.children;
  const schedule = children(page).find(item => children(item).some(child => child.type?.name === 'WeekdayPills'));
  const preview = children(page).find(item => item.props.label === 'Preview Morning Call');
  const week = render(children(schedule).find(child => child.type?.name === 'WeekdayPills'));
  return { header, nav, scroll, page, card: render(schedule), week, preview: render(preview) };
}

test('Exactly four equal tabs, header settings, seven spaced weekdays and one full-width preview pill', () => {
  const { header, nav, week, preview } = controls();
  const settings = children(header.props.children).find(child => child.props.href === '/settings').props.children;
  assert.equal(styleOf(settings).width, 44);
  assert.equal(styleOf(settings).height, 44);
  assert.deepEqual(children(nav).map(tab => tab.props.accessibilityLabel), ['Rest', 'Journal', 'Realm', 'Archive']);
  assert.equal(styleOf(nav).backgroundColor, '#121318');
  assert.equal(styleOf(nav).paddingTop, 10);
  assert.equal(styleOf(nav).borderTopWidth, 1);
  for (const item of [nav, week, preview]) {
    assert.equal(styleOf(item).width, '100%');
    assert.equal(styleOf(item).flexDirection, 'row');
    assert.equal(styleOf(item).alignItems, 'center');
  }
  for (const tab of children(nav)) {
    assert.equal(tab.type, 'Pressable');
    assert.equal(styleOf(tab).flex, 1);
    assert.ok(styleOf(tab).minHeight >= 50);
    assert.equal(styleOf(tab).alignItems, 'center');
    assert.equal(styleOf(tab).justifyContent, 'center');
  }
  assert.equal(styleOf(week).justifyContent, 'space-between');
  assert.equal(children(week).length, 7);
  assert.equal(preview.type, 'Pressable');
  assert.equal(styleOf(preview).justifyContent, 'center');
  assert.equal(styleOf(preview).borderRadius, 27);
  assert.equal(styleOf(preview).backgroundColor, '#1C1F26');
  assert.equal(styleOf(children(preview)[0]).marginRight, 10);
});

// Feed the actual RN dimensions to Yoga. Text uses a conservative width estimate at
// the app's maximum compact scale. This catches box collapse independently of fonts.
function yogaNode(Yoga, element) {
  const node = Yoga.Node.create();
  const style = styleOf(element);
  if (element.props.size) style.width = style.height = element.props.size;
  if (element.type === 'Text') {
    assert.equal(element.props.maxFontSizeMultiplier, 1.2);
    style.width = Math.ceil(element.props.children.length * style.fontSize * 1.2 * 0.6);
    style.height = Math.ceil(style.lineHeight * 1.2);
  }
  for (const [key, value] of Object.entries(style)) {
    const setter = 'set' + key[0].toUpperCase() + key.slice(1);
    if (/^(flex|flexShrink|width|height|minWidth|minHeight|maxWidth|maxHeight)$/.test(key)) node[setter](value);
    const edge = /^(padding|margin|border)(Top|Bottom|Left|Right|Horizontal|Vertical)?(?:Width)?$/.exec(key);
    if (edge) {
      const method = { padding: 'setPadding', margin: 'setMargin', border: 'setBorder' }[edge[1]];
      node[method](Yoga['EDGE_' + (edge[2] || 'all').toUpperCase()], value);
    }
    const prefix = { flexDirection: 'FLEX_DIRECTION', alignItems: 'ALIGN', alignSelf: 'ALIGN', justifyContent: 'JUSTIFY' }[key];
    if (prefix) node[setter](Yoga[prefix + '_' + value.toUpperCase().replaceAll('-', '_')]);
  }
  for (const child of children(element)) {
    if (child.props) node.insertChild(yogaNode(Yoga, child), node.getChildCount());
  }
  return node;
}

for (const width of [360, 390, 430]) for (const bottom of [0, 48]) {
  test('Yoga at ' + width + ' dp with ' + bottom + ' dp bottom inset', async t => {
    const { default: Yoga } = await import('yoga-layout');
    Object.assign(device, { width, bottom });
    const { nav, scroll, page, card, week, preview } = controls();
    assert.equal(flatten(scroll.props.contentContainerStyle).paddingBottom, bottom + 96);
    const bar = yogaNode(Yoga, nav);
    const body = yogaNode(Yoga, cloneElement(page, {}, cloneElement(card, {}, week), preview));
    const days = body.getChild(0).getChild(0);
    t.after(() => { bar.freeRecursive(); body.freeRecursive(); });
    for (const root of [bar, body]) root.calculateLayout(width, undefined, Yoga.DIRECTION_LTR);
    assert.equal(bar.getComputedPadding(Yoga.EDGE_BOTTOM), Math.max(bottom, 12));
    for (let index = 0; index < 4; index++) {
      const tab = bar.getChild(index);
      assert.ok(Math.abs(tab.getComputedWidth() - width / 4) <= 1);
      assert.ok(Math.abs(tab.getComputedLeft() - width * index / 4) <= 1);
      assert.ok(tab.getComputedHeight() >= 50);
      assert.ok(tab.getChild(1).getComputedWidth() <= tab.getComputedWidth());
    }
    assert.equal(days.getComputedWidth(), width - 2 * (20 + 18 + 1));
    assert.equal(days.getChild(0).getComputedLeft(), 0);
    assert.equal(days.getChild(6).getComputedLeft() + 38, days.getComputedWidth());
    for (let index = 0; index < 7; index++) {
      const day = days.getChild(index);
      assert.equal(day.getComputedWidth(), 38);
      assert.equal(day.getComputedHeight(), 38);
      if (index > 0) assert.ok(day.getComputedLeft() > days.getChild(index - 1).getComputedLeft() + 38);
    }
    const button = body.getChild(1);
    assert.equal(button.getComputedWidth(), width - 40);
    assert.equal(button.getComputedHeight(), 54);
    const [icon, label] = [button.getChild(0), button.getChild(1)];
    assert.equal(icon.getComputedWidth(), 20);
    assert.ok(label.getComputedWidth() > 0);
    assert.equal(icon.getComputedLeft() + icon.getComputedWidth() + 10, label.getComputedLeft());
    const rightSpace = button.getComputedWidth() - label.getComputedLeft() - label.getComputedWidth();
    assert.ok(Math.abs(icon.getComputedLeft() - rightSpace) <= 1);
    for (const item of [icon, label]) assert.ok(Math.abs(item.getComputedTop() + item.getComputedHeight() / 2 - 27) <= 1);
  });
}

test('Launcher has opaque full-bleed edges and visible adaptive and monochrome marks inside the circular safe zone', () => {
  const { icon, android: { adaptiveIcon } } = JSON.parse(text('app.json')).expo;
  const edgeColor = parseInt(adaptiveIcon.backgroundColor.slice(1), 16);
  assert.notEqual(edgeColor, 0);
  for (const path of [icon, adaptiveIcon.foregroundImage, adaptiveIcon.monochromeImage]) {
    const { width, height, data } = PNG.sync.read(readFileSync(path));
    assert.equal(width, height);
    let radiusSquared = 0;
    const monoColors = new Set();
    for (let index = 0; index < width * height; index++) {
      const x = index % width, y = Math.floor(index / width);
      const alpha = data[index * 4 + 3];
      if (path === icon) {
        if (alpha !== 255) assert.fail('Launcher background has transparency');
        if (!x || !y || x === width - 1 || y === height - 1) assert.equal(data.readUIntBE(index * 4, 3), edgeColor);
      } else if (alpha) {
        radiusSquared = Math.max(radiusSquared, (x + 0.5 - width / 2) ** 2 + (y + 0.5 - height / 2) ** 2);
        if (path === adaptiveIcon.monochromeImage) monoColors.add(data.readUIntBE(index * 4, 3));
      }
    }
    if (path !== icon) assert.ok(radiusSquared > 0 && Math.sqrt(radiusSquared) <= width * 33 / 108, path);
    if (path === adaptiveIcon.monochromeImage) assert.equal(monoColors.size, 1);
  }
});
