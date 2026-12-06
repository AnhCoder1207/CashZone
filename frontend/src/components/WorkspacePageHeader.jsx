import Icon from './Icon';

export default function WorkspacePageHeader({
  icon,
  eyebrow = 'Tài khoản CashZone',
  title,
  description,
  children,
}) {
  return (
    <section className="flex flex-col gap-4 rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex items-start gap-4">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300 sm:h-12 sm:w-12">
          <Icon name={icon} size={22} />
        </span>
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h1 className="mt-1 text-2xl font-black tracking-[-0.04em] text-ink dark:text-white">
            {title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500">
            {description}
          </p>
        </div>
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </section>
  );
}
