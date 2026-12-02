// Pruebas sin credenciales ni red: resultados, selección explícita y bloqueo de duplicados.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeCollaboratorQuery, unavailableCollaboratorReason, rankCollaboratorTeams, initCollaborationTeamPicker, COLLABORATION_STATUS, reinviteHint, collaborationInviteError } from '../src/studio-collaboration-picker.js';

// Los valores que envía Estudio deben coincidir con collaborations_status_check.
assert.deepEqual(Object.values(COLLABORATION_STATUS), ['pending', 'active', 'declined', 'revoked']);
const accessSql = readFileSync(new URL('../sql/collaborations-active-volume-access.sql', import.meta.url), 'utf8');
assert.match(accessSql, /CREATE OR REPLACE FUNCTION private\.collab_team\(s uuid\)/, 'Debe conservarse la función de permisos de volúmenes');
assert.match(accessSql, /c\.status = 'active'/, 'El acceso a volúmenes debe reconocer el estado vigente active');
assert.match(accessSql, /m\.user_id = auth\.uid\(\)/, 'La función de acceso debe limitarse a integrantes del equipo invitado');
assert.match(accessSql, /SECURITY DEFINER\s+SET search_path TO ''/, 'Preservar la definición protegida de la función');
assert.match(accessSql, /CREATE POLICY "collab decide"[\s\S]*?private\.can_edit_team\(invited_team\)/, 'Solo el equipo invitado debe aceptar o rechazar');
assert.match(accessSql, /CREATE POLICY "collab revoke sender"[\s\S]*?private\.can_edit_team\(inviter_team\)/, 'El remitente solo puede revocar');
assert.match(accessSql, /status IN \('active', 'declined'\)/, 'Las decisiones solo pueden generar estados válidos');
assert.match(accessSql, /status = 'revoked'/, 'La revocación debe tener un estado propio');
assert.match(accessSql, /REVOKE UPDATE, DELETE, TRUNCATE ON public\.collaborations FROM anon, authenticated/, 'Revocar privilegios generales que permiten reasignar equipos u omitir RLS');
assert.match(accessSql, /GRANT UPDATE \(status\) ON public\.collaborations TO authenticated/, 'Restringir las actualizaciones del cliente al estado de la invitación');
const memberSql = readFileSync(new URL('../sql/collaborations-explicit-team-membership.sql', import.meta.url), 'utf8');
assert.match(memberSql, /CREATE POLICY "collab decide"[\s\S]*?private\.team_role_of\(invited_team\) IS NOT NULL/, 'Aceptar exige ser miembro del equipo invitado, incluso para administradores de plataforma');
assert.match(memberSql, /CREATE POLICY "collab revoke sender"[\s\S]*?private\.team_role_of\(inviter_team\) IS NOT NULL/, 'Revocar exige ser miembro del equipo remitente');
assert.equal((memberSql.match(/private\.team_role_of\(invited_team\) IS NOT NULL/g) || []).length, 2, 'Validar rol de invitado tanto en USING como en WITH CHECK');
assert.equal((memberSql.match(/private\.team_role_of\(inviter_team\) IS NOT NULL/g) || []).length, 2, 'Validar rol de remitente tanto en USING como en WITH CHECK');
const studioSource = readFileSync(new URL('../src/studio.js', import.meta.url), 'utf8');
assert.match(studioSource, /\.eq\('status', COLLABORATION_STATUS\.active\)/, 'Las colaboraciones activas deben aparecer en Mis obras');
assert.match(studioSource, /response = b\.dataset\.acc \? COLLABORATION_STATUS\.active : COLLABORATION_STATUS\.declined/, 'Aceptar y rechazar deben usar estados válidos');
assert.match(studioSource, /\.eq\('status', COLLABORATION_STATUS\.pending\)\.select\('id'\)\.maybeSingle\(\)/, 'No se deben confirmar respuestas sin un cambio en la base');
assert.doesNotMatch(studioSource, /\.eq\('status', 'accepted'\)|status: b\.dataset\.acc \? 'accepted' : 'rejected'/, 'No se deben guardar estados rechazados por el CHECK');

assert.equal(normalizeCollaboratorQuery(' @Equipo%_\\ '), 'Equipo');
assert.equal(normalizeCollaboratorQuery('  @nombre con espacios '), 'nombre con espacios');
const teams = [
  { id: 't-own', slug: 'propio', name: 'Propio' },
  { id: 't-existing', slug: 'otra-obra', name: 'Otra obra' },
  { id: 't-new', slug: 'otro-grupo', name: 'Otro Grupo', color: '#8cc3f2' },
  { id: 't-other', slug: 'grupo-otro', name: 'Grupo Otro' }
];
assert.equal(unavailableCollaboratorReason(teams[0], 't-own', []), 'Es tu propio equipo');
assert.equal(unavailableCollaboratorReason(teams[1], 't-own', [{ invited_team: 't-existing', status: 'pending' }]), 'Invitación pendiente');
assert.equal(unavailableCollaboratorReason(teams[1], 't-own', [{ invited_team: 't-existing', status: 'active' }]), 'Ya colabora');
assert.equal(unavailableCollaboratorReason(teams[1], 't-own', [{ invited_team: 't-existing', status: 'revoked' }]), '', 'Una invitación revocada se puede reenviar');
assert.equal(unavailableCollaboratorReason(teams[1], 't-own', [{ invited_team: 't-existing', status: 'declined' }]), '', 'Una invitación rechazada se puede reenviar');
assert.match(reinviteHint(teams[1], [{ invited_team: 't-existing', status: 'revoked' }]), /volver a invitar/);
assert.equal(reinviteHint(teams[2], []), '');
assert.match(collaborationInviteError({ message: 'COLLAB_EXISTS:active', code: '23505' }).message, /ya colabora/);
assert.match(collaborationInviteError({ message: 'COLLAB_EXISTS:pending', code: '23505' }).message, /pendiente/);
assert.match(collaborationInviteError({ code: 'PGRST202', message: 'Could not find the function public.invite_series_collaboration' }).message, /migración/);
const reinviteSql = readFileSync(new URL('../supabase/migrations/20261202_collaboration_reinvite.sql', import.meta.url), 'utf8');
assert.match(reinviteSql, /ON CONFLICT \(series_id, invited_team\) DO UPDATE[\s\S]*WHERE c\.status IN \('revoked', 'declined'\)/, 'Solo se reactivan invitaciones cerradas');
assert.match(reinviteSql, /private\.team_role_of\(v_owner\) IS NULL OR NOT private\.can_edit_team\(v_owner\)/, 'Reinvitar exige ser integrante con edición del equipo dueño');
assert.match(reinviteSql, /SECURITY DEFINER\s+SET search_path TO ''/);
assert.match(reinviteSql, /REVOKE ALL ON FUNCTION public\.invite_series_collaboration\(uuid, uuid\) FROM PUBLIC, anon/);
assert.match(reinviteSql, /CREATE POLICY "series read invited collaborator"[\s\S]*?private\.collab_invited_visible\(id\)/, 'El invitado debe ver la obra aunque no esté publicada');
assert.match(reinviteSql, /c\.status IN \('pending', 'active'\)/, 'Revocadas y rechazadas no conceden lectura');
assert.match(studioSource, /c\.series\?\.slug \?/, 'La lista de colaboraciones no debe fallar con obras no visibles');
const notifySql = readFileSync(new URL('../supabase/migrations/20261202_collaboration_notify_leave.sql', import.meta.url), 'utf8');
assert.match(notifySql, /CREATE POLICY "collab decide"[\s\S]*?status IN \('pending', 'active'\)[\s\S]*?private\.team_role_of\(invited_team\) IS NOT NULL/, 'El invitado puede salir de una colaboración activa');
assert.match(notifySql, /WITH CHECK \(\s*status IN \('active', 'declined'\)/, 'Salir reutiliza declined para permitir reinvitar');
assert.match(notifySql, /AFTER INSERT OR UPDATE OF status ON public\.collaborations/, 'Cada cambio de estado genera aviso');
assert.match(notifySql, /m\.user_id IS DISTINCT FROM p_actor/, 'No avisar a quien hizo el cambio');
assert.match(notifySql, /REVOKE ALL ON FUNCTION private\.notify_collaboration\(\)/);
for (const phrase of ['te invita a colaborar', 'aceptó colaborar', 'rechazó la invitación', 'dejó de colaborar', 'retiró la colaboración', 'canceló la invitación'])
  assert(notifySql.includes(phrase), 'Aviso: ' + phrase);
assert.match(studioSource, /data-leave="\$\{c\.id\}"/, 'El invitado tiene botón para dejar de colaborar');
assert.match(studioSource, /update\(\{ status: COLLABORATION_STATUS\.declined \}\)\.eq\('id', b\.dataset\.leave\)\.eq\('status', COLLABORATION_STATUS\.active\)\.select\('id'\)\.maybeSingle\(\)/);
assert.match(studioSource, /colaboracion: '#a9d18e'/, 'Color propio para avisos de colaboración');
const uiSource = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
assert.equal((uiSource.match(/team_public_collaboration_series/g) || []).length, 2, 'Ranking del equipo y vista por equipos incluyen colaboraciones');
const sharedSql = readFileSync(new URL('../supabase/migrations/20261202_collaboration_shared_data.sql', import.meta.url), 'utf8');
assert.match(sharedSql, /series_stats[\s\S]*?or private\.collab_team\(p_series\)/, 'Estadísticas visibles para el equipo colaborador activo');
assert.match(sharedSql, /series_feedback[\s\S]*?or private\.collab_team\(p_series\)/, 'Valoraciones visibles para el equipo colaborador activo');
assert.match(sharedSql, /k\.invited_team = p_team and k\.status = 'active'/, 'Lecturas del Resumen incluyen colaboraciones activas');
assert.match(studioSource, /const \[own, shared\] = await Promise\.all\(\[teamWorks\(\), collabWorks\(\)\]\)/, 'Estadísticas del Estudio listan obras en colaboración');
const teamSource = readFileSync(new URL('../src/teampage.js', import.meta.url), 'utf8');
assert.match(teamSource, /loadTeamUpdates\(sb, collaborations\)/, 'Novedades del equipo incluyen obras compartidas');
assert.match(teamSource, /\.in\('series_id', ids\)\.gte\('at'/, 'Próximo lanzamiento considera obras compartidas');
assert.match(uiSource, /series_public_credits', \{ p_series_ids: teamRows/, 'El selector del ranking incluye equipos solo colaboradores');
assert.match(uiSource, /softWait\(Promise\.resolve\(sb\.rpc\('series_public_credits'/, 'Los créditos del selector tienen límite de espera');
assert.match(uiSource, /softWait\(Promise\.resolve\(sb\.rpc\('team_public_collaboration_series'/, 'Las colaboraciones del ranking por equipo tienen límite de espera');
assert.match(studioSource, /data-reinvite=/, 'La ficha debe ofrecer Volver a invitar');
assert.match(studioSource, /\.in\('status', \[COLLABORATION_STATUS\.pending, COLLABORATION_STATUS\.active\]\)\.select\('id'\)\.maybeSingle\(\)/, 'Revocar debe confirmar el cambio en la base');
assert.deepEqual(rankCollaboratorTeams([teams[3], teams[2], teams[2]], 'otro').map(t => t.id), ['t-new', 't-other']);

class Element {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = []; this.listeners = {}; this.attributes = {}; this.style = {};
    this.value = ''; this.disabled = false; this.hidden = true;
    this.isConnected = true; this.textContent = '';
  }
  addEventListener(type, cb) { (this.listeners[type] ||= []).push(cb); }
  async fire(type, event = {}) { for (const fn of this.listeners[type] || []) await fn({ preventDefault() {}, ...event }); }
  setAttribute(key, value) { this.attributes[key] = value; }
  append(...items) { for (const el of items) { el.parent = this; this.children.push(el); } }
  replaceChildren(...items) { this.children = []; this.append(...items); }
  contains(el) { return el === this || this.children.some(child => child.contains(el)); }
  closest(selector) { if (selector === '.wk-inv-search') return this.root; return null; }
  querySelectorAll(selector) {
    const found = [];
    const walk = item => {
      for (const child of item.children) {
        if (child.tagName === 'BUTTON' && selector === 'button:not(:disabled)' && !child.disabled) found.push(child);
        walk(child);
      }
    };
    walk(this); return found;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  focus() { globalThis.document.activeElement = this; }
}
globalThis.document = { activeElement: null, createElement: tag => new Element(tag) };

const root = new Element();
const input = new Element('input');
const list = new Element('div');
const status = new Element('small');
const invite = new Element('button');
input.root = root;
root.append(input, list, status, invite);
const sent = [], notices = [], errors = [];
const existing = [{ invited_team: 't-existing', status: 'pending' }, { invited_team: 't-other', status: 'revoked' }];
const serverExisting = [{ series_id: 'series-1', invited_team: 't-other', status: 'revoked' }];
const sb = {
  rpc(name, args) {
    assert.equal(name, 'invite_series_collaboration');
    const row = serverExisting.find(c => c.series_id === args.p_series_id && c.invited_team === args.p_invited_team);
    if (row && (row.status === 'pending' || row.status === 'active')) return Promise.resolve({ data: null, error: { code: '23505', message: 'COLLAB_EXISTS:' + row.status } });
    sent.push(args);
    if (row) row.status = 'pending'; else serverExisting.push({ series_id: args.p_series_id, invited_team: args.p_invited_team, status: 'pending' });
    return Promise.resolve({ data: [{ id: sent.length, status: 'pending', reinvited: !!row }], error: null });
  },
  from(table) {
    const query = { conditions: {}, col: '', pattern: '' };
    const builder = {
      select() { return builder; },
      ilike(col, value) { query.col = col; query.pattern = value.toLocaleLowerCase('es').replaceAll('%', ''); return builder; },
      eq(key, value) { query.conditions[key] = value; return builder; },
      limit() {
        if (table === 'teams') return Promise.resolve({ data: teams.filter(t => String(t[query.col] || '').toLocaleLowerCase('es').includes(query.pattern)) });
        if (table === 'collaborations') return Promise.resolve({ data: serverExisting.filter(c => c.series_id === query.conditions.series_id && c.invited_team === query.conditions.invited_team) });
        throw new Error('Tabla inesperada: ' + table);
      },
    };
    return builder;
  }
};
let refreshes = 0;
initCollaborationTeamPicker({
  sb, input, list, status, invite, ownTeamId: 't-own', seriesId: 'series-1',
  collaborations: existing, media: path => '/images/' + path,
  toast: msg => notices.push(msg),
  busy: async (_button, fn) => { try { await fn(); } catch (e) { errors.push(e.message); } },
  onSuccess: () => { refreshes++; }
});
assert.equal(invite.disabled, true, 'Sin seleccionar un resultado no puede enviarse invitación');
input.value = 'otr';
await input.fire('input');
await new Promise(resolve => setTimeout(resolve, 350));
assert.equal(list.hidden, false);
assert.equal(list.children.length, 3, 'Combina nombre y alias sin duplicar resultados');
assert.equal(list.children.filter(x => x.disabled).length, 1, 'La invitación pendiente no se puede seleccionar');
assert.equal(list.children.find(x => x.children[1].children[1].textContent === '@grupo-otro').disabled, false, 'La revocada sí se puede volver a invitar');
const eligible = list.children.find(x => !x.disabled && x.children[1].children[1].textContent === '@otro-grupo');
assert(eligible, 'Debe mostrarse el alias correcto');
await eligible.fire('click');
assert.equal(input.value, '@otro-grupo');
assert.equal(invite.disabled, false);
assert.equal(list.hidden, true);
input.value = 'cambio';
await input.fire('input');
assert.equal(invite.disabled, true, 'Editar la búsqueda invalida la selección anterior');
input.value = '@otro';
await input.fire('input');
await new Promise(resolve => setTimeout(resolve, 350));
const chosen = list.children.find(x => !x.disabled && x.children[1].children[1].textContent === '@otro-grupo');
await chosen.fire('click');
await invite.fire('click');
assert.equal(sent.length, 1);
assert.deepEqual(sent[0], { p_series_id: 'series-1', p_invited_team: 't-new' });
assert.equal(refreshes, 1);
assert.match(notices[0], /Otro Grupo/);
await invite.fire('click');
assert.equal(sent.length, 1, 'Tras enviar, se limpia la selección y no se reenvía con otro clic');
assert.match(status.textContent, /Selecciona un equipo/);
// Aunque la lista local esté desactualizada, el servidor bloquea el duplicado.
await chosen.fire('click');
await invite.fire('click');
assert.equal(sent.length, 1, 'La comprobación en servidor también bloquea los duplicados');
assert.match(errors[0], /Ya existe una invitación pendiente/);
assert.equal(invite.disabled, true);
// Reinvitar un equipo revocado
input.value = 'grupo';
await input.fire('input');
await new Promise(resolve => setTimeout(resolve, 350));
const revokedOption = list.children.find(x => x.children[1].children[1].textContent === '@grupo-otro');
assert.match(revokedOption.children[2].textContent, /volver a invitar/);
await revokedOption.fire('click');
await invite.fire('click');
assert.equal(sent.length, 2, 'La invitación revocada se reenvía');
assert.deepEqual(sent[1], { p_series_id: 'series-1', p_invited_team: 't-other' });
assert.match(notices[1], /reenviada a Grupo Otro/);
assert.equal(serverExisting.find(c => c.invited_team === 't-other').status, 'pending');
console.log('studio collaboration picker: selección, búsqueda, duplicados y reinvitación OK');
