/**
 * Twig template editing features: tag, filter, function and Symfony route
 * completions, block/macro outline, and template/route links.
 * Stands down automatically when Wicker is installed and enabled so neither
 * duplicates the other's completions, symbols or links.
 */
import * as vscode from 'vscode';
import { TWIG_FILTERS, TWIG_FUNCTIONS, TWIG_TAGS, twigCompletionContext, twigFolds, twigOutline, twigRefs } from './core/twig';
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
          for (const root of TEMPLATE_ROOTS) {
            const rootUri = vscode.Uri.joinPath(folder.uri, root);
            const files = await vscode.workspace.findFiles(new vscode.RelativePattern(rootUri, '**/*.twig'), undefined, 200);
            const prefix = `${rootUri.path.replace(/\/+$/, '')}/`;
            for (const file of files) {
              const rel = file.path.startsWith(prefix) ? file.path.slice(prefix.length) : vscode.workspace.asRelativePath(file, false);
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
        const links: vscode.DocumentLink[] = [];
        for (const ref of twigRefs(document.getText())) {
          const range = new vscode.Range(document.positionAt(ref.start), document.positionAt(ref.end));
          if (ref.kind === 'template') {
            const target = await resolveTemplateFile(document, ref.name);
            if (target) {
              const link = new vscode.DocumentLink(range, target);
              link.tooltip = vscode.l10n.t('Open {0}', vscode.workspace.asRelativePath(target));
              links.push(link);
            }
          } else if (ref.kind === 'route') {
            const declared = workspace.index.keys('route', ref.name).find(({ use }) => use.declares);
            if (declared) {
              const targetRange = workspace.rangeAt(declared.uri, declared.use);
              const target = vscode.Uri.parse(declared.uri);
              const link = new vscode.DocumentLink(range, targetRange ? target.with({ fragment: `L${targetRange.start.line + 1}` }) : target);
              link.tooltip = vscode.l10n.t('Open {0}', vscode.workspace.asRelativePath(target));
              links.push(link);
            }
          }
        }
        return links;
      },
    }),
  ];
}
