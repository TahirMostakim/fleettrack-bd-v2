import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {Moon,Sun} from 'lucide-react';
import {useLanguage} from './Language';
type Theme='light'|'dark';
const Context=createContext<{theme:Theme;toggle:()=>void}>({theme:'light',toggle:()=>{}});
export function ThemeProvider({children}:{children:ReactNode}){
 const [theme,setTheme]=useState<Theme>(()=>{try{return localStorage.getItem('fleettrack-theme')==='dark'?'dark':'light'}catch{return 'light'}});
 useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('fleettrack-theme',theme)}catch{}},[theme]);
 return <Context.Provider value={{theme,toggle:()=>setTheme(t=>t==='light'?'dark':'light')}}>{children}</Context.Provider>;
}
export const useTheme=()=>useContext(Context);
export function ThemeSwitch(){
 const {theme,toggle}=useTheme();const {t}=useLanguage();
 return <button type="button" className="ft-theme-switch" onClick={toggle} aria-pressed={theme==='dark'} title={t(theme==='dark'?'Switch to light mode':'Switch to dark mode')} aria-label={t(theme==='dark'?'Switch to light mode':'Switch to dark mode')}>{theme==='dark'?<Sun size={17}/>:<Moon size={17}/>}<span>{t(theme==='dark'?'Light':'Dark')}</span></button>
}
