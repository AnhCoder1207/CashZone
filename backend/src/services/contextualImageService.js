import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOCAL_COVERS_DIR = path.join(__dirname, '../../public/blog_covers');
const AUTOBLOG_UPLOADS_DIR = 'C:\\laragon\\www\\autoblog\\uploads';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const JUNK_IMAGE_PATTERNS = [
  'logo',
  'icon',
  'avatar',
  'favicon',
  'sprite',
  'banner-ads',
  '1x1',
  'pixel',
  'spacer',
  'blank',
  'watermark',
  'placeholder',
  'shutterstock',
  'istockphoto',
  'depositphotos',
  '123rf',
  'dreamstime',
  'alamy',
  'gettyimages',
  'among-us',
  'amongus',
  'among_us',
  'impostor',
  'meme',
  'cartoon',
  'anime',
  'manga',
  'clipart',
  'sticker',
  'emoji',
  'roblox',
  'minecraft',
  'fortnite',
  'genshin',
  'crunchyroll',
  'fandom',
  'wikia',
  'deviantart',
  'pinterest',
  'redd.it',
  'imgur.com',
  'giphy',
  'tenor',
  'knowyourmeme',
  'sodo',
  'bieudo',
  'infographic',
  'flowchart',
  '.svg',
  '.gif',
];

/**
 * Bộ sưu tập ảnh HD chuẩn chủ đề (Unsplash Photography) để đảm bảo 100% đúng ngữ cảnh,
 * tuyệt đối không bao giờ lấy nhầm ảnh hoạt hình, meme hay ảnh rác báo lá cải.
 */
const TOPIC_VISUAL_CLUSTERS = [
  {
    id: 'cashzone_app_fintech',
    regex: /tải.*cashzone|cài đặt.*cashzone|app cashzone|\.apk\b|bắt link hoàn tiền|hoàn tiền tự động|cashzone v2\./i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1551650975-87deedd944c3?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1616077168079-7e09a677fb2c?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1526628953301-3e589a6a8b74?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'audio_smartwatch',
    regex: /tai nghe|earbuds|airpods|true wireless|loa bluetooth|watch|smartwatch|đồng hồ thông minh/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'smartphone_mobile',
    regex: /iphone|samsung|xiaomi|oppo|huawei|vivo|realme|smartphone|điện thoại|\bios\b|android/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'laptop_ai_tech',
    regex: /macbook|laptop|ipad|tablet|siri|openai|chatgpt|gemini|nvidia|trí tuệ nhân tạo|\bai\b|công nghệ|ps5|pubg|gta|kính.*xr/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'agriculture_farm_export',
    regex: /thaco agri|trần bá dương|chuối|nông sản|thu hoạch|khoai mì|sầu riêng|cà phê.*xuất khẩu|nông nghiệp/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1574943320219-553eb213f72d?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1595855759920-86582396756a?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'coffee_tea_drinks',
    regex: /cà phê|\btrà\b|trà sữa|highlands|starbucks|matcha|saffron/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1564890369478-c89ca6d9cde9?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'kitchen_home_appliances',
    regex: /gia dụng|nồi chiên|máy hút ẩm|robot hút bụi|máy lọc không khí|tủ lạnh|máy giặt|điều hòa|máy lạnh|nhà bếp|bếp từ|máy rửa bát/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'home_living_room',
    regex: /phòng trọ|nội thất|decor|dọn nhà|phòng ngủ|sắp xếp nhà/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'sports_football',
    regex: /real madrid|barcelona|man city|man utd|arsenal|liverpool|chelsea|bayern|psg|la liga|premier league|champions league|world cup|v-league|bóng đá|hlv|mourinho|ronaldo|messi|neymar|lineker|cầu thủ|sân cỏ|thể thao|tennis|cầu lông|nhận định.*\bvs\b|cúp nhà vua|trận đấu/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'entertainment_cinema_music',
    regex: /phim|điện ảnh|hoa ngữ|phim truyền hình|diễn viên|ca sĩ|concert|showbiz|nhạc|album|\bmv\b|nữ thần|mưa bóng mây|trời đổ bóng mây|tùng dương|trương ngọc ánh|dương siêu việt|tự long|nsnd|giải trí|netflix/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'auto_transport',
    regex: /ô tô|xe máy|xe điện|vinfast|honda|yamaha|toyota|hyundai|kia\b|mazda|mercedes|bmw\b|lái xe|bằng lái|đăng kiểm/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'beauty_fashion',
    regex: /mỹ phẩm|kem chống nắng|son môi|skincare|dưỡng da|serum|sữa rửa mặt|tẩy trang|thời trang|áo khoác|phối đồ|nước hoa|làm đẹp|giày|túi xách/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'travel_airport_transport',
    regex: /sân bay|máy bay|vé máy bay|hàng không|airbus|boeing|long thành|du lịch|khách sạn|resort|đà lạt|phú quốc|nha trang|đà nẵng|sapa|vũng tàu|hạ long|traveloka|klook|đường sắt|tàu hỏa|cao tốc|xe khách/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'gold_oil_macro',
    regex: /giá vàng|vàng miếng|vàng nhẫn|vàng sjc|mua vàng|dầu thô|giá dầu|xăng dầu|kim loại quý/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1610375461246-83df859d849d?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1589758438368-0ad531db3366?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1642543492481-44e81e3914a7?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'bank_cards',
    regex: /thẻ ngân hàng|thẻ tín dụng|credit card|mở thẻ|so sánh thẻ|mbbank|vpbank|techcombank|vib\b|tpbank|cake|acb\b|vietcombank|bidv|vietinbank|sacombank|hdbank|thẻ hoàn tiền|tài khoản số đẹp|muji.*thẻ/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1556742111-a301076d9d18?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1601597111158-2fceff292cdc?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1556742502-ec7c0e9f34b1?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'law_policy_news',
    regex: /thông tư|nghị định|\bluật\b|bộ quốc phòng|bộ tài chính|bảo hiểm xã hội|trợ cấp|quân đội|xử phạt|pháp luật|chính sách|quy định mới/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1521791055366-0d553872125f?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1575505586569-646b2ca898fc?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'ecommerce_shopping',
    regex: /tiktok shop|shopee|lazada|tiki|tmđt|thương mại điện tử|săn sale|mã giảm giá|voucher|flash sale|mua sắm|freeship|giỏ hàng|11\.11|12\.12|10\.10|black friday|so sánh & lựa chọn|gói.*vip/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1556740758-90de374c12ad?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1513094735237-8f2714d57c13?auto=format&fit=crop&w=1280&q=85',
    ],
  },
  {
    id: 'central_bank_usd_finance',
    regex: /nhnn|ngân hàng|tỷ giá|\busd\b|lãi suất|tiền gửi tiết kiệm|gửi tiết kiệm|chứng khoán|cổ phiếu|dow jones|vn-index|hpg|tỉ phú|tỷ phú|trần đình long|kinh tế|lạm phát|tài chính|cổ tức|ecb|thặng dư|xuất khẩu|ví tiền số|binance|crypto|bitcoin|trầm bê|cổ phần/i,
    bingQueries: [],
    curatedUrls: [
      'https://images.unsplash.com/photo-1580519542036-c47de6196ba5?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1621416894569-0f39ed31d247?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1280&q=85',
      'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=1280&q=85',
    ],
  },
];

const DEFAULT_CURATED_URLS = [
  'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1280&q=85',
  'https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=1280&q=85',
  'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1280&q=85',
  'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1280&q=85',
  'https://images.unsplash.com/photo-1556740758-90de374c12ad?auto=format&fit=crop&w=1280&q=85',
  'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1280&q=85',
];

export function classifyVisualTopic(title = '') {
  const clean = String(title || '').toLowerCase();
  for (const cluster of TOPIC_VISUAL_CLUSTERS) {
    if (cluster.regex.test(clean)) {
      return cluster;
    }
  }
  return null;
}

function isCleanImageUrl(url = '') {
  if (!url || !url.startsWith('http')) return false;
  const lower = url.toLowerCase();
  if (JUNK_IMAGE_PATTERNS.some((p) => lower.includes(p))) return false;
  return true;
}

/**
 * Rút gọn tiêu đề bài viết thành cụm từ khóa tìm kiếm ảnh sắc nét, sát chủ đề nhất
 */
export function buildImageSearchQuery(title = '', extraContext = '') {
  const cluster = classifyVisualTopic(`${title} ${extraContext}`);
  if (cluster && cluster.bingQueries?.length > 0) {
    return cluster.bingQueries[0];
  }

  let s = String(title || '')
    .replace(/\|.*$/g, '')
    .replace(/[:?!""''()[\]–—,&-]/g, ' ');

  const stopPhrases = [
    'tuyệt chiêu',
    'bí quyết',
    'bí kíp',
    'cẩm nang',
    'hướng dẫn',
    'tổng hợp',
    'mới nhất',
    'hôm nay',
    'chi tiết',
    'toàn tập',
    'từ a đến z',
    'từ a z',
    'đáng mua nhất',
    'bán chạy nhất',
    'nhận hoàn tiền khủng',
    'nhận hoàn tiền',
    'hoàn tiền khủng',
    'cực mượt',
    'cho gen z',
    'cùng gen z',
    'tiết kiệm tối đa',
    'phân tích',
    'kịch bản nào',
    'review',
    'đánh giá',
    'so sánh',
    'top 10',
    'top 12',
    'top 6',
    'top 5',
    'top 4',
    '15 mẹo',
    'mẹo',
    'cách',
  ];

  let lower = ' ' + s.toLowerCase().replace(/\s+/g, ' ') + ' ';
  for (const p of stopPhrases) {
    lower = lower.split(` ${p} `).join(' ');
  }
  lower = lower.replace(/\b(2024|2025|2026|2027)\b/gi, ' ');
  const words = lower.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).slice(0, 6).join(' ');
  return `${words} ${extraContext} photography`.trim() || title;
}

/**
 * Tìm kiếm danh sách URL ảnh HD chuẩn chủ đề (Kết hợp Curated Topic Unsplash + Bing Photography đã lọc sạch ảnh rác)
 */
export async function searchHighResImagesByTitle(rawTitle = '', count = 8, skipUrls = []) {
  const skipSet = new Set(skipUrls);
  const cluster = classifyVisualTopic(rawTitle);
  const foundUrls = [];

  // Chỉ sử dụng kho ảnh Curated HD Unsplash đã kiểm duyệt theo chủ đề — tuyệt đối không cào ảnh rác Bing
  const curatedPool = cluster?.curatedUrls || DEFAULT_CURATED_URLS;
  for (const cUrl of curatedPool) {
    if (!skipSet.has(cUrl) && !foundUrls.includes(cUrl)) {
      foundUrls.push(cUrl);
    }
  }
  if (foundUrls.length < count) {
    for (const fallbackUrl of DEFAULT_CURATED_URLS) {
      if (!skipSet.has(fallbackUrl) && !foundUrls.includes(fallbackUrl)) {
        foundUrls.push(fallbackUrl);
      }
    }
  }

  return foundUrls.slice(0, Math.max(count, foundUrls.length));
}

/**
 * Tải ảnh từ URL về máy chủ (kiểm tra dung lượng >= 15KB và đúng định dạng JPEG/PNG/WebP thực tế qua magic bytes)
 */
export async function downloadVerifiedImage(imageUrl, destFilePath) {
  const res = await fetch(imageUrl, {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'image/jpeg,image/png,image/webp,*/*;q=0.8',
      'Referer': new URL(imageUrl).origin + '/',
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.startsWith('image/') || contentType.includes('svg') || contentType.includes('gif') || contentType.includes('avif')) {
    throw new Error(`Invalid content-type: ${contentType}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Loại bỏ ảnh lỗi/icon quá nhỏ (< 15KB)
  if (buffer.length < 15 * 1024) {
    throw new Error(`Image too small (${buffer.length} bytes)`);
  }

  // Kiểm tra magic bytes chuẩn JPEG (FF D8 FF), PNG (89 50 4E 47) hoặc WebP (RIFF...WEBP)
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp = buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP';
  if (!isJpeg && !isPng && !isWebp) {
    throw new Error('Invalid image magic bytes (not JPEG/PNG/WebP)');
  }

  const dir = path.dirname(destFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(destFilePath, buffer);

  // Đồng bộ bản sao sang thư mục uploads của AutoBlog nếu tồn tại
  try {
    if (fs.existsSync(AUTOBLOG_UPLOADS_DIR)) {
      const autoblogCopy = path.join(AUTOBLOG_UPLOADS_DIR, path.basename(destFilePath));
      if (!fs.existsSync(autoblogCopy)) {
        fs.writeFileSync(autoblogCopy, buffer);
      }
    }
  } catch (_) {}

  return true;
}

/**
 * Tìm và tải ảnh bìa (Cover Image) chuẩn SEO sát với tiêu đề bài viết
 */
export async function fetchAndSaveContextualCover(title, slug = '', variantIndex = 0) {
  const safeSlug = String(slug || title)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 55);

  const candidates = await searchHighResImagesByTitle(title, 10);
  if (!candidates.length) return null;

  // Deterministic offset theo tiêu đề + variantIndex để các bài cùng chủ đề không bị trùng y hệt 1 ảnh
  const titleHashNum = crypto
    .createHash('md5')
    .update(String(title || ''))
    .digest()[0];
  const startIdx = (titleHashNum + Number(variantIndex || 0)) % candidates.length;

  const ordered = [
    ...candidates.slice(startIdx),
    ...candidates.slice(0, startIdx),
  ];

  for (const imgUrl of ordered) {
    try {
      const hash = crypto.createHash('md5').update(imgUrl).digest('hex').slice(0, 6);
      const fileName = `seo_${safeSlug}_${hash}.jpg`;
      const destPath = path.join(LOCAL_COVERS_DIR, fileName);

      await downloadVerifiedImage(imgUrl, destPath);
      return `/blog_covers/${fileName}`;
    } catch (_) {
      // Thử ứng viên tiếp theo
    }
  }

  return null;
}

/**
 * Tự động chèn 2 ảnh minh họa HD sát ngữ cảnh vào các phần <h2> trong bài viết nếu bài viết ít ảnh
 */
export async function injectContextualInlineImages(contentHtml = '', title = '', slug = '', maxInlineImages = 2) {
  if (!contentHtml) return contentHtml;

  const existingImgCount = (contentHtml.match(/<img\b[^>]*>/gi) || []).length;
  if (existingImgCount >= maxInlineImages) {
    return contentHtml;
  }

  const h2Matches = [...contentHtml.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)];
  if (h2Matches.length === 0) return contentHtml;

  const needed = Math.min(maxInlineImages - existingImgCount, h2Matches.length);
  const usedUrls = [];
  let updatedHtml = contentHtml;
  let injected = 0;

  for (let i = 0; i < h2Matches.length && injected < needed; i++) {
    const fullH2 = h2Matches[i][0];
    const h2Text = h2Matches[i][1].replace(/<[^>]+>/g, '').trim();
    if (!h2Text || h2Text.length < 5) continue;

    const searchQuery = `${title} ${h2Text}`;
    const candidates = await searchHighResImagesByTitle(searchQuery, 8, usedUrls);
    // Offset bằng i + 1 để khác ảnh bìa
    const rotated = [
      ...candidates.slice((i + 1) % Math.max(1, candidates.length)),
      ...candidates.slice(0, (i + 1) % Math.max(1, candidates.length)),
    ];

    let savedLocalUrl = null;
    for (const candidateUrl of rotated) {
      if (usedUrls.includes(candidateUrl)) continue;
      try {
        const hash = crypto.createHash('md5').update(candidateUrl).digest('hex').slice(0, 6);
        const safeSlug = String(slug || 'post').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
        const fileName = `inline_${safeSlug}_${i + 1}_${hash}.jpg`;
        const destPath = path.join(LOCAL_COVERS_DIR, fileName);

        await downloadVerifiedImage(candidateUrl, destPath);
        savedLocalUrl = `/blog_covers/${fileName}`;
        usedUrls.push(candidateUrl);
        break;
      } catch (_) {}
    }

    if (savedLocalUrl) {
      const altText = `${h2Text} - ${title}`.replace(/"/g, '&quot;');
      const figureHtml = `\n<figure class="my-6 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 shadow-sm">
  <img src="${savedLocalUrl}" alt="${altText}" loading="lazy" class="w-full max-h-[420px] object-cover" />
  <figcaption class="px-4 py-2.5 text-center text-xs text-slate-500 italic">${h2Text}</figcaption>
</figure>\n`;

      const h2Pos = updatedHtml.indexOf(fullH2);
      if (h2Pos !== -1) {
        const afterH2 = h2Pos + fullH2.length;
        const nextClosingP = updatedHtml.indexOf('</p>', afterH2);
        if (nextClosingP !== -1 && nextClosingP - afterH2 < 1200) {
          const insertPos = nextClosingP + 4;
          updatedHtml = updatedHtml.slice(0, insertPos) + figureHtml + updatedHtml.slice(insertPos);
        } else {
          updatedHtml = updatedHtml.slice(0, afterH2) + figureHtml + updatedHtml.slice(afterH2);
        }
        injected++;
      }
    }
  }

  return updatedHtml;
}
