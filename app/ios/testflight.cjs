// Sends the archived iPhone app to TestFlight. Run by .github/workflows/ios.yml.
//
//   node testflight.cjs check             test the key and the app's setup with Apple, change nothing
//   node testflight.cjs prepare ARCHIVE   put the app's permissions into an unsigned archive
//   node testflight.cjs upload ARCHIVE    sign with Apple's cloud certificate and upload (macOS)
//   node testflight.cjs invite BUILD      wait for Apple to process it, then add the owner as a tester
//
// All but prepare need an App Store Connect API key with the Admin role (Apple
// allows cloud signing for nothing less): ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY
// (the text of the .p8 file). They are GitHub Actions secrets; never commit them.
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const BUNDLE_ID = 'com.balancedigital.mardigrasmayhem';
const GROUP = 'Balance Digital';
const ENTITLEMENTS = path.join(__dirname, 'App/App/App.entitlements');
const SIGN_IN = 'com.apple.developer.applesignin';

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
const read = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const appIn = (dir) => path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith('.app')));

function need(name) {
  const value = (process.env[name] || '').trim();
  if (!value) throw new Error(`The GitHub secret ${name} is missing or empty`);
  return value;
}

// Pasting can lose the first and last lines or the line breaks, so rebuild the file.
function privateKey(text = need('ASC_KEY')) {
  const body = text.replace(/-----[A-Z ]+-----/g, '').replace(/\\n|\s/g, '');
  const pem = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
  try {
    crypto.createPrivateKey(pem);
  } catch {
    throw new Error('ASC_KEY is not the full text of the .p8 file');
  }
  return pem;
}

function token() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const text = `${b64({ alg: 'ES256', kid: need('ASC_KEY_ID'), typ: 'JWT' })}.${b64({
    iss: need('ASC_ISSUER_ID'), iat: now, exp: now + 600, aud: 'appstoreconnect-v1',
  })}`;
  const sig = crypto.sign('sha256', Buffer.from(text), { key: privateKey(), dsaEncoding: 'ieee-p1363' });
  return `${text}.${sig.toString('base64url')}`;
}

// Says what shape each pasted ID has, without printing it.
function describeIds() {
  const shape = (v) => (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? 'an Issuer ID'
    : /^[A-Z0-9]{10}$/.test(v) ? 'a Key ID' : `neither kind of ID (${v.length} characters)`);
  return `ASC_ISSUER_ID looks like ${shape(need('ASC_ISSUER_ID'))}; ASC_KEY_ID looks like ${shape(need('ASC_KEY_ID'))}`;
}

async function api(method, url, body) {
  const res = await fetch(`https://api.appstoreconnect.apple.com/v1/${url}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    const errors = (() => { try { return JSON.parse(text).errors; } catch { return null; } })();
    const why = errors ? errors.map((e) => `${e.code}: ${e.detail}`).join('; ') : text.slice(0, 300);
    if (res.status === 401) console.log(describeIds());
    throw new Error(`Apple refused ${method} ${url.split('?')[0]} (${res.status}): ${why}`);
  }
  return text ? JSON.parse(text) : {};
}

async function findApp() {
  const { data } = await api('GET', `apps?filter[bundleId]=${BUNDLE_ID}`);
  const app = data.find((a) => a.attributes.bundleId === BUNDLE_ID);
  if (!app) throw new Error(`App Store Connect has no app with the ID ${BUNDLE_ID}`);
  return app;
}

function checkSignIn(app) {
  const signed = read('codesign', ['-d', '--entitlements', '-', '--xml', app]);
  if (!signed.includes(SIGN_IN)) throw new Error('Sign in with Apple was lost while signing');
  return signed;
}

// Exporting keeps only the permissions already in the app's signature, and an
// unsigned archive has none, so give it a throwaway signature that lists them.
function prepare(archive) {
  const app = appIn(path.join(archive, 'Products/Applications'));
  run('codesign', ['--force', '--sign', '-', '--entitlements', ENTITLEMENTS, app]);
  checkSignIn(app);
  console.log('The archive is ready to sign');
}

// Finds the developer team, and stops early if the app isn't set up to be sent.
async function check() {
  const app = await findApp();
  const ids = await api('GET', `bundleIds?filter[identifier]=${BUNDLE_ID}&include=bundleIdCapabilities&limit=200`);
  const id = ids.data.find((b) => b.attributes.identifier === BUNDLE_ID);
  if (!id) throw new Error(`The developer account has no app ID ${BUNDLE_ID}`);
  const has = (ids.included || []).map((c) => c.attributes.capabilityType);
  console.log(`The key works. App: ${app.attributes.name}. Turned on for its ID: ${has.join(', ') || 'nothing'}`);
  if (!has.includes('APPLE_ID_AUTH')) throw new Error('Sign in with Apple is not turned on for the app ID');
  const packs = await api('GET', `apps/${app.id}/inAppPurchasesV2?limit=50`);
  for (const p of packs.data) {
    const { productId, state } = p.attributes;
    let missing = '';
    if (state === 'MISSING_METADATA') {
      const parts = { inAppPurchaseLocalizations: 'name and description', appStoreReviewScreenshot: 'review picture', iapPriceSchedule: 'price', inAppPurchaseAvailability: 'countries' };
      const full = await api('GET', `../v2/inAppPurchases/${p.id}?include=${Object.keys(parts).join(',')}`);
      missing = Object.entries(parts).filter(([k]) => ![full.data.relationships[k]?.data].flat().filter(Boolean).length).map(([, v]) => v);
      missing = `, missing: ${missing.join(', ') || 'nothing obvious'}`;
    }
    console.log(`Coin pack ${productId}: ${state}${missing}`);
  }
  return id.attributes.seedId;
}

async function upload(archive) {
  const team = await check();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'testflight-'));
  const key = path.join(work, 'key.p8');
  fs.writeFileSync(key, privateKey(), { mode: 0o600 });
  try {
    const exportTo = (destination) => {
      const plist = path.join(work, `${destination}.plist`);
      fs.writeFileSync(plist, JSON.stringify({
        method: 'app-store-connect', destination, teamID: team, signingStyle: 'automatic',
        uploadSymbols: true, manageAppVersionAndBuildNumber: false,
      }));
      run('plutil', ['-convert', 'xml1', plist]);
      run('xcodebuild', ['-exportArchive', '-archivePath', archive, '-exportPath', path.join(work, destination),
        '-exportOptionsPlist', plist, '-allowProvisioningUpdates', '-authenticationKeyPath', key,
        '-authenticationKeyID', need('ASC_KEY_ID'), '-authenticationKeyIssuerID', need('ASC_ISSUER_ID')]);
    };
    // Look at a signed copy first: a build without Sign in with Apple is no use to anyone.
    exportTo('export');
    const ipa = fs.readdirSync(path.join(work, 'export')).find((f) => f.endsWith('.ipa'));
    run('unzip', ['-q', path.join(work, 'export', ipa), '-d', path.join(work, 'ipa')]);
    checkSignIn(appIn(path.join(work, 'ipa/Payload')));
    exportTo('upload');
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  console.log('Uploaded to App Store Connect');
}

async function invite(build) {
  const app = await findApp();
  let state;
  for (let i = 0; i < 60 && state !== 'VALID'; i++) {
    if (i) await new Promise((r) => setTimeout(r, 30000));
    const { data } = await api('GET', `builds?filter[app]=${app.id}&filter[version]=${build}&limit=1`);
    const next = data[0]?.attributes.processingState || 'not listed yet';
    if (next !== state) console.log(`Build ${build}: ${next}`);
    state = next;
    if (state === 'INVALID' || state === 'FAILED') throw new Error('Apple turned the build down; it emails the reason to the account owner');
  }
  if (state !== 'VALID') throw new Error('Apple is still processing the build after 30 minutes');

  const groups = await api('GET', `betaGroups?filter[app]=${app.id}&limit=200`);
  let group = groups.data.find((g) => g.attributes.isInternalGroup && g.attributes.hasAccessToAllBuilds);
  if (!group) {
    group = (await api('POST', 'betaGroups', { data: {
      type: 'betaGroups',
      attributes: { name: GROUP, isInternalGroup: true, hasAccessToAllBuilds: true },
      relationships: { app: { data: { type: 'apps', id: app.id } } },
    } })).data;
    console.log('Made the internal test group');
  }

  // The tester is the account owner. Their details stay out of the log.
  const { data: users } = await api('GET', 'users?filter[roles]=ACCOUNT_HOLDER');
  if (!users[0]) throw new Error('Could not find the account owner');
  const { username: email, firstName, lastName } = users[0].attributes;
  const { data: testers } = await api('GET', `betaGroups/${group.id}/betaTesters?limit=200`);
  if (testers.some((t) => (t.attributes.email || '').toLowerCase() === email.toLowerCase())) {
    console.log('The account owner is already a tester');
  } else {
    await api('POST', 'betaTesters', { data: {
      type: 'betaTesters',
      attributes: { email, firstName, lastName },
      relationships: { betaGroups: { data: [{ type: 'betaGroups', id: group.id }] } },
    } });
    console.log('Added the account owner as a tester; Apple emails the invitation');
  }
}

module.exports = { privateKey };

if (require.main === module) {
  const [, , command, arg] = process.argv;
  const commands = { check, prepare, upload, invite };
  if (!commands[command] || (!arg && command !== 'check')) {
    console.error('Usage: testflight.cjs check, prepare|upload ARCHIVE, or invite BUILD');
    process.exit(2);
  }
  Promise.resolve().then(() => commands[command](arg)).catch((e) => {
    console.error(`::error::${e.message}`);
    process.exit(1);
  });
}
