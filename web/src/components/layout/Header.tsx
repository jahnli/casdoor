import * as React from "react";
import i18next from "i18next";
import * as Cookie from "cookie";
import {ChevronDown, LogOut, Settings} from "lucide-react";
import {useLocation, useNavigate} from "react-router-dom";
import {UserAvatar, UserAvatarInline} from "@semi-intl/avatar/avatar";
import {SidebarTrigger} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {CommandPaletteTrigger} from "@/components/common/CommandPalette";
import {BreadcrumbBar} from "@/components/layout/BreadcrumbBar";
import {LanguageSelect} from "@/components/common/LanguageSelect";
import {OrganizationSelect} from "@/components/common/OrganizationSelect";
import {OpenTour} from "@/components/common/ConsoleTour";
import {ThemeToggle} from "@/components/common/ThemeToggle";
import {useAccount} from "@/hooks/use-account";
import {useLogout} from "@/hooks/use-logout";
import {useHoverMenu} from "@/hooks/use-hover-menu";
import {isWidgetVisible} from "@/lib/nav";
import * as UserBackend from "@/backend/UserBackend";
import * as Setting from "@/lib/setting";

export function Header({onOpenPalette}: {onOpenPalette: () => void}) {
  const {account} = useAccount();
  const navigate = useNavigate();
  const location = useLocation();
  const [organization, setOrganizationState] = React.useState(() => Setting.getOrganization());
  const logout = useLogout();
  const accountMenu = useHoverMenu();

  if (!account) {
    return null;
  }

  const exitImpersonation = () => {
    UserBackend.exitImpersonateUser(account.owner, account.name).then((res: any) => {
      if (res.status === "ok") {
        Setting.showMessage("success", i18next.t("account:Exit impersonation"));
        navigate("/");
        window.location.reload();
      } else {
        Setting.showMessage("error", res.msg);
      }
    });
  };

  const impersonating = (() => {
    try {
      return Boolean(Cookie.parse(document.cookie)["impersonateUser"]);
    } catch {
      return false;
    }
  })();

  const identity = Setting.getAvatarUser(account, Setting.isAdminUser(account) ? `${account.owner}/${account.name}` : account.name);
  const showOrganizationSelect = Setting.isAdminUser(account) && !location.pathname.startsWith("/trees");

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      {/* toggles the rail on a desktop and opens the sheet on a phone */}
      <SidebarTrigger className="-ml-1" />
      <BreadcrumbBar />

      <div className="ml-auto flex items-center gap-1.5">
        <CommandPaletteTrigger onOpen={onOpenPalette} />
        {showOrganizationSelect && (
          <OrganizationSelect
            withAll
            value={organization}
            className="hidden h-8 w-32 sm:flex lg:w-[190px]"
            onChange={(value) => {
              setOrganizationState(value);
              Setting.setOrganization(value);
            }}
          />
        )}
        {isWidgetVisible(account, "language") && <LanguageSelect languages={account.organization?.languages} />}
        {isWidgetVisible(account, "theme") && <ThemeToggle />}
        {isWidgetVisible(account, "tour") && <OpenTour />}

        <DropdownMenu {...accountMenu.root}>
          <DropdownMenuTrigger asChild {...accountMenu.trigger}>
            <button type="button" className="ml-1 flex max-w-28 items-center gap-2 rounded-md p-1 hover:bg-accent lg:max-w-56">
              <UserAvatarInline user={identity} />
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56" {...accountMenu.content}>
            <DropdownMenuLabel>
              <UserAvatar user={identity} />
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate("/account")}>
              <Settings />
              {i18next.t("account:My Account")}
            </DropdownMenuItem>
            {impersonating ? (
              <DropdownMenuItem onSelect={exitImpersonation}>
                <LogOut />
                {i18next.t("account:Exit impersonation")}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={logout}>
                <LogOut />
                {i18next.t("account:Logout")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
