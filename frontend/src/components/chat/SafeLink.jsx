/** Renders a link only for https: and mailto: URLs; anything else becomes plain text. */
export function isSafeUrl(href) {
  return typeof href === "string" && /^(https:|mailto:)/i.test(href);
}

export default function SafeLink({ href, children, className = "text-cyan underline underline-offset-2" }) {
  if (!isSafeUrl(href)) return <span>{children}</span>;
  const external = href.startsWith("https:");
  return (
    <a
      href={href}
      className={className}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}