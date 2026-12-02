type SkipLinkProps = {
  href?: string;
  children?: string;
};

export function SkipLink({ href = "#main", children = "Skip to content" }: SkipLinkProps) {
  return (
    <a className="skip-link" href={href}>
      {children}
    </a>
  );
}

type LiveRegionProps = {
  message: string;
  politeness?: "polite" | "assertive";
};

export function LiveRegion({ message, politeness = "polite" }: LiveRegionProps) {
  return (
    <div aria-live={politeness} className="sr-only" role="status">
      {message}
    </div>
  );
}
