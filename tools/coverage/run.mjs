import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import libCoverage from 'istanbul-lib-coverage';
import { createInstrumenter } from 'istanbul-lib-instrument';
import ts from 'typescript';

const root = fileURLToPath(new URL('../../', import.meta.url));
const runtime = new URL('../../game.js', import.meta.url);
const filename = 'game.ts';
const source = fs.readFileSync(new URL('../../game.ts', import.meta.url), 'utf8');
const config = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, strict: true };
const emit = code => ts.transpileModule(code, { fileName: filename, compilerOptions: config }).outputText;
const instrumenter = createInstrumenter({
  esModules: true, parserPlugins: ['typescript'], compact: false,
  coverageGlobalScope: 'globalThis', coverageGlobalScopeFunc: false,
});
const instrumented = emit(instrumenter.instrumentSync(source, filename));
const scratch = process.env.EMBER_COVERAGE_DIR;

if (scratch) {
  registerHooks({
    load(url, context, next) {
      if (url === runtime.href) return { format: 'module', source: instrumented, shortCircuit: true };
      return next(url, context);
    },
  });
  process.on('exit', () => fs.writeFileSync(
    path.join(scratch, process.pid + '.json'), JSON.stringify(globalThis.__coverage__ ?? {}),
  ));
} else {
  if (emit(source) !== fs.readFileSync(runtime, 'utf8')) {
    throw new Error('game.js differs from the pinned TypeScript emit of game.ts.');
  }
  const extra = fs.existsSync(path.join(root, 'tests'))
    ? fs.readdirSync(path.join(root, 'tests')).filter(f => f.endsWith('.test.mjs'))
      .map(f => path.join('tests', f))
    : [];
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ember-coverage-'));
  try {
    const testResult = spawnSync(process.execPath, [
      '--import', fileURLToPath(import.meta.url), '--test', 'game.test.js', ...extra,
    ], { cwd: root, stdio: 'inherit', env: { ...process.env, EMBER_COVERAGE_DIR: out } });
    if (testResult.error) throw testResult.error;
    if (testResult.status !== 0) throw new Error('Gameplay tests did not pass.');
    const map = libCoverage.createCoverageMap({ [filename]: instrumenter.lastFileCoverage() });
    let observed = false;
    for (const f of fs.readdirSync(out)) {
      const raw = JSON.parse(fs.readFileSync(path.join(out, f), 'utf8'));
      for (const name of Object.keys(raw)) {
        if (name !== filename) throw new Error('Unexpected source: ' + name);
        observed = true;
      }
      map.merge(raw);
    }
    if (!observed) throw new Error('No authored source counters observed.');
    const summary = map.getCoverageSummary();
    for (const kind of ['lines', 'branches']) {
      const { covered, total } = summary[kind];
      console.log(`game.ts ${kind}: ${covered}/${total} (${(100 * covered / total).toFixed(2)}%)`);
    }
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
}
