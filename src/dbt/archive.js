import fs from 'node:fs';
import path from 'node:path';
import { HEADER, parseLog } from './logtail.js';

export const KEEP_RUNS = 10;
const ARTIFACTS = ['manifest.json', 'run_results.json'];

export function serializeRun(run) {
  return { ...run, nodes: [...run.nodes.values()] };
}

export function deserializeRun(data) {
  return { ...data, nodes: new Map(data.nodes.map((n) => [n.id, n])) };
}

export function logSlices(text) {
  const slices = new Map();
  let current = null;
  for (const line of text.split('\n')) {
    const id = HEADER.exec(line)?.[2];
    if (id) {
      if (current) current.closed = true;
      current = { lines: [], closed: false };
      slices.set(id, current);
    }
    current?.lines.push(line);
  }
  return slices;
}

function stampOf(file) {
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  return stat ? `${stat.mtimeMs}:${stat.size}` : null;
}

function readInvocation(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')).metadata?.invocation_id;
  } catch {
    return undefined;
  }
}

function folders(dir) {
  try {
    return fs
      .readdirSync(dir)
      .filter((name) => /^\d+-/.test(name))
      .sort((a, b) => Number(b.split('-')[0]) - Number(a.split('-')[0]));
  } catch {
    return [];
  }
}

export function createArchive({ root, project, keep = KEEP_RUNS }) {
  const dir = path.join(root, path.resolve(project).replace(/[^A-Za-z0-9]+/g, '_'));
  const saved = new Set();
  const artifacts = new Map();
  const triedLogs = new Map();
  const closedLogs = new Set();
  let lastLog = {};

  function prune() {
    for (const name of folders(dir).slice(keep)) fs.rmSync(path.join(dir, name), { recursive: true, force: true });
  }

  function invocationOf(file) {
    const stamp = stampOf(file);
    if (artifacts.get(file)?.stamp !== stamp) artifacts.set(file, { stamp, id: stamp ? readInvocation(file) : undefined });
    return artifacts.get(file).id;
  }

  function addMissing(run, folder, { targetDir, logFile }) {
    for (const name of ARTIFACTS) {
      const [from, to] = [path.join(targetDir, name), path.join(folder, name)];
      if (!fs.existsSync(to) && invocationOf(from) === run.invocationId) fs.copyFileSync(from, to);
    }
    addLog(run, path.join(folder, 'dbt.log'), logFile);
  }

  function addLog(run, to, logFile) {
    const stamp = stampOf(logFile);
    if (!stamp || closedLogs.has(run.id) || triedLogs.get(run.id) === stamp) return;
    triedLogs.set(run.id, stamp);
    if (lastLog.file !== logFile || lastLog.stamp !== stamp) lastLog = { file: logFile, stamp, slices: logSlices(fs.readFileSync(logFile, 'utf8')) };
    const slice = lastLog.slices.get(run.invocationId);
    if (!slice) return;
    if (slice.closed) closedLogs.add(run.id);
    const log = slice.lines.join('\n');
    const archived = fs.statSync(to, { throwIfNoEntry: false })?.size ?? 0;
    if (Buffer.byteLength(log) <= archived) return;
    fs.writeFileSync(to, log);
    run.log = parseLog(log, Infinity);
  }

  return {
    dir,
    load() {
      const runs = [];
      for (const name of folders(dir).slice(0, keep)) {
        try {
          const run = deserializeRun(JSON.parse(fs.readFileSync(path.join(dir, name, 'run.json'), 'utf8')));
          const log = path.join(dir, name, 'dbt.log');
          run.log = fs.existsSync(log) ? parseLog(fs.readFileSync(log, 'utf8'), Infinity) : [];
          saved.add(run.id);
          runs.push(run);
        } catch {
          continue;
        }
      }
      return runs;
    },
    save(run, files) {
      if (run.status === 'running') return false;
      const folder = path.join(dir, `${run.startedAt}-${run.id}`);
      if (saved.has(run.id)) {
        if (fs.existsSync(folder)) addMissing(run, folder, files);
        return false;
      }
      saved.add(run.id);
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, 'run.json'), JSON.stringify(serializeRun(run)));
      addMissing(run, folder, files);
      prune();
      return true;
    }
  };
}
