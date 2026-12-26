// Puts the shop on AWS from the owner's PC, using the aws command line.
// Usage: node infra/aws.mjs <check|stack|setup|deploy|restore-test|status> [--profile name]
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = path.join(import.meta.dirname, '..');
export const STACK = 'satvik-urja';
const AMI_PARAMETER = '/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64';
const ORIGIN_GROUP = 'CloudFront-VPCOrigins-Service-SG';

// ---------- pure parts (tested in infra/test) ----------

// What the server needs from git. import-catalog.js reads the two site files.
export const PACKED = [
  'backend/package.json', 'backend/package-lock.json', 'backend/src', 'backend/migrations',
  'backend/scripts/create-admin.js', 'vercel-site/products-data.js', 'vercel-site/site-content.js',
];

// `file` is relative to vercel-site, with forward slashes.
export const isSiteFile = (file) => {
  const parts = file.split('/');
  return parts[0] !== 'api' && file !== 'vercel.json' && !parts.some((part) => part.startsWith('.'));
};

// Set here because Windows' registry can give wrong types for these.
const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json', txt: 'text/plain; charset=utf-8', xml: 'application/xml',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  svg: 'image/svg+xml', ico: 'image/x-icon', mp3: 'audio/mpeg', mp4: 'video/mp4',
  woff: 'font/woff', woff2: 'font/woff2', pdf: 'application/pdf',
};

export function contentType(file) {
  const type = TYPES[path.extname(file).slice(1).toLowerCase()];
  if (!type) throw new Error(`No content type is set for ${file}. Add it to TYPES in infra/aws.mjs.`);
  return type;
}

// Page, script and style names never change, so browsers must check back soon.
export const cacheControl = (file) => (file.startsWith('assets/')
  ? 'public, max-age=86400'
  : 'public, max-age=60, must-revalidate');

// Files with the same headers are uploaded in one command; pages go last, so
// they never point at a script that is not there yet.
export function uploadGroups(files) {
  const groups = new Map();
  for (const file of files) {
    const type = contentType(file);
    const cache = cacheControl(file);
    const key = `${type}|${cache}`;
    if (!groups.has(key)) groups.set(key, { type, cache, files: [] });
    groups.get(key).files.push(file);
  }
  const isPage = (group) => Number(group.type.startsWith('text/html'));
  return [...groups.values()].sort((a, b) => isPage(a) - isPage(b));
}

export const staleKeys = (inBucket, uploaded) => {
  const keep = new Set(uploaded);
  return inBucket.filter((key) => !keep.has(key));
};

export const releaseName = (date, sha, dirty = false) =>
  `${date.toISOString().replace(/[-:]|\.\d+/g, '')}-${sha.slice(0, 7)}${dirty ? '-dirty' : ''}`;

// The server holds the database and the buckets hold the backups.
const PROTECTED = ['AWS::EC2::Instance', 'AWS::S3::Bucket'];

export const dangerousChanges = (changes) => changes.map((c) => c.ResourceChange).filter((c) => (
  PROTECTED.includes(c.ResourceType)
  && !(c.Action === 'Add' || c.Action === 'Import' || (c.Action === 'Modify' && c.Replacement === 'False'))
));

export function describeChange({ ResourceChange: c }) {
  const replaces = { True: '  REPLACES IT', Conditional: '  MAY REPLACE IT' }[c.Replacement] ?? '';
  return `  ${c.Action.padEnd(7)} ${c.LogicalResourceId} (${c.ResourceType})${replaces}`;
}

// Parameters for a change set: a given value wins, otherwise the last one stays.
export function stackParameters(names, given, existing) {
  return names.flatMap((name) => {
    if (given[name] !== undefined) return [{ ParameterKey: name, ParameterValue: given[name] }];
    if (existing.includes(name)) return [{ ParameterKey: name, UsePreviousValue: true }];
    return [];
  });
}

// ---------- aws command line ----------

let profile;
let region;

async function aws(args, { inRegion = region, text = false } = {}) {
  const all = [...args, '--profile', profile, '--no-cli-pager', ...(text ? [] : ['--output', 'json'])];
  if (inRegion) all.push('--region', inRegion);
  const { stdout } = await run('aws', all, {
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
    env: { ...process.env, AWS_PAGER: '', AWS_CLI_FILE_ENCODING: 'UTF-8' },
  });
  if (text) return stdout.trim();
  return stdout.trim() ? JSON.parse(stdout) : {};
}

async function withTempDir(work) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'satvik-aws-'));
  try {
    return await work(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}

// Long or free text goes through a file, so nothing has to be quoted.
const awsWithInput = (command, input) => withTempDir(async (dir) => {
  const file = path.join(dir, 'input.json');
  await fs.writeFile(file, JSON.stringify(input));
  return aws([...command, '--cli-input-json', `file://${file}`]);
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errorText = (err) => String(err.stderr || err.message).trim();

async function describeStack() {
  try {
    return (await aws(['cloudformation', 'describe-stacks', '--stack-name', STACK])).Stacks[0];
  } catch (err) {
    if (/does not exist/.test(errorText(err))) return null;
    throw err;
  }
}

const outputsOf = (stack) => Object.fromEntries((stack?.Outputs ?? []).map((o) => [o.OutputKey, o.OutputValue]));

async function requireOutputs() {
  const outputs = outputsOf(await describeStack());
  if (!outputs.InstanceId) throw new Error('The stack is not there yet. Run: node infra/aws.mjs stack --email <address> --yes');
  return outputs;
}

// ---------- check ----------

async function check() {
  const me = await aws(['sts', 'get-caller-identity']);
  console.log(`Signed in to the project ending ${me.Account.slice(-4)} (profile ${profile}).`);
  console.log(`Selected Region: ${region}`);
  try {
    // A global service, answered from us-east-1.
    const plan = await aws(['freetier', 'get-account-plan-state'], { inRegion: 'us-east-1' });
    console.log(`Plan: ${plan.accountPlanType} (${plan.accountPlanStatus})`);
  } catch (err) {
    console.log(`Plan: could not be read (${errorText(err).split('\n').pop()})`);
  }
  const stack = await describeStack();
  console.log(stack ? `Stack ${STACK}: ${stack.StackStatus}` : `Stack ${STACK}: not created yet`);
}

// ---------- stack ----------

async function printFailures(args) {
  try {
    const { OperationEvents = [] } = await aws(['cloudformation', 'describe-events', ...args, '--filters', 'FailedEvents=true']);
    for (const e of OperationEvents) {
      const what = e.LogicalResourceId ?? e.ValidationName ?? e.EventType;
      console.log(`  ${what}: ${e.ResourceStatusReason ?? e.ValidationStatusReason ?? e.HookStatusReason ?? 'failed'}`);
    }
  } catch (err) {
    console.log(`  (the events could not be read: ${errorText(err)})`);
  }
}

async function waitForStack() {
  await sleep(5000);
  let last = '';
  for (let i = 0; i < 360; i++) {
    const { StackStatus } = await describeStack();
    if (StackStatus !== last) console.log(`  ${StackStatus}`);
    last = StackStatus;
    if (!StackStatus.endsWith('_IN_PROGRESS')) return StackStatus;
    await sleep(10_000);
  }
  throw new Error('Still not finished after an hour. Look at the stack in the CloudFormation console.');
}

async function findOriginGroup(vpcId) {
  const { SecurityGroups } = await aws(['ec2', 'describe-security-groups', '--filters',
    `Name=vpc-id,Values=${vpcId}`, `Name=group-name,Values=${ORIGIN_GROUP}`]);
  return SecurityGroups[0]?.GroupId;
}

// Creates a change set, shows it and, with --yes, runs it. Without --yes
// nothing is left behind.
async function changeStack(given, options) {
  let stack = await describeStack();
  if (stack?.StackStatus === 'REVIEW_IN_PROGRESS') {
    // Left over from an interrupted run; it holds no resources.
    await aws(['cloudformation', 'delete-stack', '--stack-name', STACK]);
    await aws(['cloudformation', 'wait', 'stack-delete-complete', '--stack-name', STACK]);
    stack = null;
  }
  if (stack?.StackStatus.endsWith('_IN_PROGRESS')) throw new Error(`The stack is busy (${stack.StackStatus}). Try again later.`);
  if (stack?.StackStatus === 'ROLLBACK_COMPLETE') {
    throw new Error('The first creation failed. Delete the stack in the CloudFormation console, then run this again.');
  }

  const template = await fs.readFile(path.join(ROOT, 'infra', 'template.yaml'), 'utf8');
  const names = [...template.split('\nConditions:')[0].split('\nParameters:')[1].matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
  if (!stack) {
    if (!given.AlertEmail) throw new Error('The first run needs --email <address for alarms>.');
    const { Parameter } = await aws(['ssm', 'get-parameter', '--name', AMI_PARAMETER]);
    given = { ...given, ImageId: Parameter.Value };
  }
  const existing = (stack?.Parameters ?? []).map((p) => p.ParameterKey);
  const vpcId = outputsOf(stack).VpcId;
  const originGroup = vpcId && await findOriginGroup(vpcId);
  if (originGroup) given = { ...given, OriginSecurityGroupId: originGroup };

  const changeSetName = `${STACK}-${Date.now()}`;
  const type = stack ? 'UPDATE' : 'CREATE';
  await awsWithInput(['cloudformation', 'create-change-set'], {
    StackName: STACK,
    ChangeSetName: changeSetName,
    ChangeSetType: type,
    TemplateBody: template,
    Parameters: stackParameters(names, given, existing),
    Capabilities: ['CAPABILITY_IAM'],
  });
  const which = ['--stack-name', STACK, '--change-set-name', changeSetName];
  const discard = async () => {
    await aws(['cloudformation', 'delete-change-set', ...which]);
    if (type === 'CREATE') await aws(['cloudformation', 'delete-stack', '--stack-name', STACK]);
  };

  let set;
  do {
    await sleep(3000);
    set = await aws(['cloudformation', 'describe-change-set', ...which]);
  } while (['CREATE_PENDING', 'CREATE_IN_PROGRESS'].includes(set.Status));

  if (set.Status !== 'CREATE_COMPLETE') {
    if (/didn't contain changes|No updates are to be performed/.test(set.StatusReason ?? '')) {
      await discard();
      console.log('The stack is up to date.');
      return { changed: false };
    }
    console.log(`The change set failed: ${set.StatusReason}`);
    await printFailures(['--change-set-name', set.ChangeSetId]);
    await discard();
    throw new Error('Nothing was changed.');
  }
  const changes = [...set.Changes];
  for (let token = set.NextToken; token;) {
    const page = await aws(['cloudformation', 'describe-change-set', ...which, '--next-token', token]);
    changes.push(...page.Changes);
    token = page.NextToken;
  }
  console.log(`Changes to ${STACK}:`);
  for (const change of changes) console.log(describeChange(change));

  const dangerous = dangerousChanges(changes);
  if (dangerous.length && !options['allow-replacement']) {
    await discard();
    throw new Error(`Refused: this would replace or remove ${dangerous.map((c) => c.LogicalResourceId).join(', ')}, `
      + 'and the data on it. Nothing was changed. Only with a fresh backup: add --allow-replacement.');
  }
  if (!options.yes) {
    await discard();
    console.log('\nNothing was changed. To make these changes, run the same command with --yes.');
    return { changed: false, preview: true };
  }

  await aws(['cloudformation', 'execute-change-set', ...which]);
  console.log('Working. The first time takes 15 to 30 minutes.');
  const status = await waitForStack();
  if (!['CREATE_COMPLETE', 'UPDATE_COMPLETE', 'UPDATE_COMPLETE_CLEANUP_FAILED'].includes(status)) {
    await printFailures(['--stack-name', STACK]);
    throw new Error(`The stack ended as ${status}.`);
  }
  await aws(['cloudformation', 'update-termination-protection', '--stack-name', STACK, '--enable-termination-protection']);
  return { changed: true };
}

async function stackCommand(options) {
  const given = {};
  if (options.email !== undefined) given.AlertEmail = options.email;
  if (options.domain !== undefined) given.DomainName = options.domain.toLowerCase();
  if (options.certificate !== undefined) given.CertificateArn = options.certificate;
  const result = await changeStack(given, options);
  if (result.preview) return;

  // CloudFront makes its security group only once the VPC origin exists, so a
  // second update lets it in.
  const outputs = await requireOutputs();
  const parameter = async () => (await describeStack()).Parameters.find((p) => p.ParameterKey === 'OriginSecurityGroupId')?.ParameterValue;
  if (!await parameter()) {
    console.log('Waiting for CloudFront\'s security group...');
    let found;
    for (let i = 0; i < 30 && !(found = await findOriginGroup(outputs.VpcId)); i++) await sleep(20_000);
    if (!found) throw new Error('CloudFront has not made its security group yet. Run the stack command again in a few minutes.');
    await changeStack({}, options);
    if (options.yes && !await parameter()) throw new Error('The API is still closed to CloudFront. Run the stack command again.');
  }
  console.log(`\nWebsite address: ${outputs.SiteUrl}`);
  if (result.changed) console.log('Confirm the subscription email from AWS, or no alarm will reach you. Next: setup, then deploy.');
}

// ---------- commands on the server ----------

async function waitForAgent(instanceId) {
  for (let i = 0; i < 30; i++) {
    const { InstanceInformationList } = await aws(['ssm', 'describe-instance-information', '--filters', `Key=InstanceIds,Values=${instanceId}`]);
    if (InstanceInformationList[0]?.PingStatus === 'Online') return;
    if (i === 0) console.log('Waiting for the server to register with Systems Manager...');
    await sleep(10_000);
  }
  throw new Error('The server is not connected to Systems Manager. Check that it is running.');
}

// Runs one command on the server and prints the end of its output.
async function onServer(instanceId, command, comment) {
  await waitForAgent(instanceId);
  const { Command } = await awsWithInput(['ssm', 'send-command'], {
    DocumentName: 'AWS-RunShellScript',
    InstanceIds: [instanceId],
    Comment: comment,
    TimeoutSeconds: 600,
    Parameters: {
      executionTimeout: ['3600'],
      // Run Command keeps only the start of long output; the end is what matters.
      commands: [
        'log=$(mktemp)',
        `( set -euo pipefail; ${command} ) > "$log" 2>&1; rc=$?`,
        'tail -c 20000 "$log"; rm -f "$log"; exit $rc',
      ],
    },
  });
  for (;;) {
    await sleep(5000);
    let result;
    try {
      result = await aws(['ssm', 'get-command-invocation', '--command-id', Command.CommandId, '--instance-id', instanceId]);
    } catch (err) {
      if (/InvocationDoesNotExist/.test(errorText(err))) continue;
      throw err;
    }
    if (['Pending', 'InProgress', 'Delayed'].includes(result.Status)) continue;
    console.log(result.StandardOutputContent?.trimEnd());
    if (result.StandardErrorContent) console.log(result.StandardErrorContent.trimEnd());
    if (result.Status !== 'Success') throw new Error(`${comment} failed on the server (${result.Status}).`);
    return;
  }
}

async function setup() {
  const { InstanceId, DataBucket } = await requireOutputs();
  const key = `releases/setup-${releaseName(new Date(), 'scripts')}.tar.gz`;
  await withTempDir(async (dir) => {
    // A relative archive name: some tar programs read "C:" as another computer.
    await run('tar', ['-czf', 'setup.tar.gz', '-C', path.join(ROOT, 'infra', 'server'), '.'], { cwd: dir });
    await aws(['s3', 'cp', path.join(dir, 'setup.tar.gz'), `s3://${DataBucket}/${key}`, '--only-show-errors'], { text: true });
  });
  await onServer(InstanceId, [
    'dir=$(mktemp -d)',
    `aws s3 cp --only-show-errors --region ${region} s3://${DataBucket}/${key} "$dir/setup.tar.gz"`,
    'tar -xzf "$dir/setup.tar.gz" -C "$dir"',
    `bash "$dir/setup.sh" ${DataBucket} ${region}`,
    'rm -rf "$dir"',
  ].join('; '), 'Server setup');
}

// ---------- deploy ----------

const git = async (...args) => (await run('git', ['-C', ROOT, ...args], { windowsHide: true })).stdout.trim();

// git applies the checkout's line-ending settings to archives; the server is Linux.
const archive = (out, ref, paths, format) => git('-c', 'core.autocrlf=false', '-c', 'core.eol=lf',
  'archive', `--format=${format}`, '-o', out, ref, '--', ...paths);

async function listKeys(bucket, prefix = '') {
  const { Contents = [] } = await aws(['s3api', 'list-objects-v2', '--bucket', bucket, ...(prefix ? ['--prefix', prefix] : [])]);
  return Contents;
}

async function publishSite(ref, { SiteBucket, DistributionId }) {
  await withTempDir(async (dir) => {
    await archive(path.join(dir, 'site.tar'), ref, ['vercel-site'], 'tar');
    await run('tar', ['-xf', 'site.tar'], { cwd: dir });
    const site = path.join(dir, 'vercel-site');
    const entries = await fs.readdir(site, { recursive: true, withFileTypes: true });
    const files = entries.filter((e) => e.isFile())
      .map((e) => path.relative(site, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
      .filter(isSiteFile);
    if (!files.includes('index.html')) throw new Error('index.html is missing: the website was not published.');

    console.log(`Uploading ${files.length} website files...`);
    for (const group of uploadGroups(files)) {
      await aws(['s3', 'cp', site, `s3://${SiteBucket}/`, '--recursive', '--only-show-errors', '--exclude', '*',
        ...group.files.flatMap((file) => ['--include', file]),
        '--content-type', group.type, '--cache-control', group.cache], { text: true });
    }
    // Only now that the new files are there.
    const stale = staleKeys((await listKeys(SiteBucket)).map((o) => o.Key), files);
    for (let i = 0; i < stale.length; i += 1000) {
      const { Errors } = await awsWithInput(['s3api', 'delete-objects'], {
        Bucket: SiteBucket, Delete: { Objects: stale.slice(i, i + 1000).map((Key) => ({ Key })) },
      });
      if (Errors?.length) throw new Error(`Old files could not be removed: ${Errors[0].Message}`);
    }
    if (stale.length) console.log(`Removed ${stale.length} old files.`);
  });
  await aws(['cloudfront', 'create-invalidation', '--distribution-id', DistributionId, '--paths', '/*']);
}

async function deploy(options) {
  const changes = await git('status', '--porcelain');
  if (changes && !options['allow-dirty']) {
    throw new Error(`There are uncommitted changes:\n${changes}\nCommit them, or add --allow-dirty.`);
  }
  const outputs = await requireOutputs();
  // "stash create" snapshots uncommitted changes without touching anything.
  // New files that git does not track yet are left out.
  const ref = (changes && await git('stash', 'create')) || 'HEAD';
  const name = releaseName(new Date(), await git('rev-parse', 'HEAD'), Boolean(changes));
  const key = `releases/${name}.tar.gz`;
  console.log(`Release ${name}`);
  await withTempDir(async (dir) => {
    const file = path.join(dir, 'release.tar.gz');
    await archive(file, ref, PACKED, 'tar.gz');
    await aws(['s3', 'cp', file, `s3://${outputs.DataBucket}/${key}`, '--only-show-errors'], { text: true });
  });
  await onServer(outputs.InstanceId, `/opt/satvik/bin/release.sh ${key}`, 'Release');
  await publishSite(ref, outputs);
  console.log(`Done: ${outputs.SiteUrl}`);
}

// ---------- restore test and status ----------

async function restoreTest() {
  const { InstanceId } = await requireOutputs();
  await onServer(InstanceId, '/opt/satvik/bin/restore.sh --test', 'Restore test');
}

async function status() {
  const outputs = await requireOutputs();
  try {
    const res = await fetch(`${outputs.SiteUrl}/api/v1/health`, { signal: AbortSignal.timeout(15_000) });
    console.log(`Health through CloudFront: ${res.status} ${(await res.text()).slice(0, 100)}`);
  } catch (err) {
    console.log(`Health through CloudFront: no answer (${err.message})`);
  }
  const backups = (await listKeys(outputs.DataBucket, 'database/')).sort((a, b) => a.Key.localeCompare(b.Key));
  const last = backups.at(-1);
  console.log(last ? `Last backup: ${last.Key} (${last.LastModified})` : 'Last backup: none yet');
  const { MetricAlarms } = await aws(['cloudwatch', 'describe-alarms', '--alarm-name-prefix', `${STACK}-`]);
  console.log('Alarms:');
  for (const alarm of MetricAlarms) console.log(`  ${alarm.StateValue.padEnd(18)} ${alarm.AlarmName}`);
  console.log('Server:');
  await onServer(outputs.InstanceId, 'systemctl is-active satvik-api postgresql || true; '
    + 'systemctl list-timers "satvik-*" --no-pager', 'Status');
}

const COMMANDS = { check, stack: stackCommand, setup, deploy, 'restore-test': restoreTest, status };

async function main() {
  const { values, positionals: [command] } = parseArgs({
    allowPositionals: true,
    options: {
      profile: { type: 'string', default: 'satvik-urja' },
      email: { type: 'string' },
      domain: { type: 'string' },
      certificate: { type: 'string' },
      yes: { type: 'boolean' },
      'allow-replacement': { type: 'boolean' },
      'allow-dirty': { type: 'boolean' },
    },
  });
  if (!Object.hasOwn(COMMANDS, command ?? '')) {
    throw new Error(`Usage: node infra/aws.mjs <${Object.keys(COMMANDS).join('|')}> [--profile name]`);
  }
  profile = values.profile;
  try {
    region = (await run('aws', ['configure', 'get', 'region', '--profile', profile], { windowsHide: true })).stdout.trim();
  } catch {
    region = '';
  }
  if (!region) throw new Error(`The AWS profile "${profile}" has no Region set. See infra/README.md.`);
  await COMMANDS[command](values);
}

// Case-insensitive because Windows paths may differ only in letter case.
if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === import.meta.filename.toLowerCase()) {
  main().catch((err) => {
    console.error(errorText(err));
    process.exitCode = 1;
  });
}
