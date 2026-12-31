import { useState } from 'react';
import { VN_BANKS, bankLabel, filterBanks, findBankByStoredName } from '../lib/banks';
import Icon from './Icon';
import { Modal, SearchBox } from './ui';

const OFTEN = ['MB', 'VCB', 'TCB', 'VPB', 'VTB', 'AGR', 'ACB', 'TPB', 'STB', 'BIDV'];
const often = OFTEN.map((short) => VN_BANKS.find((bank) => bank.short === short)).filter(Boolean);

/** Chọn ngân hàng: ô bấm mở danh sách tìm được, ngân hàng hay dùng đứng đầu, thiếu thì tự gõ. */
export default function BankSelect({ value, onChange, label = 'Ngân hàng', disabled = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const matched = findBankByStoredName(value);
  const [typing, setTyping] = useState(false);
  const own = typing || Boolean(value && !matched);
  const list = filterBanks(query);

  function pick(bank) {
    setTyping(false);
    onChange(bankLabel(bank));
    setOpen(false);
    setQuery('');
  }

  function typeIt() {
    setTyping(true);
    onChange(query);
    setOpen(false);
    setQuery('');
  }

  const row = (bank) => (
    <li key={bank.short + bank.bin}>
      <button
        type="button"
        onClick={() => pick(bank)}
        className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <span data-cut className="w-24 shrink-0 font-semibold">{bank.short}</span>
        <span data-cut className="min-w-0 flex-1 soft">{bank.name}</span>
        {matched?.bin === bank.bin && <Icon name="check" size={18} className="shrink-0 leaf" />}
      </button>
    </li>
  );

  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {own ? (
        <div className="flex gap-2">
          <input className="input" value={value} aria-label={label} placeholder="Tên ngân hàng" disabled={disabled} onChange={(event) => onChange(event.target.value)} />
          <button type="button" className="btn-secondary" style={{ minHeight: '2.75rem' }} disabled={disabled} onClick={() => setOpen(true)}>
            Danh sách
          </button>
        </div>
      ) : (
        <button type="button" className="input flex items-center justify-between gap-3 text-left" aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(true)}>
          <span data-cut className={`min-w-0 ${matched ? '' : 'soft'}`}>{matched ? `${matched.name} (${matched.short})` : 'Chọn ngân hàng'}</span>
          <Icon name="chevron-down" size={18} className="shrink-0 text-slate-500" />
        </button>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Chọn ngân hàng"
        foot={
          <button type="button" className="btn-secondary" onClick={typeIt}>
            Không có trong danh sách, tôi tự gõ
          </button>
        }
      >
        <SearchBox value={query} onChange={setQuery} placeholder="Tên hoặc mã ngân hàng" />
        {!query && (
          <>
            <h3 className="mb-1 mt-4 text-sm font-semibold soft">Hay dùng</h3>
            <ul>{often.map(row)}</ul>
            <h3 className="mb-1 mt-4 text-sm font-semibold soft">Tất cả</h3>
          </>
        )}
        <ul className={query ? 'mt-3' : ''}>{(query ? list : VN_BANKS.filter((bank) => !often.includes(bank))).map(row)}</ul>
        {query && !list.length && <p className="py-6 text-center soft">Không thấy ngân hàng này. Bấm nút bên dưới để tự gõ tên.</p>}
      </Modal>
    </div>
  );
}
