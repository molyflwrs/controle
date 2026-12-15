import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
const fmt=(v:number)=>Math.round(v).toLocaleString('pt-BR');
type Item={cultivar_snapshot:string|null;categoria_snapshot:string|null;quantidade:number|null;peso_total_kg:number|null};
type Cliente={nome:string}|null;
type Carga={clientes:Cliente;itens_carregamento:Item[]|null};
function ranking(items:Item[],field:'cultivar_snapshot'|'categoria_snapshot'){
 const totals=new Map<string,{bags:number;peso:number}>();
 for(const item of items){const name=item[field]?.trim()||'Não informado';const current=totals.get(name)||{bags:0,peso:0};current.bags+=Number(item.quantidade||0);current.peso+=Number(item.peso_total_kg||0);totals.set(name,current)}
 return [...totals.entries()].sort((a,b)=>b[1].bags-a[1].bags);
}
export default async function Dashboard(){
 const s=await createClient();const {data:{user}}=await s.auth.getUser();
 if(!user)return <section className="panel"><h1>Bem-vindo</h1><p>Entre para registrar e consultar carregamentos.</p><Link className="button" href="/login">Fazer login</Link></section>;
 const [{count},{data:lotes},{data:recent,error},{data:profile},{data:cargas}]=await Promise.all([
  s.from('carregamentos').select('*',{count:'exact',head:true}),
  s.from('lotes').select('saldo_bags,peso_por_bag'),
  s.from('carregamentos').select('id,data,created_at,clientes(nome),caminhoes(placa),motoristas(nome),itens_carregamento(lote_codigo_snapshot,quantidade,peso_total_kg)').order('created_at',{ascending:false}).limit(8),
  s.from('profiles').select('role,permissoes,ativo').eq('id',user.id).single(),
  s.from('carregamentos').select('clientes(nome),itens_carregamento(cultivar_snapshot,categoria_snapshot,quantidade,peso_total_kg)').eq('status','ativo')
 ]);
 if(profile?.role!=='admin'||!profile?.ativo) redirect('/carregamentos');
 const bags=lotes?.reduce((a,x)=>a+(x.saldo_bags??0),0)??0;
 const pesoEstoque=lotes?.reduce((a,x)=>a+Number(x.saldo_bags??0)*Number(x.peso_por_bag??0),0)??0;
 const podeVerIndicadores=!!profile?.ativo&&(profile.role==='admin'||profile.permissoes?.indicadores===true);
 const allItems:Item[]=(cargas??[]).flatMap((c:any)=>c.itens_carregamento??[]);
 const cultivares=ranking(allItems,'cultivar_snapshot');
 const categorias=ranking(allItems,'categoria_snapshot');
 const clientes=new Map<string,{carregamentos:number;bags:number;peso:number}>();
 for(const carga of (cargas??[]) as unknown as Carga[]){const nome=carga.clientes?.nome||'Não informado';const itens=carga.itens_carregamento??[];const current=clientes.get(nome)||{carregamentos:0,bags:0,peso:0};current.carregamentos+=1;current.bags+=itens.reduce((a,i)=>a+Number(i.quantidade||0),0);current.peso+=itens.reduce((a,i)=>a+Number(i.peso_total_kg||0),0);clientes.set(nome,current)}
 const clientesOrdenados=[...clientes.entries()].sort((a,b)=>b[1].bags-a[1].bags);
 const topCliente=clientesOrdenados[0];
 const pesoPorCultivar=new Map<string,number>();
 for(const item of allItems){const nome=item.cultivar_snapshot?.trim()||'Não informado';pesoPorCultivar.set(nome,(pesoPorCultivar.get(nome)||0)+Number(item.peso_total_kg||0))}
 const pesoTotal=[...pesoPorCultivar.values()].reduce((a,b)=>a+b,0);
 return <><div className="page-heading"><div><span className="eyebrow">Visão geral da operação</span><h1>Painel inicial</h1><p>Acompanhe o estoque e os carregamentos recentes.</p></div><Link className="button" href="/carregamentos/novo">＋ Novo carregamento</Link></div>
 <div className="stats-grid"><div className="stat-card"><span>Carregamentos registrados</span><strong>{count??0}</strong><small>Registros no sistema</small></div><div className="stat-card"><span>Bags disponíveis</span><strong>{bags.toLocaleString('pt-BR')}</strong><small>Saldo somado dos lotes</small></div><div className="stat-card"><span>Lotes cadastrados</span><strong>{lotes?.length??0}</strong><small>Lotes no cadastro</small></div><div className="stat-card"><span>Peso disponível em estoque</span><strong>{fmt(pesoEstoque)} kg</strong><small>Peso estimado das bags ainda disponíveis</small></div></div>
 {podeVerIndicadores&&<section className="panel admin-insights"><div className="panel-heading"><div><h2>Indicadores administrativos</h2><p>Deslize para o lado para explorar os dados dos carregamentos.</p></div><span className="swipe-hint">← Deslize →</span></div><div className="insights-track">
 <article className="insight-card"><span>Cultivar mais utilizada</span><strong>{cultivares[0]?.[0]??'—'}</strong><small>{cultivares[0]?cultivares[0][1].bags.toLocaleString('pt-BR')+' bags carregadas':'Sem dados de carregamento'}</small><details className="insight-more"><summary><span className="show-more">Exibir mais</span><span className="show-less">Exibir menos</span></summary><div className="cultivar-breakdown">{cultivares.map(([nome,v])=><div key={nome}><span>{nome} · {v.bags.toLocaleString('pt-BR')} bags</span><b>{fmt(v.peso)} kg</b></div>)}</div></details></article>
 <article className="insight-card"><span>Categoria mais utilizada</span><strong>{categorias[0]?.[0]??'—'}</strong><small>{categorias[0]?categorias[0][1].bags.toLocaleString('pt-BR')+' bags carregadas':'Sem dados de carregamento'}</small><details className="insight-more"><summary><span className="show-more">Exibir mais</span><span className="show-less">Exibir menos</span></summary><div className="cultivar-breakdown">{categorias.map(([nome,v])=><div key={nome}><span>{nome} · {v.bags.toLocaleString('pt-BR')} bags</span><b>{fmt(v.peso)} kg</b></div>)}</div></details></article>
 <article className="insight-card"><span>Cliente que mais carregou</span><strong>{topCliente?.[0]??'—'}</strong><small>{topCliente?topCliente[1].bags.toLocaleString('pt-BR')+' bags carregadas':'Sem dados de carregamento'}</small><details className="insight-more"><summary><span className="show-more">Exibir mais</span><span className="show-less">Exibir menos</span></summary><div className="cultivar-breakdown">{clientesOrdenados.map(([nome,v])=><div key={nome}><span>{nome} · {v.carregamentos} cargas · {v.bags.toLocaleString('pt-BR')} bags</span><b>{fmt(v.peso)} kg</b></div>)}</div></details></article>
 <article className="insight-card insight-volume"><span>Volume total carregado</span><strong>{fmt(pesoTotal)} kg</strong><small>Somatório do peso registrado em todos os carregamentos</small><details className="insight-more"><summary><span className="show-more">Exibir mais</span><span className="show-less">Exibir menos</span></summary><div className="cultivar-breakdown">{[...pesoPorCultivar.entries()].sort((a,b)=>b[1]-a[1]).map(([nome,peso])=><div key={nome}><span>{nome}</span><b>{fmt(peso)} kg</b></div>)}</div></details></article>
 </div></section>}
 <section className="panel"><div className="panel-heading"><div><h2>Últimos carregamentos</h2><p>Veja rapidamente cliente, veículo, motorista e volume de cada saída.</p></div><Link className="button secondary" href="/carregamentos">Ver histórico completo</Link></div>
 {error?<p className="error-message">Não foi possível carregar os registros: {error.message}</p>:!recent?.length?<div className="empty-state">Ainda não há carregamentos registrados.</div>:<div className="table-wrap"><table style={{minWidth:680}}><thead><tr><th>Data</th><th>Cliente</th><th>Carreta</th><th>Motorista</th><th>Lotes</th><th>Peso total</th><th></th></tr></thead><tbody>{recent.map((x:any)=>{const itens=x.itens_carregamento??[];const peso=itens.reduce((a:number,i:any)=>a+Number(i.peso_total_kg??0),0);const codigos=itens.map((i:any)=>i.lote_codigo_snapshot).filter(Boolean);return <tr key={x.id}><td>{new Date(x.data+'T12:00:00').toLocaleDateString('pt-BR')}</td><td>{x.clientes?.nome??'—'}</td><td>{x.caminhoes?.placa??'—'}</td><td>{x.motoristas?.nome??'—'}</td><td>{codigos.length?codigos.join(', '):'—'}</td><td><strong>{fmt(peso)} kg</strong></td><td><Link className="button secondary" style={{padding:'7px 12px',fontSize:12,whiteSpace:'nowrap'}} href={'/carregamentos/'+x.id}>Abrir</Link></td></tr>})}</tbody></table></div>}</section></>
}
