import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Every build gets an id. It is compiled into the app and also written to /version.json, which is never cached,
// so an open tab can tell when a newer build has been uploaded (see src/lib/version.js).
const BUILD_ID = Date.now().toString(36);
const versionFile = () => ({
  name: 'dumbbel-version-file',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID, built_at: new Date().toISOString() }) }); },
});

export default defineConfig(({ command }) => ({
  plugins: [react(), versionFile()],
  base: '/',
  define: { __BUILD_ID__: JSON.stringify(command === 'build' ? BUILD_ID : 'dev') },
}));
