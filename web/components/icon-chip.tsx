import { Chip } from "@heroui/react";
import type { LucideIcon } from "lucide-react";

type IconChipProps = {
  icon: LucideIcon;
  label: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "soft" | "tertiary";
  className?: string;
};

export function IconChip({
  icon: Icon,
  label,
  size = "sm",
  variant = "soft",
  className,
}: IconChipProps) {
  return (
    <Chip size={size} variant={variant} className={className}>
      <Chip.Label className="flex items-center gap-1.5">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {label}
      </Chip.Label>
    </Chip>
  );
}
