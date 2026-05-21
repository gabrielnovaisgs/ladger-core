import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects:[
      {
        resolve: {
          tsconfigPaths: true
        },
        test: {
          name: {label:"domain", color:"green"},
          include: ['src/domain/**/*.{test,spec}.{ts,tsx}'],
          
        }
      },
      {
        resolve: {
          tsconfigPaths: true
        },
        test: {
          name: {label:"infra", color:"blue"},
          fileParallelism: false,
          include: ['src/infra/**/*.{test,spec}.{ts,tsx}'],
          globalSetup: ['./src/infra/infra-setup-test.ts'],

        }
      }
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*'],
      exclude: ['node_modules', 'dist', '**.d.ts',
        "src/infra/persistence/__tests__/**/**",
        "src/domain/__tests__/**/**",
        "src/infra/infra-setup-test.ts",
        "src/infra/env.ts"
      ],
      thresholds:{
        lines: 90,
        statements: 90,
        functions: 90,
        branches: 90
      }
    },
    environment: 'node',
    globals: true,
  },

})
