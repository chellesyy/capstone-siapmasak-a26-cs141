/** Design tokens: colour, type, radius, shadow, breakpoints. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px' },
    extend: {
      colors: {
        forest: '#174C3C', emerald: '#28745B', mint: '#E0F5E8', sage: '#EDF4EC', ivory: '#FAF9F5',
        peach: '#FFE6D8', butter: '#FFF1C9', sky: '#DFEDFF', lavender: '#F0E7FF', blush: '#FFE6EE',
        ink: '#202923', soft: '#5F6A63', muted: '#A0A8A2',
        coral: { DEFAULT: '#C94F3D', soft: '#FFE3DC' }, amber: { DEFAULT: '#8A5A00', soft: '#FFF1C9', line: '#E9B949' },
      },
      fontFamily: { sans: ['"Plus Jakarta Sans Variable"', 'system-ui', 'sans-serif'] },
      fontSize: {
        display: ['clamp(2.25rem, 9vw, 3.75rem)', { lineHeight: '1.05', letterSpacing: '-0.035em', fontWeight: '800' }],
        title: ['clamp(1.6rem, 5vw, 2.1rem)', { lineHeight: '1.15', letterSpacing: '-0.025em', fontWeight: '800' }],
        kpi: ['1.75rem', { lineHeight: '1.15', letterSpacing: '-0.025em', fontWeight: '800' }],
      },
      borderRadius: { field: '16px', card: '24px', hero: '28px' },
      boxShadow: {
        card: '0 1px 2px rgb(23 76 60 / .04), 0 10px 30px -12px rgb(23 76 60 / .14)',
        lift: '0 2px 4px rgb(23 76 60 / .05), 0 22px 40px -16px rgb(23 76 60 / .24)',
        float: '0 16px 40px -10px rgb(23 76 60 / .30)',
      },
    },
  },
}
