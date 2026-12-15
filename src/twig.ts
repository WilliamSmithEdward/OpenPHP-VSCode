/**
 * Twig template editing features: tag, filter, function and Symfony route
 * completions, block/macro outline, and template/route links.
 * Stands down automatically when Wicker is installed and enabled so neither
 * duplicates the other's completions, symbols or links.
 */
import * as vscode from 'vscode';
import { TWIG_FILTERS, TWIG_FUNCTIONS, TWIG_TAGS, twigCompletionContext, twigDoc, twigFolds, twigOutline, twigRefs } from './core/twig';
import type { Workspace } from './workspace';

const TWIG: vscode.DocumentSelector = { language: 'twig' };

const twigYielded = (document: vscode.TextDocument): boolean =>
  vscode.extensions.getExtension('WilliamSmithE.wicker') !== undefined
  && vscode.workspace.getConfiguration('wicker', document.uri).get('enable', true);

const TEMPLATE_ROOTS = ['templates', 'views', 'src/Resources/views', 'app/Resources/views'];

async function resolveTemplateFile(document: vscode.TextDocument, name: string): Promise<vscode.Uri | undefined> {
  const clean = name.replace(/^@[^/]+\//, '').replace(/^\/+/, '');
  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  const candidates: vscode.Uri[] = [vscode.Uri.joinPath(document.uri, '..', clean)];
  if (folder) {
    for (const root of TEMPLATE_ROOTS) {
      candidates.push(vscode.Uri.joinPath(folder.uri, root, clean));
    }
  }
  for (const candidate of candidates) {
    try {
      const st = await vscode.workspace.fs.stat(candidate);
      if (st.type & vscode.FileType.File) {
        return candidate;
      }
    } catch {
      // Try next candidate.
    }
  }
  return undefined;
}

export function registerTwig(workspace: Workspace): vscode.Disposable[] {
  return [
    vscode.languages.registerCompletionItemProvider(TWIG, {
      async provideCompletionItems(document, position) {
        if (twigYielded(document)) {
          return undefined;
        }
        const src = document.getText();
        const offset = document.offsetAt(position);
        const ctx = twigCompletionContext(src, offset);
        const needle = ctx.prefix.toLowerCase();
        if (ctx.kind === 'tag') {
          const BLOCK_SNIPPETS: Record<string, string> = {
            if: 'if $1 %}\n\t$0\n{% endif',
            for: 'for $1 in $2 %}\n\t$0\n{% endfor',
            block: 'block $1 %}\n\t$0\n{% endblock',
            macro: 'macro $1($2) %}\n\t$0\n{% endmacro',
            embed: "embed '$1' %}\n\t$0\n{% endembed",
            with: 'with $1 %}\n\t$0\n{% endwith',
            apply: 'apply $1 %}\n\t$0\n{% endapply',
            autoescape: "autoescape '$1' %}\n\t$0\n{% endautoescape",
            verbatim: 'verbatim %}\n\t$0\n{% endverbatim',
            sandbox: 'sandbox %}\n\t$0\n{% endsandbox',
            cache: "cache '$1' %}\n\t$0\n{% endcache",
          };
          return TWIG_TAGS.filter((t) => t.startsWith(needle)).map((label) => {
            const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.Keyword);
            if (Object.prototype.hasOwnProperty.call(BLOCK_SNIPPETS, label)) {
              item.insertText = new vscode.SnippetString(BLOCK_SNIPPETS[label]);
            }
            return item;
          });
        }
        if (ctx.kind === 'filter') {
          return TWIG_FILTERS.filter((f) => f.startsWith(needle)).map((label) => new vscode.CompletionItem(label, vscode.CompletionItemKind.Function));
        }
        if (ctx.kind === 'function') {
          return TWIG_FUNCTIONS.filter((f) => f.startsWith(needle)).map((label) => {
            const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.Function);
            item.insertText = new vscode.SnippetString(`${label}($0)`);
            return item;
          });
        }
        if (ctx.kind === 'route') {
          const range = new vscode.Range(document.positionAt(Math.max(0, offset - ctx.prefix.length)), position);
          return workspace.index.definedKeys('route').map((name) => {
            const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Reference);
            item.range = range;
            return item;
          });
        }
        if (ctx.kind === 'template') {
          const folder = vscode.workspace.getWorkspaceFolder(document.uri);
          if (!folder) {
            return [];
          }
          const seen = new Set<string>();
          const items: vscode.CompletionItem[] = [];
          const range = new vscode.Range(document.positionAt(Math.max(0, offset - ctx.prefix.length)), position);
          const isWin = process.platform === 'win32';
          for (const root of TEMPLATE_ROOTS) {
            const rootUri = vscode.Uri.joinPath(folder.uri, root);
            const files = await vscode.workspace.findFiles(new vscode.RelativePattern(rootUri, '**/*.twig'), undefined, 200);
            const prefix = `${rootUri.path.replace(/\/+$/, '')}/`;
            const prefixCmp = isWin ? prefix.toLowerCase() : prefix;
            for (const file of files) {
              const pathCmp = isWin ? file.path.toLowerCase() : file.path;
              const rel = pathCmp.startsWith(prefixCmp) ? file.path.slice(prefix.length) : vscode.workspace.asRelativePath(file, false);
              if (!seen.has(rel) && rel.toLowerCase().includes(needle)) {
                seen.add(rel);
                const item = new vscode.CompletionItem(rel, vscode.CompletionItemKind.File);
                item.range = range;
                items.push(item);
              }
            }
          }
          return items;
        }
        return undefined;
      },
    }, ' ', '|', '{', '\'', '"', '/'),

    vscode.languages.registerFoldingRangeProvider(TWIG, {
      provideFoldingRanges(document) {
        if (twigYielded(document)) {
          return [];
        }
        return twigFolds(document.getText()).map((fold) => new vscode.FoldingRange(
          document.positionAt(fold.start).line,
          document.positionAt(fold.end).line,
          fold.kind === 'comment' ? vscode.FoldingRangeKind.Comment : undefined,
        ));
      },
    }),

    vscode.languages.registerDocumentSymbolProvider(TWIG, {
      provideDocumentSymbols(document) {
        if (twigYielded(document)) {
          return undefined;
        }
        return twigOutline(document.getText()).map((sym) => new vscode.DocumentSymbol(
          sym.name,
          sym.kind,
          sym.kind === 'macro' ? vscode.SymbolKind.Function : vscode.SymbolKind.Module,
          new vscode.Range(document.positionAt(sym.start), document.positionAt(sym.end)),
          new vscode.Range(document.positionAt(sym.nameStart), document.positionAt(sym.nameEnd)),
        ));
      },
    }),

    vscode.languages.registerDocumentLinkProvider(TWIG, {
      async provideDocumentLinks(document) {
        if (twigYielded(document)) {
          return undefined;
        }
        const resolvedTemplates = new Map<string, Promise<vscode.Uri | undefined>>();
        const templateFor = (name: string): Promise<vscode.Uri | undefined> => {
          let cached = resolvedTemplates.get(name);
          if (!cached) {
            cached = resolveTemplateFile(document, name);
            resolvedTemplates.set(name, cached);
          }
          return cached;
        };
        const links = await Promise.all(twigRefs(document.getText()).map(async (ref) => {
          const range = new vscode.Range(document.positionAt(ref.start), document.positionAt(ref.end));
          if (ref.kind === 'template') {
            const target = await templateFor(ref.name);
            if (!target) {
              return undefined;
            }
            const link = new vscode.DocumentLink(range, target);
            link.tooltip = vscode.l10n.t('Open {0}', vscode.workspace.asRelativePath(target));
            return link;
          }
          const declared = workspace.index.keys('route', ref.name).find(({ use }) => use.declares);
          if (!declared) {
            return undefined;
          }
          const targetRange = workspace.rangeAt(declared.uri, declared.use);
          const target = vscode.Uri.parse(declared.uri);
          const link = new vscode.DocumentLink(range, targetRange ? target.with({ fragment: `L${targetRange.start.line + 1}` }) : target);
          link.tooltip = vscode.l10n.t('Open {0}', vscode.workspace.asRelativePath(target));
          return link;
        }));
        return links.filter((link) => link !== undefined);
      },
    }),

    vscode.languages.registerHoverProvider(TWIG, {
      provideHover(document, position) {
        if (twigYielded(document)) {
          return undefined;
        }
        const src = document.getText();
        const offset = document.offsetAt(position);
        const routeRef = twigRefs(src).find((ref) => ref.kind === 'route' && ref.start <= offset && offset <= ref.end);
        if (routeRef) {
          const uses = workspace.index.keys('route', routeRef.name);
          const declared = uses.filter(({ use }) => use.declares);
          const path = declared.find(({ use }) => use.path)?.use.path;
          const md = new vscode.MarkdownString();
          md.appendCodeblock(`route ${routeRef.name}${path ? ` (${path})` : ''}`, 'text');
          const refs = uses.length - declared.length;
          md.appendMarkdown(vscode.l10n.t('{0} declared, {1} referenced', declared.length, refs));
          return new vscode.Hover(md, new vscode.Range(document.positionAt(routeRef.start), document.positionAt(routeRef.end)));
        }
        const wordRange = document.getWordRangeAtPosition(position, /[A-Za-z_]\w*/);
        if (!wordRange) {
          return undefined;
        }
        const word = document.getText(wordRange);
        const start = document.offsetAt(wordRange.start);
        const end = document.offsetAt(wordRange.end);
        const before = src.slice(Math.max(0, start - 16), start);
        const after = src.slice(end, Math.min(src.length, end + 4));
        const kind: 'tag' | 'filter' | 'function' | undefined = /\{%-?\s*$/.test(before) ? 'tag'
          : /\|\s*$/.test(before) ? 'filter'
          : /^\s*\(/.test(after) ? 'function' : undefined;
        const desc = kind ? twigDoc(kind, word) : undefined;
        if (!desc) {
          return undefined;
        }
        const md = new vscode.MarkdownString();
        const sig = kind === 'tag' ? `{% ${word} %}` : kind === 'filter' ? `|${word}` : `${word}()`;
        md.appendCodeblock(sig, 'twig');
        md.appendMarkdown(desc);
        return new vscode.Hover(md, wordRange);
      },
    }),
  ];
}
