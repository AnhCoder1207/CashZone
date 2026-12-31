import { useEffect, useState } from 'react';
import Icon from './Icon';

const headings = { dashboard: 'Vận hành', marketing: 'Tiếp thị và ưu đãi', blog_group: 'Nội dung và kênh', staff: 'Hệ thống' };

export default function AdminNavigation({ tabs, activeTab, group, selectTab }) {
  const [expanded, setExpanded] = useState({ orders_group: true, logs_group: true });

  useEffect(() => {
    if (group) setExpanded((old) => ({ ...old, [group.id]: true }));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [group, activeTab.id]);

  function destination(item) {
    return (
      <button
        key={item.id}
        type="button"
        className="admin-destination"
        aria-current={activeTab.id === item.id ? 'page' : undefined}
        onClick={(event) => {
          const drawer = event.currentTarget.closest('details');
          if (drawer) {
            drawer.open = false;
            drawer.querySelector('summary').focus();
          }
          selectTab(item.id);
        }}
      >
        <Icon name={item.icon} size={18} />
        {item.label}
      </button>
    );
  }

  const menu = (
    <nav aria-label="Quản trị" className="admin-menu">
      {tabs.map((item) => (
        <div key={item.id}>
          {headings[item.id] && <p>{headings[item.id]}</p>}
          {item.children ? (
            <>
              <button type="button" className={group === item ? 'leaf' : ''}
                aria-expanded={!!expanded[item.id]}
                onClick={() => setExpanded((old) => ({ ...old, [item.id]: !old[item.id] }))}>
                <Icon name={item.icon} size={18} />
                {item.label}
                <Icon name={expanded[item.id] ? 'chevron-down' : 'chevron-right'} size={16} className="ml-auto" />
              </button>
              {expanded[item.id] && <div className="admin-children">{item.children.map(destination)}</div>}
            </>
          ) : destination(item)}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <aside className="admin-rail hidden xl:block">{menu}</aside>
      <details className="admin-drawer group xl:hidden">
        <summary className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm font-semibold">
          <Icon name="menu" size={20} /> Mục quản trị
          <span data-cut className="ml-auto min-w-0 leaf">{activeTab.label}</span>
          <Icon name="chevron-down" className="group-open:rotate-180" size={16} />
        </summary>
        {menu}
      </details>
    </>
  );
}
