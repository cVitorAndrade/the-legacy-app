"use client";

import type { ComponentProps } from "react";
import { usePathname } from "next/navigation";
import { Separator } from "@repo/ui/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@repo/ui/components/ui/sidebar";
import { useLogout } from "../hooks/use-auth-actions";
import { getMenuList } from "../lib/menu-list";
import { useAuthStore } from "../store/auth.store";
import { useActiveFederation } from "./active-federation-provider";
import { NavClub } from "./nav-club";
import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";
import { TeamSwitcher } from "./team-switcher";

const FALLBACK_USER = {
  name: "Técnico",
  email: "",
  avatar: null,
};

function AppSidebarNavigation() {
  const pathname = usePathname();
  const { isHydrated, memberships, activeMembership } = useActiveFederation();

  const effectiveMembership = isHydrated ? activeMembership : null;
  const effectiveCount = isHydrated ? memberships.length : 0;

  const { navClub, navGlobal } = getMenuList(
    pathname,
    effectiveMembership,
    effectiveCount,
  );

  const clubGroupLabel = effectiveMembership?.club
    ? `Clube • ${effectiveMembership.club.abbreviation}`
    : effectiveMembership
      ? `Federação • ${effectiveMembership.federationName}`
      : "Federação Ativa";

  return (
    <>
      <NavMain items={navGlobal} />
      <div className="px-4">
        <Separator />
      </div>
      <NavClub items={navClub} groupLabel={clubGroupLabel} />
    </>
  );
}

function AppSidebarFooterUser() {
  const authUser = useAuthStore((state) => state.user);
  const { logout } = useLogout();

  const navUser = authUser
    ? {
        name: authUser.name.trim() || authUser.username || FALLBACK_USER.name,
        email: authUser.email,
        avatar: null,
      }
    : FALLBACK_USER;

  return <NavUser user={navUser} onLogout={logout} />;
}

export function AppSidebar({ ...props }: ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <AppSidebarNavigation />
      </SidebarContent>
      <SidebarFooter>
        <AppSidebarFooterUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
