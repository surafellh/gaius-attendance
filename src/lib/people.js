/* Adding people. The person number (sn) must be unique across ALL centers, but a center can only see its own
   people, so the app cannot know the highest number in use. Once v13_hq_invite_numbers.sql has run, the
   database gives the number itself; until then the app tries the next free number, jumping ahead when one
   is taken by another center. */
import { supabase } from './supabase';

const taken = (error) => error?.code === '23505' && /sn/.test(`${error.message} ${error.details || ''}`);

// give a person without a number the next free one
async function number(person, start) {
  let sn = start;
  for (let step = 1; step <= 4096; step *= 2) {
    const { data, error } = await supabase.from('people').update({ sn }).eq('id', person.id).select().single();
    if (!error) return data;
    if (!taken(error)) return person;      // keep the person even if numbering failed
    sn = start + step;
  }
  return person;
}

/* insert one or many people; returns { data, error } like supabase. D = this center's data (for the start number) */
export async function insertPeople(rows, D) {
  const list = Array.isArray(rows) ? rows : [rows];
  const clean = list.map(({ sn, ...r }) => r);    // eslint-disable-line no-unused-vars
  const { data, error } = await supabase.from('people').insert(clean).select();
  if (error) return { data: null, error };
  let next = Math.max(0, ...(D?.people || []).map((p) => p.sn || 0)) + 1;
  const out = [];
  for (const p of data) {
    if (p.sn != null) { out.push(p); continue; }            // the database numbered it
    const n = await number(p, next);
    out.push(n); next = (n.sn || next) + 1;
  }
  return { data: Array.isArray(rows) ? out : out[0], error: null };
}
