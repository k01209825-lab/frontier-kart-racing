// Frontier Kart Racing - Embed Custom Windows Icon & Metadata into Built .exe via rcedit
'use strict';

const path = require('path');
const fs = require('fs');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const exeName = `${context.packager.appInfo.productFilename}.exe`;
  const exePath = path.join(context.appOutDir, exeName);
  const iconPath = path.join(context.packager.projectDir, 'build', 'icon.ico');

  if (!fs.existsSync(exePath) || !fs.existsSync(iconPath)) {
    return;
  }

  const { rcedit } = await import('rcedit');
  await rcedit(exePath, {
    icon: iconPath,
    'file-version': '1.0.0',
    'product-version': '1.0.0',
    'version-string': {
      ProductName: 'Frontier Kart Racing',
      FileDescription: 'Frontier Kart Racing — 3D Arcade Kart Adventure',
      CompanyName: 'Frontier Kart Racing',
      LegalCopyright: 'Copyright © 2026 Frontier Kart Racing',
      OriginalFilename: 'Frontier Kart Racing.exe'
    }
  });
  console.log(`  • embedded custom icon & metadata via rcedit -> ${exePath}`);
};
