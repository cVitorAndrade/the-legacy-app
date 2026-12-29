import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const EXTENSION_CANDIDATES = [
  ".ts",
  ".tsx",
  ".mts",
  ".js",
  ".jsx",
  ".mjs",
];

function resolveFileCandidate(baseDir, specifier) {
  const rawPath = path.resolve(baseDir, specifier);

  if (fs.existsSync(rawPath) && fs.statSync(rawPath).isFile()) {
    return rawPath;
  }

  for (const ext of EXTENSION_CANDIDATES) {
    const withExt = `${rawPath}${ext}`;
    if (fs.existsSync(withExt) && fs.statSync(withExt).isFile()) {
      return withExt;
    }
  }

  for (const ext of EXTENSION_CANDIDATES) {
    const indexCandidate = path.join(rawPath, `index${ext}`);
    if (fs.existsSync(indexCandidate) && fs.statSync(indexCandidate).isFile()) {
      return indexCandidate;
    }
  }

  return null;
}

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if (specifier.startsWith("next/") && !specifier.endsWith(".js")) {
      try {
        return await nextResolve(`${specifier}.js`, context);
      } catch {
        // Propaga erro original abaixo
      }
    }

    if (
      (specifier.startsWith(".") || specifier.startsWith("/")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const baseDir = path.dirname(fileURLToPath(context.parentURL));
      const resolved = resolveFileCandidate(baseDir, specifier);
      if (resolved) {
        return await nextResolve(pathToFileURL(resolved).href, context);
      }
    }
    throw error;
  }
}

export async function load(url, context, nextLoad) {
  if (url.startsWith("file:")) {
    const parsedUrl = new URL(url);
    if (parsedUrl.pathname.endsWith(".tsx")) {
      parsedUrl.search = "";
      parsedUrl.hash = "";
      const filePath = fileURLToPath(parsedUrl);
      const source = fs.readFileSync(filePath, "utf8");
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
          sourceMap: false,
        },
      });

      return {
        format: "module",
        shortCircuit: true,
        source: transpiled.outputText,
      };
    }
  }

  return nextLoad(url, context);
}
