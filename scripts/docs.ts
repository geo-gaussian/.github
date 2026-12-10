import { Command } from 'commander';
import fs from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mdToPdf } from 'md-to-pdf';
import markedKatex from 'marked-katex-extension';
import { createHighlighter } from 'shiki';

const program = new Command();

program.option('--list', 'list files').option('--source <dir>', 'source directory', '.').parse();

const options = program.opts();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.resolve(ROOT_DIR, 'bin/docs');

const STYLESHEET_PATH = path.resolve(ROOT_DIR, 'styles/remarkable.css');

// Resolve assets from the .github builder directory, not the target repo
const BUILDER_DIR = path.resolve(__dirname, '..');
const KATEX_CSS = path.join(BUILDER_DIR, 'node_modules/katex/dist/katex.min.css');
const KATEX_JS = path.join(BUILDER_DIR, 'node_modules/katex/dist/katex.min.js');
const PSEUDOCODE_CSS = path.join(BUILDER_DIR, 'node_modules/pseudocode/build/pseudocode.min.css');
const PSEUDOCODE_JS = path.join(BUILDER_DIR, 'node_modules/pseudocode/build/pseudocode.min.js');
const MERMAID_JS = path.join(BUILDER_DIR, 'node_modules/mermaid/dist/mermaid.min.js');
const THEME_PATH = path.join(BUILDER_DIR, 'themes/e-ink-espresso-soda.json');

const IGNORE_DIRS = new Set([
  '.git',
  '.vscode',
  '.github',
  '.scripts',
  '.opencode',
  '.specify',
  'bin',
  'node_modules',
]);

async function getMarkdownFiles(targetPath: string): Promise<string[]> {
  const stat = await fs.stat(targetPath);

  if (stat.isFile()) {
    if (!targetPath.toLowerCase().endsWith('.md')) {
      throw new Error(`Target file is not a Markdown (.md) file: ${targetPath}`);
    }
    return [targetPath];
  }

  const entries = await fs.readdir(targetPath, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;

    const fullPath = path.join(targetPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await getMarkdownFiles(fullPath)));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      files.push(fullPath);
    }
  }

  return files;
}

async function buildDocs(): Promise<void> {
  const targetPath = options.source ? path.resolve(process.cwd(), options.source) : ROOT_DIR;

  // Load VS Code Espresso Soda theme JSON and initialise Shiki once
  const rawTheme = readFileSync(THEME_PATH, 'utf-8')
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '') // Strip block and line comments
    .replace(/,\s*([}\]])/g, '$1'); // Strip trailing commas

  const espressoTheme = JSON.parse(rawTheme);
  const highlighter = await createHighlighter({
    themes: [espressoTheme],
    langs: [
      'ansi',
      'asciidoc',
      'asm',
      'awk',
      'batch',
      'bibtex',
      'c',
      'console',
      'cpp',
      'csharp',
      'css',
      'csv',
      'diff',
      'dockerfile',
      'dotenv',
      'erb',
      'go',
      'graphql',
      'hcl',
      'html',
      'http',
      'ini',
      'json',
      'json5',
      'jsonc',
      'jsonl',
      'jsx',
      'latex',
      'less',
      'liquid',
      'log',
      'makefile',
      'markdown',
      'mermaid',
      'pascal',
      'perl',
      'php',
      'plain',
      'plsql',
      'powershell',
      'protobuf',
      'python',
      'r',
      'razor',
      'rbs',
      'regex',
      'riscv',
      'ruby',
      'rust',
      'sass',
      'scss',
      'sh',
      'sql',
      'ssh-config',
      'swift',
      'systemd',
      'terraform',
      'tex',
      'text',
      'toml',
      'tsv',
      'tsx',
      'typescript',
      'vb',
      'wiki',
      'xml',
      'xsl',
      'yaml',
      'zig',
    ],
  });

  const stylesheets = [KATEX_CSS, PSEUDOCODE_CSS];
  if (existsSync(STYLESHEET_PATH)) {
    stylesheets.push(STYLESHEET_PATH);
  }

  const files = await getMarkdownFiles(targetPath);

  for (const file of files) {
    if (options.list) {
      console.log(path.relative(ROOT_DIR, file));
      continue;
    }

    const relativePath = path.relative(ROOT_DIR, file);
    const targetPdf = path.join(OUTPUT_DIR, relativePath).replace(/\.md$/i, '.pdf');

    await fs.mkdir(path.dirname(targetPdf), { recursive: true });

    const pdf = await mdToPdf(
      { path: file },
      {
        dest: targetPdf,
        stylesheet: stylesheets,
        body_class: ['markdown-body'],
        marked_extensions: [
          markedKatex({ throwOnError: false }),
          {
            renderer: {
              code(text: string, info?: string) {
                const lang = (info || '').trim().split(/\s+/)[0];
                if (lang === 'mermaid') {
                  return `<div class="mermaid">${text}</div>`;
                }
                if (lang === 'algorithm') {
                  // Add caption and wrap algorithm code in LaTeX environment
                  const captionMatch = text.match(/\\caption\{([^}]*)\}/);
                  const caption = captionMatch ? captionMatch[1] : 'noname';
                  text = text.replace(/\\caption\{([^}]*)\}/, '');
                  text = `
                    \\begin{algorithm}
                    \\caption{${caption}}
                    \\begin{algorithmic}
                    ${text}
                    \\end{algorithmic}
                    \\end{algorithm}
                  `;

                  // Escape HTML special chars so < or > in math don't break tags before pseudocode.js parses them
                  const escaped = text
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                  return `<pre class="pseudocode">${escaped}</pre>\n`;
                }

                // Normalise leading tabs indentation to 2 spaces
                text = text.replace(/\t/g, '  ');

                // Highlight code using the highlighter
                const loadedLangs = highlighter.getLoadedLanguages();
                const resolvedLang = loadedLangs.includes(lang) ? lang : 'text';
                return highlighter.codeToHtml(text, {
                  lang: resolvedLang,
                  theme: espressoTheme.name,
                });
              },
              heading(text: string, level: number) {
                const alignedText = text.replace(
                  /^\s*(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u,
                  '<span class="heading-emoji">$1</span>',
                );
                return `<h${level}>${alignedText}</h${level}>\n`;
              },
            },
          },
        ],
        script: [
          { path: KATEX_JS },
          { path: PSEUDOCODE_JS },
          { path: MERMAID_JS },
          {
            content: `
              function renderAll() {
                if (window.mermaid) {
                  mermaid.initialize({ startOnLoad: false, theme: 'neutral', forceLegacyMathML: true });
                  (async () => {
                    await mermaid.run({ querySelector: '.mermaid' });
                  })();
                }

                const blocks = document.querySelectorAll('.pseudocode');
                if (window.pseudocode && blocks.length > 0) {
                  try {
                    blocks.forEach((block, index) => {
                      pseudocode.renderElement(block, {
                        lineNumber: true,
                        lineNumberPunc: ':',
                        noEnd: false,
                        captionCount: index,
                      });
                    });
                  } catch (err) {
                    // Surface any pseudocode parse error visibly inside the PDF
                    blocks.forEach((el) => {
                      el.style.color = 'red';
                      el.textContent = 'Pseudocode error: ' + err.message + '\\n\\n' + el.textContent;
                    });
                  }
                }
              }

              if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', renderAll);
              } else {
                renderAll();
              }
            `,
          },
        ],
        pdf_options: {
          preferCSSPageSize: true,
          printBackground: true,
        },
      },
    );

    if (pdf) {
      console.log(`Exported: ${path.relative(ROOT_DIR, targetPdf)}`);
    }
  }
}

buildDocs().catch((err) => {
  console.error('Failed to build docs:', err);
  process.exit(1);
});
