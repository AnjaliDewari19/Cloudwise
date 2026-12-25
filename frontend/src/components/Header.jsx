export default function Header({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="other-page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="subheading">{subtitle}</p>}
      </div>
      {actions && <div className="action-row no-print">{actions}</div>}
    </div>
  );
}
