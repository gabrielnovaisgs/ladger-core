import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [],
  resolve: {
    tsconfigPaths: true
  },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*'],
      exclude: ['node_modules', 'dist', '**.d.ts'],
    },
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    environment: 'node',
    globals: true,
  },
})
