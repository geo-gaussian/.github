import { Command } from 'commander';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mdToPdf } from 'md-to-pdf';
import { markedHighlight } from 'marked-highlight';
import markedKatex from 'marked-katex-extension';
import hljs from 'highlight.js';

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
const HLJS_CSS = path.join(BUILDER_DIR, 'node_modules/highlight.js/styles/github.min.css');
const MERMAID_JS = path.join(BUILDER_DIR, 'node_modules/mermaid/dist/mermaid.min.js');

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
        stylesheet: [HLJS_CSS, KATEX_CSS, PSEUDOCODE_CSS, STYLESHEET_PATH],
        body_class: ['markdown-body'],
        marked_extensions: [
          markedKatex({ throwOnError: false }),
          markedHighlight({
            langPrefix: 'hljs language-',
            highlight(code, lang) {
              if (lang === 'mermaid') {
                return code;
              }

              if (lang === 'algorithm') {
                return code;
              }

              // Normalize leading tabs or 4-space indentation to 2 spaces
              const normalizedCode = code
                .replace(/\t/g, '  ')
                .replace(/^( {4})+/gm, (match) => '  '.repeat(match.length / 4));

              const language = hljs.getLanguage(lang) ? lang : 'plaintext';
              return hljs.highlight(normalizedCode, { language }).value;
            },
          }),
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
                return false;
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
