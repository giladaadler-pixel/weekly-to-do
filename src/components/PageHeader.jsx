// The same header on every page: a small gray uppercase label over a big bold title,
// left-aligned. children (optional) sit under the title, like the Week page's week arrows.
export default function PageHeader({ kicker, title, children }) {
  return (
    <header className="page-header">
      <span className="kicker">{kicker}</span>
      <h1>{title}</h1>
      {children}
    </header>
  );
}
