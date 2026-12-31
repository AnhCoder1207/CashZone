import { getFrontendBrand } from './brandConfig';

// Hướng dẫn mua theo từng nơi. Bốn bước giống nhau, mỗi nơi chỉ khác cách lấy link và lưu ý riêng.
const VIDEO = 'https://www.youtube.com/embed/KavooaOma4A?rel=0';

const PASTE = 'Dán vào ô tạo link của CashZone. Bạn thấy ngay số tiền hoàn dự kiến trước khi mua.';
const MONEY = (days) => `Đơn hiện trong mục Đơn hàng. Khi nơi bán xác nhận đơn thành công, thường sau khoảng ${days} ngày, tiền vào ví và rút được.`;

const RAW = {
  shopee: {
    video: VIDEO,
    copy: 'Mở món hàng trong ứng dụng, bấm Chia sẻ rồi chọn Sao chép liên kết.',
    order: 'Bấm mở sàn từ CashZone, đặt món hàng và thanh toán luôn trong lần mở đó. Mã giảm giá và miễn phí vận chuyển vẫn dùng như thường.',
    dos: [
      'Mở link hoàn tiền ngay trước khi thanh toán.',
      'Đổi sang món khác thì quay lại tạo link mới cho đúng món đó.',
      'Dùng mã giảm giá của sàn và của shop như bình thường.',
      'Giữ mã đơn hàng để tra cứu khi cần.',
    ],
    donts: [
      'Bấm quảng cáo trên Facebook, YouTube, Tóp Tóp hay Zalo giữa chừng.',
      'Thanh toán món đã nằm sẵn trong giỏ từ mấy ngày trước.',
      'Mua qua video hoặc livestream khi chưa tạo link từ trang sản phẩm.',
      'Hủy đơn rồi bấm Mua lại ngay trong ứng dụng.',
    ],
    faqs: [
      ['Mua xong bao lâu thì thấy đơn?', 'Sàn thường gửi dữ liệu về sau 15 đến 60 phút kể từ lúc bạn thanh toán xong. Quá một ngày chưa thấy, bạn vào mục Tìm đơn thiếu và nhập mã đơn.'],
      ['Có mất mã giảm giá của sàn không?', 'Không. Bạn vẫn áp mã giảm giá và miễn phí vận chuyển như thường, tiền hoàn là khoản nhận thêm.'],
      ['Khi nào rút được tiền?', (days) => `Sau khi bạn nhận hàng và hết thời gian đối soát, khoảng ${days} ngày. Trước đó tiền nằm ở mục chờ xác nhận.`],
    ],
  },
  tiktok: {
    video: VIDEO,
    copy: 'Mở món hàng trong ứng dụng, bấm Chia sẻ rồi chọn Sao chép liên kết.',
    order: 'Bấm mở sàn từ CashZone, chọn Mua ngay và thanh toán luôn trong lần mở đó.',
    dos: ['Đăng nhập CashZone trước khi tạo link.', 'Đặt hàng ngay sau khi được chuyển sang ứng dụng.', 'Dùng mã của sàn và của người bán như bình thường.'],
    donts: ['Xem tiếp video hay livestream của người bán khác trước khi thanh toán.', 'Hủy đơn rồi mua lại từ giỏ hàng cũ.'],
    faqs: [
      ['Sao mua xong chưa thấy đơn?', 'Dữ liệu thường về sau 30 đến 90 phút. Quá một ngày chưa thấy, bạn vào mục Tìm đơn thiếu và nhập mã đơn.'],
      ['Mua trong livestream có được hoàn tiền không?', 'Chỉ khi bạn đã tạo link từ trang sản phẩm và mua qua link đó. Mua thẳng trong livestream thì đơn được tính cho người bán hàng đang phát.'],
    ],
  },
  lazada: {
    copy: 'Mở món hàng trong ứng dụng, bấm Chia sẻ rồi chọn Sao chép liên kết.',
    order: 'Mở sàn qua link vừa tạo và thanh toán trong vòng 30 phút.',
    dos: ['Tạo link mới cho mỗi món hàng.', 'Mua ngay trong lần mở từ CashZone.'],
    donts: ['Thoát ứng dụng giữa chừng rồi mở lại từ biểu tượng.', 'Bấm quảng cáo khác trong lúc đặt hàng.'],
    faqs: [['Bao lâu thì thấy đơn?', 'Dữ liệu thường về sau 1 đến 2 giờ.']],
  },
  tiki: {
    copy: 'Sao chép link món hàng từ ứng dụng hoặc trang Tiki.vn.',
    order: 'Mở Tiki qua link vừa tạo và đặt hàng luôn.',
    dos: ['Mua ngay trong lần mở từ CashZone.'],
    donts: ['Thanh toán giỏ hàng đã để quá 24 giờ.'],
    faqs: [['Đơn giao nhanh có được hoàn tiền không?', 'Có, nếu bạn đặt qua link CashZone và Tiki xác nhận đơn thành công.']],
  },
  cellphones: {
    copy: 'Vào CellphoneS.com.vn, sao chép link trang sản phẩm.',
    order: 'Mở CellphoneS qua link vừa tạo rồi đặt mua. Nhận tại cửa hàng hay giao tận nhà đều được.',
    dos: ['Điền số điện thoại nhận hàng đúng với đơn đã đặt.', 'Đặt hàng trên trang trước khi ra cửa hàng nhận.'],
    donts: ['Đổi số điện thoại đặt hàng sau khi đã tạo đơn.'],
    faqs: [['Mua điện thoại có được hoàn tiền không?', 'Có với những sản phẩm CellphoneS cho hoàn tiền. Dán link vào là biết ngay số tiền.']],
  },
  agoda: {
    copy: 'Tìm khách sạn trên Agoda rồi sao chép link trang khách sạn.',
    order: 'Mở Agoda qua link vừa tạo, chọn ngày ở, loại phòng và thanh toán.',
    money: 'Sau khi bạn trả phòng, Agoda xác nhận đơn và tiền vào ví.',
    dos: ['Đặt đúng tên người ở và ngày ở.'],
    donts: ['Hủy hoặc đổi thông tin phòng qua kênh khác.'],
    faqs: [['Khi nào tiền hoàn vào ví?', 'Sau khi bạn trả phòng và Agoda xác nhận đơn hợp lệ.']],
  },
  traveloka: {
    copy: 'Sao chép link chuyến bay hoặc khách sạn trên Traveloka.',
    order: 'Mở Traveloka qua link vừa tạo và thanh toán trong thời gian giữ chỗ.',
    dos: ['Thanh toán trong thời gian Traveloka giữ chỗ.'],
    donts: ['Đổi chuyến qua tổng đài khác.'],
    faqs: [['Vé khứ hồi có được hoàn tiền không?', 'Có. Tiền hoàn tính trên giá trị của cả lần đặt.']],
  },
  vexere: {
    copy: 'Sao chép link tuyến đường hoặc nhà xe trên VeXeRe.',
    order: 'Mở VeXeRe qua link vừa tạo, chọn ghế và thanh toán.',
    money: 'Sau khi chuyến đi hoàn thành, VeXeRe xác nhận vé và tiền vào ví.',
    dos: ['Điền đúng thông tin hành khách.'],
    donts: ['Hoàn hoặc hủy vé đã được tính tiền hoàn.'],
    faqs: [['Vé xe limousine có được tính không?', 'Có, xe giường nằm và limousine đặt trên VeXeRe đều được tính.']],
  },
  klook: {
    copy: 'Sao chép link vé tham quan hoặc dịch vụ trên Klook.',
    order: 'Mở Klook qua link vừa tạo và thanh toán.',
    dos: ['Thanh toán một lần trong lần mở từ CashZone.'],
    donts: ['Thử lại bằng link cũ khi thanh toán bị lỗi. Bạn hãy tạo link mới.'],
    faqs: [['SIM du lịch có được hoàn tiền không?', 'Có, SIM, vé vui chơi và tour trên Klook đều được tính.']],
  },
  highlands: {
    steps: [
      ['Chọn voucher', 'Vào mục Voucher Highlands và chọn ưu đãi hợp với bạn.'],
      ['Lưu mã về Zalo', 'CashZone mở Highlands Coffee trong Zalo, mã QR được lưu ở đó.'],
      ['Đưa mã ở quầy', 'Cho thu ngân quét mã trước khi in hóa đơn.'],
      ['Nhận tiền hoàn', 'Bạn được giảm ngay trên hóa đơn. Tiền hoàn vào ví sau khi Highlands xác nhận.'],
    ],
    link: ['/highlands', 'Xem voucher Highlands'],
    dos: ['Đưa mã trước khi thu ngân in hóa đơn.', 'Xem hạn dùng của mã ngay trong Zalo.', 'Hỏi trước nếu quán nằm trong sân bay hoặc VinWonders, mã thường không áp dụng ở đó.'],
    donts: ['Dùng ảnh chụp mã từ nhiều ngày trước.', 'Dùng chung với phiếu quà tặng khác.'],
    faqs: [
      ['Lấy voucher có mất phí không?', 'Không. Bạn lấy mã miễn phí.'],
      ['Mã dùng cho món nào?', 'Mỗi voucher ghi rõ món và cỡ ly áp dụng. Bạn xem trong phần chi tiết trước khi lấy mã.'],
    ],
  },
};

export const GUIDES = Object.entries(RAW).map(([id, guide]) => {
  const { name, logoUrl } = getFrontendBrand(id);
  return {
    ...guide,
    id,
    name,
    logo: logoUrl,
    stepsFor: (days) =>
      guide.steps || [
        ['Sao chép link', guide.copy],
        ['Dán vào CashZone', PASTE],
        ['Mở và đặt hàng', guide.order],
        ['Nhận tiền hoàn', guide.money || MONEY(days)],
      ],
  };
});
