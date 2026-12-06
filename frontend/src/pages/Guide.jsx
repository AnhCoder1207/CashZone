import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import LinkConverter from '../components/LinkConverter';
import { formatVnd, publicApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';

/**
 * VIDEO HƯỚNG DẪN THEO TỪNG NỀN TẢNG (YouTube / YouTube Shorts / .mp4)
 */
const PLATFORM_VIDEOS = {
  app: {
    url: 'https://www.youtube.com/shorts/N7Dx5Bn4sQM?si=Thi-Ul2k5gAKy5u7',
    title: 'Video hướng dẫn cài đặt App CashZone chi tiết',
    description: 'Xem nhanh video hướng dẫn từng thao tác trên điện thoại để cài đặt thành công ngay lần đầu.',
  },
  shopee: {
    url: 'https://youtube.com/shorts/KavooaOma4A?feature=share',
    title: 'Video hướng dẫn mua hàng hoàn tiền Sộp Pe & Tóp Tóp trên CashZone',
    description: 'Xem trực tiếp thao tác copy link sản phẩm, tạo link hoàn tiền và thanh toán trên app để nhận hoàn 100%.',
  },
  tiktok: {
    url: 'https://youtube.com/shorts/KavooaOma4A?feature=share',
    title: 'Video hướng dẫn mua hàng hoàn tiền Tóp Tóp Sốp & Sộp Pe trên CashZone',
    description: 'Xem trực tiếp thao tác copy link sản phẩm, tạo link hoàn tiền và thanh toán trên app để nhận hoàn 100%.',
  },
};

function getYouTubeEmbedUrl(url) {
  if (!url) return '';
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{6,})/);
  return match ? `https://www.youtube.com/embed/${match[1]}?rel=0` : '';
}

/**
 * BỘ HƯỚNG DẪN CHUYÊN SÂU THEO NỀN TẢNG (AIDA & PAS COPYWRITING FRAMEWORK)
 * Tối ưu hóa chuyển đổi, minh bạch quy trình, giúp 100% đơn hàng được ghi nhận.
 */
const PLATFORM_GUIDES = {
  shopee: {
    id: 'shopee',
    name: 'Sộp Pe',
    logo: '/brands/soppe-logo.svg',
    bg: 'from-orange-500/10 via-amber-500/5 to-transparent',
    accentColor: '#ee4d2d',
    btnBg: 'bg-shopee hover:bg-orange-600',
    title: 'Bí Quyết Mua Sộp Pe Được Hoàn Tiền 100% — Không Lo Mất Đơn',
    desc: 'Nhiều người mua Sộp Pe tạo link xong nhưng không nhận được tiền hoàn vì mắc 3 sai lầm nhỏ. Hướng dẫn này áp dụng quy trình chuẩn 4 bước giúp đơn của bạn 100% được ghi nhận vào ví CashZone.',
    steps: [
      { step: 1, icon: 'link', title: '1. Sao chép chuẩn link Sộp Pe', desc: 'Mở ứng dụng Sộp Pe, vào sản phẩm muốn mua, bấm biểu tượng "Chia Sẻ" ở góc trên ➔ Chọn "Sao chép liên kết".' },
      { step: 2, icon: 'click', title: '2. Tạo link hoàn tiền CashZone', desc: 'Mở CashZone (hoặc gửi cho Bot Telegram @YourCashback_bot), dán link vừa chép vào ô tạo link để chuyển đổi thành link cá nhân.' },
      { step: 3, icon: 'orders', title: '3. Nhảy thẳng vào App Sộp Pe & Chốt đơn', desc: 'Bấm nút "Mở ứng dụng Sộp Pe mua ngay". Hệ thống mở thẳng App Sộp Pe mà không qua trình duyệt trung gian. Chọn sản phẩm và bấm Thanh Toán ngay.' },
      { step: 4, icon: 'wallet', title: '4. Nhận tiền hoàn tự động vào Ví', desc: 'Đơn hàng sẽ tự động xuất hiện trong mục "Đơn Hoàn Tiền" sau 15 – 60 phút. Tiền hoàn chuyển sang Ví Khả Dụng sau thời gian đối soát.' },
    ],
    dos: [
      'Nên mở link hoàn tiền ngay trước khi bấm nút Thanh toán trên sàn.',
      'Nếu đổi sang mua món khác, hãy quay lại CashZone tạo link mới cho đúng món đó.',
      'Áp dụng đầy đủ mã Freeship Extra, Voucher Sộp Pe và Mã Shop bình thường.',
      'Giữ lại mã đơn hàng (VD: 26081383HV9RQF) để chủ động tra cứu nếu cần.',
    ],
    donts: [
      'Không bấm vào các link quảng cáo khác trên Facebook, YouTube, Tóp Tóp hay Zalo giữa chừng.',
      'Không dùng sản phẩm đã nằm ngâm sẵn trong giỏ hàng từ 2-3 ngày trước.',
      'Không mua hàng qua Video hoặc Livestream nếu chưa tạo link trực tiếp từ trang sản phẩm.',
      'Không hủy đơn rồi bấm "Mua lại" trực tiếp trong ứng dụng sàn.',
    ],
    faqs: [
      { q: 'Mua xong bao lâu thì đơn hiển thị trên CashZone?', a: 'Sộp Pe gửi dữ liệu đơn về hệ thống CashZone sau khoảng 15 – 60 phút từ khi bạn thanh toán thành công.' },
      { q: 'Có bị mất mã giảm giá hay voucher của Sộp Pe không?', a: 'Hoàn toàn KHÔNG! Bạn vẫn áp mã giảm giá, voucher freeship của Sộp Pe như bình thường và nhận THÊM tiền hoàn từ CashZone.' },
      { q: 'Tiền chờ khi nào chuyển thành tiền khả dụng để rút?', a: 'Sau khi bạn nhận hàng thành công và Sộp Pe hoàn tất thời gian đối soát (khoảng 7 ngày), tiền sẽ được chuyển sang Ví Khả Dụng.' },
    ]
  },
  tiktok: {
    id: 'tiktok',
    name: 'Tóp Tóp Sốp',
    logo: '/brands/tiktok.png',
    bg: 'from-slate-900/10 via-rose-500/5 to-transparent',
    accentColor: '#fe2c55',
    btnBg: 'bg-slate-950 hover:bg-black',
    title: 'Hướng Dẫn Săn Sale Tóp Tóp Sốp Hoàn Tiền Siêu Tốc Về Ví',
    desc: 'Cách chốt đơn trên app Tóp Tóp mượt mà, vừa áp mã Freeship Extra vừa tích lũy 5% - 15% tiền hoàn vào tài khoản CashZone.',
    steps: [
      { step: 1, icon: 'link', title: '1. Sao chép link Tóp Tóp Sốp', desc: 'Mở ứng dụng Tóp Tóp, tại sản phẩm bạn chọn mua ➔ bấm nút "Chia Sẻ" ➔ chọn "Sao chép liên kết".' },
      { step: 2, icon: 'click', title: '2. Dán link tạo mã CashZone', desc: 'Dán link vào khung tạo link CashZone hoặc gửi cho Telegram Bot để nhận Short Link tích điểm.' },
      { step: 3, icon: 'orders', title: '3. Mở Tóp Tóp App & Thanh Toán', desc: 'Bấm nút "Mở Tóp Tóp" trên CashZone. Chọn "Mua Ngay" và hoàn tất thanh toán trực tiếp trên app TikTok.' },
      { step: 4, icon: 'wallet', title: '4. Nhận tiền hoàn tự động', desc: 'Đơn hàng tự động hiển thị trong trang Quản Lý Đơn Hoàn Tiền sau khi Tóp Tóp xác nhận giao dịch.' },
    ],
    dos: [
      'Chốt đơn ngay sau khi nhảy từ CashZone sang ứng dụng TikTok.',
      'Đảm bảo tài khoản đã đăng nhập CashZone trước khi tạo link.',
      'Áp dụng mã giảm giá của Tóp Tóp Sốp và Voucher người bán bình thường.',
    ],
    donts: [
      'Không xem tiếp video/livestream của Creator khác làm đứt phiên mua sắm.',
      'Không bấm hủy đơn rồi bấm mua lại từ lịch sử giỏ hàng cũ.',
    ],
    faqs: [
      { q: 'Mua trên Tóp Tóp Sốp có được tính đơn tích điểm không?', a: 'Có! Hệ thống CashZone liên kết trực tiếp với Tóp Tóp Sốp để đối soát tiền hoàn cho thành viên.' },
      { q: 'Tại sao mua Tóp Tóp Sốp xong chưa thấy đơn ngay?', a: 'Tóp Tóp Sốp cập nhật dữ liệu sau 30 – 90 phút. Hãy kiên nhẫn đợi đơn xuất hiện trong tài khoản nhé.' },
    ]
  },
  highlands: {
    id: 'highlands',
    name: 'Highlands Coffee',
    logo: '/brands/highlands.png',
    bg: 'from-red-900/15 via-amber-900/5 to-transparent',
    accentColor: '#8b0000',
    btnBg: 'bg-[#8b0000] hover:bg-[#a00000]',
    title: 'Tuyệt Chiêu Nhận & Dùng Voucher Highlands Coffee Mua 2 Tặng 1 Độc Quyền',
    desc: 'Hướng dẫn từng bước lấy mã QR giảm giá cực sâu và nhận thêm tiền hoàn khi quét mã tại quầy thu ngân Highlands Coffee toàn quốc.',
    steps: [
      { step: 1, icon: 'gift', title: '1. Lấy Mã Voucher Highlands', desc: 'Vào mục "Voucher Highlands" trên CashZone, chọn ưu đãi (Mua 2 Tặng 1 / Giảm 30K / Giảm 65K) ➔ Bấm "Lấy Mã Ngay".' },
      { step: 2, icon: 'smartphone', title: '2. Lưu Mã Về Zalo Mini App', desc: 'Hệ thống tự động mở Zalo Highlands Coffee và cấp Mã QR ưu đãi độc quyền gắn với ví của bạn.' },
      { step: 3, icon: 'qrcode', title: '3. Đưa Mã Cho Thu Ngân Tại Quầy', desc: 'Đến bất kỳ cửa hàng Highlands Coffee toàn quốc, đưa mã QR cho thu ngân quét TRƯỚC KHI in hóa đơn thanh toán.' },
      { step: 4, icon: 'wallet', title: '4. Nhận Thưởng Hoàn Tiền', desc: 'Vừa được ưu đãi trực tiếp trên hóa đơn tại quầy, vừa tích lũy tiền hoàn tự động vào tài khoản CashZone.' },
    ],
    dos: [
      'Đưa mã QR trên điện thoại cho thu ngân quét TRƯỚC KHI thanh toán in bill.',
      'Mã ưu đãi áp dụng tại tất cả cửa hàng Highlands Coffee trên toàn quốc (trừ sân bay & VinWonders).',
      'Kiểm tra thời hạn hiệu lực của mã QR trực tiếp trên Zalo Mini App.',
    ],
    donts: [
      'Không đưa mã đã hết hạn hoặc mã đã chụp lại từ nhiều ngày trước.',
      'Không áp dụng song song với các voucher quà tặng đặc thù khác tại quầy.',
    ],
    faqs: [
      { q: 'Voucher Highlands Coffee có mất phí mua không?', a: 'Hoàn toàn MIỄN PHÍ! Thành viên CashZone lấy mã QR giảm giá 100% miễn phí.' },
      { q: 'Mã QR này áp dụng cho đồ uống nào?', a: 'Áp dụng cho tất cả dòng PhinDi, Freeze và Trà Highlands Coffee cỡ Vừa (M) hoặc Lớn (L).' },
    ]
  },
  cellphones: {
    id: 'cellphones',
    name: 'CellphoneS',
    logo: '/brands/cellphones.png',
    bg: 'from-red-600/10 via-rose-500/5 to-transparent',
    accentColor: '#d70018',
    btnBg: 'bg-red-600 hover:bg-red-700',
    title: 'Hướng Dẫn Đặt Đồ Công Nghệ & Nhận Hoàn Tiền Khủng Trên CellphoneS',
    desc: 'Nhận hoàn tiền cực khủng khi mua iPhone, Macbook, Laptop, Tai nghe, Phụ kiện chính hãng CellphoneS qua CashZone.',
    steps: [
      { step: 1, icon: 'link', title: '1. Copy link CellphoneS', desc: 'Truy cập CellphoneS.com.vn, sao chép link trang sản phẩm công nghệ bạn cần mua.' },
      { step: 2, icon: 'click', title: '2. Tạo link mua hàng CashZone', desc: 'Dán link vào khung tạo link CashZone để nhận đường dẫn mua hàng đối soát.' },
      { step: 3, icon: 'orders', title: '3. Đặt mua trên CellphoneS', desc: 'Bấm nút "Đến CellphoneS Mua Ngay", lựa chọn hình thức Nhận tại cửa hàng hoặc Giao hàng tận nhà.' },
      { step: 4, icon: 'wallet', title: '4. Nhận tiền hoàn công nghệ', desc: 'Tiền hoàn được cập nhật vào ví CashZone ngay sau khi bạn nhận thiết bị và hoàn tất thanh toán.' },
    ],
    dos: [
      'Hỗ trợ cho cả hình thức nhận hàng tại hệ thống cửa hàng CellphoneS toàn quốc lẫn giao tận nhà.',
      'Điền đúng số điện thoại nhận hàng trùng với thông tin tạo đơn.',
    ],
    donts: [
      'Không thay đổi số điện thoại đặt mua hàng khác với thông tin đăng ký.',
    ],
    faqs: [
      { q: 'Mua điện thoại iPhone trên CellphoneS có được hoàn tiền không?', a: 'Có! Bạn nhận được tiền hoàn lên tới hàng trăm nghìn đồng tùy theo giá trị thiết bị.' },
    ]
  },
  lazada: {
    id: 'lazada',
    name: 'Là Zá Đà',
    logo: '/brands/lazada.png',
    bg: 'from-blue-600/10 via-indigo-500/5 to-transparent',
    accentColor: '#0f146d',
    btnBg: 'bg-blue-600 hover:bg-blue-700',
    title: 'Hướng Dẫn Mua Là Zá Đà Hoàn Tiền Siêu Tiết Kiệm',
    desc: 'Bí kíp săn LazMall chính hãng, kết hợp hoàn tiền CashZone để nhận kép 2 lần ưu đãi.',
    steps: [
      { step: 1, icon: 'link', title: '1. Sao chép link Là Zá Đà', desc: 'Mở app Là Zá Đà, bấm nút Chia sẻ tại sản phẩm và chọn Sao chép liên kết.' },
      { step: 2, icon: 'click', title: '2. Tạo link CashZone', desc: 'Dán link vào CashZone để biến thành link hoàn tiền cá nhân.' },
      { step: 3, icon: 'orders', title: '3. Thanh toán trên App Là Zá Đà', desc: 'Mở app Là Zá Đà qua link vừa tạo và chốt đơn trong 30 phút.' },
      { step: 4, icon: 'wallet', title: '4. Ghi nhận đối soát ví', desc: 'Tiền hoàn Là Zá Đà sẽ xuất hiện trong danh sách Đơn Hoàn Tiền.' },
    ],
    dos: ['Tạo link mới mỗi khi chốt sản phẩm mới.'],
    donts: ['Không thoát app hoặc bấm link quảng cáo khác trong lúc đặt hàng.'],
    faqs: [
      { q: 'Đơn Là Zá Đà bao lâu được cập nhật?', a: 'Dữ liệu Là Zá Đà cập nhật vào hệ thống CashZone sau khoảng 1 – 2 giờ.' },
    ]
  },
  tiki: {
    id: 'tiki',
    name: 'Tiki',
    logo: '/brands/tiki.png',
    bg: 'from-sky-500/10 via-blue-500/5 to-transparent',
    accentColor: '#1890ff',
    btnBg: 'bg-sky-500 hover:bg-sky-600',
    title: 'Hướng Dẫn Mua Sắm & Nhận Hoàn Tiền Trên Tiki',
    desc: 'Săn sách, đồ gia dụng và điện máy TikiNOW được hoàn tiền về ví CashZone.',
    steps: [
      { step: 1, icon: 'link', title: '1. Copy link sản phẩm Tiki', desc: 'Sao chép link sản phẩm từ ứng dụng Tiki hoặc Tiki.vn.' },
      { step: 2, icon: 'click', title: '2. Dán link vào CashZone', desc: 'Tạo link hoàn tiền cá nhân tại trang Tạo link CashZone.' },
      { step: 3, icon: 'orders', title: '3. Thanh toán đơn hàng Tiki', desc: 'Mở Tiki qua link hoàn tiền và hoàn thành đơn hàng.' },
      { step: 4, icon: 'wallet', title: '4. Tích lũy số dư ví', desc: 'Sau khi giao hàng thành công, tiền hoàn sẽ được đối soát vào ví.' },
    ],
    dos: ['Mua ngay trong cùng phiên truy cập.'],
    donts: ['Không dùng giỏ hàng ngâm quá 24h.'],
    faqs: [
      { q: 'Đơn TikiNOW giao nhanh có được hoàn tiền không?', a: 'Có! Mọi đơn hàng Tiki thành công qua link CashZone đều được ghi nhận hoàn tiền.' },
    ]
  },
  agoda: {
    id: 'agoda',
    name: 'Agoda',
    logo: '/brands/agoda.png',
    bg: 'from-purple-600/10 via-indigo-500/5 to-transparent',
    accentColor: '#116bdf',
    btnBg: 'bg-purple-600 hover:bg-purple-700',
    title: 'Hướng Dẫn Đặt Phòng Khách Sạn & Nhận Hoàn Tiền Trên Agoda',
    desc: 'Tiết kiệm hàng triệu đồng khi đặt phòng khách sạn, resort du lịch trên Agoda.',
    steps: [
      { step: 1, icon: 'link', title: '1. Copy link khách sạn Agoda', desc: 'Tìm khách sạn ưng ý trên Agoda và sao chép đường link trang khách sạn.' },
      { step: 2, icon: 'click', title: '2. Tạo link đặt phòng CashZone', desc: 'Dán link Agoda vào hệ thống CashZone để nhận link đối soát.' },
      { step: 3, icon: 'orders', title: '3. Hoàn tất đặt phòng & Thanh toán', desc: 'Chuyển sang Agoda, chọn ngày ở, loại phòng và hoàn tất đặt phòng.' },
      { step: 4, icon: 'wallet', title: '4. Nhận hoàn tiền du lịch', desc: 'Sau khi hoàn tất thời gian lưu trú tại khách sạn, tiền hoàn sẽ được thanh toán vào ví.' },
    ],
    dos: ['Đặt phòng đúng tên và ngày lưu trú.'],
    donts: ['Không hủy phòng hoặc thay đổi thông tin qua kênh ngoài.'],
    faqs: [
      { q: 'Khi nào tiền hoàn Agoda được chuyển vào Ví Khả Dụng?', a: 'Sau khi bạn trả phòng (Check-out) thành công tại khách sạn, Agoda xác nhận đơn hợp lệ.' },
    ]
  },
  traveloka: {
    id: 'traveloka',
    name: 'Traveloka',
    logo: '/brands/traveloka.png',
    bg: 'from-cyan-600/10 via-sky-500/5 to-transparent',
    accentColor: '#0194f3',
    btnBg: 'bg-cyan-600 hover:bg-cyan-700',
    title: 'Hướng Dẫn Đặt Vé Máy Bay & Khách Sạn Trên Traveloka',
    desc: 'Săn vé máy bay giá rẻ và nhận thêm tiền hoàn cực hời từ Traveloka.',
    steps: [
      { step: 1, icon: 'link', title: '1. Sao chép link Traveloka', desc: 'Sao chép link chuyến bay/khách sạn trên Traveloka.' },
      { step: 2, icon: 'click', title: '2. Tạo link hoàn tiền CashZone', desc: 'Dán vào CashZone để sinh link đối soát ưu đãi.' },
      { step: 3, icon: 'orders', title: '3. Đặt chỗ & Thanh toán', desc: 'Truy cập Traveloka từ link CashZone và hoàn tất thanh toán.' },
      { step: 4, icon: 'wallet', title: '4. Tiền hoàn về ví', desc: 'Đơn hàng được ghi nhận và tính tiền hoàn tự động.' },
    ],
    dos: ['Hoàn thành thanh toán vé trong thời gian quy định.'],
    donts: ['Không đổi chuyến bay qua tổng đài ngoài.'],
    faqs: [
      { q: 'Vé máy bay khứ hồi có được hoàn tiền không?', a: 'Có! Tiền hoàn tính dựa trên tổng giá trị giao dịch đặt vé trên Traveloka.' },
    ]
  },
  vexere: {
    id: 'vexere',
    name: 'VeXeRe',
    logo: '/brands/vexere.png',
    bg: 'from-indigo-600/10 via-purple-500/5 to-transparent',
    accentColor: '#00965e',
    btnBg: 'bg-indigo-600 hover:bg-indigo-700',
    title: 'Hướng Dẫn Đặt Vé Xe Khách & Máy Bay Trên VeXeRe',
    desc: 'Đặt vé xe đi du lịch, về quê trên VeXeRe và tích tiền hoàn về tài khoản.',
    steps: [
      { step: 1, icon: 'link', title: '1. Copy link chuyến xe VeXeRe', desc: 'Sao chép link tuyến đường hoặc nhà xe bạn muốn đặt trên VeXeRe.' },
      { step: 2, icon: 'click', title: '2. Chuyển link trên CashZone', desc: 'Tạo link hoàn tiền VeXeRe tại CashZone.' },
      { step: 3, icon: 'orders', title: '3. Chọn chỗ & Đặt vé', desc: 'Bấm nút "Đến VeXeRe Đặt Vé Ngay", chọn vị trí ghế và thanh toán.' },
      { step: 4, icon: 'wallet', title: '4. Nhận hoàn tiền vé xe', desc: 'Sau khi hoàn thành chuyến đi, tiền hoàn sẽ được xác nhận vào ví.' },
    ],
    dos: ['Đặt vé đúng thông tin hành khách.'],
    donts: ['Không hoàn/hủy vé đã tích điểm.'],
    faqs: [
      { q: 'Đặt vé xe Limousine có được tính tiền hoàn không?', a: 'Có! Áp dụng cho tất cả chuyến xe giường nằm, Limousine trên hệ thống VeXeRe.' },
    ]
  },
  klook: {
    id: 'klook',
    name: 'Klook',
    logo: '/brands/klook.png',
    bg: 'from-orange-500/10 via-amber-500/5 to-transparent',
    accentColor: '#ff5b00',
    btnBg: 'bg-orange-500 hover:bg-orange-600',
    title: 'Hướng Dẫn Đặt Vé Tham Quan & Tour Trải Nghiệm Trên Klook',
    desc: 'Đặt vé VinWonders, Sun World, SIM du lịch và Tour Klook nhận hoàn tiền hời.',
    steps: [
      { step: 1, icon: 'link', title: '1. Copy link dịch vụ Klook', desc: 'Sao chép link trang dịch vụ/vé tham quan trên Klook.' },
      { step: 2, icon: 'click', title: '2. Tạo link Klook CashZone', desc: 'Dán vào CashZone để nhận link đối soát.' },
      { step: 3, icon: 'orders', title: '3. Thanh toán trên Klook', desc: 'Mở Klook qua link vừa tạo và hoàn tất mua vé e-ticket.' },
      { step: 4, icon: 'wallet', title: '4. Nhận tiền hoàn vé trải nghiệm', desc: 'Tiền hoàn sẽ được cập nhật sau khi đơn hàng xác nhận.' },
    ],
    dos: ['Sử dụng vé e-ticket bình thường.'],
    donts: ['Không chọn thanh toán thất bại rồi thử lại bằng link cũ.'],
    faqs: [
      { q: 'Mua SIM 4G du lịch trên Klook có được hoàn tiền không?', a: 'Có! Tất cả dịch vụ SIM, vé vui chơi, tour trên Klook đều được tính tiền hoàn.' },
    ]
  },
  app: {
    id: 'app',
    name: 'App CashZone',
    logo: '/brands/soppe-logo.svg',
    bg: 'from-emerald-500/15 via-teal-500/5 to-transparent',
    accentColor: '#10b981',
    btnBg: 'bg-emerald-600 hover:bg-emerald-700',
    title: 'Hướng Dẫn Tải & Cài Đặt App CashZone Trên iPhone & Android',
    desc: 'Cài đặt ứng dụng CashZone chỉ trong 30 giây để đăng nhập Google 1 chạm, mở thẳng app Sộp Pe / Tóp Tóp Sốp không qua trình duyệt trung gian và nhận ngay +5.000đ thưởng cài App.',
    steps: [
      { step: 1, icon: 'smartphone', title: '1. Chọn đúng bản cài cho máy', desc: 'iPhone (iOS) dùng Safari tải Hồ sơ cấu hình (.mobileconfig). Điện thoại Android tải trực tiếp file cài đặt (.APK).' },
      { step: 2, icon: 'download', title: '2. Cài đặt & Mở từ màn hình chính', desc: 'Hoàn tất cài đặt theo hướng dẫn iPhone hoặc Android bên dưới, sau đó mở biểu tượng CashZone ngay trên màn hình chính.' },
      { step: 3, icon: 'check', title: '3. Đăng nhập Google 1 chạm', desc: 'Bấm "Tiếp tục với Google" và chọn tài khoản Google đang có sẵn trên máy. Trên iPhone, sau khi xác thực xong ở Safari hãy quay lại App để tự động vào.' },
      { step: 4, icon: 'gift', title: '4. Nhận ngay +5.000đ thưởng App', desc: 'Mở mục Nhiệm Vụ (/missions) hoặc Săn Thưởng (/earn) trong App và bấm nhận thưởng +5.000đ cộng thẳng vào ví.' },
    ],
    dos: [
      'Trên iPhone: Luôn dùng trình duyệt Safari mặc định để tải Hồ sơ cài đặt CashZone.',
      'Trên iPhone: Sau khi tải hồ sơ, vào Cài đặt -> Đã tải về hồ sơ (hoặc Cài đặt chung -> Quản lý VPN & Thiết bị) -> Cài đặt.',
      'Trên Android: Nếu máy hỏi quyền cài đặt, hãy bật "Cho phép từ nguồn này" để cài file APK chính thức.',
      'Đăng nhập cùng 1 tài khoản Google hoặc Email đã tạo để đồng bộ ví tiền và lịch sử đơn hàng.',
    ],
    donts: [
      'Không mở link tải hồ sơ iPhone bằng trình duyệt bên trong Zalo, Messenger hay Tóp Tóp (sẽ không cài được hồ sơ).',
      'Không xóa biểu tượng CashZone khỏi màn hình chính nếu bạn muốn nhận thông báo và mở nhanh mỗi ngày.',
      'Không cài đặt file APK từ các nguồn lạ bên ngoài tên miền chính thức cashzone.vn.',
    ],
    faqs: [
      {
        q: 'Hồ sơ cài đặt trên iPhone (.mobileconfig) có an toàn không?',
        a: 'Hoàn toàn an toàn. Đây là hồ sơ WebClip chính thức của Apple giúp đưa ứng dụng CashZone ra màn hình chính chạy toàn màn hình mượt mà như App Store, không thu thập dữ liệu riêng tư hay can thiệp hệ thống.',
      },
      {
        q: 'Trên iPhone, bấm đăng nhập Google mở sang Safari xong làm sao nữa?',
        a: 'Sau khi chọn tài khoản Google trên Safari và thấy màn hình báo "Đã kết nối tài khoản Google", bạn chỉ cần vuốt về màn hình chính và mở lại biểu tượng App CashZone — hệ thống sẽ tự động đăng nhập trong 1 giây.',
      },
      {
        q: 'Android báo "Tệp có thể gây hại" khi tải APK thì xử lý thế nào?',
        a: 'Đây là cảnh báo mặc định của Chrome/Android với mọi file APK tải trực tiếp ngoài CH Play. Bạn bấm "Vẫn tải xuống", mở file vừa tải và chọn "Cài đặt" là hoàn tất.',
      },
      {
        q: 'Tôi nhận +5.000đ thưởng cài App ở đâu?',
        a: 'Sau khi mở App CashZone và đăng nhập thành công, hãy truy cập mục Nhiệm Vụ (/missions) để bấm nhận ngay +5.000đ vào ví.',
      },
    ],
  },
};

const BRAND_TABS = [
  { id: 'shopee', name: 'Sộp Pe', icon: '🛍️', tag: 'Phổ biến' },
  { id: 'tiktok', name: 'Tóp Tóp Sốp', icon: '🎵', tag: 'Hot' },
  { id: 'app', name: 'Cài App', icon: '📲', tag: '+5K' },
  { id: 'telegram', name: 'Bot Telegram', icon: '🤖', tag: '+5K' },
  { id: 'highlands', name: 'Highlands Coffee', icon: '☕' },
  { id: 'cellphones', name: 'CellphoneS', icon: '📱' },
  { id: 'lazada', name: 'Là Zá Đà', icon: '📦' },
  { id: 'tiki', name: 'Tiki', icon: '🛒' },
  { id: 'agoda', name: 'Agoda', icon: '🏨' },
  { id: 'traveloka', name: 'Traveloka', icon: '✈️' },
  { id: 'vexere', name: 'VeXeRe', icon: '🚌' },
  { id: 'klook', name: 'Klook', icon: '🎡' },
];

export default function Guide() {
  const { user } = useAuth();
  const [config, setConfig] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [openFaq, setOpenFaq] = useState(0);

  const rawPlatform = (searchParams.get('platform') || searchParams.get('brand') || searchParams.get('tab') || 'shopee').toLowerCase();
  const currentTab = BRAND_TABS.some((b) => b.id === rawPlatform) ? rawPlatform : 'shopee';

  useEffect(() => {
    publicApi.config().then(setConfig).catch(() => {});
  }, []);

  useEffect(() => {
    setOpenFaq(0);
  }, [currentTab]);

  const minWithdraw = Number(config?.minWithdraw || 20000);
  const holdDays = Number(config?.holdDays || 7);

  const botUsername = config?.support?.telegramBot || 'YourCashback_bot';
  const botLink = user?.id
    ? `https://t.me/${botUsername}?start=BIND_${user.id}`
    : `https://t.me/${botUsername}`;

  const currentGuide = PLATFORM_GUIDES[currentTab] || PLATFORM_GUIDES.shopee;
  const isAppTab = currentTab === 'app';

  return (
    <div className="bg-[#fbfaf6] dark:bg-slate-950 min-h-screen">
      {/* BRAND & PLATFORM SELECTOR HEADER */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur sticky top-16 sm:top-[68px] z-20 shadow-2xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex items-center gap-2 overflow-x-auto py-3 no-scrollbar">
          {BRAND_TABS.map((b) => {
            const isActive = currentTab === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSearchParams({ platform: b.id })}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-extrabold transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{b.icon}</span>
                <span>{b.name}</span>
                {b.tag && (
                  <span
                    className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${
                      isActive
                        ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                    }`}
                  >
                    {b.tag}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* CHẾ ĐỘ BOT TELEGRAM CHUYÊN SÂU */}
      {currentTab === 'telegram' ? (
        <div className="py-8 sm:py-12 space-y-12">
          <section className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="rounded-3xl border border-sky-200 dark:border-sky-900/50 bg-gradient-to-br from-sky-50 via-white to-sky-50/50 dark:from-sky-950/30 dark:via-slate-900 dark:to-slate-950 p-6 sm:p-10 shadow-sm space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-sky-100 dark:bg-sky-900/60 px-3.5 py-1.5 text-xs font-black text-sky-700 dark:text-sky-300">
                <Icon name="bot" size={16} /> Bot Mua Sắm Thông Minh Telegram CashZone
              </div>

              <div className="max-w-3xl space-y-3">
                <h1 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                  Hướng Dẫn Liên Kết & Mua Sắm Bằng Bot Telegram
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  Chỉ cần dán link sản phẩm Sộp Pe hoặc Tóp Tóp Sốp vào cuộc trò chuyện với Bot Telegram, Bot sẽ tự động biến đổi thành link hoàn tiền gắn đúng ví tài khoản của bạn trong <strong>1 giây</strong>.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href={botLink}
                  target="_blank"
                  rel="noreferrer"
                  className="px-6 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs shadow-md flex items-center gap-2 transition active:scale-95"
                >
                  <Icon name="bot" size={18} />
                  Mở Bot Telegram @{botUsername} {user?.id ? '(Tự Động Kết Nối)' : ''}
                </a>
                <Link
                  to="/profile"
                  className="px-6 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700/70"
                >
                  🔑 Lấy Mã Liên Kết 8 Số
                </Link>
              </div>
            </div>
          </section>

          {/* QUY TRÌNH 3 BƯỚC VỚI BOT TELEGRAM */}
          <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
            <SectionHeading
              eyebrow="Quy trình 3 bước"
              title="Kích hoạt & tạo link hoàn tiền ngay trên Telegram"
              description="Thao tác 1 lần duy nhất để nhận +5.000đ thưởng và tạo link siêu tốc mọi lúc."
            />

            <div className="grid gap-6 md:grid-cols-3">
              <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 shadow-2xs">
                <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-300 font-black flex items-center justify-center text-lg">
                  1
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">1. Mở Bot Telegram</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tìm kiếm bot chính thức <strong className="text-sky-600 font-mono">@{botUsername}</strong> trên Telegram và nhấn nút <strong>Start (Bắt đầu)</strong>.
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 shadow-2xs">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300 font-black flex items-center justify-center text-lg">
                  2
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">2. Gửi Cú Pháp Liên Kết</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Vào trang <Link to="/profile" className="text-emerald-600 font-bold underline">Hồ Sơ</Link> bấm <i>Kết nối Telegram</i> để lấy mã 8 số và gửi cú pháp <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono text-sky-600">lienket 12345678</code> cho Bot.
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 shadow-2xs">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-300 font-black flex items-center justify-center text-lg">
                  3
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">3. Nhận +5.000đ & Tạo Link 1s</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Bot trả lời xác nhận liên kết thành công và cộng ngay <strong>+5.000đ thưởng</strong>. Từ đây chỉ cần dán bất kỳ link sản phẩm nào để nhận link hoàn tiền!
                </p>
              </div>
            </div>
          </section>

          <section className="border-t border-[#e8e1d7] bg-white py-12 dark:border-slate-800 dark:bg-[#07110d]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-4 lg:grid-cols-2">
              <ChecklistCard
                title="Nên làm"
                icon="check"
                tone="green"
                items={[
                  'Dán trực tiếp link sản phẩm Sộp Pe hoặc Tóp Tóp Sốp vào khung chat với Bot.',
                  'Bấm ngay vào link rút gọn mà Bot trả về để mở thẳng ứng dụng mua sắm.',
                  'Bật thông báo Telegram để nhận tin báo ngay khi có đơn hàng mới hoặc tiền hoàn được duyệt.',
                ]}
              />
              <ChecklistCard
                title="Cần tránh"
                icon="activity"
                tone="red"
                items={[
                  'Không dùng link cũ đã tạo cho sản phẩm khác quá lâu trước đó.',
                  'Không gửi mã liên kết 8 số của bạn cho người khác để tránh gắn nhầm ví Telegram.',
                ]}
              />
            </div>
          </section>
        </div>
      ) : (
        /* CHẾ ĐỘ HƯỚNG DẪN RIÊNG TỪNG NỀN TẢNG / CÀI APP */
        <div>
          {/* HERO HEADER */}
          <section className="border-b border-[#e8e1d7] bg-white dark:border-slate-800 dark:bg-[#07110d]">
            <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12">
              <div>
                <div className="inline-flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-black text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 shadow-2xs">
                  <img
                    src={currentGuide.logo}
                    alt={currentGuide.name}
                    className="h-5 w-5 object-contain rounded-md"
                  />
                  <span>
                    {isAppTab ? 'HƯỚNG DẪN CÀI ĐẶT ỨNG DỤNG CASHZONE' : `HƯỚNG DẪN HOÀN TIỀN ${currentGuide.name.toUpperCase()}`}
                  </span>
                </div>
                <h1 className="mt-4 max-w-2xl text-3xl font-black leading-tight tracking-[-0.04em] text-ink dark:text-white sm:text-5xl">
                  {currentGuide.title}
                </h1>
                <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  {currentGuide.desc}
                </p>

                {isAppTab ? (
                  <div className="mt-6 flex flex-wrap gap-3">
                    <a
                      href="/app-releases/CashZone-iOS.mobileconfig"
                      className="btn-primary"
                    >
                      <Icon name="smartphone" size={16} />
                      Tải cho iPhone (iOS)
                    </a>
                    <a
                      href="https://play.google.com/store/apps/details?id=vn.cashzone.app"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary"
                    >
                      <Icon name="download" size={16} />
                      Tải trên Google Play (Android)
                    </a>
                    <a
                      href="#video-huong-dan"
                      className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-black text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 transition"
                    >
                      ▶ Xem Video Hướng Dẫn
                    </a>
                  </div>
                ) : (
                  <div className="mt-6 flex flex-wrap gap-3">
                    <a href="#tao-link-ngay" className="btn-primary">
                      Tạo link hoàn tiền {currentGuide.name}
                      <Icon name="arrow" size={16} />
                    </a>
                    <a href="#cac-luu-y" className="btn-secondary">
                      Xem các lưu ý quan trọng
                    </a>
                    {PLATFORM_VIDEOS[currentTab]?.url && (
                      <a
                        href="#video-huong-dan"
                        className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-black text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 transition"
                      >
                        ▶ Xem Video Hướng Dẫn
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* CARD BÊN PHẢI HERO */}
              {isAppTab ? (
                <div className="rounded-[24px] bg-[#10211a] dark:bg-slate-900 dark:border dark:border-slate-800 p-6 text-white shadow-float space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-[0.15em] text-emerald-300">
                      Đặc quyền khi dùng App CashZone
                    </span>
                    <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                      Miễn phí 100%
                    </span>
                  </div>
                  <div className="text-xl font-black leading-snug tracking-[-0.03em] sm:text-2xl">
                    Cài 30 giây → Đăng nhập Google 1 chạm → Nhận +5.000đ.
                  </div>
                  <ul className="space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2">
                      <span className="mt-0.5 text-emerald-400 font-black">✓</span>
                      <span>Mở thẳng App Sộp Pe & Tóp Tóp Sốp, hạn chế tối đa tình trạng mất đơn do trình duyệt trung gian.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-0.5 text-emerald-400 font-black">✓</span>
                      <span>Hỗ trợ cả iPhone (Hồ sơ Safari WebClip) và Android (file APK chính thức).</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-0.5 text-emerald-400 font-black">✓</span>
                      <span>Tặng ngay +5.000đ vào ví khi hoàn thành nhiệm vụ cài App đầu tiên.</span>
                    </li>
                  </ul>
                  <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
                    <GuideFact label="Thời gian cài" value="~30 giây" />
                    <GuideFact label="Thưởng cài App" value="+5.000đ" />
                    <GuideFact label="Rút tối thiểu" value={formatVnd(minWithdraw)} />
                  </div>
                </div>
              ) : (
                <div className="rounded-[24px] bg-[#10211a] dark:bg-slate-900 dark:border dark:border-slate-800 p-5 text-white shadow-float sm:p-6 space-y-4">
                  <div className="text-[10px] font-black uppercase tracking-[0.15em] text-brand-300">
                    Nguyên tắc hoàn tiền {currentGuide.name}
                  </div>
                  <div className="text-xl font-black leading-snug tracking-[-0.03em] sm:text-2xl">
                    Tạo link hoàn tiền → Mở {currentGuide.name} → Hoàn tất giao dịch ngay.
                  </div>
                  <p className="text-xs leading-5 text-slate-300">
                    Hệ thống tự động ghi nhận mã đối soát đơn hàng khi bạn bấm mở ứng dụng từ CashZone. Không bấm vào các link quảng cáo khác trước khi hoàn tất mua sắm.
                  </p>
                  <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
                    <GuideFact label="Thời gian mua" value="20–30 phút" />
                    <GuideFact label="Thời gian đối soát" value={`~${holdDays} ngày`} />
                    <GuideFact label="Rút tối thiểu" value={formatVnd(minWithdraw)} />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* KHỐI VIDEO HƯỚNG DẪN (CHO MỌI NỀN TẢNG CÓ VIDEO: APP, SHOPEE, TÓP TÓP) */}
          {(isAppTab || PLATFORM_VIDEOS[currentTab]?.url) && (
            <section id="video-huong-dan" className="scroll-mt-24 py-12 sm:py-16 bg-[#f8f6f0] dark:bg-slate-900/40 border-b border-[#e8e1d7] dark:border-slate-800">
              <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-6">
                <SectionHeading
                  eyebrow="Video trực quan"
                  title={PLATFORM_VIDEOS[currentTab]?.title || 'Video hướng dẫn chi tiết'}
                  description={PLATFORM_VIDEOS[currentTab]?.description || 'Xem nhanh video hướng dẫn từng thao tác trên điện thoại.'}
                />

                <AppInstallVideoPlayer videoUrl={PLATFORM_VIDEOS[currentTab]?.url || ''} />
              </div>
            </section>
          )}

          {/* HƯỚNG DẪN CHI TIẾT iOS / ANDROID RIÊNG CHO TAB APP */}
          {isAppTab && (
            <>
              <section className="py-12 sm:py-16 bg-white dark:bg-slate-950 border-b border-[#e8e1d7] dark:border-slate-800">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
                  <SectionHeading
                    eyebrow="Hướng dẫn theo thiết bị"
                    title="Chọn đúng hướng dẫn cho điện thoại của bạn"
                    description="Thao tác cài đặt trên iPhone và Android khác nhau một chút — làm theo đúng cột bên dưới."
                  />

                  <div className="grid gap-6 lg:grid-cols-2">
                    <DeviceInstallCard
                      badge="iPhone / iPad (iOS)"
                      title="Cài qua Safari (.mobileconfig)"
                      accent="slate"
                      downloadHref="/app-releases/CashZone-iOS.mobileconfig"
                      downloadLabel="Tải Hồ Sơ iPhone (.mobileconfig)"
                      steps={[
                        'Mở trang cashzone.vn/guide bằng trình duyệt Safari (không mở trong Zalo/Messenger).',
                        'Bấm "Tải Hồ Sơ iPhone (.mobileconfig)" ➔ Chọn "Cho phép" khi Safari hỏi tải hồ sơ cấu hình.',
                        'Mở ứng dụng Cài đặt trên iPhone ➔ Bấm vào "Đã tải về hồ sơ" (hoặc Cài đặt chung ➔ Quản lý VPN & Thiết bị) ➔ Chọn CashZone ➔ Bấm Cài đặt.',
                        'Quay về màn hình chính mở icon CashZone ➔ Bấm Đăng nhập Google ➔ Sau khi Safari báo thành công, quay lại App là tự vào.',
                      ]}
                    />

                    <DeviceInstallCard
                      badge="Android (Samsung, Oppo, Xiaomi...)"
                      title="Cài chính thức từ Google Play (CH Play)"
                      accent="emerald"
                      downloadHref="https://play.google.com/store/apps/details?id=vn.cashzone.app"
                      downloadLabel="Mở Google Play (CH Play)"
                      steps={[
                        'Bấm nút "Mở Google Play (CH Play)" ở bên dưới để mở thẳng trang ứng dụng CashZone chính thức.',
                        'Chạm nút "Cài đặt" (Install) trên cửa hàng Google Play và đợi vài giây.',
                        'Mở App CashZone từ màn hình chính ➔ Bấm "Tiếp tục với Google" để chọn tài khoản Gmail có sẵn trên máy và đăng nhập ngay.',
                        'Vào mục Nhiệm vụ trên App để nhận ngay +5.000đ thưởng chào mừng cài đặt mới.',
                      ]}
                    />
                  </div>
                </div>
              </section>
            </>
          )}

          {/* QUY TRÌNH 4 BƯỚC */}
          <section className="py-12 sm:py-16">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHeading
                eyebrow={isAppTab ? 'Tóm tắt 4 bước' : `Quy trình 4 bước ${currentGuide.name}`}
                title={
                  isAppTab
                    ? '4 bước cài App & nhận +5.000đ vào ví'
                    : `Cách chốt đơn trên ${currentGuide.name} để 100% nhận tiền hoàn`
                }
                description={
                  isAppTab
                    ? 'Hoàn tất nhanh gọn trong chưa đầy 1 phút.'
                    : 'Thao tác rất đơn giản, chỉ mất chưa đầy 10 giây trước khi thanh toán.'
                }
              />

              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {currentGuide.steps.map((step) => (
                  <article
                    key={step.title}
                    className="rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                        <Icon name={step.icon} size={20} />
                      </span>
                      <span className="text-2xl font-black text-slate-200 dark:text-slate-700 font-mono">
                        0{step.step}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-ink dark:text-white">
                      {step.title}
                    </h3>
                    <p className="text-xs leading-5 text-slate-600 dark:text-slate-400">{step.desc}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* LƯU Ý NÊN LÀM & CẦN TRÁNH */}
          <section
            id="cac-luu-y"
            className="scroll-mt-24 border-y border-[#e8e1d7] bg-white py-12 dark:border-slate-800 dark:bg-[#07110d] sm:py-16"
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHeading
                eyebrow={isAppTab ? 'Lưu ý quan trọng' : 'Bí quyết tránh mất đơn'}
                title={
                  isAppTab
                    ? 'Những điều NÊN LÀM & CẦN TRÁNH khi cài App CashZone'
                    : `Những điều NÊN LÀM & CẦN TRÁNH khi mua sắm trên ${currentGuide.name}`
                }
                description={
                  isAppTab
                    ? 'Giúp quá trình cài đặt và đăng nhập Google diễn ra suôn sẻ 100%.'
                    : 'Đảm bảo phiên chuyển tiếp của bạn không bị gián đoạn.'
                }
              />

              <div className="mt-8 grid gap-4 lg:grid-cols-2">
                <ChecklistCard
                  title="Nên làm"
                  icon="check"
                  items={currentGuide.dos}
                  tone="green"
                />
                <ChecklistCard
                  title="Cần tránh"
                  icon="activity"
                  items={currentGuide.donts}
                  tone="red"
                />
              </div>
            </div>
          </section>

          {/* CÂU HỎI THƯỜNG GẶP FAQ (ACCORDION) */}
          {currentGuide.faqs && currentGuide.faqs.length > 0 && (
            <section className="py-12 sm:py-16 bg-[#f8f6f0] dark:bg-slate-900/50">
              <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-6">
                <SectionHeading
                  eyebrow="Giải đáp thắc mắc"
                  title={`Câu hỏi thường gặp về ${currentGuide.name}`}
                  description="Bấm vào từng câu hỏi để xem giải đáp chi tiết."
                />

                <div className="space-y-3 mt-6">
                  {currentGuide.faqs.map((faq, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div
                        key={faq.q}
                        className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                          className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                        >
                          <span className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-black text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                              ?
                            </span>
                            <span>{faq.q}</span>
                          </span>
                          <span className="text-lg font-bold text-slate-400 shrink-0">
                            {isOpen ? '−' : '+'}
                          </span>
                        </button>
                        {isOpen && (
                          <div className="px-5 pb-4 pt-0 text-xs leading-relaxed text-slate-600 dark:text-slate-300 pl-14">
                            {faq.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* CTA CUỐI TRANG */}
          {isAppTab ? (
            <section className="bg-white py-12 dark:bg-slate-950 sm:py-16">
              <div className="mx-auto max-w-4xl px-4 sm:px-6">
                <div className="rounded-[28px] border border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50 via-white to-teal-50/60 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-950 p-6 sm:p-10 text-center space-y-4 shadow-sm">
                  <div className="eyebrow">Hoàn tất cài đặt</div>
                  <h2 className="text-2xl sm:text-3xl font-black text-ink dark:text-white tracking-tight">
                    Đã cài xong App CashZone? Nhận ngay +5.000đ!
                  </h2>
                  <p className="mx-auto max-w-xl text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Mở mục Nhiệm Vụ để nhận thưởng cài App, hoặc xem tiếp hướng dẫn tạo link hoàn tiền Sộp Pe để bắt đầu mua sắm tiết kiệm.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <Link to="/missions" className="btn-primary">
                      <Icon name="gift" size={16} />
                      Nhận thưởng +5.000đ ngay
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchParams({ platform: 'shopee' });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="btn-secondary"
                    >
                      🛍️ Xem hướng dẫn mua Sộp Pe
                    </button>
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <section id="tao-link-ngay" className="scroll-mt-24 bg-white py-12 dark:bg-slate-950 sm:py-16">
              <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-6">
                <SectionHeading
                  eyebrow="Thực hành ngay"
                  title={`Tạo link hoàn tiền ${currentGuide.name} ngay lập tức`}
                  description="Dán link sản phẩm hoặc dịch vụ bạn đang quan tâm để trải nghiệm hệ thống."
                />
                <div className="rounded-[24px] border border-brand-200 bg-[#fbfaf6] p-4 shadow-sm dark:border-brand-800 dark:bg-slate-900 sm:p-6">
                  <LinkConverter compact />
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function AppInstallVideoPlayer({ videoUrl }) {
  const youtubeEmbed = getYouTubeEmbedUrl(videoUrl);
  const isShorts = /youtube\.com\/shorts\//i.test(String(videoUrl || ''));

  if (youtubeEmbed) {
    return (
      <div className="overflow-hidden rounded-[24px] border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-lg">
        <div className={isShorts ? 'mx-auto max-w-[360px] aspect-[9/16]' : 'aspect-video w-full'}>
          <iframe
            src={youtubeEmbed}
            title="Video hướng dẫn cài đặt App CashZone"
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    );
  }

  if (videoUrl) {
    return (
      <div className="overflow-hidden rounded-[24px] border border-slate-200 dark:border-slate-800 bg-black shadow-lg">
        <video
          src={videoUrl}
          controls
          playsInline
          preload="metadata"
          className="w-full max-h-[540px] mx-auto"
        />
      </div>
    );
  }

  return (
    <div className="rounded-[24px] border-2 border-dashed border-emerald-300 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-8 sm:p-12 text-center shadow-2xs">
      <div className="mx-auto flex max-w-lg flex-col items-center space-y-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 shadow-2xs">
          <span className="text-2xl ml-0.5">▶</span>
        </div>
        <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
          Video hướng dẫn đang được cập nhật
        </span>
        <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
          Video Hướng Dẫn Cài App iPhone & Android (30 Giây)
        </h3>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Video quay màn hình hướng dẫn trực quan từ A-Z đang được hoàn thiện và sẽ sớm hiển thị ngay tại khung này. Trong lúc chờ đợi, bạn có thể làm theo hướng dẫn 4 bước chi tiết ngay bên dưới.
        </p>
      </div>
    </div>
  );
}

function DeviceInstallCard({ badge, title, accent, downloadHref, downloadLabel, isDownload = false, steps }) {
  const isEmerald = accent === 'emerald';
  return (
    <article className="rounded-[24px] border border-slate-200 dark:border-slate-800 bg-[#fbfaf6] dark:bg-slate-900 p-6 sm:p-7 flex flex-col justify-between space-y-6 shadow-2xs">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-black ${
              isEmerald
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                : 'bg-slate-900 text-white dark:bg-slate-700'
            }`}
          >
            {badge}
          </span>
        </div>
        <h3 className="text-xl font-black text-ink dark:text-white">{title}</h3>
        <ol className="space-y-3">
          {steps.map((text, idx) => (
            <li key={text} className="flex items-start gap-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                  isEmerald
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-white dark:bg-slate-700'
                }`}
              >
                {idx + 1}
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="pt-2">
        <a
          href={downloadHref}
          download={isDownload || undefined}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs font-black text-white shadow-sm transition active:scale-95 ${
            isEmerald ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600'
          }`}
        >
          <Icon name={isDownload ? 'download' : 'smartphone'} size={16} />
          {downloadLabel}
        </a>
      </div>
    </article>
  );
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <div className="eyebrow">{eyebrow}</div>
      <h2 className="mt-2 text-2xl font-black leading-tight tracking-[-0.04em] text-ink dark:text-white sm:text-3xl">
        {title}
      </h2>
      <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-400 sm:text-sm">{description}</p>
    </div>
  );
}

function GuideFact({ label, value }) {
  return (
    <div className="min-w-0 text-center">
      <div className="truncate text-xs font-black tabular-nums text-white sm:text-sm">{value}</div>
      <div className="mt-0.5 truncate text-[9px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </div>
    </div>
  );
}

function ChecklistCard({ title, icon, items, tone }) {
  const green = tone === 'green';
  return (
    <article
      className={`rounded-[22px] border p-5 sm:p-6 ${
        green
          ? 'border-brand-200 bg-brand-50 dark:border-brand-800 dark:bg-brand-900/20'
          : 'border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/20'
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
            green ? 'bg-brand-600 text-white' : 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-200'
          }`}
        >
          <Icon name={icon} size={18} />
        </span>
        <h3 className="text-lg font-black text-ink dark:text-white">{title}</h3>
      </div>
      <ul className="mt-4 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-xs leading-5 text-slate-700 dark:text-slate-200">
            <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${green ? 'bg-brand-600' : 'bg-red-500'}`} />
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}
