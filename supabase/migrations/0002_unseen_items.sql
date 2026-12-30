-- Items the current user has not been introduced to yet, taken from the decks
-- they started, in teaching order. A word that sits in several decks appears once.
create or replace function public.unseen_items(p_language text, p_limit int)
returns table (item_id uuid)
language sql
stable
security invoker
set search_path = public
as $$
  select di.item_id
  from public.user_decks ud
  join public.decks d
    on d.id = ud.deck_id and d.language_code = p_language
  join public.deck_items di
    on di.deck_id = ud.deck_id
  where ud.user_id = (select auth.uid())
    and not exists (
      select 1 from public.cards c
      where c.user_id = (select auth.uid()) and c.item_id = di.item_id
    )
  group by di.item_id
  order by min(ud.started_at), min(d.sort_order), min(di.position)
  limit greatest(p_limit, 0);
$$;

revoke execute on function public.unseen_items(text, int) from public, anon;
grant execute on function public.unseen_items(text, int) to authenticated;

notify pgrst, 'reload schema';
