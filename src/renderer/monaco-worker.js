/* Bootstrap for Monaco's web worker (file:// pages cannot use the default loader) */
const MONACO = new URL('../../node_modules/monaco-editor/min/', self.location.href).href;
self.MonacoEnvironment = { baseUrl: MONACO };
importScripts(MONACO + 'vs/base/worker/workerMain.js');
