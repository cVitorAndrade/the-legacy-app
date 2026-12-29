import {
  CalendarDays,
  Dices,
  Dumbbell,
  Gavel,
  Globe,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  PlusCircle,
  Shirt,
  Ticket,
  Trophy,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import {
  canManageFederationInvites,
  type UserFederationMembership,
} from "../app/app/federations/_shared/user-memberships";

export interface SidebarNavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  isActive: boolean;
  badge?: string;
}

export function getMenuList(
  pathname: string,
  activeMembership: UserFederationMembership | null = null,
  membershipsCount = 0,
): {
  navGlobal: SidebarNavItem[];
  navClub: SidebarNavItem[];
} {
  const navGlobal: SidebarNavItem[] = [
    {
      title: "Minhas Federações",
      url: "/app/my-federations",
      icon: LayoutGrid,
      isActive: pathname === "/app/my-federations",
      badge: membershipsCount > 0 ? String(membershipsCount) : undefined,
    },
    {
      title: "Explorar Federações",
      url: "/app/federations",
      icon: Globe,
      isActive: pathname === "/app/federations",
    },
    {
      title: "Nova Federação",
      url: "/app/federations/new",
      icon: PlusCircle,
      isActive: pathname.startsWith("/app/federations/new"),
    },
  ];

  if (!activeMembership) {
    return { navGlobal, navClub: [] };
  }

  const fedId = activeMembership.federationId;
  const fedBasePath = `/app/federations/${fedId}`;

  const navClub: SidebarNavItem[] = [
    {
      title: "Painel da Federação",
      url: "/app",
      icon: LayoutDashboard,
      isActive: pathname === "/app",
    },
    {
      title: "Sala de Draft",
      url: `${fedBasePath}/draft`,
      icon: Dices,
      isActive:
        pathname === `${fedBasePath}/draft` ||
        pathname.startsWith(`${fedBasePath}/draft/`),
      badge: activeMembership.isLiveDraftPending ? "AO VIVO" : undefined,
    },
    {
      title: "Classificação",
      url: `${fedBasePath}/standings`,
      icon: Trophy,
      isActive:
        pathname === `${fedBasePath}/standings` ||
        pathname.startsWith(`${fedBasePath}/standings/`),
    },
    {
      title: "Meu Elenco",
      url: `${fedBasePath}/squad`,
      icon: Shirt,
      isActive:
        pathname === `${fedBasePath}/squad` ||
        pathname.startsWith(`${fedBasePath}/squad/`),
    },
    {
      title: "Treinos",
      url: `${fedBasePath}/training`,
      icon: Dumbbell,
      isActive:
        pathname === `${fedBasePath}/training` ||
        pathname.startsWith(`${fedBasePath}/training/`),
    },
    {
      title: "Central de Jogos",
      url: `${fedBasePath}/matches`,
      icon: CalendarDays,
      isActive:
        pathname === `${fedBasePath}/matches` ||
        pathname.startsWith(`${fedBasePath}/matches/`),
    },
    {
      title: "Mercado & Leilões",
      url: `${fedBasePath}/market`,
      icon: Gavel,
      isActive:
        pathname === `${fedBasePath}/market` ||
        pathname.startsWith(`${fedBasePath}/market/`),
    },
    {
      title: "Financeiro",
      url: `${fedBasePath}/finances`,
      icon: Landmark,
      isActive:
        pathname === `${fedBasePath}/finances` ||
        pathname.startsWith(`${fedBasePath}/finances/`),
    },
    {
      title: "Vínculo & Clube",
      url: `${fedBasePath}/onboarding`,
      icon: UserCheck,
      isActive: pathname === `${fedBasePath}/onboarding`,
    },
  ];

  // Regra: FED-INV-03, T05-04 — Central de Convites exclusiva de owner e admin
  if (canManageFederationInvites(activeMembership.role)) {
    navClub.push({
      title: "Convites",
      url: `${fedBasePath}/invites`,
      icon: Ticket,
      isActive: pathname === `${fedBasePath}/invites`,
    });
  }

  return { navGlobal, navClub };
}
