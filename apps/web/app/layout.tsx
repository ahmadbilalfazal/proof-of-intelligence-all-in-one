import type {Metadata} from "next";
import "./globals.css";
import {Providers} from "@/components/providers";
export const metadata:Metadata={title:"Proof of Intelligence",description:"Live, verifiable evidence of how people think, communicate, and solve problems."};
const themeScript=`(()=>{try{const saved=localStorage.getItem('poi-theme');const preferred=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=saved||preferred}catch{document.documentElement.dataset.theme='dark'}})()`;
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:themeScript}}/></head><body><Providers>{children}</Providers></body></html>}
