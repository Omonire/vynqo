// Shared browser launcher for the poster and video render scripts.
// On a normal machine: `npx playwright install chromium` is enough.
// On a minimal Linux box without X/nss/atk libraries, put the libraries in /tmp/chlibs
// (see Advertisement/README.md). These files are used only when they exist.
import fs from 'node:fs';
import { chromium } from 'playwright';

const LIB_DIR = '/tmp/chlibs/root/usr/lib/x86_64-linux-gnu';
const FONTS_CONF = '/tmp/chlibs/fonts.conf';

export function browserEnv() {
  const env = { ...process.env };
  if (fs.existsSync(LIB_DIR)) env.LD_LIBRARY_PATH = [LIB_DIR, env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  if (fs.existsSync(FONTS_CONF)) env.FONTCONFIG_FILE = FONTS_CONF;
  return env;
}

export function launchBrowser() {
  return chromium.launch({ env: browserEnv() });
}
