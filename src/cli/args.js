import path from 'node:path';
import { parseArgs } from 'node:util';

const ENVIRONMENT = /^([A-Za-z0-9][A-Za-z0-9_-]{0,19})=(?!\w+:\/\/)(.+)$/;
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1']);

export const USAGE = `Usage: sugar [options] [-- <dbt command>]

Watch dbt v2 runs live in the browser: what's running, what's next, what to fix.

Options:
  -d, --project-dir <dir>  dbt project to watch (repeatable; default .)
      --env <NAME=dir>     environment to watch next to the project: a folder with its logs/ and target/ (repeatable)
      --no-diff            turn off the Diff tab (pick branches and build their artifacts on the page)
  -p, --port <n>           port to listen on (default 4322, 0 = any free port)
      --host <h>           loopback address to bind (default 127.0.0.1)
      --no-open            do not open the browser
  -h, --help               show this help
  -v, --version            print the version

Examples:
  sugar -- dbt build --select +orders   run dbt and watch it (sets DBT_OTEL_FILE_NAME)
  sugar                                 watch dbt runs started elsewhere
  sugar --env PROD=./synced/prod        add what PROD last ran, from a folder something else syncs

Runs started elsewhere need DBT_OTEL_FILE_NAME=otel.jsonl (or any otel*.jsonl name,
one per process when several dbt processes run at once).`;

function parseEnvironments(values, projectDirs) {
  const environments = values.map((value) => {
    const [, name, dir] = ENVIRONMENT.exec(value) ?? [];
    if (!name) throw new Error(`--env must be NAME=<local dir> with a name of letters, digits, _ or -, got "${value}"`);
    return { name, dir };
  });
  if (new Set(environments.map((e) => e.name.toLowerCase())).size < environments.length) throw new Error('every --env needs its own name');
  const dirs = [...projectDirs, ...environments.map((e) => e.dir)].map((dir) => path.resolve(dir));
  if (environments.length && new Set(dirs).size < dirs.length) throw new Error('every --env needs its own folder, apart from the project');
  return environments;
}

export function parseCli(argv) {
  const dash = argv.indexOf('--');
  const own = dash === -1 ? argv : argv.slice(0, dash);
  const command = dash === -1 ? [] : argv.slice(dash + 1);
  const { values } = parseArgs({
    args: own,
    allowNegative: true,
    options: {
      'project-dir': { type: 'string', short: 'd', multiple: true },
      env: { type: 'string', multiple: true, default: [] },
      diff: { type: 'boolean', default: true },
      port: { type: 'string', short: 'p' },
      host: { type: 'string', default: '127.0.0.1' },
      open: { type: 'boolean', default: true },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false }
    }
  });
  const port = values.port === undefined ? 4322 : Number(values.port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`--port must be 0-65535, got "${values.port}"`);
  if (!LOOPBACK.has(values.host)) throw new Error(`--host must be a loopback address (${[...LOOPBACK].join(', ')})`);
  const projectDirs = values['project-dir'] ?? ['.'];
  if (command.length && projectDirs.length > 1) throw new Error('running a dbt command needs exactly one --project-dir');
  const environments = parseEnvironments(values.env, projectDirs);
  if (environments.length && projectDirs.length > 1) throw new Error('--env needs exactly one --project-dir');
  if (dash !== -1 && !command.length) throw new Error('nothing to run after --');
  const diff = values.diff ? {} : null;
  return { host: values.host, open: values.open, help: values.help, version: values.version, port, portExplicit: values.port !== undefined, projectDirs, environments, command, diff };
}
