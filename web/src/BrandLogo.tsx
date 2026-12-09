type BrandLogoProps = {
  placement?: 'login' | 'sidebar' | 'topbar';
  className?: string;
};

/**
 * Displays the exact supplied FleetTrack BD artwork.
 * Lighting and hover effects are purely CSS; the logo image is not redrawn.
 */
export function BrandLogo({ placement = 'sidebar', className = '' }: BrandLogoProps) {
  return (
    <span className={`ft-brand-logo ft-brand-logo--${placement} ${className}`.trim()}>
      <span className="ft-brand-logo__ambient" aria-hidden="true" />
      <img
        src="/assets/fleettrack-logo.webp"
        alt="FleetTrack BD — Fleet Management, Maintenance, Compliance"
        draggable={false}
        loading={placement === 'login' ? 'eager' : 'lazy'}
      />
      <span className="ft-brand-logo__beam" aria-hidden="true" />
    </span>
  );
}
