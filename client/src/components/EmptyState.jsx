export default function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="graph-paper rounded-xl border border-dashed border-line px-6 py-12 text-center">
      {Icon && <Icon className="mx-auto mb-3 size-8 text-pen" aria-hidden />}
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
