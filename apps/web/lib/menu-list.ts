import {
  Gavel,
  Globe,
  LayoutDashboard,
  LayoutGrid,
  PlusCircle,
  Ticket,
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

  const navClub: SidebarNavItem[] = [
    {
      title: "Painel da Federação",
      url: "/app",
      icon: LayoutDashboard,
      isActive: pathname === "/app",
    },
    {
      title: "Mercado & Leilões",
      url: `/app/league/${fedId}/market`,
      icon: Gavel,
      isActive: pathname === `/app/league/${fedId}/market`,
    },
    {
      title: "Vínculo & Clube",
      url: `/app/federations/${fedId}/onboarding`,
      icon: UserCheck,
      isActive: pathname === `/app/federations/${fedId}/onboarding`,
    },
  ];

  if (activeMembership.role !== "member") {
    navClub.push({
      title: "Convites",
      url: `/app/federations/${fedId}/invites`,
      icon: Ticket,
      isActive: pathname === `/app/federations/${fedId}/invites`,
    });
  }

  return { navGlobal, navClub };
}
