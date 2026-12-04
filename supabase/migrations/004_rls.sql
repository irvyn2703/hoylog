-- Each note and token belongs to the signed-in user.
-- The anon key cannot read these tables. MCP functions are security definer
-- and still authenticate with the Hoylog token.

revoke all on table public.notes from public, anon;
revoke all on table public.api_tokens from public, anon;

grant select, insert, update, delete on table public.notes to authenticated;
grant select, insert, update on table public.api_tokens to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'notes'
  ) then
    create policy notes_own on public.notes
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'api_tokens'
  ) then
    create policy api_tokens_own on public.api_tokens
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
end $$;
