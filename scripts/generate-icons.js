const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

// Sizes needed for PWA
const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const masterIcon = path.join(__dirname, '..', 'mobile', 'assets', 'icon.png');
const outputDir = path.join(__dirname, '..', 'frontend', 'public', 'icons');

async function generateIcons() {
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  for (const size of sizes) {
    const filename = `icon-${size}x${size}.png`;
    await sharp(masterIcon)
      .resize(size, size)
      .png()
      .toFile(path.join(outputDir, filename));
    console.log(`✓ Created ${filename}`);
  }

  // Also generate apple-touch-icon (180x180)
  await sharp(masterIcon)
    .resize(180, 180)
    .png()
    .toFile(path.join(outputDir, 'apple-icon-180x180.png'));
  console.log('✓ Created apple-icon-180x180.png');

  console.log('\n✅ All PWA icons generated successfully from master logo!');
}

generateIcons().catch(console.error);