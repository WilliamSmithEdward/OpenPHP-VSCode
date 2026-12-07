import { describe, expect, test } from 'vitest';
import { Index } from './index';
import { keyAt } from './keys';
import { openDoc } from './service';

/** Each key a file defines or uses: kind, defines or uses, name, the text its span covers, and a route's path. */
const keys = (src: string): string[] => openDoc('file:///a.php', src).info.keys
  .map((use) => `${use.kind} ${use.declares ? 'defines' : 'uses'} ${use.name} ${src.slice(use.start, use.end)}${use.path ? ` ${use.path}` : ''}`);

describe('WordPress hooks', () => {
  test('the hooks a file fires and listens to, named by plain strings', () => {
    expect(keys(`<?php
do_action('init'); apply_filters("the_title", $t, $id); do_action_ref_array('save_post', [$p]);
add_action('init', 'boot'); add_filter('the_title', fn($t) => $t, 10, 2); remove_action('init', 'boot');
has_filter('the_title'); did_action('init'); remove_all_filters('the_title'); \\do_action('wp_ajax_my-thing/x.y');
function inside() { add_action('admin_init', [$this, 'go']); }
class Plugin { function boot() { do_action('plugin/loaded'); } }
`)).toEqual([
      'hook defines init init',
      'hook defines the_title the_title',
      'hook defines save_post save_post',
      'hook uses init init',
      'hook uses the_title the_title',
      'hook uses init init',
      'hook uses the_title the_title',
      'hook uses init init',
      'hook uses the_title the_title',
      'hook defines wp_ajax_my-thing/x.y wp_ajax_my-thing/x.y',
      'hook uses admin_init admin_init',
      'hook defines plugin/loaded plugin/loaded',
    ]);
  });

  test('a file that only listens has its hooks found too', () => {
    expect(keys("<?php add_filter('x', 'f'); remove_all_actions('y');")).toEqual(['hook uses x x', 'hook uses y y']);
  });

  test('dynamic hooks with static prefixes or suffixes match concrete hook names in both directions', () => {
    const core = openDoc('file:///core.php', `<?php
do_action("save_post_{$post->post_type}", $id);
apply_filters('manage_' . $post_type . '_posts_columns', $cols);
`);
    const plugin = openDoc('file:///plugin.php', `<?php
add_action('save_post_product', 'on_save');
add_filter('manage_page_posts_columns', 'on_cols');
add_action('save_post_', 'too_short');
`);
    expect(core.info.keys.map((use) => `${use.name}:${use.pattern}`)).toEqual(['save_post_*:true', 'manage_*_posts_columns:true']);
    const index = new Index();
    index.set(core.info);
    index.set(plugin.info);
    // Concrete listener finds dynamic firing site and itself.
    expect(index.keys('hook', 'save_post_product').map(({ uri, use }) => `${uri}:${use.declares}`)).toEqual(['file:///plugin.php:false', 'file:///core.php:true']);
    expect(index.keys('hook', 'manage_page_posts_columns').map(({ uri, use }) => `${uri}:${use.declares}`)).toEqual(['file:///plugin.php:false', 'file:///core.php:true']);
    // Empty wildcard match (`save_post_`) does not match `save_post_*`.
    expect(index.keys('hook', 'save_post_').map(({ uri }) => uri)).toEqual(['file:///plugin.php']);
    // Dynamic firing site finds concrete listeners for references.
    expect(index.keys('hook', 'save_post_*').map(({ uri, use }) => `${uri}:${use.name}`)).toEqual(['file:///core.php:save_post_*', 'file:///plugin.php:save_post_product']);
    expect(index.definedKeys('hook')).toEqual(['save_post_*', 'manage_*_posts_columns']);
  });

  test('a bare variable, single-char prefix, or call that is not WordPress\'s is no hook', () => {
    expect(keys(`<?php
do_action($name); do_action("{$type}"); do_action('a' . $b); do_action(hook: 'named'); do_action(...$args);
do_action('with space'); do_action('esc\\'aped'); do_action('back\`tick'); Foo\\do_action('x'); $wp->do_action('x'); (do_action)('x'); my_add_action('x');
do_action(<<<'EOT'
heredoc
EOT);
`)).toEqual([]);
  });
});

describe('Symfony routes', () => {
  const head = '<?php namespace App\\Controller; use Symfony\\Component\\Routing\\Attribute\\Route;';

  test('a route is declared by #[Route] on a method, under its class\'s prefix, and used by the controller\'s helpers', () => {
    expect(keys(`${head}
#[Route('/blog', name: 'blog_')]
class BlogController extends AbstractController {
  #[Route('/{slug}', name: 'show')] public function show() { return $this->redirectToRoute('blog_list'); }
  #[Route(name: 'list', path: '/')] public function list() { return $this->generateUrl(route: 'blog_show', parameters: []); }
  #[Route('/x', 'positional')] public function positional() {}
}
class Plain { #[Route('/about', name: 'about')] function about() { $this->generateUrl('about'); $other->generateUrl('about'); } }
#[Route('/hello', name: 'hello')] class Invoked { function __invoke() {} }
#[Route('/both', name: 'both_')] class Both { function __invoke() {} #[Route('/one', name: 'one')] function one() {} }
#[Route('/admin')] class Prefixed { #[Route('/users', name: 'admin_users')] function users() {} }
`)).toEqual([
      'route defines blog_show show /blog/{slug}',
      'route uses blog_list blog_list',
      'route defines blog_list list /blog/',
      'route uses blog_show blog_show',
      'route defines blog_positional positional /blog/x',
      'route defines about about /about',
      'route uses about about',
      'route defines hello hello /hello',
      'route defines both_one one /both/one',
      'route defines admin_users admin_users /admin/users',
    ]);
  });

  test('an attribute that is not Symfony\'s, or a name not written as a plain string, declares nothing', () => {
    expect(keys(`<?php namespace App; use Other\\Route;
class A { #[Route('/a', name: 'a')] function a() {} }
`)).toEqual([]);
    expect(keys(`${head}
class B { #[Route('/b', name: self::NAME)] function b() {} #[Route('/c')] function c() {} }
#[Route('/d', name: D::PREFIX)] class D { #[Route('/e', name: 'e')] function e() {} }
`)).toEqual([]);
  });

  test('the annotation class takes the name only as a named argument, as before Symfony 6 its first argument was an array', () => {
    expect(keys(`<?php use Symfony\\Component\\Routing\\Annotation\\Route;
class C { #[Route('/a', 'unsure')] function a() {} #[Route('/b', name: 'b')] function b() {} #[Route(path: '/c', name: 'c')] function c() {} }
`)).toEqual(['route defines b b', 'route defines c c /c']);
  });
});

describe('keys', () => {
  test('an empty name is where one is being typed, and the end of a name is in it', () => {
    const doc = openDoc('file:///a.php', "<?php add_action('', 'f'); do_action('init');");
    const empty = doc.src.indexOf("''") + 1;
    expect(keyAt(doc.info.keys, empty)).toMatchObject({ kind: 'hook', name: '', declares: false });
    const init = doc.src.indexOf('init');
    expect(keyAt(doc.info.keys, init + 4)?.name).toBe('init');
    expect(keyAt(doc.info.keys, init - 2)).toBeUndefined();
  });

  test('the index keeps every use by kind and name, and forgets a file\'s when it changes', () => {
    const index = new Index();
    index.set(openDoc('file:///core.php', "<?php do_action('init'); apply_filters('title', 1);").info);
    index.set(openDoc('file:///plugin.php', "<?php add_action('init', 'f'); add_action('only_listened', 'g'); add_action('', 'h');").info);
    index.set(openDoc('file:///routes.php', "<?php use Symfony\\Component\\Routing\\Attribute\\Route; class C { #[Route('/', name: 'init')] function f() {} }").info);
    expect(index.definedKeys('hook').sort()).toEqual(['init', 'title']);
    expect(index.definedKeys('route')).toEqual(['init']);
    expect(index.keys('hook', 'init').map(({ uri, use }) => `${uri} ${use.declares}`)).toEqual(['file:///core.php true', 'file:///plugin.php false']);
    index.set(openDoc('file:///plugin.php', '<?php').info);
    expect(index.keys('hook', 'init').map(({ uri }) => uri)).toEqual(['file:///core.php']);
    expect(index.keys('hook', 'only_listened')).toEqual([]);
    index.delete('file:///core.php');
    expect(index.definedKeys('hook')).toEqual([]);
    expect(index.keys('route', 'init')).toHaveLength(1);
  });
});

describe("Laravel's gates", () => {
  test('defined by Gate::define and by a policy, checked by the facade and a controller', () => {
    expect(keys(`<?php
use Illuminate\\Support\\Facades\\Gate;
Gate::define('edit-settings', fn($user) => true);
if (Gate::allows('edit-settings')) {}
Gate::authorize(ability: 'publish');
Other\\Gate::allows('not-this');
class PostPolicy {
    public function before($user) {}
    public function update($user, $post) { return true; }
    protected function helper() {}
    public static function make() {}
}
class PostController { function save() { $this->authorize('update', $post); $this->authorizeForUser($user, 'delete'); $other->authorize('no'); } }
`)).toEqual([
      'gate defines edit-settings edit-settings',
      'gate uses edit-settings edit-settings',
      'gate uses publish publish',
      'gate defines update update',
      'gate uses update update',
      'gate uses delete delete',
    ]);
  });

  test("a policy's ability is its method where the caret is, and a gate where it is checked", () => {
    const src = '<?php class PostPolicy { public function update() {} }\nGate::allows(\'update\');';
    const { keys: uses } = openDoc('file:///p.php', src).info;
    expect(keyAt(uses, src.indexOf('update'))).toBe(undefined);
    expect(keyAt(uses, src.lastIndexOf('update'))?.kind).toBe('gate');
    const index = new Index();
    index.set(openDoc('file:///p.php', src).info);
    expect(index.definedKeys('gate')).toEqual(['update']);
    expect(index.keys('gate', 'update').find(({ use }) => use.declares)?.use.target).toBe('PostPolicy');
  });
});
