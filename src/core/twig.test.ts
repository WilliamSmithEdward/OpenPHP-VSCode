import { describe, expect, test } from 'vitest';
import { twigCompletionContext, twigFolds, twigOutline, twigRefs } from './twig';

describe('twig', () => {
  test('extracts block and macro symbols for the outline while ignoring comments', () => {
    const src = `{# {% block ignored %} #}
{% extends 'base.html.twig' %}
{% block body %}
  {% macro input(name) %}{% endmacro %}
{% endblock %}`;
    expect(twigOutline(src).map((s) => `${s.kind}:${s.name}`)).toEqual(['block:body', 'macro:input']);
  });

  test('extracts template references and Symfony route names', () => {
    const src = `{% extends 'layout/base.html.twig' %}
{% include 'partials/_nav.html.twig' %}
{# {% include 'ignored.html.twig' %} #}
<style>.bg { background: url('/img/bg.png'); }</style>
<script>const p = path('not_a_route'); include('not_a_template');</script>
<a href="{{ path('app_home') }}">{{ url("app_about") }}</a>
{{ include('partials/_footer.html.twig') }}`;
    expect(twigRefs(src).map((r) => `${r.kind}:${r.name}`)).toEqual([
      'template:layout/base.html.twig',
      'template:partials/_nav.html.twig',
      'route:app_home',
      'route:app_about',
      'template:partials/_footer.html.twig',
    ]);
  });

  test('identifies tag, filter, route, and function completion contexts', () => {
    const at = (marked: string) => {
      const idx = marked.lastIndexOf('^');
      return twigCompletionContext(marked.slice(0, idx) + marked.slice(idx + 1), idx);
    };
    expect(at('{% bl^')).toEqual({ kind: 'tag', prefix: 'bl' });
    expect(at('{{ user.name | es^')).toEqual({ kind: 'filter', prefix: 'es' });
    expect(at("{{ path('app_^")).toEqual({ kind: 'route', prefix: 'app_' });
    expect(at('{{ pa^')).toEqual({ kind: 'function', prefix: 'pa' });
    expect(at('{# bl^')).toEqual({ kind: 'none', prefix: '' });
    expect(at('<div>hello^</div>')).toEqual({ kind: 'none', prefix: '' });
    expect(at("<script>include('foo^')</script>")).toEqual({ kind: 'none', prefix: '' });
    expect(at("{% extends 'base\nbar^").kind).not.toBe('template');
    expect(at("{% extends 'layout/ba^")).toEqual({ kind: 'template', prefix: 'layout/ba' });
  });

  test('handles unclosed Twig delimiters in linear time', () => {
    const start = performance.now();
    expect(twigOutline('{% block a '.repeat(15000))).toEqual([]);
    expect(twigRefs('{{'.repeat(15000))).toEqual([]);
    expect(twigFolds('{#'.repeat(15000))).toEqual([]);
    expect(performance.now() - start).toBeLessThan(200);
  });
});
