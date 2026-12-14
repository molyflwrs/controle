import Link from 'next/link';
import {createClient} from '@/lib/supabase/server';

const fmt=(v:number)=>v.toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3});
export default async function Dashboard(){
 const s=await createClient();
 const {data:{user}}=await s.auth.getUser();
 if(!user)return <section className="card"><h1>Bem-vindo</h1><p>Entre para registrar e consultar carregamentos.</p><Link className="button" href="/login">Fazer login</Link></section>;
 const [{count},{data:lotes},{data:recent,error}]=await Promise.all([
  s.from('carregamentos').select('*',{count:'exact',head:true}),
  s.from('lotes').select('saldo_bags'),
  s.from('carregamentos').select('id,data,status,created_at,clientes(nome),caminhoes(placa),motoristas(nome),itens_carregamento(lote_codigo_snapshot,quantidade,peso_total_kg)').order('created_at',{ascending:false}).limit(8)
 ]);
 const bags=lotes?.reduce((a,x)=>a+(x.saldo_bags??0),0)??0;
 return <>
  <div className="row" style={{justifyContent:'space-between',alignItems:'flex-end',marginBottom:20}}>
   <div><p className="muted" style={{fontSize:12,fontWeight:700,letterSpacing:'.08em',textTransform:'uppercase',marginBottom:5}}>Visão geral da operação</p><h1 style={{margin:0}}>Painel inicial</h1><p className="muted">Acompanhe o estoque e os carregamentos recentes.</p></div>
   <Link className="button" href="/carregamentos/novo">+ Novo carregamento</Link>
  </div>
  <div className="grid">
   <div className="card"><span className="muted">Carregamentos registrados</span><div className="total">{count??0}</div><p className="muted" style={{fontSize:12}}>Registros no sistema</p></div>
   <div className="card"><span className="muted">Bags disponíveis</span><div className="total">{bags.toLocaleString('pt-BR')}</div><p className="muted" style={{fontSize:12}}>Saldo somado dos lotes</p></div>
   <div className="card"><span className="muted">Lotes cadastrados</span><div className="total">{lotes?.length??0}</div><p className="muted" style={{fontSize:12}}>Lotes no cadastro</p></div>
  </div>
  <section className="card">
   <div className="row" style={{justifyContent:'space-between',marginBottom:15}}><div><h2 style={{marginBottom:4}}>Últimos carregamentos</h2><p className="muted" style={{fontSize:13}}>Veja rapidamente cliente, veículo, motorista e volume de cada saída.</p></div><Link href="/carregamentos">Ver histórico completo →</Link></div>
   {error?<p className="error">Não foi possível carregar os registros: {error.message}</p>:!recent?.length?<div className="empty">Ainda não há carregamentos registrados.</div>:<div className="table-wrap"><table style={{minWidth:680}}><thead><tr><th>Data</th><th>Cliente</th><th>Veículo</th><th>Motorista</th><th>Lotes</th><th>Peso total</th><th>Status</th><th></th></tr></thead><tbody>{recent.map((x:any)=>{const itens=x.itens_carregamento??[];const peso=itens.reduce((a:number,i:any)=>a+Number(i.peso_total_kg??0),0);const codigos=itens.map((i:any)=>i.lote_codigo_snapshot).filter(Boolean);return <tr key={x.id}><td>{new Date(x.data+'T12:00:00').toLocaleDateString('pt-BR')}</td><td>{x.clientes?.nome??'—'}</td><td>{x.caminhoes?.placa??'—'}</td><td>{x.motoristas?.nome??'—'}</td><td>{codigos.length?codigos.join(', '):'—'}</td><td><strong>{fmt(peso)} kg</strong></td><td><span className={'status '+(x.status==='cancelado'?'cancelado':'')}>{x.status}</span></td><td><Link href={'/carregamentos/'+x.id}>Abrir →</Link></td></tr>})}</tbody></table></div>}
  </section>
  <div className="row"><Link className="button" href="/carregamentos">Consultar histórico</Link><Link className="button" href="/cadastros/lotes">Consultar lotes</Link></div>
 </>
}