// The sign-in plugin (@capgo/capacitor-social-login) always asks Xcode for the
// Facebook and Google SDKs, and its own `providers` setting only covers
// CocoaPods, not Swift packages. On iPhone the game offers Sign in with Apple
// only, so this takes both SDKs out of the plugin's Swift package. The plugin's
// Swift code compiles without them (every use is behind #if canImport).
// On Android, `SocialLogin.providers` in capacitor.config.json leaves Facebook out.
//
// Runs by itself before every `npx cap sync` (capacitor:sync:before).
const fs = require('node:fs');
const path = require('node:path');

const file = path.join(__dirname, 'node_modules/@capgo/capacitor-social-login/Package.swift');
const before = fs.readFileSync(file, 'utf8');
const after = before
  .split('\n')
  .filter((line) => !/facebook-ios-sdk|GoogleSignIn-iOS/.test(line))
  .join('\n');

// Stop rather than ship an SDK the privacy answers do not mention.
if (/^(?!\s*\/\/).*(facebook|FBSDK|GoogleSignIn)/im.test(after)) {
  throw new Error('trim-ios-sdks: the sign-in plugin changed its Package.swift; update app/trim-ios-sdks.cjs.');
}
if (after !== before) fs.writeFileSync(file, after);
console.log('Sign-in plugin: Facebook and Google SDKs left out of the iPhone app');
