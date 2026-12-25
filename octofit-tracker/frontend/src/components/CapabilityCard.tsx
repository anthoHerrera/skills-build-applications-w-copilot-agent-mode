import { useEffect, useState, type ReactNode } from 'react';

type Props<T> = {
  title: string;
  description: string;
  emptyMessage: string;
  loadItems: () => Promise<T[]>;
  renderItems: (items: T[]) => ReactNode;
};

export function CapabilityCard<T>({ title, description, emptyMessage, loadItems, renderItems }: Props<T>) {
  const [items, setItems] = useState<T[]>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    loadItems().then((result) => {
      if (active) setItems(result);
    }).catch((reason: unknown) => {
      if (!active) return;
      const message = reason instanceof Error ? reason.message : String(reason);
      setError(`Unable to load ${title.toLowerCase()}: ${message}`);
    });
    return () => {
      active = false;
    };
  }, [loadItems, title]);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">{title}</h2>
        <p>{description}</p>
        {error ? <p role="alert">{error}</p> : items === undefined ? (
          <p role="status">Loading {title.toLowerCase()}...</p>
        ) : items.length === 0 ? (
          <p>{emptyMessage}</p>
        ) : renderItems(items)}
      </div>
    </section>
  );
}
