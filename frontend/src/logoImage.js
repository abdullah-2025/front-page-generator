import logo924 from './assets/logo/szabist-logo.webp';
import logo160 from './assets/logo/szabist-logo-160.webp';
import logo320 from './assets/logo/szabist-logo-320.webp';
import logo640 from './assets/logo/szabist-logo-640.webp';

// Variants are built by scripts/build_responsive_images.py.
export const LOGO_SRC = logo924;
export const LOGO_SRCSET = `${logo160} 160w, ${logo320} 320w, ${logo640} 640w, ${logo924} 924w`;

// Rendered widths of the logo's content box in each place it is used.
export const LOGO_SIZES = {
  nav: '(max-width: 1023px) 96px, 112px', // .home-nav-logo img
  coverForm: '274px', // .app-logo: 80px tall
  gpaHero: '296px', // .gpa-logo: 320px wide minus 12px padding each side
};
