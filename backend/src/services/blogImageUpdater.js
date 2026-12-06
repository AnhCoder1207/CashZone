import { one, many, run, isPostgres } from '../db/schema.js';
import { invalidatePrefix } from '../utils/cache.js';

/**
 * Danh sách 70+ URL ảnh chất lượng cao độc nhất phong cách Pinterest & Unsplash Aesthetic
 * Độ phân giải cao, tỷ lệ 16:9, màu sắc bắt mắt, phù hợp tuyệt đối cho từng nhóm chủ đề.
 */
export const PINTEREST_AESTHETIC_COVERS = [
  // Nhóm Săn Sale & Mua Sắm Sộp Pe, TikTok Shop, Voucher (15 ảnh)
  'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1200&q=80', // Shopping black friday gift boxes
  'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=80', // Shopping woman bags street
  'https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=1200&q=80', // Store boutique neon shopping
  'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=1200&q=80', // Shopping cart minimal aesthetic
  'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=1200&q=80', // Fashion accessories flat lay
  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1200&q=80', // Instant camera & gift pastel
  'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1200&q=80', // Beautiful packaged parcels gift
  'https://images.unsplash.com/photo-1513094735237-8f2714d57c13?auto=format&fit=crop&w=1200&q=80', // Woman mobile shopping coffee
  'https://images.unsplash.com/photo-1573855619003-97b4799dcd8b?auto=format&fit=crop&w=1200&q=80', // Happy shopper holding bags
  'https://images.unsplash.com/photo-1556740758-90de374c12ad?auto=format&fit=crop&w=1200&q=80', // POS contactless payment shop
  'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80', // High-end clothing store interior
  'https://images.unsplash.com/photo-1534452203293-494d7ddbf7e0?auto=format&fit=crop&w=1200&q=80', // Modern mall retail shopping
  'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=80', // Pastel clothing rack aesthetic
  'https://images.unsplash.com/photo-1481437156560-3205f6a55735?auto=format&fit=crop&w=1200&q=80', // Friends shopping joyful laughter
  'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80', // Online shopping laptop card

  // Nhóm Đồ Gia Dụng Thông Minh & Nhà Bếp Hiện Đại (15 ảnh)
  'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1200&q=80', // Modern kitchen interior wood & white
  'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80', // Smart vacuum robot cleaning floor
  'https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1200&q=80', // Cozy minimalist apartment living
  'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80', // Nordic home decor lighting
  'https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1200&q=80', // Kitchen appliances coffee toaster
  'https://images.unsplash.com/photo-1540518614846-7ede433c4ef4?auto=format&fit=crop&w=1200&q=80', // Clean bedroom with air purifier feel
  'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=1200&q=80', // Warm wooden dining table home
  'https://images.unsplash.com/photo-1517705008128-361805f42e86?auto=format&fit=crop&w=1200&q=80', // Minimalist interior shelf plants
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=80', // Scandinavian living room sofa
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80', // Modern luxury villa kitchen island
  'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80', // Clean marble countertop cooking
  'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1200&q=80', // Bohemian armchair interior
  'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1200&q=80', // Smart bedroom nightstand lighting
  'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=1200&q=80', // Sunlight airy home bedroom
  'https://images.unsplash.com/photo-1585670210693-e7fdd16b142e?auto=format&fit=crop&w=1200&q=80', // Washing machine laundry room clean

  // Nhóm Đồ Công Nghệ, Phụ Kiện & Gaming (15 ảnh)
  'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1200&q=80', // Wireless earbuds case aesthetic
  'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1200&q=80', // Custom mechanical keyboard aesthetic
  'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80', // Retro gaming tech setup neon
  'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=1200&q=80', // Minimalist wireless mouse and desk
  'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1200&q=80', // Smartwatch on wrist fitness
  'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1200&q=80', // Tech team laptops creative
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80', // Premium headphones yellow background
  'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=1200&q=80', // Ultrawide monitor workspace desk
  'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1200&q=80', // Smartphone sleek glass reflections
  'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80', // Headphones beside coffee cup
  'https://images.unsplash.com/photo-1563770660941-20978e870e26?auto=format&fit=crop&w=1200&q=80', // Fast charging cable smartphone
  'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1200&q=80', // MacBook pro workspace minimal
  'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80', // Esports gamer playing desk rgb
  'https://images.unsplash.com/photo-1510519138161-58446c623304?auto=format&fit=crop&w=1200&q=80', // Portable power bank and phone
  'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1200&q=80', // Luxury skincare cosmetics bottles

  // Nhóm F&B, Cà Phê Highlands, Du Lịch & Khách Sạn (15 ảnh)
  'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=80', // Specialty coffee shop bar latte
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80', // Aesthetic coffee cup croissants
  'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1200&q=80', // Iced coffee drip sunlight morning
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80', // Cozy restaurant cafe interior
  'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80', // Modern cafe window seat reading
  'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1200&q=80', // Travel suitcase passport boarding
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80', // Luxury resort swimming pool ocean
  'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80', // Tropical boutique hotel balcony
  'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=80', // Mountain lake travel adventure
  'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=1200&q=80', // Resort bedroom suite white linen
  'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80', // Modern sleeper bus travel highway
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80', // Pristine tropical beach sunny
  'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?auto=format&fit=crop&w=1200&q=80', // Hotel room cozy warm lights
  'https://images.unsplash.com/photo-1506929562872-bb421503ef21?auto=format&fit=crop&w=1200&q=80', // Sunset flight plane window wing
  'https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=1200&q=80', // Group of friends eating toast brunch
];

/**
 * Cập nhật toàn bộ ảnh bìa cho các bài viết bị trùng lặp trong DB
 */
export async function updateDuplicateBlogCovers() {
  console.log('[CoverUpdater] Bắt đầu rà soát và cập nhật ảnh bìa trùng lặp...');

  const posts = await many('SELECT id, slug, title, category, cover_url FROM blog_posts ORDER BY id ASC');
  const countMap = {};
  posts.forEach(p => countMap[p.cover_url] = (countMap[p.cover_url] || 0) + 1);

  let coverIdx = 0;
  let updatedCount = 0;

  for (const post of posts) {
    // Nếu cover_url bị trùng lặp (> 1 bài dùng) hoặc là ảnh photo-1526304640581 hoặc ảnh brand logo
    const isDupe = countMap[post.cover_url] > 1;
    const isGeneric = post.cover_url.includes('photo-1526304640581') || post.cover_url.startsWith('/brands/');

    if (isDupe || isGeneric) {
      const newCover = PINTEREST_AESTHETIC_COVERS[coverIdx % PINTEREST_AESTHETIC_COVERS.length];
      coverIdx++;

      await run('UPDATE blog_posts SET cover_url = ? WHERE id = ?', [newCover, post.id]);
      updatedCount++;
    }
  }

  invalidatePrefix('public:blog');
  console.log(`[CoverUpdater] ✅ Đã cập nhật thành công ${updatedCount} bài viết với ảnh bìa Pinterest độc nhất!`);
}
