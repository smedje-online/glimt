import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        // Default environment is node; tests that need DOM use jsdom via
        // the // vitest-environment: jsdom comment at the top of the file.
        // Exclude Playwright e2e tests from Vitest.
        exclude: ['e2e/**'],
    }
})
