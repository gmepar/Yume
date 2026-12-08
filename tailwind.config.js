module.exports = {
  content: ['./app/**/*.{tsx,ts}', './src/**/*.{tsx,ts}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        sumi: '#141311', charcoal: '#1D1B18', ink: '#26231F', hairline: '#312D28',
        washi: '#EAE4D7', stone: '#9C9488', shu: '#C4513D', ai: '#5B7C91',
        koke: '#788F72', kintsugi: '#C69C4D',
      },
      fontFamily: {
        serif: ['ShipporiMincho_400Regular'], 'serif-bold': ['ShipporiMincho_600SemiBold'],
        sans: ['Inter_400Regular'], 'sans-medium': ['Inter_500Medium'], 'sans-semibold': ['Inter_600SemiBold'],
      },
    },
  },
};
