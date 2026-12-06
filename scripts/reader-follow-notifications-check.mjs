// Regresión del contrato de novedades: solo lectura, ningún envío ni acceso a Supabase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const p=readFileSync('src/profile.js','utf8');
const app=readFileSync('src/app.js','utf8');
const email=readFileSync('supabase/functions/notify-email/index.ts','utf8');
const sql=readFileSync('supabase/migrations/20261029193456_reader_follow_notifications_hardened.sql','utf8');
const req=(src,need,label)=>need.forEach(x=>assert(src.includes(x),label+': falta '+x));
req(p, ["['volumen', 'Volúmenes completos nuevos'", "'fc-' + s.id", "'fv-' + s.id", "ch.chapters=!enabled", "N.email[k]"],'Preferencias');
req(app, ["import('/profile.js?v=11'"],'Preferencias actualizadas sin caché antigua');
// Fase 3 de navegación (dic 2026): los avisos por obra viven solo en Preferencias › Avisos (interruptores
// fc-/fv- de arriba). La ficha enlaza ahí y el antiguo /biblioteca?t=avisos redirige.
req(app, ["avisos: '/preferencias?s=avisos'"],'Biblioteca redirige a Preferencias › Avisos');
req(readFileSync('src/ui.js','utf8'), ['id="follow-alerts" href="/preferencias?s=avisos"'],'Ficha: Ajustar avisos');
req(email, ["volumen: 'Volúmenes completos nuevos'",'https://elobidellector.com',"if (!SECRET || req.headers.get('x-cron-secret') !== SECRET)"],'Correo seguro');
req(sql, ['private.follow_volume_delivered','on conflict do nothing',"new.kind := 'volumen'","'#serie-vols'","v.announced_at is null","coalesce(f.channels->>'chapters'","coalesce(f.channels->>'volumes'","new.archived_at is not null","new.kind <> 'moderacion'","n->'email'->>new.kind","new.link->>'slug'"],'Enrutamiento');
assert(!sql.includes('cron.schedule('),'Prohibido crear un cron o servicio adicional');
assert(!sql.includes('service_role'),'Prohibido usar credenciales privilegiadas en el navegador');
assert(sql.includes("new.kind = 'Capítulo' then return null"),'Bloquear webhook antiguo sin seguridad');
assert(sql.includes('coalesce(p.adult_ok,false)') && sql.includes('p.delete_requested_at is null'),'Solo avisar +18 a cuentas autorizadas y activas');
assert(sql.includes('ch.status = \'published\'') && sql.includes('ch.access_until'),'Volumen completo no debe divulgar capítulos exclusivos');
assert(sql.includes("coalesce(s.access,'public') = 'public'") && sql.includes("coalesce(v.access,'public') = 'public'") && sql.includes("coalesce(c.access,'public') = 'public'"),'No avisar contenido de acceso exclusivo');
assert(/primary key \(volume_id, user_id\)/.test(sql),'Deduplicación por usuario y volumen');
assert(sql.includes("old.published is distinct from new.published"),'Transición privada a pública');
console.log('Avisos capítulos/volúmenes: contratos de seguridad, enlaces, deduplicación y preferencias OK');
