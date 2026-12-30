-- One call that returns everything the Statistics screen needs, for one language.
-- p_today: the user's local date. p_tz: the user's IANA time zone (for grouping reviews by day).
create or replace function public.learning_stats(
  p_language text,
  p_today date,
  p_tz text default 'UTC'
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with my_cards as (
    select c.item_id, c.box, c.reps, c.lapses, c.due_date
    from public.cards c
    join public.items i on i.id = c.item_id
    where c.user_id = (select auth.uid()) and i.language_code = p_language
  ),
  my_logs as (
    select l.rating, (l.reviewed_at at time zone p_tz)::date as day
    from public.review_logs l
    join public.items i on i.id = l.item_id
    where l.user_id = (select auth.uid()) and i.language_code = p_language
  )
  select jsonb_build_object(
    'startedWords', (select count(*) from my_cards),
    'unanswered',   (select count(*) from my_cards where reps = 0),
    'dueToday',     (select count(*) from my_cards where reps > 0 and due_date <= p_today),
    'totalReviews', (select count(*) from my_logs),
    'lapses',       (select coalesce(sum(lapses), 0) from my_cards),
    'boxes', coalesce(
      (select jsonb_object_agg(box::text, n)
         from (select box, count(*) as n from my_cards where reps > 0 group by box) b),
      '{}'::jsonb),
    'reviewDays', coalesce(
      (select jsonb_agg(jsonb_build_object('day', day, 'count', n) order by day)
         from (select day, count(*) as n from my_logs
               where day > p_today - 90 group by day) d),
      '[]'::jsonb),
    'ratings30', coalesce(
      (select jsonb_object_agg(rating, n)
         from (select rating, count(*) as n from my_logs
               where day > p_today - 30 group by rating) r),
      '{}'::jsonb),
    'decks', coalesce(
      (select jsonb_agg(
                jsonb_build_object('name', x.name, 'total', x.total,
                                   'started', x.started, 'mastered', x.mastered)
                order by x.sort_order, x.level_rank)
         from (
           select d.name, d.sort_order, d.level_rank,
                  count(di.item_id) as total,
                  count(*) filter (where c.reps > 0) as started,
                  count(*) filter (where c.reps > 0 and c.box >= 5) as mastered
           from public.user_decks ud
           join public.decks d on d.id = ud.deck_id and d.language_code = p_language
           join public.deck_items di on di.deck_id = d.id
           left join my_cards c on c.item_id = di.item_id
           where ud.user_id = (select auth.uid())
           group by d.id, d.name, d.sort_order, d.level_rank
         ) x),
      '[]'::jsonb)
  );
$$;

revoke execute on function public.learning_stats(text, date, text) from public, anon;
grant execute on function public.learning_stats(text, date, text) to authenticated;

notify pgrst, 'reload schema';
