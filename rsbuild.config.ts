import { pluginQRCode } from '@lynx-js/qrcode-rsbuild-plugin';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';
import { defineConfig } from '@rsbuild/core';
import { pluginTypeCheck } from '@rsbuild/plugin-type-check';

const isProduction = process.env.NODE_ENV === 'production';

export default defineConfig({
  source: {
    entry: {
      main: './src/index.tsx',
    },
  },
  output: {
    legalComments: 'none',
    sourceMap: isProduction ? { js: false, css: false } : undefined,
    minify: isProduction
      ? {
          js: true,
          css: true,
          jsOptions: {
            minimizerOptions: {
              mangle: true,
              compress: {
                drop_debugger: true,
                passes: 2,
              },
            },
          },
        }
      : false,
    dataUriLimit: {
      image: 100000,
    },
  },
  performance: {
    removeConsole: isProduction ? ['log', 'info'] : false,
  },
  plugins: [
    pluginQRCode({
      schema(url) {
        return `${url}?fullscreen=true`;
      },
    }),
    pluginReactLynx(),
    pluginTypeCheck(),
  ],
});
