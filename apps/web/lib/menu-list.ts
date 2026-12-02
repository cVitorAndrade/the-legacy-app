import {
  CalendarDays,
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
import type { UserFederationMembership } from "../app/app/federations/_shared/user-memberships";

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
  activeHubTab: string | null = null,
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
  const hubPath = `/app/federations/${fedId}`;
  const isAtHub = pathname === hubPath;
  const normalizedTab =
    activeHubTab === "squad" ||
    activeHubTab === "matches" ||
    activeHubTab === "competitions" ||
    activeHubTab === "finances"
      ? activeHubTab
      : "overview";

  const navClub: SidebarNavItem[] = [
    {
      title: "Painel da Federação",
      url: "/app",
      icon: LayoutDashboard,
      isActive:
        pathname === "/app" || (isAtHub && normalizedTab === "overview"),
    },
    {
      title: "Meu Elenco",
      url: `${hubPath}?tab=squad`,
      icon: Shirt,
      isActive: isAtHub && normalizedTab === "squad",
    },
    {
      title: "Central de Jogos",
      url: `${hubPath}?tab=matches`,
      icon: CalendarDays,
      isActive: isAtHub && normalizedTab === "matches",
    },
    {
      title: "Competições & Clubes",
      url: `${hubPath}?tab=competitions`,
      icon: Trophy,
      isActive: isAtHub && normalizedTab === "competitions",
    },
    {
      title: "Mercado & Leilões",
      url: `/app/league/${fedId}/market`,
      icon: Gavel,
      isActive: pathname === `/app/league/${fedId}/market`,
    },
    {
      title: "Financeiro",
      url: `${hubPath}?tab=finances`,
      icon: Landmark,
      isActive: isAtHub && normalizedTab === "finances",
    },
    {
      title: "Vínculo & Clube",
      url: `${hubPath}/onboarding`,
      icon: UserCheck,
      isActive: pathname === `${hubPath}/onboarding`,
    },
    {
      title: "Convites",
      url: `${hubPath}/invites`,
      icon: Ticket,
      isActive: pathname === `${hubPath}/invites`,
    },
  ];

  return { navGlobal, navClub };
}
