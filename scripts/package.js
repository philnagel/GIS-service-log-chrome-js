#!/usr/bin/env node

/**
 * Package script for GIS Service Log Browser Extension
 * Creates production-ready ZIP files for multiple browser stores
 * Automatically generates store-specific manifests before packaging
 * 
 * Usage:
 *   npm run package              # All stores (Chrome, Edge, Firefox)
 *   npm run package chrome       # Chrome Web Store only
 *   npm run package edge         # Microsoft Edge Store only
 *   npm run package firefox      # Firefox Add-ons only
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Read version from manifest.json
const manifestPath = path.join(__dirname, '..', 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const version = manifest.version;

// Base files to include in all packages
const baseFiles = [
  'background.js',
  'popup.html',
  'popup.js',
  'options.html',
  'options.js',
  'urllog.js',
  'icon-default-16.png',
  'icon-default-32.png',
  'icon-default-48.png',
  'icon-default-128.png',
  'icon-active-16.png',
  'icon-active-32.png',
  'icon-active-48.png',
  'icon-active-128.png',
  'license.txt',
  'README.md'
];

// Store configurations
const stores = {
  chrome: {
    name: 'Chrome Web Store',
    manifestFile: 'dist/manifest.chrome.json',
    outputFile: `gis-service-log-chrome-v${version}.zip`
  },
  edge: {
    name: 'Microsoft Edge Store',
    manifestFile: 'dist/manifest.edge.json',
    outputFile: `gis-service-log-edge-v${version}.zip`
  },
  firefox: {
    name: 'Firefox Add-ons',
    manifestFile: 'dist/manifest.firefox.json',
    outputFile: `gis-service-log-firefox-v${version}.zip`
  }
};

/**
 * Generate store-specific manifests
 */
function generateManifests() {
  console.log('🔨 Building store-specific manifests...\n');
  try {
    execSync('npm run build:manifests', {
      cwd: path.join(__dirname, '..'),
      stdio: 'inherit'
    });
    console.log('\n✓ Manifests built successfully\n');
  } catch (error) {
    console.error('❌ Error building manifests:', error.message);
    process.exit(1);
  }
}

/**
 * Check if zip command is available
 */
function checkZipCommand() {
  try {
    execSync('zip --version', { stdio: 'ignore' });
    return true;
  } catch (e) {
    console.error('❌ Error: "zip" command not found.');
    console.error('   Please install zip:');
    console.error('   - macOS: Already installed');
    console.error('   - Linux: sudo apt-get install zip');
    console.error('   - Windows: Install via Git Bash or WSL');
    process.exit(1);
  }
}

/**
 * Create package for a specific store
 */
function packageStore(storeName) {
  const store = stores[storeName];
  if (!store) {
    console.error(`❌ Unknown store: ${storeName}`);
    console.error(`   Valid stores: ${Object.keys(stores).join(', ')}`);
    process.exit(1);
  }

  const projectRoot = path.join(__dirname, '..');
  const distDir = path.join(projectRoot, 'dist');
  const outputPath = path.join(distDir, store.outputFile);
  const manifestPath = path.join(projectRoot, store.manifestFile);

  // Ensure dist directory exists
  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }

  // Verify store-specific manifest exists
  if (!fs.existsSync(manifestPath)) {
    console.error(`❌ Store manifest not found: ${store.manifestFile}`);
    console.error('   Run: npm run build:manifests');
    process.exit(1);
  }

  console.log(`📦 Packaging for ${store.name}...`);
  console.log(`   Version: ${version}`);
  console.log(`   Output: dist/${store.outputFile}\n`);

  // Check if all base files exist
  console.log('✓ Checking files...');
  const missingFiles = [];
  baseFiles.forEach(file => {
    const filePath = path.join(projectRoot, file);
    if (!fs.existsSync(filePath)) {
      missingFiles.push(file);
    }
  });

  if (missingFiles.length > 0) {
    console.error('❌ Missing files:');
    missingFiles.forEach(file => console.error(`   - ${file}`));
    process.exit(1);
  }

  console.log(`   Found ${baseFiles.length} base files`);
  console.log(`   Using manifest: ${path.basename(store.manifestFile)}\n`);

  // Remove old package if it exists
  if (fs.existsSync(outputPath)) {
    console.log('🗑️  Removing old package...');
    fs.unlinkSync(outputPath);
  }

  // Create ZIP file
  console.log('📦 Creating ZIP archive...');
  try {
    // Build file list: manifest goes in as manifest.json, plus all base files
    const filesToZip = ['manifest.json', ...baseFiles];
    const fileList = filesToZip.join(' ');

    // Create ZIP using native zip command (in project root, output to dist/)
    const zipCommand = `zip -q dist/${store.outputFile} ${fileList}`;
    execSync(zipCommand, {
      cwd: projectRoot,
      stdio: 'pipe'
    });

    // Verify ZIP was created
    if (!fs.existsSync(outputPath)) {
      throw new Error(`ZIP file not created at ${outputPath}`);
    }

    // Get file size
    const stats = fs.statSync(outputPath);
    const fileSizeKB = (stats.size / 1024).toFixed(2);

    console.log('✅ Package created successfully!');
    console.log(`   File: dist/${store.outputFile}`);
    console.log(`   Size: ${fileSizeKB} KB\n`);

    return true;
  } catch (error) {
    console.error('❌ Error creating package:', error.message);
    process.exit(1);
  }
}

/**
 * Create a temporary manifest.json pointing to the store-specific version
 */
function setupManifestForZip(storeName, projectRoot) {
  const store = stores[storeName];
  const backupPath = path.join(projectRoot, 'manifest.json.bak');
  const manifestPath = path.join(projectRoot, 'manifest.json');

  // Backup original manifest
  if (!fs.existsSync(backupPath)) {
    fs.copyFileSync(manifestPath, backupPath);
  }

  // Copy store-specific manifest as manifest.json
  const storeManifestPath = path.join(projectRoot, store.manifestFile);
  fs.copyFileSync(storeManifestPath, manifestPath);
}

/**
 * Restore original manifest.json
 */
function restoreManifest(projectRoot) {
  const backupPath = path.join(projectRoot, 'manifest.json.bak');
  const manifestPath = path.join(projectRoot, 'manifest.json');

  if (fs.existsSync(backupPath)) {
    fs.copyFileSync(backupPath, manifestPath);
    fs.unlinkSync(backupPath);
  }
}

/**
 * Main entry point
 */
function main() {
  const args = process.argv.slice(2);
  const projectRoot = path.join(__dirname, '..');

  // Determine target stores
  let targetStores = Object.keys(stores);

  if (args.length > 0) {
    targetStores = args.filter(arg => stores[arg]);
    if (targetStores.length === 0) {
      console.error('❌ Invalid store argument');
      console.error(`   Valid stores: ${Object.keys(stores).join(', ')}`);
      process.exit(1);
    }
  }

  // Check for zip command
  checkZipCommand();

  // Generate manifests first
  generateManifests();

  // Create packages for each store
  console.log('═'.repeat(70));
  console.log('📦 CREATING STORE PACKAGES\n');
  console.log('Generating packages for the following stores:\n');

  targetStores.forEach((storeName, index) => {
    const store = stores[storeName];
    console.log(`${index + 1}. ${store.name}`);
  });
  console.log();

  targetStores.forEach(storeName => {
    const store = stores[storeName];

    // Setup store-specific manifest
    setupManifestForZip(storeName, projectRoot);

    try {
      packageStore(storeName);
    } finally {
      // Restore original manifest
      restoreManifest(projectRoot);
    }
  });

  // Final summary
  console.log('═'.repeat(70));
  console.log('✅ PACKAGING COMPLETE!\n');
  console.log('Generated packages:\n');

  targetStores.forEach(storeName => {
    const store = stores[storeName];
    const zipPath = path.join(projectRoot, 'dist', store.outputFile);
    if (fs.existsSync(zipPath)) {
      const stats = fs.statSync(zipPath);
      const sizeKB = (stats.size / 1024).toFixed(2);
      console.log(`  ✓ dist/${store.outputFile} (${sizeKB} KB)`);
      console.log(`    → Submit to: ${store.name}`);
    }
  });

  console.log('\n' + '═'.repeat(70));
  console.log('\n📤 Ready for store submissions!\n');
  console.log('Next steps:');
  console.log('  1. Review each ZIP file in dist/');
  console.log('  2. Upload to corresponding store');
  console.log('  3. Include release notes about token detection feature\n');
  console.log('For detailed instructions, see: STORE_SUBMISSION_GUIDE.md\n');
}

// Run main function
main();
