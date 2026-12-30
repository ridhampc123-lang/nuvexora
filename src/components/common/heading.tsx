import * as React from "react";
import { cn } from "@/lib/utils";

interface HeadingProps extends React.ComponentProps<"h2"> {
  as?: "h1" | "h2" | "h3";
}

export function Heading({ as: Tag = "h2", className, ...props }: HeadingProps) {
  return (
    <Tag
      className={cn(
        "text-balance text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl text-slate-900 dark:text-white",
        className
      )}
      {...props}
    />
  );
}
