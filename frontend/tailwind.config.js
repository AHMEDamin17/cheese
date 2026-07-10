/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'sans-serif'],
        serif: ['"Fraunces Variable"', 'serif'],
      },
    },
  },
  corePlugins: {
    // Keep preflight true since we're stripping Chakra UI components anyway,
    // but if we keep some Chakra elements they might look different.
    // The prompt says "Rip out the old design completely". So preflight is good.
    preflight: true,
  },
  plugins: [],
}
