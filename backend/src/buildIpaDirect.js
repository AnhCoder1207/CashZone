import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const distDir = 'C:\\laragon\\www\\recashvn\\frontend\\dist';
const iosAppDir = 'C:\\laragon\\www\\recashvn\\frontend\\ios\\App\\App';
const downloadDir = 'C:\\laragon\\www\\recashvn\\frontend\\public\\download';
const tempDir = path.join(downloadDir, 'temp_ipa');
const payloadDir = path.join(tempDir, 'Payload');
const appDir = path.join(payloadDir, 'CashZone.app');

if (!fs.existsSync(downloadDir)) fs.mkdirSync(downloadDir, { recursive: true });

// Clean previous build
try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
fs.mkdirSync(appDir, { recursive: true });

// 1. Copy Info.plist
fs.copyFileSync(path.join(iosAppDir, 'Info.plist'), path.join(appDir, 'Info.plist'));

// 2. Copy capacitor.config.json
const capConfigPath = path.join(iosAppDir, 'capacitor.config.json');
if (fs.existsSync(capConfigPath)) {
  fs.copyFileSync(capConfigPath, path.join(appDir, 'capacitor.config.json'));
} else {
  fs.writeFileSync(path.join(appDir, 'capacitor.config.json'), JSON.stringify({
    appId: 'vn.cashzone.app',
    appName: 'CashZone - Hoàn Tiền Đa Sàn',
    webDir: 'public',
    server: { url: 'https://cashzone.vn', cleartext: true }
  }, null, 2));
}

// 3. Copy web assets (public folder)
const publicDir = path.join(appDir, 'public');
fs.mkdirSync(publicDir, { recursive: true });

function copyRecursiveSync(src, dest) {
  const exists = fs.existsSync(src);
  const stats = exists && fs.statSync(src);
  const isDirectory = exists && stats.isDirectory();
  if (isDirectory) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    fs.readdirSync(src).forEach((childItemName) => {
      copyRecursiveSync(path.join(src, childItemName), path.join(dest, childItemName));
    });
  } else {
    fs.copyFileSync(src, dest);
  }
}

copyRecursiveSync(distDir, publicDir);

// 4. Zip Payload into CashZone-iOS-v1.0.ipa
const tempZipPath = path.join(downloadDir, 'CashZone-iOS-v1.0.zip');
const ipaTargetPath = path.join(downloadDir, 'CashZone-iOS-v1.0.ipa');
try { fs.unlinkSync(tempZipPath); } catch {}
try { fs.unlinkSync(ipaTargetPath); } catch {}

console.log('Compressing Payload into CashZone-iOS-v1.0.ipa for ESign...');
execSync(`powershell -Command "Compress-Archive -Path '${tempDir}\\Payload' -DestinationPath '${tempZipPath}' -Force"`, { stdio: 'inherit' });
fs.renameSync(tempZipPath, ipaTargetPath);

// Clean temp
try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}

const stats = fs.statSync(ipaTargetPath);
console.log('SUCCESS! Created ESign IPA at:', ipaTargetPath);
console.log('IPA File Size:', (stats.size / (1024 * 1024)).toFixed(2) + ' MB');
