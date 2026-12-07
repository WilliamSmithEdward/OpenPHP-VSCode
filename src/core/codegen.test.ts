import { expect, test } from 'vitest';
import { fill, fillStub, plan, readGenerations } from './codegen';
import { readIdeJson } from './idejson';

// The format's own example of a code generation, a tenant action.
const TENANT = {
  id: 'me/myPackage:tenant-action',
  name: 'Create Tenant Action',
  classSuffix: 'Action',
  parameters: [
    { id: 'model', name: 'Model class', type: 'eloquent_class', variable: 'MODEL_CLASS', optional: true },
    { id: 'table', name: 'Table', type: 'calculated', variable: 'TABLE', template: '${MODEL_CLASS|className|snakeCase|plural}', hidden: true },
    { id: 'kind', name: 'Kind', type: 'comboBox', variable: 'KIND', options: { a: 'A', b: 'B' } },
    { id: 'bad', name: 'No variable', type: 'string' },
  ],
  files: [{
    directory: 'app/Actions',
    appNamespace: 'App\\Actions',
    baseClass: '\\App\\Actions\\BaseAction',
    template: {
      path: '/stubs/tenant-action.stub',
      fallbackPath: 'stubs/tenant-action.stub',
      parameters: {
        '{{ namespace }}': '${INPUT_FQN|namespace}', '{{ model }}': '${MODEL_CLASS|className}', '{{ class }}': '${INPUT_FQN|className}',
        '{{ extends }}': '${BASE_EXTENDS_STRING}', '$$USES$$': '${USES}',
      },
    },
  }],
};
const STUB = 'namespace {{ namespace }};\n$$USES$$\nclass {{ class }}{{ extends }}\n{\n    public function handle({{ model }} $model): void {}\n}\n';

test('reads the generations of an ide.json, dropping what is not shaped as the format says', () => {
  const [tenant] = readIdeJson(JSON.stringify({ codeGenerations: [TENANT, { id: 'no-name' }, { id: 'x', name: 'Bad regex', regex: '(' }] })).generations!;
  expect(tenant).toMatchObject({ id: TENANT.id, name: 'Create Tenant Action', classSuffix: 'Action' });
  // `comboBox` as the format also writes it is the combo box; a parameter without a variable is dropped.
  expect(tenant.parameters.map((parameter) => [parameter.variable, parameter.type])).toEqual([['MODEL_CLASS', 'eloquent_class'], ['TABLE', 'calculated'], ['KIND', 'combobox']]);
  expect(tenant.pattern.test('Admin/Report')).toBe(true);
  expect(tenant.pattern.test('bad name')).toBe(false);
  expect(readGenerations([{ id: 'm', name: 'M', inputFilter: 'migration' }])[0].pattern.test('create_users_table')).toBe(true);
  expect(readIdeJson('{}').generations).toBe(undefined);
});

test("fills a template's variables through the filters the format's examples use", () => {
  expect(fill('${MODEL_CLASS|className|snakeCase|plural}', { MODEL_CLASS: 'App\\Models\\BlogPost' })).toBe('blog_posts');
  expect(fill('${M|className|snakeCase|plural}', { M: 'Category' })).toBe('categories');
  expect(fill('${M|plural}', { M: 'box' })).toBe('boxes');
  expect(fill('${FQN|namespace}', { FQN: 'App\\Actions\\Admin\\ReportAction' })).toBe('App\\Actions\\Admin');
  expect(fill('${MISSING}', {})).toBe(undefined);
  expect(fill('${A|unknownFilter}', { A: 'x' })).toBe(undefined);
});

test('plans a file from the name typed, its folder and namespace, and fills the stub', () => {
  const [tenant] = readGenerations([TENANT]);
  const file = tenant.files[0];
  const planned = plan(tenant, file, 'Admin/Report', { MODEL_CLASS: 'App\\Models\\Post' }, { fqn: '\\App\\Actions\\BaseAction', isInterface: false })!;
  expect(planned.path).toBe('app/Actions/Admin/ReportAction.php');
  expect(planned.values.INPUT_FQN).toBe('App\\Actions\\Admin\\ReportAction');
  expect(fillStub(STUB, file.stub!.parameters, planned.values)).toBe(
    'namespace App\\Actions\\Admin;\n\nuse App\\Actions\\BaseAction;\n\nclass ReportAction extends BaseAction\n{\n    public function handle(Post $model): void {}\n}\n');
  // Without the base class, nothing extends it and nothing is imported.
  const bare = plan(tenant, file, 'Report', { MODEL_CLASS: 'App\\Models\\Post' })!;
  expect(fillStub(STUB, file.stub!.parameters, bare.values)).toContain('class ReportAction\n');
  // The suffix is not doubled, and a path that climbs out of the project is refused.
  expect(plan(tenant, file, 'ReportAction', {})!.path).toBe('app/Actions/ReportAction.php');
  expect(plan(tenant, { ...file, directory: '../outside' }, 'Report', {})).toBe(undefined);
  expect(plan(tenant, { ...file, directory: 'C:/Windows' }, 'Report', {})).toBe(undefined);
  expect(plan(tenant, file, '', {})).toBe(undefined);
});
