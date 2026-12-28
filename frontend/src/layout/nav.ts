import { ArrowLeftRight, BrainCircuit, LayoutDashboard, ListChecks, Send, ServerCog, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export const WORK_NAV: NavItem[] = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/queue', label: 'Review queue', icon: ListChecks },
  { to: '/app/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/app/model', label: 'Model feedback', icon: BrainCircuit },
];

export const ADMIN_NAV: NavItem[] = [
  { to: '/app/operations', label: 'Operations', icon: ServerCog },
  { to: '/app/test-payment', label: 'Test payment', icon: Send },
];
