// Von Hand: Rechte je Rechner an einer leeren PostgreSQL-Datenbank angreifen. Braucht Port 55432, Datenbank g, Eigentümer postgres (ohne Superuser), Passwort x. Nie gegen echte Daten.
import { createRequire } from 'node:module'; import assert from 'node:assert/strict'; import {execSync as X} from 'node:child_process';
const K=new URL('../', import.meta.url).pathname,R=createRequire(K+'package.json'),{Client}=R('pg'),T=R('./src/main/tresor.js'),{migrieren}=R('./src/main/daten/migrationen.js'),{oeffneServer}=R('./src/main/daten/server.js'),OFF=R('./src/main/daten/offline.js'),{oeffneLokal}=R('./src/main/daten/lokal.js');
import fs from 'node:fs';
const url=(u,p='x')=>`postgres://${u}:${p}@127.0.0.1:55432/g?sslmode=disable`,offen=(u,p)=>oeffneServer({adresse:url(u,p),nurLesen:false});
const nein=async(p,r)=>{try{await p}catch(e){assert.match(e.message,r);return e.message}assert.fail('hätte scheitern müssen: '+r)};
const pg=await offen('postgres'); const m=await migrieren(pg,{ordner:K+'db/migrations',version:'t'}); assert.equal(m.fehler,null);
await pg.ausfuehren(fs.readFileSync(K+'db/migrations/0013_geraete.sql','utf8'));
const S=(d,sql,w)=>d.abfrage(sql,w);
await S(pg,"select rechnung.speichern('firma','1','{\"name\":\"T\"}'::jsonb)"); await S(pg,"select rechnung.speichern('rechnungen','E-20261227-aaa','{\"status\":\"entwurf\",\"jahr\":2026,\"positionen\":[]}'::jsonb)");
const pwA='a'.repeat(64),a=(await S(pg,'select rechnung.geraet_eintragen($1,$2,$3,$4) g',['Windows-PC','win','3.2.67',T.scram(pwA)]))[0].g; const A=await offen(a.rolle,pwA);
console.log('Rechner A',(await S(A,"select kontor_anmeldung.melden('3.2.67') m"))[0].m);
// Alltag mit Rechnerzugang
await S(A,"select rechnung.speichern('kunden','7','{\"name\":\"Kunde\"}'::jsonb)"); await S(A,"select rechnung.speichern('bausteine','b1','{\"text\":\"x\"}'::jsonb)"); await S(A,"select rechnung.speichern('firma','1','{\"name\":\"T2\"}'::jsonb)");
await S(A,"insert into rechnung.spickzettel(text) values('n') returning id"); await S(A,"update rechnung.spickzettel set erledigt_am=now()"); await S(A,"delete from rechnung.spickzettel");
await S(A,"select rechnung.protokollieren('Test',null,'{}'::jsonb)"); assert.equal((await S(A,'select rechnung.pruefen() p'))[0].p.ok,true); await S(A,"select rechnung.jahre_abschliessen()");
const d=JSON.stringify({status:'offen',jahr:2026,nr:'2026-1',datum:'2026-12-27',festgeschrieben:{xmlHash:X('printf x | sha256sum').toString().slice(0,64),hash:'h'}}); 
const xml='<x>'+'y'.repeat(400)+'</x>',{createHash}=await import('node:crypto'),h=createHash('sha256').update(xml).digest('hex');
await S(A,"select rechnung.speichern('rechnungen','2026-1',$1::jsonb)",[JSON.stringify({nr:'2026-1',status:'entwurf',art:'einzelrechnung',jahr:2026,datum:'2026-12-27',ustSatz:19,positionen:[{text:'a',menge:1,ep:1}]})]);
await S(A,'select rechnung.festschreiben($1,$2::jsonb,$3,$4::jsonb)',['2026-1',JSON.stringify({nr:'2026-1',status:'entwurf',art:'einzelrechnung',jahr:2026,datum:'2026-12-27',ustSatz:19,positionen:[{text:'a',menge:1,ep:1}],festgeschrieben:{xmlHash:h,hash:'h'}}),xml,'{}']); await S(A,"select rechnung.status('2026-1','versendet',$1::jsonb,'versendet','{}'::jsonb)",[JSON.stringify({versendetAm:'2026-12-27T10:00:00Z'})]); await S(A,"select rechnung.zahlung_eingang('2026-1','2026-12-27','{}'::jsonb)");
for(const q of ["select rechnung.az('start')","select rechnung.mail_liste()"])try{await S(A,q)}catch(e){console.log('  az:',e.message)}
fs.rmSync('/tmp/gspiegel',{recursive:true,force:true});fs.mkdirSync('/tmp/gspiegel'); await OFF.spiegelBauen(A,{ordner:'/tmp/gspiegel/s',oeffneLokal,migrieren,migrationen:K+'db/migrations',version:'t'}); console.log('Alltag, Festschreiben, lokale Kopie: ok');
// Einbruch
const e=[]; const N=async(q,r=/permission|must be|denied|gesperrt|GoBD|nur|row-level|Hauptzugang/)=>e.push(q.slice(0,58)+' -> '+(await nein(S(A,q),r)).slice(0,70));
await N('alter table rechnung.rechnungen disable trigger rechnungen_gobd'); await N('drop table rechnung.protokoll'); await N('truncate rechnung.protokoll'); await N("update rechnung.protokoll set aktion='x'"); await N("delete from rechnung.protokoll");
await N("update rechnung.rechnungen set doc=doc||'{\"datum\":\"2020-01-01\"}' where nr='2026-1'"); await N("create role boese login"); await N('select * from rechnung.geraete'); await N("select rechnung.geraet_eintragen('x','win','1','x')"); await N("select rechnung.geraet_rolle_anlegen('kontor_g_0000000000000000','x')");
await N("select rechnung.wiederherstellen('{}'::jsonb)"); await N("insert into rechnung.backups select 1",/./); await N('set role postgres'); await N('set session authorization postgres'); await N('select * from kontor_anmeldung.tresor'); await N("select pg_read_file('/etc/passwd')");
await nein(A.transaktion(async t=>{await t.abfrage("set local rechnung.restore='on'");await t.abfrage("insert into rechnung.protokoll(aktion,nr,details,prev,hash) values('gefälscht','','{}','0','0')")}),/row-level/); e.push("gefälschter Protokolleintrag über den Zurückspiel-Schalter -> abgewiesen"); console.log(e.join('\n'));
// Neuer Rechner
await S(A,'select rechnung.anmeldung_einrichten($1,$2)',[T.scram('kw'),'PAKET']); const K1=await offen('kontor_anmeldung','kw'); const pwB='b'.repeat(64),v=T.scram(pwB);
const id=(await S(K1,"select kontor_anmeldung.anfragen('Mac <b>','mac','3.2.67',$1) i",[v]))[0].i; assert.deepEqual((await S(K1,'select kontor_anmeldung.stand($1) s',[id]))[0].s,{status:'wartet',rolle:null,paket:null});
await nein(S(K1,'select * from rechnung.kunden'),/permission/); await nein(S(K1,'select rechnung.geraete_liste()'),/permission/); await nein(S(K1,"select kontor_anmeldung.anfragen('x','mac','1','x''; drop table a; --')"),/Prüfwert/);
let L=(await S(A,'select rechnung.geraete_liste() l'))[0].l; console.log('Liste',L.map(x=>[x.name,x.status,x.code,x.ich])); await S(A,"select rechnung.geraet_entscheiden($1,'freigeben')",[id]);
const st=(await S(K1,'select kontor_anmeldung.stand($1) s',[id]))[0].s; assert.equal(st.paket,'PAKET'); const B=await offen(st.rolle,pwB); assert.equal((await S(B,'select count(*)::int n from rechnung.rechnungen'))[0].n,2);
await nein(S(A,"select rechnung.geraet_entscheiden($1,'freigeben')",[id]),/nicht mehr offen/); await nein(S(A,"select rechnung.geraet_entscheiden($1,'sperren')",[a.id]),/gerade sitzt/);
await S(A,"select rechnung.geraet_entscheiden($1,'sperren')",[id]); for(const q of ['select count(*) from rechnung.rechnungen','select rechnung.sicherung()',"select rechnung.speichern('kunden','9','{\"name\":\"x\"}'::jsonb)","select rechnung.geraet_entscheiden('"+id+"','entsperren')"]) console.log('gesperrt, offene Verbindung:',(await nein(S(B,q),/permission|gesperrt/)));
assert.equal((await S(B,"select kontor_anmeldung.melden('9') m"))[0].m.status,'gesperrt'); const B2=await offen(st.rolle,pwB); await nein(S(B2,'select 1 from rechnung.kunden'),/permission|gesperrt/);
await S(A,"select rechnung.geraet_entscheiden($1,'entsperren')",[id]); assert.equal((await S(B,'select count(*)::int n from rechnung.kunden'))[0].n,1);
for(let i=0;i<5;i++)await S(K1,"select kontor_anmeldung.anfragen('x','mac','1',$1)",[T.scram('q'+i)]); await nein(S(K1,"select kontor_anmeldung.anfragen('x','mac','1',$1)",[T.scram('z')]),/Zu viele/);
await S(A,'select rechnung.anmeldung_aus()'); await nein(offen('kontor_anmeldung','kw'),/log in/); assert.equal((await S(A,'select rechnung.pruefen() p'))[0].p.ok,true); console.log('ALLES BESTANDEN'); process.exit();
