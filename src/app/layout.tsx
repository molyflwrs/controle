import './globals.css';
import Link from 'next/link';
export const metadata={title:'Controle | Gestão de carregamentos',description:'Gestão e rastreabilidade de lotes e carregamentos'};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="pt-BR"><body><header><strong>CONTROLE <span style={{fontWeight:500,opacity:.72,fontSize:10,marginLeft:8,letterSpacing:'.13em'}}>GESTÃO DE CARGAS</span></strong><nav aria-label="Navegação principal"><Link href="/dashboard">Painel</Link><Link href="/carregamentos">Histórico</Link><Link href="/carregamentos/novo">Novo carregamento</Link><Link href="/cadastros/lotes">Lotes</Link><Link href="/cadastros/clientes">Clientes</Link><Link href="/cadastros/motoristas">Motoristas</Link><Link href="/cadastros/caminhoes">Caminhões</Link><Link href="/login">Entrar</Link></nav></header><main>{children}</main></body></html>
}