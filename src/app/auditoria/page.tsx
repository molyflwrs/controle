import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import AuditoriaActions from './AuditoriaActions';

type Resultado={codigo:string;titulo:string;quantidade:number;severidade:'ok'|'alerta'|'erro';detalhe:string};
export default async function AuditoriaPage(){
 const s=await createClient();
 const {data:{user}}=await s.auth.getUser();
 if(!user) redirect('/login');
 const {data:perfil}=await s.from('profiles').select('role,ativo').eq('id',user.id).single();
 if(!perfil || perfil.role!=='admin' || !perfil.ativo) redirect('/carregamentos');
 const {data:execucoes,error}=await s.from('execucoes_auditoria').select('*').order('executado_em',{ascending:false}).limit(20);
 const ultima=execucoes?.[0];
 const resultados=(ultima?.resultado??[]) as Resultado[];
 return <><div className="page-heading"><div><span className="eyebrow">Administração / Integridade</span><h1>Auditoria do sistema</h1><p>Conferência automática dos dados operacionais e dos saldos no Supabase.</p></div><AuditoriaActions/></div>
 <div className="stats-grid stats-grid-centered"><div className="stat-card"><span>Última auditoria</span><strong style={{fontSize:20}}>{ultima?new Date(ultima.executado_em).toLocaleString('pt-BR'):'—'}</strong><small>{ultima?.origem==='automatica'?'Execução automática':'Execução manual'}</small></div><div className="stat-card"><span>Verificações</span><strong>{ultima?.total_verificacoes??0}</strong><small>Regras de integridade avaliadas</small></div><div className="stat-card"><span>Alertas</span><strong>{ultima?.total_alertas??0}</strong><small>{ultima?.status==='ok'?'Nenhuma divergência detectada':ultima?'Pontos que exigem conferência':'Aguardando primeira execução'}</small></div></div>
 <section className="panel"><div className="panel-heading"><div><h2>Resultado mais recente</h2><p>A auditoria identifica possíveis divergências, mas nunca altera dados ou estoque.</p></div><span className={'status '+(ultima?.status==='alerta'?'cancelado':'')}>{ultima?.status==='ok'?'Sem alertas':ultima?.status==='alerta'?'Atenção':'Sem execução'}</span></div>
 {error?<p className="error-message">{error.message}</p>:!ultima?<div className="empty-state">Aguardando a primeira auditoria. Use “Executar agora” ou aguarde a próxima execução automática.</div>:<div className="table-wrap"><table><thead><tr><th>Verificação</th><th>Registros encontrados</th><th>Situação</th><th>O que confere</th></tr></thead><tbody>{resultados.map(r=><tr key={r.codigo}><td><strong>{r.titulo}</strong></td><td>{r.quantidade}</td><td><span className={'status '+(r.severidade!=='ok'?'cancelado':'')}>{r.severidade==='ok'?'OK':r.severidade==='erro'?'Erro':'Alerta'}</span></td><td>{r.detalhe}</td></tr>)}</tbody></table></div>}</section>
 <section className="panel"><div className="panel-heading"><div><h2>Histórico de auditorias</h2><p>Últimas 20 execuções registradas.</p></div></div>{!execucoes?.length?<div className="empty-state">Nenhuma execução registrada.</div>:<div className="table-wrap"><table><thead><tr><th>Data e hora</th><th>Origem</th><th>Verificações</th><th>Alertas</th><th>Status</th></tr></thead><tbody>{execucoes.map((e:any)=><tr key={e.id}><td>{new Date(e.executado_em).toLocaleString('pt-BR')}</td><td>{e.origem==='automatica'?'Automática':'Manual'}</td><td>{e.total_verificacoes}</td><td>{e.total_alertas}</td><td><span className={'status '+(e.status==='alerta'?'cancelado':'')}>{e.status==='ok'?'OK':'Atenção'}</span></td></tr>)}</tbody></table></div>}</section>
 <p className="search-hint">A verificação de saldo considera a quantidade original menos os itens de carregamentos ativos. Ajustes manuais e registros históricos anteriores à trilha de movimentações podem gerar alertas para análise humana.</p>
 </>;
}
