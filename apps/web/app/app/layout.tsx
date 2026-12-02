import type { ReactNode } from "react";
import { Separator } from "@repo/ui/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@repo/ui/components/ui/sidebar";
import { ActiveFederationProvider } from "../../components/active-federation-provider";
import { AppHeaderHud } from "../../components/app-header-hud";
import { AppSidebar } from "../../components/app-sidebar";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <ActiveFederationProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-16">
            <div className="flex w-full min-w-0 items-center gap-2 px-4">
              <div className="flex shrink-0 items-center gap-2">
                <SidebarTrigger className="-ml-1" />
                <Separator
                  orientation="vertical"
                  className="mr-1 data-[orientation=vertical]:h-4"
                />
              </div>

              <AppHeaderHud />
            </div>
          </header>

          <main className="flex min-w-0 flex-1 flex-col px-4 pb-4">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </ActiveFederationProvider>
  );
}
