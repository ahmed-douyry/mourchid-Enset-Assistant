import { useState } from "react";
import { Globe, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, type SelectOption } from "@/components/ui/select";
import { getLoginLocale, setLoginLocale, type LoginLocale } from "@/services/auth";
import { useTheme } from "@/theme/ThemeProvider";

const loginLanguages: SelectOption<LoginLocale>[] = [
  { value: "fr", label: "Français" },
  { value: "en", label: "English" },
];

export function Topbar({ title, subtitle }: { title: string; subtitle?: string }) {
  const { theme, toggle } = useTheme();
  const [language, setLanguage] = useState(() => getLoginLocale() ?? "fr");
  const isDark = theme === "dark";
  const themeLabel = isDark ? "Activer le thème clair" : "Activer le thème sombre";

  return (
    <header className="topbar-capsule flex min-w-0 items-center justify-between gap-3 px-3 py-1.5 md:px-4 md:py-2">
      <div className="min-w-0">
        <h1 className="text-base font-bold leading-tight tracking-tight text-foreground sm:text-xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs leading-tight text-muted">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Select
          label="Langue de connexion"
          value={language}
          options={loginLanguages}
          onChange={(locale) => { setLoginLocale(locale); setLanguage(locale); }}
          icon={Globe}
          iconOnly
          className="theme-switch"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={toggle}
          aria-label={themeLabel}
          title={themeLabel}
          className="theme-switch relative h-9 w-9 shrink-0 bg-surface-muted"
          data-theme={theme}
        >
          <span className="relative block h-[18px] w-[18px]" aria-hidden="true">
            <Sun className="theme-sun absolute inset-0 h-[18px] w-[18px] text-warning" />
            <Moon className="theme-moon absolute inset-0 h-[18px] w-[18px] text-primary" />
          </span>
        </Button>
      </div>
    </header>
  );
}
