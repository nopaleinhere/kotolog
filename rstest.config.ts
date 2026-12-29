import fs from 'node:fs';
import { withLynxConfig } from '@lynx-js/react/testing-library/rstest-config';
import { defineConfig } from '@rstest/core';

const pkg = JSON.parse(
  fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

export default defineConfig({
  extends: withLynxConfig(),
  source: {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
  },
  include: ['src/**/*.{test,spec}.{ts,tsx,js,jsx}'],
});
