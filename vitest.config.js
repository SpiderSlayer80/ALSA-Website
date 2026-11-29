// Tests run in plain Node and import only code with no images or React, so this config is separate from
// vite.config.js (which loads the image plugins). Run with `npm test`.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
