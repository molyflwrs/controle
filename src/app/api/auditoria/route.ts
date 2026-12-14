import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
export async function POST(){
 const s=await createClient();
 const {data:{user}}=await s.auth.getUser();
 if(!user)return NextResponse.json({error:'Faça login para continuar.'},{status:401});
 const {data:perfil}=await s.from('profiles').select('role,ativo').eq('id',user.id).single();
 if(!perfil || perfil.role!=='admin' || !perfil.ativo)return NextResponse.json({error:'Apenas administradores podem executar a auditoria.'},{status:403});
 const {data,error}=await s.rpc('auditar_integridade_agora');
 if(error)return NextResponse.json({error:error.message},{status:400});
 return NextResponse.json({id:data,ok:true});
}
