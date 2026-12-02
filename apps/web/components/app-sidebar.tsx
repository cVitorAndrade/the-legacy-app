"use client";

import { Suspense, type ComponentProps } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Separator } from "@repo/ui/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@repo/ui/components/ui/sidebar";
import { getMenuList } from "../lib/menu-list";
import { useActiveFederation } from "./active-federation-provider";
import { NavClub } from "./nav-club";
import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";
import { TeamSwitcher } from "./team-switcher";

const DEFAULT_USER = {
  name: "Você (Técnico)",
  email: "voce_pes6@thelegacy.gg",
  avatar: "",
};

function AppSidebarNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeHubTab = searchParams.get("tab");
  const { isHydrated, memberships, activeMembership } = useActiveFederation();

  const effectiveMembership = isHydrated ? activeMembership : null;
  const effectiveCount = isHydrated ? memberships.length : 0;

  const { navClub, navGlobal } = getMenuList(
    pathname,
    effectiveMembership,
    effectiveCount,
    activeHubTab,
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

export function AppSidebar({ ...props }: ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <Suspense fallback={null}>
          <AppSidebarNavigation />
        </Suspense>
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={DEFAULT_USER} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
