"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeToggle({ compact=false }: { compact?: boolean }) {
  const [theme,setTheme]=useState<"light"|"dark">("dark");
  useEffect(()=>{setTheme((document.documentElement.dataset.theme as "light"|"dark")||"dark")},[]);
  function toggle(){const next=theme==="dark"?"light":"dark";document.documentElement.dataset.theme=next;localStorage.setItem("poi-theme",next);setTheme(next)}
  return <button type="button" onClick={toggle} className={compact?"theme-toggle compact":"theme-toggle"} aria-label={`Switch to ${theme==="dark"?"light":"dark"} mode`}>
    {theme==="dark"?<Sun size={16}/>:<Moon size={16}/>} {!compact&&<span>{theme==="dark"?"Light":"Dark"}</span>}
  </button>
}
