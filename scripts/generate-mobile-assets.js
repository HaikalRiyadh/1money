const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const assetsDir = path.join(__dirname, '..', 'mobile', 'assets');
const masterIcon = path.join(assetsDir, 'icon.png');

async function generateMobileAssets() {
  if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

  if (!fs.existsSync(masterIcon)) {
    console.error('Master icon not found at', masterIcon);
    return;
  }

  // adaptive-icon.png (1024x1024)
  await sharp(masterIcon)
    .resize(1024, 1024)
    .png()
    .toFile(path.join(assetsDir, 'adaptive-icon.png'));
  console.log('✓ Created adaptive-icon.png');

  // splash.png (1024x1024)
  await sharp(masterIcon)
    .resize(1024, 1024)
    .png()
    .toFile(path.join(assetsDir, 'splash.png'));
  console.log('✓ Created splash.png');

  console.log('\n✅ Semua aset mobile berhasil dibuat di mobile/assets/');
}

generateMobileAssets().catch(console.error);