const ts = require('typescript');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { resolve, dirname, join } = require('node:path');
const { existsSync } = require('node:fs');

// Exercise the production modules with only the native boundaries replaced.
function load(entry, mocks = {}) {
  const cache = new Map();
  function compile(file) {
    if (cache.has(file)) return cache.get(file);
    const localRequire = createRequire(file);
    const exports = {};
    cache.set(file, exports);
    function dependency(name) {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith('.')) {
        const base = resolve(dirname(file), name);
        for (const candidate of [base, base + '.ts', base + '.tsx', join(base, 'index.ts'), join(base, 'index.tsx')]) {
          if (/\.tsx?$/.test(candidate) && existsSync(candidate)) return compile(candidate);
        }
      }
      return localRequire(name);
    }
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    });
    new Function('require', 'exports', outputText)(dependency, exports);
    return exports;
  }
  return compile(resolve(__dirname, '..', entry));
}

module.exports = { load };
