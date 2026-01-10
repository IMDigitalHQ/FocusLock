/**
 * Version Synchronization Script
 * Auto-increments version and updates all files
 */

import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

// Read version from version.ts
const versionFilePath = join(rootDir, 'lib', 'version.ts');
const versionContent = readFileSync(versionFilePath, 'utf-8');
const versionMatch = versionContent.match(/export const APP_VERSION = '([^']+)'/);

if (!versionMatch) {
  console.error('❌ Could not find APP_VERSION in version.ts');
  process.exit(1);
}

// Parse and increment version
const currentVersion = versionMatch[1];
const [major, minor, patch] = currentVersion.split('.').map(Number);
const newVersion = `${major}.${minor}.${patch + 1}`;

console.log(`📦 Incrementing version: ${currentVersion} → ${newVersion}`);

// Update version.ts with new version
let updatedVersionContent = versionContent.replace(
  /export const APP_VERSION = '[^']+'/,
  `export const APP_VERSION = '${newVersion}'`
);

updatedVersionContent = updatedVersionContent.replace(
  /export const CACHE_VERSION = '[^']+'/,
  `export const CACHE_VERSION = 'v${newVersion}'`
);

writeFileSync(versionFilePath, updatedVersionContent, 'utf-8');
console.log('✅ Updated lib/version.ts');

// Update service worker
const swPath = join(rootDir, 'public', 'service-worker.js');
let swContent = readFileSync(swPath, 'utf-8');
swContent = swContent.replace(
  /const APP_VERSION = '[^']+'/,
  `const APP_VERSION = '${newVersion}'`
);
swContent = swContent.replace(
  /const CACHE_VERSION = '[^']+'/,
  `const CACHE_VERSION = 'v${newVersion}'`
);
writeFileSync(swPath, swContent, 'utf-8');
console.log('✅ Updated public/service-worker.js');

// Update package.json
const packagePath = join(rootDir, 'package.json');
const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
packageJson.version = newVersion;
writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n', 'utf-8');
console.log('✅ Updated package.json');

// Update manifest.json (if exists)
const manifestPath = join(rootDir, 'manifest.json');
try {
  const manifestJson = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  manifestJson.version = newVersion;
  writeFileSync(manifestPath, JSON.stringify(manifestJson, null, 2) + '\n', 'utf-8');
  console.log('✅ Updated manifest.json');
} catch (error) {
  console.log('⚠️  manifest.json not found or invalid, skipping');
}

console.log(`\n🎉 Version ${newVersion} synchronized successfully!`);
