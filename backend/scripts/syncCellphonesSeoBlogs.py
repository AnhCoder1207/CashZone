import urllib.request
import urllib.parse
import csv
import io
import sqlite3
import datetime
import html

DB_PATH = r'C:\laragon\www\recashvn\backend\data\cashback.db'
CAMPAIGN_CSV_URL = 'https://docs.google.com/spreadsheets/d/1U7cIZZm_YT9s2tkr2C1OmdqtiBCGtcH-qVWBDDuqwqY/export?format=csv&gid=12644307'
COMMISSION_CSV_URL = 'https://docs.google.com/spreadsheets/d/1mUPkbyBMthvR2MK9aejec6-apqn35-VTh3jNprn52Rg/export?format=csv&gid=1310497836'


def fetch_csv(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    text = urllib.request.urlopen(req, timeout=20).read().decode('utf-8-sig', errors='replace')
    return list(csv.reader(io.StringIO(text)))


def esc(s):
    return html.escape(str(s or '').strip())


def build_cashzone_cta(target_url, label='Nhận hoàn tiền ngay →'):
    enc = urllib.parse.quote(target_url, safe='')
    return f'<a href="/links?url={enc}" style="font-weight:700;color:#059669;text-decoration:underline">{esc(label)}</a>'


def render_campaign_table(rows, rate_label, limit=12):
    seen = set()
    picked = []
    for r in rows:
        url = (r[7] if len(r) > 7 else '').strip()
        if not url.startswith('http') or url in seen:
            continue
        seen.add(url)
        picked.append(r)
        if len(picked) >= limit:
            break

    if not picked:
        return '<p>Đang cập nhật danh sách ưu đãi mới nhất từ CellphoneS.</p>'

    trs = []
    for r in picked:
        cat = esc(r[5])
        start_d = esc(r[1])
        end_d = esc(r[2])
        msg = esc(r[6].replace('\n', ' · '))
        if len(msg) > 220:
            msg = msg[:217] + '...'
        url = r[7].strip()
        cta = build_cashzone_cta(url, 'Tạo link hoàn tiền')
        trs.append(
            f'<tr>'
            f'<td><strong>{cat}</strong><br/><small>{start_d} – {end_d}</small></td>'
            f'<td>{msg}</td>'
            f'<td><strong>{esc(rate_label)}</strong></td>'
            f'<td>{cta}</td>'
            f'</tr>'
        )

    return (
        '<table>'
        '<thead><tr><th>Ngành hàng &amp; Thời gian</th><th>Chương trình ưu đãi CellphoneS</th><th>Hoa hồng gốc</th><th>Mua hoàn tiền</th></tr></thead>'
        f'<tbody>{"".join(trs)}</tbody>'
        '</table>'
    )


def seed_cellphones_rate_cards(conn):
    cur = conn.cursor()
    cur.execute("DELETE FROM rate_cards WHERE platform = 'cellphones'")
    cards = [
        ('cellphones', 'pin du phong,sac,cap,op lung,bao da,dan man hinh,cuong luc,balo,tui xach,phu kien may anh,belkin,anker,ugreen,baseus,cuktech', 'Phụ kiện CellphoneS (Nhóm 1)', 0.0648, 1),
        ('cellphones', 'hang cu|may cu|iphone cu|macbook cu|ipad cu|laptop cu|android cu|samsung cu|like new|thu cu|da kich hoat|99%', 'Hàng cũ / Thu cũ đổi mới CellphoneS', 0.0259, 2),
        ('cellphones', 'iphone,macbook,ipad,apple watch,airpods,apple', 'Apple chính hãng VN/A (CellphoneS)', 0.0065, 3),
        ('cellphones', 'samsung,xiaomi,oppo,honor,realme,nubia,asus,tecno,nokia,sony,nothing phone', 'Điện thoại Android CellphoneS', 0.0324, 4),
        ('cellphones', 'laptop,pc,cpu,ram,ssd,vga,mainboard,man hinh,o cung', 'Laptop & Linh kiện PC CellphoneS', 0.0324, 5),
        ('cellphones', 'robot hut bui,may hut bui,roborock,dreame,tineco,may loc khong khi,may chieu,tivi,dieu hoa,may lanh,tu lanh,may giat,gia dung,dong ho,garmin,camera,may anh,loa,tai nghe', 'Điện gia dụng, Tivi, Smartwatch & Camera CellphoneS', 0.0324, 6),
        ('cellphones', '', 'CellphoneS Mặc định', 0.0324, 99),
    ]
    cur.executemany(
        'INSERT INTO rate_cards (platform, keyword, label, commission_rate, sort_order) VALUES (?, ?, ?, ?, ?)',
        cards
    )
    conn.commit()
    return len(cards)


def upsert_post(conn, post):
    cur = conn.cursor()
    now = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    row = cur.execute('SELECT id FROM blog_posts WHERE slug = ?', (post['slug'],)).fetchone()
    if row:
        cur.execute('''
            UPDATE blog_posts
            SET title=?, excerpt=?, content=?, cover_url=?, published=1,
                updated_at=?, category=?, meta_title=?, meta_description=?, tags=?, author=?
            WHERE slug=?
        ''', (
            post['title'], post['excerpt'], post['content'].strip(), post['cover_url'],
            now, post['category'], post['meta_title'], post['meta_description'],
            post['tags'], post['author'], post['slug']
        ))
    else:
        cur.execute('''
            INSERT INTO blog_posts
            (slug, title, excerpt, content, cover_url, published, views, created_at, updated_at, category, meta_title, meta_description, tags, author)
            VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            post['slug'], post['title'], post['excerpt'], post['content'].strip(), post['cover_url'],
            now, now, post['category'], post['meta_title'], post['meta_description'],
            post['tags'], post['author']
        ))


def main():
    camp_rows = fetch_csv(CAMPAIGN_CSV_URL)
    comm_rows = fetch_csv(COMMISSION_CSV_URL)

    # Tìm tháng mới nhất trong Google Sheet
    months = set()
    for r in camp_rows[1:]:
        if len(r) >= 8 and r[7].strip().startswith('http') and r[4].strip().isdigit() and r[3].strip().isdigit():
            months.add((int(r[4].strip()), int(r[3].strip())))
    latest_y, latest_m = max(months)
    latest_rows = [
        r for r in camp_rows[1:]
        if len(r) >= 8 and r[7].strip().startswith('http')
        and r[4].strip() == str(latest_y) and r[3].strip() == str(latest_m)
    ]

    def by_cats(keywords):
        out = []
        for r in latest_rows:
            c = r[5].strip().upper()
            if any(k in c for k in keywords):
                out.append(r)
        return out

    android_rows = by_cats(['SAMSUNG', 'XIAOMI', 'OPPO', 'HONOR', 'REALME', 'TECNO', 'NUBIA', 'ASUS'])
    home_rows = by_cats(['ĐIỆN GIA ĐÌNH', 'TIVI', 'TỦ LẠNH', 'ĐIỀU HÒA', 'MÁY GIẶT', 'SỨC KHỎE'])
    acc_rows = by_cats(['PHỤ KIỆN', 'ĐỒNG HỒ'])
    apple_rows = by_cats(['IPHONE', 'IPAD', 'MACBOOK', 'APPLE'])
    cam_rows = by_cats(['CAMERA', 'MÁY ẢNH'])

    # Bảng hoa hồng chính thức từ Sheet 2
    comm_trs = []
    for r in comm_rows[1:]:
        if len(r) < 5:
            continue
        nganh = esc(r[0]) if r[0].strip() and r[0].strip() != '#' else esc(r[1].split('\n')[0])
        cates = esc(' · '.join([x.strip() for x in r[1].splitlines() if x.strip()][:6]))
        if 'Bổ sung' in r[3]:
            continue
        new_r = esc(r[3])
        old_r = esc(r[4])
        comm_trs.append(f'<tr><td><strong>{nganh}</strong></td><td>{cates}</td><td><strong>{new_r}</strong></td><td>{old_r}</td></tr>')
    comm_table_html = (
        '<table>'
        '<thead><tr><th>Nhóm ngành CellphoneS</th><th>Danh mục áp dụng</th><th>Hoa hồng khách mới</th><th>Hoa hồng khách cũ</th></tr></thead>'
        f'<tbody>{"".join(comm_trs)}</tbody>'
        '</table>'
    )

    how_to_block = '''
<h2>Cách đặt hàng CellphoneS nhận hoàn tiền 100% không mất đơn</h2>
<ol>
  <li><strong>Bước 1:</strong> Đăng nhập <a href="/">CashZone.vn</a> (hoặc cài <a href="/tai-app">App CashZone nhận ngay +5.000đ</a>).</li>
  <li><strong>Bước 2:</strong> Bấm trực tiếp vào nút <em>Tạo link hoàn tiền</em> ở bảng trên — hoặc copy link sản phẩm trên <code>cellphones.com.vn</code> dán vào ô tạo link tại <a href="/">trang chủ CashZone.vn</a>.</li>
  <li><strong>Bước 3:</strong> Hệ thống mở thẳng trang sản phẩm chính chủ CellphoneS. Bạn chọn màu sắc, dung lượng, ưu đãi Smember / thu cũ đổi mới và <strong>đặt hàng trực tuyến ngay trong phiên đó</strong> (tránh gọi tổng đài đặt miệng thay thế đơn web).</li>
  <li><strong>Bước 4:</strong> Sau khi nhận hàng và hoàn tất đối soát, tiền hoàn tự động về ví CashZone — rút về Ngân hàng (VietQR) hoặc Ví MoMo từ <strong>20.000đ (miễn phí 0đ)</strong>.</li>
</ol>
'''

    posts = [
        {
            'slug': 'bang-hoa-hong-hoan-tien-cellphones-2026-cashzone',
            'title': f'Bảng Tỷ Lệ Hoàn Tiền CellphoneS Mới Nhất Tháng {latest_m}/{latest_y}: Phụ Kiện Đến 6,48%, Điện Thoại & Gia Dụng 3,24%',
            'excerpt': f'Cập nhật bảng hoa hồng hoàn tiền CellphoneS chính thức tháng {latest_m}/{latest_y} theo từng ngành hàng (Apple, Android, Laptop PC, Robot hút bụi, Phụ kiện đến 6,48%) và hướng dẫn đặt mua qua CashZone.vn rút từ 20.000đ miễn phí.',
            'category': 'Mẹo Săn Sale & Voucher',
            'cover_url': 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1200&q=80',
            'meta_title': f'Bảng Hoàn Tiền CellphoneS Tháng {latest_m}/{latest_y} (Đến 6,48%) | CashZone.vn',
            'meta_description': f'Tra cứu chi tiết tỷ lệ hoàn tiền CellphoneS {latest_y} cho iPhone, Samsung, Xiaomi, Laptop PC, Tivi, Phụ kiện (đến 6,48%). Đặt qua CashZone.vn giữ nguyên ưu đãi Smember, rút từ 20K miễn phí.',
            'tags': 'cellphones,hoàn tiền cellphones,bảng hoa hồng cellphones,mua điện thoại hoàn tiền,cashzone',
            'author': 'Đội Ngũ CashZone.vn',
            'content': f'''
<p><strong>Tóm tắt nhanh:</strong> Khi mua điện thoại, laptop, đồ gia dụng hoặc phụ kiện tại <strong>CellphoneS</strong> thông qua <a href="/">CashZone.vn</a>, bạn được hưởng mức hoa hồng gốc từ <strong>0,52% đến 6,48%</strong> tùy ngành hàng (chia sẻ phần lớn thẳng vào ví tiền mặt CashZone), giữ nguyên 100% giá niêm yết, ưu đãi Smember &amp; trả góp 0%. Tiền hoàn rút về Ngân hàng/MoMo từ <strong>20.000đ (phí 0đ)</strong>.</p>

<h2>1. Bảng tỷ lệ hoa hồng gốc CellphoneS cập nhật mới nhất {latest_y}</h2>
<p>Dưới đây là mức hoa hồng theo từng nhóm ngành hàng CellphoneS (chưa VAT) áp dụng cho đơn hàng đặt online thành công qua link <a href="/">CashZone.vn</a>:</p>
{comm_table_html}

<h2>2. Ví dụ số tiền hoàn thực tế khi mua đồ công nghệ CellphoneS</h2>
<ul>
  <li><strong>Mua phụ kiện / pin dự phòng / củ cáp (1.000.000đ — nhóm 6,48%):</strong> Hoa hồng gốc ~64.800đ $\\rightarrow$ đủ ngay ngưỡng rút <strong>20.000đ</strong> chỉ sau 1 đơn!</li>
  <li><strong>Mua điện thoại Android / Robot hút bụi / Laptop (15.000.000đ — nhóm 3,24%):</strong> Hoa hồng gốc lên tới <strong>~486.000đ</strong> — tiết kiệm ngay vài trăm nghìn tiền mặt ngoài khuyến mãi của CellphoneS.</li>
  <li><strong>Mua hàng cũ / Thu cũ đổi mới (10.000.000đ — nhóm 2,59%):</strong> Hoa hồng gốc ~259.000đ.</li>
</ul>

{how_to_block}

<h2>3. Khám phá loạt chiến dịch CellphoneS đang hot tháng {latest_m}/{latest_y}</h2>
<ul>
  <li><a href="/blog/san-sale-dien-thoai-samsung-xiaomi-oppo-honor-cellphones-hoan-tien">🔥 Deal Điện thoại Samsung, Xiaomi, OPPO, Honor (Hoàn đến 3,24%)</a></li>
  <li><a href="/blog/mua-robot-hut-bui-may-hut-bui-gia-dung-cellphones-hoan-tien">🏠 Deal Robot hút bụi Roborock, Dreame, Tineco &amp; Gia dụng (Hoàn đến 3,24%)</a></li>
  <li><a href="/blog/mua-phu-kien-sac-cap-pin-du-phong-dong-ho-cellphones-hoan-tien">⚡ Deal Phụ kiện Củ cáp, Pin dự phòng &amp; Smartwatch (Hoàn cao nhất đến 6,48%)</a></li>
  <li><a href="/blog/mua-iphone-macbook-ipad-apple-watch-cellphones-hoan-tien">🍎 Kinh nghiệm mua iPhone, iPad, MacBook, Apple Watch VN/A có hoàn tiền</a></li>
  <li><a href="/blog/mua-camera-giam-sat-camera-hanh-trinh-may-anh-cellphones-hoan-tien">📷 Deal Camera giám sát, Camera hành trình &amp; Máy ảnh (Hoàn đến 3,24%)</a></li>
</ul>
'''.replace('$\\rightarrow$', '→'),
        },
        {
            'slug': 'san-sale-dien-thoai-samsung-xiaomi-oppo-honor-cellphones-hoan-tien',
            'title': f'Tổng Hợp Ưu Đãi Điện Thoại Samsung, Xiaomi, OPPO, Honor Tại CellphoneS Tháng {latest_m}/{latest_y} + Hoàn Tiền 3,24%',
            'excerpt': f'Cập nhật {len(android_rows)} chiến dịch giảm giá điện thoại Android (Samsung, Xiaomi, OPPO, Honor...) tại CellphoneS tháng {latest_m}/{latest_y}. Đặt qua CashZone.vn nhận thêm hoàn tiền nhóm 3,24% rút về Bank/MoMo từ 20K.',
            'category': 'Review & So Sánh Sản Phẩm',
            'cover_url': 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=1200&q=80',
            'meta_title': f'Săn Sale Điện Thoại Android CellphoneS Tháng {latest_m}/{latest_y} + Hoàn Tiền | CashZone.vn',
            'meta_description': f'Danh sách ưu đãi điện thoại Samsung, Xiaomi, OPPO, Honor tại CellphoneS tháng {latest_m}/{latest_y} kèm hướng dẫn nhận hoàn tiền nhóm 3,24% qua CashZone.vn.',
            'tags': 'cellphones,điện thoại samsung cellphones,xiaomi cellphones,oppo cellphones,honor cellphones,hoàn tiền cellphones',
            'author': 'Đội Ngũ CashZone.vn',
            'content': f'''
<p><strong>Tóm tắt nhanh:</strong> Nhóm <strong>Điện thoại Android</strong> (Samsung, Xiaomi, OPPO, Honor, Realme, Nubia...) tại CellphoneS có mức hoa hồng gốc rất cao: <strong>3,24% (khách mới) / 2,59% (khách cũ)</strong>. Với các dòng flagship 15–35 triệu đồng, chỉ cần mở link từ <a href="/">CashZone.vn</a> trước khi đặt là bạn tiết kiệm thêm từ vài trăm nghìn đến gần 1 triệu đồng tiền mặt!</p>

<h2>1. Danh sách chiến dịch điện thoại Android nổi bật tại CellphoneS tháng {latest_m}/{latest_y}</h2>
{render_campaign_table(android_rows, '3,24% / 2,59%', limit=15)}

{how_to_block}
<p>👉 Xem toàn bộ bảng tỷ lệ từng ngành hàng: <a href="/blog/bang-hoa-hong-hoan-tien-cellphones-2026-cashzone">Bảng Hoàn Tiền CellphoneS {latest_y}</a></p>
''',
        },
        {
            'slug': 'mua-robot-hut-bui-may-hut-bui-gia-dung-cellphones-hoan-tien',
            'title': f'Săn Sale Robot Hút Bụi Roborock, Dreame, Tineco & Điện Gia Dụng CellphoneS Tháng {latest_m}/{latest_y} + Hoàn Tiền 3,24%',
            'excerpt': f'Tổng hợp {len(home_rows)} ưu đãi Robot hút bụi lau nhà Roborock, Dreame, máy hút bụi Tineco, máy lọc không khí, máy chiếu tại CellphoneS tháng {latest_m}/{latest_y} kèm hoàn tiền nhóm 3,24% qua CashZone.vn.',
            'category': 'Review & So Sánh Sản Phẩm',
            'cover_url': 'https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=1200&q=80',
            'meta_title': f'Mua Robot Hút Bụi & Gia Dụng CellphoneS Hoàn Tiền 3,24% | CashZone.vn',
            'meta_description': f'Ưu đãi Roborock, Dreame, Tineco, máy chiếu, máy lọc không khí CellphoneS tháng {latest_m}/{latest_y}. Đặt online qua CashZone.vn nhận thêm hoàn tiền mặt rút từ 20K.',
            'tags': 'robot hút bụi cellphones,roborock cellphones,dreame cellphones,tineco cellphones,gia dụng cellphones,hoàn tiền cellphones',
            'author': 'Đội Ngũ CashZone.vn',
            'content': f'''
<p><strong>Tóm tắt nhanh:</strong> Các thiết bị <strong>Điện gia đình &amp; Nhà thông minh</strong> (Robot hút bụi Roborock, Dreame, máy lau sàn Tineco, máy lọc không khí, máy chiếu, Tivi, Tủ lạnh, Điều hòa) tại CellphoneS đều thuộc nhóm hoa hồng cao <strong>3,24% (khách mới) / 2,59% (khách cũ)</strong>. Đơn hàng 8–20 triệu đồng mang lại khoản tiền hoàn cực lớn khi đặt qua <a href="/">CashZone.vn</a>.</p>

<h2>1. Bảng ưu đãi Điện gia dụng &amp; Robot hút bụi CellphoneS tháng {latest_m}/{latest_y}</h2>
{render_campaign_table(home_rows, '3,24% / 2,59%', limit=15)}

{how_to_block}
<p>👉 Xem thêm: <a href="/blog/bang-hoa-hong-hoan-tien-cellphones-2026-cashzone">Bảng tỷ lệ hoàn tiền CellphoneS đầy đủ</a> | <a href="/highlands-vouchers">Lấy mã QR Highlands Coffee miễn phí</a></p>
''',
        },
        {
            'slug': 'mua-phu-kien-sac-cap-pin-du-phong-dong-ho-cellphones-hoan-tien',
            'title': f'Mua Phụ Kiện Củ Cáp, Pin Dự Phòng & Đồng Hồ Thông Minh CellphoneS Tháng {latest_m}/{latest_y}: Hoàn Tiền Cao Nhất Đến 6,48%',
            'excerpt': f'Phụ kiện (Củ cáp Belkin/Anker/Ugreen/Cuktech, Pin dự phòng, Ốp lưng) là ngành hàng có tỷ lệ hoàn tiền CAO NHẤT tại CellphoneS lên tới 6,48%. Xem ngay ưu đãi tháng {latest_m}/{latest_y} tại CashZone.vn.',
            'category': 'Mẹo Săn Sale & Voucher',
            'cover_url': 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=1200&q=80',
            'meta_title': f'Mua Phụ Kiện & Smartwatch CellphoneS Hoàn Tiền Đến 6,48% | CashZone.vn',
            'meta_description': f'Săn củ cáp sạc, pin dự phòng Anker/Ugreen/Belkin và đồng hồ Garmin/Xiaomi tại CellphoneS tháng {latest_m}/{latest_y} nhận hoàn tiền đến 6,48% qua CashZone.vn.',
            'tags': 'phụ kiện cellphones,củ cáp sạc cellphones,pin dự phòng cellphones,đồng hồ thông minh cellphones,hoàn tiền cellphones',
            'author': 'Đội Ngũ CashZone.vn',
            'content': f'''
<p><strong>Tóm tắt nhanh:</strong> Nhóm <strong>Phụ kiện 1</strong> (Củ sạc, cáp sạc, pin dự phòng, ốp lưng, dán cường lực, balo) là nhóm có <strong>tỷ lệ hoàn tiền cao nhất tại CellphoneS: 6,48% (khách mới) / 5,19% (khách cũ)</strong>. Ngoài ra nhóm Đồng hồ thông minh (Garmin, Xiaomi Watch, Huawei Watch) và Tai nghe/Loa cao cấp cũng hưởng mức <strong>3,24% / 2,59%</strong>.</p>

<h2>1. Các chương trình Phụ kiện &amp; Đồng hồ thông minh CellphoneS tháng {latest_m}/{latest_y}</h2>
{render_campaign_table(acc_rows, '3,24% – 6,48%', limit=15)}

{how_to_block}
<p>👉 Xem thêm: <a href="/blog/bang-hoa-hong-hoan-tien-cellphones-2026-cashzone">Bảng Hoàn Tiền CellphoneS {latest_y}</a> | <a href="/deals">Kho Deal 1K / 9K hôm nay</a></p>
''',
        },
        {
            'slug': 'mua-iphone-macbook-ipad-apple-watch-cellphones-hoan-tien',
            'title': f'Kinh Nghiệm Mua iPhone, iPad, MacBook, Apple Watch VN/A Tại CellphoneS Tháng {latest_m}/{latest_y} Nhận Hoàn Tiền',
            'excerpt': f'Cập nhật {len(apple_rows)} chương trình ưu đãi Apple chính hãng VN/A tại CellphoneS tháng {latest_m}/{latest_y}. Hướng dẫn đặt mua qua CashZone.vn để giữ trọn ưu đãi Smember, trợ giá thu cũ và nhận thêm tiền hoàn về Bank/MoMo.',
            'category': 'Review & So Sánh Sản Phẩm',
            'cover_url': 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=1200&q=80',
            'meta_title': f'Mua iPhone, iPad, MacBook CellphoneS Nhận Hoàn Tiền | CashZone.vn',
            'meta_description': f'Hướng dẫn mua iPhone, MacBook, iPad, Apple Watch VN/A tại CellphoneS tháng {latest_m}/{latest_y} có hoàn tiền tự động về ví CashZone.vn, rút từ 20K miễn phí.',
            'tags': 'iphone cellphones,ipad cellphones,macbook cellphones,apple watch cellphones,hoàn tiền cellphones',
            'author': 'Đội Ngũ CashZone.vn',
            'content': f'''
<p><strong>Tóm tắt nhanh:</strong> Các sản phẩm <strong>Apple chính hãng VN/A</strong> (iPhone, MacBook, iPad, Apple Watch) tại CellphoneS có mức hoa hồng gốc <strong>0,65% (khách mới) / 0,52% (khách cũ)</strong>. Tuy tỷ lệ % thấp hơn Android, nhưng do giá trị mỗi đơn Apple thường từ 15–40 triệu đồng, bạn vẫn nhận ngay khoản hoàn tiền từ 100.000đ – 250.000đ+ khi đặt online qua <a href="/">CashZone.vn</a> (và mua kèm ốp/củ sạc được cộng thêm mức phụ kiện 6,48%!).</p>

<h2>1. Ưu đãi Apple chính hãng VN/A tại CellphoneS tháng {latest_m}/{latest_y}</h2>
{render_campaign_table(apple_rows, '0,65% / 0,52%', limit=15)}

<h2>2. Mẹo tối đa tiền hoàn khi mua Apple tại CellphoneS</h2>
<ul>
  <li><strong>Mua kèm củ sạc / dán cường lực / ốp lưng trong đơn online:</strong> Các phụ kiện bên thứ 3 (Anker, Belkin, Ugreen...) được tính mức hoa hồng <strong>6,48%</strong>, giúp tăng đáng kể tổng tiền hoàn của giỏ hàng.</li>
  <li><strong>Cân nhắc dòng Apple cũ đẹp 99% (Like New):</strong> Nhóm hàng cũ (iPhone cũ, MacBook cũ, iPad cũ) tại CellphoneS có hoa hồng cao gấp 4 lần hàng mới: <strong>2,59% (khách mới) / 2,07% (khách cũ)</strong>!</li>
</ul>

{how_to_block}
''',
        },
        {
            'slug': 'mua-camera-giam-sat-camera-hanh-trinh-may-anh-cellphones-hoan-tien',
            'title': f'Tổng Hợp Deal Camera Giám Sát, Camera Hành Trình & Máy Ảnh CellphoneS Tháng {latest_m}/{latest_y} + Hoàn Tiền 3,24%',
            'excerpt': f'Cập nhật {len(cam_rows)} ưu đãi Camera an ninh trong nhà/ngoài trời, Camera hành trình ô tô và Máy ảnh tại CellphoneS tháng {latest_m}/{latest_y}. Đặt qua CashZone.vn nhận hoàn tiền nhóm 3,24% (phụ kiện máy ảnh 6,48%).',
            'category': 'Review & So Sánh Sản Phẩm',
            'cover_url': 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=80',
            'meta_title': f'Deal Camera & Máy Ảnh CellphoneS Tháng {latest_m}/{latest_y} + Hoàn Tiền | CashZone.vn',
            'meta_description': f'Săn sale Camera giám sát, Camera hành trình và Máy ảnh tại CellphoneS tháng {latest_m}/{latest_y}, nhận hoàn tiền 3,24% – 6,48% qua CashZone.vn.',
            'tags': 'camera giám sát cellphones,camera hành trình cellphones,máy ảnh cellphones,hoàn tiền cellphones',
            'author': 'Đội Ngũ CashZone.vn',
            'content': f'''
<p><strong>Tóm tắt nhanh:</strong> Nhóm <strong>Camera giám sát, Camera hành trình và Máy ảnh</strong> tại CellphoneS áp dụng hoa hồng gốc <strong>3,24% (khách mới) / 2,59% (khách cũ)</strong> — riêng <strong>Phụ kiện máy ảnh</strong> (thẻ nhớ, chân máy, túi máy ảnh...) lên tới <strong>6,48% / 5,19%</strong> khi đặt mua qua <a href="/">CashZone.vn</a>.</p>

<h2>1. Danh sách ưu đãi Camera &amp; Máy ảnh CellphoneS tháng {latest_m}/{latest_y}</h2>
{render_campaign_table(cam_rows, '3,24% – 6,48%', limit=15)}

{how_to_block}
<p>👉 Xem thêm: <a href="/blog/bang-hoa-hong-hoan-tien-cellphones-2026-cashzone">Bảng Hoàn Tiền CellphoneS {latest_y}</a></p>
''',
        },
    ]

    conn = sqlite3.connect(DB_PATH)
    rate_count = seed_cellphones_rate_cards(conn)
    for p in posts:
        upsert_post(conn, p)
    conn.commit()
    conn.close()

    print(f'LATEST_MONTH={latest_m}/{latest_y} TOTAL_LATEST_CAMPAIGNS={len(latest_rows)}')
    print(f'SEEDED_CELLPHONES_RATE_CARDS={rate_count}')
    print(f'PUBLISHED_CELLPHONES_SEO_POSTS={len(posts)}')
    for p in posts:
        print(f" - https://cashzone.vn/blog/{p['slug']}")


if __name__ == '__main__':
    main()
