import { chromium } from 'playwright-extra';
import stealth from 'puppeteer-extra-plugin-stealth';
import { Mutex } from 'async-mutex';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

chromium.use(stealth());

let browser = null;
let context = null;
let affiliatePage = null;
const mutex = new Mutex();
let keepAliveInterval = null;

export async function initTiktokBrowser() {
  try {
    console.log('[TikTok Engine] Khoi dong trinh duyet ngam...');
    
    browser = await chromium.launch({ 
      headless: true, 
      proxy: {
        server: 'http://103.157.204.29:17833',
        username: 'vcpt6sne',
        password: 'CmLpgk3llFoBAw83'
      },
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled', '--headless=new'
      ]
    });

    const cookiePath = path.join(__dirname, '../../cookies/tiktok_cookie.json');
    let cookies = [];
    if (fs.existsSync(cookiePath)) {
      const cookiesStr = fs.readFileSync(cookiePath, 'utf8').replace(/^\uFEFF/, '');
      cookies = JSON.parse(cookiesStr).map(c => {
        let sameSite = c.sameSite;
        if (sameSite === 'no_restriction' || sameSite === null) sameSite = 'None';
        else if (sameSite === 'lax') sameSite = 'Lax';
        else if (sameSite === 'strict') sameSite = 'Strict';
        return { ...c, sameSite };
      });
    } else {
      console.warn('[TikTok Engine] Khong tim thay file cookie:', cookiePath);
    }

    context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
      viewport: { width: 1280, height: 720 }
    });

    if (cookies.length > 0) {
      await context.addCookies(cookies);
      console.log('[TikTok Engine] Da nap Cookie thanh cong.');
    }

    affiliatePage = await context.newPage();
    console.log('[TikTok Engine] Dang mo trang TikTok Affiliate (Tab treo)...');
    
    await affiliatePage.goto('https://affiliate.tiktok.com/connection/creator?enter_from=affiliate_center', { 
      waitUntil: 'networkidle', 
      timeout: 60000 
    });

    console.log('[TikTok Engine] Da treo Tab Affiliate san sang nhan Request!');

    keepAliveInterval = setInterval(async () => {
      console.log('[TikTok Engine] Thuc hien Auto-KeepAlive...');
      await mutex.runExclusive(async () => {
        try {
          if (affiliatePage) {
            await affiliatePage.reload({ waitUntil: 'networkidle' });
            console.log('[TikTok Engine] Keep-Alive thanh cong.');
          }
        } catch (e) {
          console.error('[TikTok Engine] Loi Keep-Alive:', e.message);
        }
      });
    }, 30 * 60 * 1000);

  } catch (error) {
    console.error('[TikTok Engine] Loi khoi tao Browser:', error);
  }
}

export async function convertLink(originalUrl) {
  if (!affiliatePage) {
    throw new Error('TikTok Engine chua san sang.');
  }

  const release = await mutex.acquire();
  console.log(`[TikTok Engine] Dang xu ly link: ${originalUrl}`);

  try {
    const currentUrl = affiliatePage.url();
    if (currentUrl.includes('login') || currentUrl.includes('errorpage')) {
      await affiliatePage.goto('https://affiliate.tiktok.com/connection/creator?enter_from=affiliate_center', { waitUntil: 'networkidle' });
      await affiliatePage.waitForTimeout(2000);
      if (affiliatePage.url().includes('login') || affiliatePage.url().includes('errorpage')) {
        throw new Error('Cookie TikTok da chet hoac IP bi chan (ErrorPage).');
      }
    }

    const inputSelector = 'input[placeholder*="URL"], input[placeholder*="link"], input[type="text"]';
    await affiliatePage.waitForSelector(inputSelector, { timeout: 10000 });
    
    await affiliatePage.click(inputSelector, { clickCount: 3 });
    await affiliatePage.keyboard.press('Backspace');
    await affiliatePage.fill(inputSelector, originalUrl);
    await affiliatePage.keyboard.press('Enter');
    
    await affiliatePage.waitForTimeout(1500); 

    const links = await affiliatePage.evaluate(() => {
      return Array.from(document.querySelectorAll('a, span, div, input'))
        .map(el => el.value || el.innerText || el.textContent)
        .filter(text => text && text.includes('vt.tiktok.com'));
    });

    if (links && links.length > 0) {
      const affiliateLink = links[0].match(/https:\/\/vt\.tiktok\.com\/[a-zA-Z0-9]+\/?/)[0];
      console.log(`[TikTok Engine] Tao link thanh cong: ${affiliateLink}`);
      return affiliateLink;
    } else {
      throw new Error('Khong tim thay link affiliate sau khi tao.');
    }

  } catch (error) {
    console.error('[TikTok Engine] Loi tao link:', error.message);
    throw error;
  } finally {
    release();
  }
}

export async function closeBrowser() {
  if (keepAliveInterval) clearInterval(keepAliveInterval);
  if (browser) await browser.close();
  console.log('[TikTok Engine] Da dong Browser.');
}
