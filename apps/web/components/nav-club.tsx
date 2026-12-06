"use client";

import Link from "next/link";
import { Compass, type LucideIcon } from "lucide-react";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@repo/ui/components/ui/sidebar";

export function NavClub({
  items,
  groupLabel = "Federação Ativa",
}: {
  items: {
    title: string;
    url: string;
    icon: LucideIcon;
    isActive?: boolean;
    badge?: string;
  }[];
  groupLabel?: string;
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="truncate font-semibold tracking-widest">
        {groupLabel}
      </SidebarGroupLabel>

      <SidebarMenu>
        {items.length === 0 ? (
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="Explorar Federações"
              className="text-muted-foreground hover:text-foreground"
            >
              <Link href="/app/federations">
                <Compass aria-hidden="true" />
                <span>Escolher uma Federação</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ) : (
          items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                asChild
                tooltip={item.title}
                isActive={item.isActive}
                className={
                  item.badge && item.badge.length > 3 ? "pr-14" : undefined
                }
              >
                <Link
                  href={item.url}
                  aria-current={item.isActive ? "page" : undefined}
                >
                  <item.icon aria-hidden="true" />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
              {item.badge && (
                <SidebarMenuBadge className="font-mono text-[10px] font-bold text-primary">
                  {item.badge}
                </SidebarMenuBadge>
              )}
            </SidebarMenuItem>
          ))
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}
