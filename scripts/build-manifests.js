#!/usr/bin/env node

/**
 * Build process to generate store-specific manifest files
 * 
 * This script generates different manifest.json files for different browser stores:
 * - Chrome Web Store: Uses service_worker (MV3)
 * - Microsoft Edge Store: Uses service_worker (MV3)
 * - Firefox Add-ons: Uses background.scripts (older format)
 * 
 * Usage:
 *   npm run build:manifests          # Generate all manifests
 *   npm run build:manifests chrome   # Generate only Chrome manifest
 *   npm run build:manifests firefox  # Generate only Firefox manifest
 */

const fs = require('fs');
const path = require('path');

// Base manifest path
const baseManifestPath = path.join(__dirname, '..', 'manifest.json');
const distDir = path.join(__dirname, '..', 'dist');

// Ensure dist directory exists
if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
}

// Read the base manifest
const baseManifest = JSON.parse(fs.readFileSync(baseManifestPath, 'utf8'));

/**
 * Chrome/Edge manifest (MV3 with service_worker)
 */
function generateChromeManifest() {
    const manifest = JSON.parse(JSON.stringify(baseManifest)); // Deep copy

    // Chrome/Edge: Keep service_worker only
    manifest.background = {
        "service_worker": "background.js"
    };

    return manifest;
}

/**
 * Firefox manifest (MV3 with background.scripts)
 */
function generateFirefoxManifest() {
    const manifest = JSON.parse(JSON.stringify(baseManifest)); // Deep copy

    // Firefox: Use background.scripts instead of service_worker
    manifest.background = {
        "scripts": ["background.js"]
    };

    return manifest;
}

/**
 * Write manifest to file
 */
function writeManifest(filename, manifest) {
    const filepath = path.join(distDir, filename);
    fs.writeFileSync(filepath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    console.log(`✓ Generated ${filename}`);
}

/**
 * Main build function
 */
function build(target = 'all') {
    console.log('Building store-specific manifests...\n');

    try {
        if (target === 'all' || target === 'chrome') {
            writeManifest('manifest.chrome.json', generateChromeManifest());
        }

        if (target === 'all' || target === 'edge') {
            writeManifest('manifest.edge.json', generateChromeManifest());
        }

        if (target === 'all' || target === 'firefox') {
            writeManifest('manifest.firefox.json', generateFirefoxManifest());
        }

        console.log(`\n✓ Build complete!`);
        console.log(`\nGenerated files in ${distDir}:`);
        console.log('  - manifest.chrome.json   (for Chrome Web Store)');
        console.log('  - manifest.edge.json     (for Microsoft Edge Store)');
        console.log('  - manifest.firefox.json  (for Firefox Add-ons)');
        console.log('\nUsage:');
        console.log('  1. Copy the appropriate manifest.json to your store submission');
        console.log('  2. Or use in your build pipeline to generate store-specific packages');

    } catch (error) {
        console.error('✗ Error building manifests:', error.message);
        process.exit(1);
    }
}

// Get target from command line arguments
const target = process.argv[2] || 'all';
const validTargets = ['all', 'chrome', 'edge', 'firefox'];

if (!validTargets.includes(target)) {
    console.error(`Invalid target: ${target}`);
    console.error(`Valid targets: ${validTargets.join(', ')}`);
    process.exit(1);
}

build(target);
