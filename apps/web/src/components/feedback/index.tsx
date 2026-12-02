import type { ReactNode } from "react";
import { Badge, Button, Card, Skeleton } from "../ui";

export function ComingSoonPage({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <section className="page">
      <header className="page-header">
        <h1>{title}</h1>
        {description ? <p className="muted">{description}</p> : null}
      </header>
      <Card>
        <div className="stack">
          <Badge tone="info">Foundation</Badge>
          <p className="muted">
            This area is scaffolded and will be wired up in the next module.
          </p>
        </div>
      </Card>
    </section>
  );
}

export function EmptyState({
  title = "Nothing here yet",
  description,
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Card>
      <div className="stack">
        <h2>{title}</h2>
        {description ? <p className="muted">{description}</p> : null}
        {action}
      </div>
    </Card>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <Card>
      <div className="stack">
        <Badge tone="danger">Error</Badge>
        <h2>{title}</h2>
        {description ? <p className="muted">{description}</p> : null}
        {onRetry ? (
          <div>
            <Button variant="secondary" onClick={onRetry}>
              Try again
            </Button>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="stack" aria-busy="true" aria-label={label}>
      <Skeleton height="1.25rem" width="40%" />
      <Skeleton height="4rem" />
      <Skeleton height="4rem" />
    </div>
  );
}
