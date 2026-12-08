import Link from "next/link";

const styles = {
  primary: "bg-accent text-accent-ink hover:opacity-90",
  secondary: "border border-line bg-surface text-ink hover:border-accent hover:text-accent",
};

export function ButtonLink({
  href,
  variant = "primary",
  external,
  children,
}: {
  href: string;
  variant?: keyof typeof styles;
  external?: boolean;
  children: React.ReactNode;
}) {
  const className = `inline-block rounded-md px-5 py-3 font-medium ${styles[variant]}`;
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
