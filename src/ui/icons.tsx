import type { SVGProps } from 'react';

const Icon = ({ children, ...props }: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    {children}
  </svg>
);
type P = SVGProps<SVGSVGElement>;

export const ClientsIcon = (p: P) => <Icon {...p}><path d="M12 9h24a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H22l-10 8v-8a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5Z"/><path d="M24 28c-5-3.500-8-6.300-8-9.300a4 4 0 0 1 8-1.200 4 4 0 0 1 8 1.200c0 3-3 5.800-8 9.300Z"/></Icon>;
export const DishesIcon = (p: P) => <Icon {...p}><circle cx="25" cy="24" r="11.500"/><circle cx="25" cy="24" r="6.500"/><path d="M6 10v8a3.500 3.500 0 0 0 7 0v-8M9.500 10v28M43 10c-3 2-4 8-3 16h3v12"/></Icon>;
export const SpecialDaysIcon = (p: P) => <Icon {...p}><path d="M8 21h32v18a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V21Z"/><path d="m8 21-1.500-7L37 7l1.500 7L8 21Zm7-9 5 5.500m5-8 5 5.500M14 21l-4 6m14-6-4 6m14-6-4 6M8 27h32"/></Icon>;
export const PlaceIcon = (p: P) => <Icon {...p}><path d="M24 36c-8-8-12-12.500-12-18a12 12 0 0 1 24 0c0 5.500-4 10-12 18Z"/><path d="M19.500 23v-4.500a3.500 3.500 0 0 1 1.500-6.700 3.500 3.500 0 0 1 6 0 3.500 3.500 0 0 1 1.500 6.700V23h-9Z"/><path d="M13 34c-4 1-6 2.300-6 4 0 3 7.600 5 17 5s17-2 17-5c0-1.700-2-3-6-4"/></Icon>;
export const HomeIcon = (p: P) => <Icon {...p}><path d="M7 22 24 8l17 14M12 19v21h24V19M20 40V28h8v12"/></Icon>;
export const PizzaIcon = (p: P) => <Icon {...p}><path d="M24 43 7 12c11-7 23-7 34 0L24 43Z"/><path d="M10 17.500c9-5 19-5 28 0"/><circle cx="20" cy="23" r="2.500"/><circle cx="28" cy="27" r="2.500"/></Icon>;
export const BagIcon = (p: P) => <Icon {...p}><path d="M10 16h28l-2 26H12l-2-26Z"/><path d="M17 20v-8a7 7 0 0 1 14 0v8"/></Icon>;
export const ReceiptIcon = (p: P) => <Icon {...p}><path d="M12 6h24v36l-4-3-4 3-4-3-4 3-4-3-4 3V6Z"/><path d="M18 16h12M18 24h12M18 31h7"/></Icon>;
