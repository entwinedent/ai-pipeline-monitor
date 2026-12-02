import { useTheme } from "../providers";
import { Button } from "../../components/ui";

export function Header() {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="header">
      <div className="header__title">AI Pipeline Monitor</div>
      <Button variant="secondary" onClick={toggleTheme} aria-label="Toggle color theme">
        {theme === "dark" ? "Light theme" : "Dark theme"}
      </Button>
    </header>
  );
}
