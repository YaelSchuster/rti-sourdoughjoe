//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

/**
 * Reject frontend casts that bypass the generated Functions client contract.
 * `rayfin validate functions` owns registration and generated-schema checks.
 *
 * Emits {"ok":false} and exits nonzero on failure.
 */

import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootFlag = process.argv.indexOf('--root');
const root =
  rootFlag !== -1 && process.argv[rootFlag + 1] !== undefined
    ? path.resolve(process.argv[rootFlag + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const notes = [];

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    failures.push(
      `${path.relative(root, file)} could not be read as JSON: ${error.message}`
    );
    return undefined;
  }
}

async function walk(directory) {
  const found = [];
  const entries = await readdir(directory, { withFileTypes: true }).catch(
    (error) => {
      if (error.code !== 'ENOENT') {
        failures.push(
          `${path.relative(root, directory)} could not be listed (${error.code ?? 'unknown error'}).`
        );
      }
      return [];
    }
  );
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(target)));
    else if (entry.isFile()) found.push(target);
  }
  return found;
}

async function workspacePackages() {
  const manifest = await readJson(path.join(root, 'package.json'));
  if (manifest === undefined) return [];
  const patterns = Array.isArray(manifest.workspaces)
    ? manifest.workspaces
    : (manifest.workspaces?.packages ?? []);
  const packages = [];
  for (const pattern of patterns) {
    if (typeof pattern !== 'string' || !pattern.endsWith('/*')) continue;
    const container = path.resolve(root, pattern.slice(0, -2));
    const relative = path.relative(root, container);
    if (relative.startsWith('..') || !relative) continue;
    const entries = await readdir(container, { withFileTypes: true }).catch(
      () => []
    );
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const directory = path.join(container, entry.name);
      // npm only treats a folder with a package.json as a workspace member, so
      // generated folders such as `packages/auth` (dynamic claims) are skipped.
      const packageJsonPath = path.join(directory, 'package.json');
      const isPackage = await readFile(packageJsonPath).then(
        () => true,
        (error) => error?.code !== 'ENOENT'
      );
      if (!isPackage) continue;
      const packageManifest = await readJson(packageJsonPath);
      if (packageManifest !== undefined) {
        packages.push({ directory, manifest: packageManifest });
      }
    }
  }
  return packages;
}

function propertyName(ts, name) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  if (ts.isNumericLiteral(name)) return name.text;
  return undefined;
}

function lineLabel(sourceFile, node) {
  const position = sourceFile.getLineAndCharacterOfPosition(node.getStart());
  return `${path.relative(root, sourceFile.fileName)}:${position.line + 1}`;
}

function createTypeScriptProgram(ts, directory, files) {
  const tsconfigPath = path.join(directory, 'tsconfig.json');
  const configFile = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  if (configFile.error === undefined) {
    const parsed = ts.parseJsonConfigFileContent(
      configFile.config,
      ts.sys,
      directory
    );
    if (parsed.errors.length === 0 && parsed.fileNames.length > 0) {
      return ts.createProgram(parsed.fileNames, parsed.options);
    }
  }
  return ts.createProgram(files, {
    allowJs: false,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    noEmit: true,
    skipLibCheck: true,
    strict: true,
    target: ts.ScriptTarget.ESNext,
  });
}

function isFunctionsProperty(ts, node) {
  return (
    (ts.isPropertyAccessExpression(node) && node.name.text === 'functions') ||
    (ts.isElementAccessExpression(node) &&
      node.argumentExpression !== undefined &&
      ts.isStringLiteral(node.argumentExpression) &&
      node.argumentExpression.text === 'functions')
  );
}

function symbolForIdentifier(ts, checker, node) {
  if (!ts.isIdentifier(node)) return undefined;
  const symbol = checker.getSymbolAtLocation(node);
  return symbol !== undefined && !!(symbol.flags & ts.SymbolFlags.Alias)
    ? checker.getAliasedSymbol(symbol)
    : symbol;
}

function expressionIsFunctionsChain(ts, checker, node, aliases) {
  if (isFunctionsProperty(ts, node)) return true;
  if (ts.isIdentifier(node)) {
    const symbol = symbolForIdentifier(ts, checker, node);
    return symbol !== undefined && aliases.has(symbol);
  }
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isNonNullExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isTypeAssertionExpression(node)
  ) {
    return expressionIsFunctionsChain(ts, checker, node.expression, aliases);
  }
  if (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node) ||
    ts.isCallExpression(node)
  ) {
    return expressionIsFunctionsChain(ts, checker, node.expression, aliases);
  }
  return false;
}

const CLIENT_GETTERS = new Set(['getRayfinClient', 'getRayfinClientSync']);

function expressionIsClientChain(ts, checker, node, aliases) {
  if (ts.isIdentifier(node)) {
    const symbol = symbolForIdentifier(ts, checker, node);
    return symbol !== undefined && aliases.has(symbol);
  }
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isNonNullExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isTypeAssertionExpression(node) ||
    ts.isAwaitExpression(node)
  ) {
    return expressionIsClientChain(ts, checker, node.expression, aliases);
  }
  if (ts.isCallExpression(node)) {
    const called = node.expression;
    if (
      (ts.isIdentifier(called) && CLIENT_GETTERS.has(called.text)) ||
      (ts.isPropertyAccessExpression(called) &&
        CLIENT_GETTERS.has(called.name.text))
    ) {
      return true;
    }
  }
  return checker.getTypeAtLocation(node).getProperty('functions') !== undefined;
}

function castTouchesFunctions(
  ts,
  checker,
  node,
  sourceFile,
  functionAliases,
  clientAliases
) {
  const typeText = node.type.getText(sourceFile);
  if (
    expressionIsFunctionsChain(ts, checker, node.expression, functionAliases) ||
    /\bfunctions\s*[?:]/iu.test(typeText)
  ) {
    return true;
  }

  const castsTheClient = expressionIsClientChain(
    ts,
    checker,
    node.expression,
    clientAliases
  );

  let current = node;
  while (current.parent !== undefined) {
    const parent = current.parent;
    if (ts.isParenthesizedExpression(parent) && parent.expression === current) {
      current = parent;
      continue;
    }
    if (
      (ts.isPropertyAccessExpression(parent) ||
        ts.isElementAccessExpression(parent)) &&
      parent.expression === current
    ) {
      if (isFunctionsProperty(ts, parent)) return true;
      // A client cast read straight into some other member never reaches
      // Functions, so it is not the stale-schema bypass this rule guards.
      if (castsTheClient) return false;
      current = parent;
      continue;
    }
    if (
      (ts.isCallExpression(parent) || ts.isNonNullExpression(parent)) &&
      parent.expression === current
    ) {
      current = parent;
      continue;
    }
    break;
  }
  return castsTheClient;
}

const packages = await workspacePackages();
const frontendPackage = packages.find(
  ({ manifest }) => manifest.name === '@rayfin-app/frontend'
);

if (frontendPackage === undefined) {
  failures.push('Workspace package `@rayfin-app/frontend` was not found.');
}

async function loadTypeScript() {
  const anchors = [frontendPackage?.directory, root].filter(Boolean);
  for (const anchor of anchors) {
    const require = createRequire(path.join(anchor, 'package.json'));
    for (const candidate of ['typescript', 'typescript-compiler']) {
      try {
        const resolved = require.resolve(candidate);
        const loaded = await import(pathToFileURL(resolved).href);
        const ts = loaded.default ?? loaded;
        if (typeof ts.createSourceFile === 'function') return ts;
      } catch {
        // Try the next package or workspace anchor.
      }
    }
  }
  return undefined;
}

const ts = await loadTypeScript();
if (ts === undefined) {
  failures.push(
    'The TypeScript compiler could not be loaded, so Functions-client casts were not checked. Run `npm install` and retry.'
  );
}

const unsafeCastLocations = new Set();

if (ts !== undefined && frontendPackage !== undefined) {
  const frontendSourceRoot = path.join(frontendPackage.directory, 'src');
  const frontendFiles = (await walk(frontendSourceRoot)).filter(
    (file) =>
      /\.[cm]?tsx?$/u.test(file) &&
      !/\.d\.ts$/u.test(file) &&
      !/\.(?:spec|test)\.[cm]?tsx?$/u.test(file) &&
      !/[\\/]test[\\/]/u.test(file)
  );
  const frontendProgram = createTypeScriptProgram(
    ts,
    frontendPackage.directory,
    frontendFiles
  );
  const checker = frontendProgram.getTypeChecker();
  const sourceFiles = frontendFiles
    .map((file) => frontendProgram.getSourceFile(file))
    .filter(Boolean);
  const functionAliases = new Set();
  const clientAliases = new Set();
  let aliasesChanged = true;
  while (aliasesChanged) {
    aliasesChanged = false;
    for (const sourceFile of sourceFiles) {
      const collectAliases = (node) => {
        if (ts.isVariableDeclaration(node) && node.initializer !== undefined) {
          if (ts.isIdentifier(node.name)) {
            const symbol = symbolForIdentifier(ts, checker, node.name);
            if (
              symbol !== undefined &&
              expressionIsFunctionsChain(
                ts,
                checker,
                node.initializer,
                functionAliases
              ) &&
              !functionAliases.has(symbol)
            ) {
              functionAliases.add(symbol);
              aliasesChanged = true;
            } else if (
              symbol !== undefined &&
              expressionIsClientChain(
                ts,
                checker,
                node.initializer,
                clientAliases
              ) &&
              !clientAliases.has(symbol)
            ) {
              clientAliases.add(symbol);
              aliasesChanged = true;
            }
          } else if (
            ts.isObjectBindingPattern(node.name) &&
            expressionIsClientChain(
              ts,
              checker,
              node.initializer,
              clientAliases
            )
          ) {
            for (const element of node.name.elements) {
              const boundProperty = element.propertyName ?? element.name;
              if (
                !ts.isIdentifier(element.name) ||
                propertyName(ts, boundProperty) !== 'functions'
              ) {
                continue;
              }
              const symbol = symbolForIdentifier(ts, checker, element.name);
              if (symbol !== undefined && !functionAliases.has(symbol)) {
                functionAliases.add(symbol);
                aliasesChanged = true;
              }
            }
          }
        }
        ts.forEachChild(node, collectAliases);
      };
      collectAliases(sourceFile);
    }
  }
  for (const sourceFile of sourceFiles) {
    const visit = (node) => {
      if (
        (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) &&
        castTouchesFunctions(
          ts,
          checker,
          node,
          sourceFile,
          functionAliases,
          clientAliases
        )
      ) {
        unsafeCastLocations.add(lineLabel(sourceFile, node));
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
}

for (const location of unsafeCastLocations) {
  failures.push(
    `${location} uses a type assertion around the Functions client. Do not cast around a stale AppFunctionsSchema; regenerate packages/functions/src/types.ts and invoke the generated member directly.`
  );
}

const ok = failures.length === 0;
console.log(
  JSON.stringify(
    {
      ok,
      checked: {
        unsafeFunctionCasts: unsafeCastLocations.size,
      },
      failures,
      notes,
    },
    null,
    2
  )
);
if (!ok) process.exitCode = 1;
