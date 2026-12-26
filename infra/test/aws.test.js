import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  cacheControl, contentType, dangerousChanges, describeChange, isSiteFile, PACKED, releaseName,
  stackParameters, staleKeys, uploadGroups,
} from '../aws.mjs';

const ROOT = path.join(import.meta.dirname, '..', '..');
const change = (type, Action, Replacement, id = 'X') => ({
  ResourceChange: { ResourceType: type, Action, Replacement, LogicalResourceId: id },
});

test('replacing or removing the server or a bucket is refused', () => {
  const refused = [
    change('AWS::EC2::Instance', 'Modify', 'True'),
    change('AWS::EC2::Instance', 'Modify', 'Conditional'),
    change('AWS::EC2::Instance', 'Remove'),
    change('AWS::EC2::Instance', 'Dynamic'),
    change('AWS::S3::Bucket', 'Modify', 'True'),
    change('AWS::S3::Bucket', 'Remove'),
  ];
  assert.equal(dangerousChanges(refused).length, refused.length);
});

test('harmless changes pass', () => {
  assert.deepEqual(dangerousChanges([
    change('AWS::EC2::Instance', 'Add'),
    change('AWS::EC2::Instance', 'Modify', 'False'),
    change('AWS::S3::Bucket', 'Modify', 'False'),
    change('AWS::EC2::SecurityGroupIngress', 'Remove'),
    change('AWS::CloudFront::Distribution', 'Modify', 'True'),
  ]), []);
  assert.match(describeChange(change('AWS::EC2::Instance', 'Modify', 'True', 'Server')), /Server .*REPLACES IT/);
});

test('a parameter keeps its value unless a new one is given', () => {
  assert.deepEqual(
    stackParameters(['ImageId', 'DomainName', 'New'], { DomainName: '' }, ['ImageId', 'DomainName']),
    [{ ParameterKey: 'ImageId', UsePreviousValue: true }, { ParameterKey: 'DomainName', ParameterValue: '' }],
  );
});

test('content types and cache headers', () => {
  assert.equal(contentType('a/b.JS'), 'text/javascript; charset=utf-8');
  assert.equal(contentType('assets/x.webp'), 'image/webp');
  assert.equal(contentType('x.svg'), 'image/svg+xml');
  assert.equal(contentType('x.mp4'), 'video/mp4');
  assert.throws(() => contentType('x.exe'), /No content type/);
  assert.equal(cacheControl('assets/logo.jpg'), 'public, max-age=86400');
  for (const file of ['index.html', 'app.js', 'styles.css']) assert.match(cacheControl(file), /max-age=60, must-revalidate/);
});

test('pages are uploaded after the files they use', () => {
  const groups = uploadGroups(['index.html', 'app.js', 'assets/a.jpg', 'about.html', 'b.js']);
  assert.deepEqual(groups.at(-1).files, ['index.html', 'about.html']);
  assert.equal(groups.flatMap((g) => g.files).length, 5);
});

test('the Vercel files and dotfiles stay off the website', () => {
  for (const file of ['api/lead.js', 'vercel.json', '.env', 'assets/.DS_Store']) assert.equal(isSiteFile(file), false, file);
  for (const file of ['index.html', 'assets/a.jpg', 'admin-catalog.js']) assert.equal(isSiteFile(file), true, file);
});

test('every file of the site has a content type', () => {
  const files = execFileSync('git', ['-C', ROOT, 'ls-files', 'vercel-site'], { encoding: 'utf8' })
    .split('\n').filter(Boolean).map((f) => f.slice('vercel-site/'.length)).filter(isSiteFile);
  assert.ok(files.includes('index.html'));
  files.forEach(contentType);
});

test('only objects that were not just uploaded are removed', () => {
  assert.deepEqual(staleKeys(['a.js', 'old.js', 'assets/b.jpg'], ['a.js', 'assets/b.jpg']), ['old.js']);
});

test('the release holds what the server runs, and it exists', () => {
  for (const item of PACKED) assert.ok(fs.existsSync(path.join(ROOT, item)), item);
  assert.ok(!PACKED.some((p) => /test|node_modules|\.env|^backend$/.test(p)));
});

test('release names sort by time', () => {
  const name = releaseName(new Date('2026-12-27T03:04:05.678Z'), 'abcdef0123456789');
  assert.equal(name, '20261227T030405Z-abcdef0');
  assert.equal(releaseName(new Date('2026-12-27T03:04:05Z'), 'abcdef0', true), '20261227T030405Z-abcdef0-dirty');
});
