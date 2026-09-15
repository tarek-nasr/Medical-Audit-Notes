interface LoaderProps {
  size?: 'small' | 'medium' | 'large';
  label?: string;
  inline?: boolean;
}

const DIMENSIONS: Record<NonNullable<LoaderProps['size']>, number> = {
  small: 14,
  medium: 22,
  large: 32,
};

export function Loader({ size = 'medium', label, inline = false }: LoaderProps) {
  const dim = DIMENSIONS[size];
  const spinner = (
    <svg
      className="loader-spin"
      width={dim}
      height={dim}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );

  if (inline) {
    return (
      <span className="loader-inline">
        {spinner}
        {label && <span>{label}</span>}
      </span>
    );
  }

  return (
    <div className="empty-state">
      <div className="empty-icon">{spinner}</div>
      {label && <div className="empty-title">{label}</div>}
    </div>
  );
}
