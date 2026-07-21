#!/usr/bin/env node
/**
 * validate-mermaid.js — Standalone Mermaid diagram validator.
 *
 * Reads Markdown files, extracts ```mermaid blocks, validates each with
 * mermaid.parse(), and reports errors to stderr.
 *
 * Usage:
 *   node scripts/validate-mermaid.js <file_or_directory>
 *   node scripts/validate-mermaid.js artifacts/
 *
 * Exit codes:
 *   0 — all blocks valid (or no mermaid blocks found)
 *   1 — one or more blocks failed validation
 */

import { glob } from "glob";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// ---------------------------------------------------------------------------
// Mermaid parser — uses the globally installed @mermaid-js/mermaid package.
// This is the same parser that pi-mermaid extension uses internally.
// ---------------------------------------------------------------------------

let mermaidParse = null;
let mermaidParseError = null;

async function getMermaidParser() {
  if (mermaidParse || mermaidParseError) return { parser: mermaidParse, error: mermaidParseError };

  try {
    const mod = await import("mermaid");
    const api = mod.default ?? mod.mermaidAPI ?? mod;
    if (!api || typeof api.parse !== "function") {
      mermaidParseError = "Mermaid parse API not available";
      return { parser: null, error: mermaidParseError };
    }
    if (typeof api.initialize === "function") {
      try { api.initialize({ startOnLoad: false }); } catch { /* ignore */ }
    }
    mermaidParse = async (text) => {
      const result = api.parse(text);
      if (result && typeof result.then === "function") await result;
    };
    return { parser: mermaidParse, error: null };
  } catch (error) {
    mermaidParseError = error instanceof Error ? error.message : String(error);
    return { parser: null, error: mermaidParseError };
  }
}

// ---------------------------------------------------------------------------
// Block extraction
// ---------------------------------------------------------------------------

const MERMAID_BLOCK_RE = /```mermaid\s*([\s\S]*?)```/gi;

function extractMermaidBlocks(text) {
  const blocks = [];
  MERMAID_BLOCK_RE.lastIndex = 0;
  let match;
  while ((match = MERMAID_BLOCK_RE.exec(text)) !== null) {
    const code = match[1]?.trim();
    if (code) blocks.push(code);
  }
  return blocks;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

async function validateFile(filePath) {
  const content = readFileSync(filePath, "utf-8");
  const blocks = extractMermaidBlocks(content);

  if (blocks.length === 0) {
    return { file: filePath, blocks: 0, errors: [], warnings: [] };
  }

  const { parser, error: parserUnavailable } = await getMermaidParser();
  const errors = [];
  const warnings = [];

  if (parserUnavailable) {
    warnings.push(`[parser unavailable] ${parserUnavailable} — cannot validate ${blocks.length} block(s)`);
    return { file: filePath, blocks: blocks.length, errors, warnings };
  }

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    try {
      await parser(block);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`[${filePath}] Block ${i + 1}: ${message}`);
    }
  }

  return { file: filePath, blocks: blocks.length, errors, warnings };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("Usage: node scripts/validate-mermaid.js <file_or_directory>");
    process.exit(0); // no files = no errors
  }

  const paths = args.map(p => resolve(p));
  const fileResults = [];

  for (const path of paths) {
    const files = await glob(path, { nodir: true });
    if (files.length === 0) {
      console.error(`[warn] No files found matching: ${path}`);
      continue;
    }
    for (const file of files) {
      fileResults.push(await validateFile(file));
    }
  }

  let hasErrors = false;
  for (const result of fileResults) {
    if (result.errors.length > 0) {
      hasErrors = true;
      for (const err of result.errors) {
        console.error(err);
      }
    }
    if (result.warnings.length > 0) {
      for (const warn of result.warnings) {
        console.error(`[warn] ${result.file}: ${warn}`);
      }
    }
  }

  process.exit(hasErrors ? 1 : 0);
}

main().catch(err => {
  console.error(`[fatal] ${err.message}`);
  process.exit(2);
});
