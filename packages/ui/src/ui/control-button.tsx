"use client";

import { Button } from "@base-ui/react/button";
import type { ComponentPropsWithRef } from "react";
import { cn } from "../lib/utils";
import { focus } from "./control-styles";

export function ControlButton({
  className,
  type = "button",
  ...props
}: ComponentPropsWithRef<"button">) {
  return <Button {...props} nativeButton type={type} className={cn(focus, className)} />;
}
