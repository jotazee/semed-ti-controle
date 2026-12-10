revoke all on table
  public.cartuchos,
  public.saidas,
  public.pcs_escolas,
  public.pcs_sede
from public, anon;

grant select on table
  public.cartuchos,
  public.saidas,
  public.pcs_escolas,
  public.pcs_sede
to authenticated;

grant insert, update on table
  public.pcs_escolas,
  public.pcs_sede
to authenticated;
