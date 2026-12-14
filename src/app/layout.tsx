import './globals.css';
import Sidebar from '../components/Sidebar';

export const metadata={title:'Sementes Maná - Gestão de Descartes',description:'Gestão e rastreabilidade de lotes e carregamentos'};

export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="pt-BR"><body><Sidebar/><div className="app-content"><main>{children}</main></div></body></html>
}
