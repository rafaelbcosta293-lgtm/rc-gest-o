-- Vouchers de oferta. Quem compra normalmente não é cliente, e quem o
-- vai usar ainda não tem ficha: por isso o voucher vende-se à parte
-- (com um código) e só fica ligado a um cliente quando é usado.
--
-- Dinheiro: a venda conta no dia em que é paga, como "outra receita"
-- (categoria Voucher, em receitas_outras — é daí que o fecho de caixa e
-- as contas da Administração leem). Quando o voucher é usado, o cliente
-- fica com um pagamento do plano a 0 € (marcado voucher), que lhe dá a
-- validade sem contar o dinheiro duas vezes.
create sequence if not exists public.vouchers_numero_seq;

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default ('V' || to_char(now(), 'YY') || '-' || lpad(nextval('public.vouchers_numero_seq')::text, 4, '0')),
  estudio_id smallint not null references public.estudios (id),
  plano_id uuid not null references public.planos (id),
  valor numeric(10, 2) not null check (valor >= 0),
  metodo text not null,
  data_venda date not null,
  comprador_nome text not null,
  comprador_telefone text,
  beneficiario_nome text,
  usar_ate date,
  nota text,
  receita_id uuid references public.receitas_outras (id) on delete set null,
  registado_por uuid references public.perfis (id) on delete set null,
  quem_fez uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  usado_em timestamptz,
  usado_cliente_id uuid references public.clientes (id) on delete set null,
  pagamento_id uuid references public.pagamentos (id) on delete set null,
  anulado_em timestamptz,
  anulado_por uuid references public.perfis (id) on delete set null,
  motivo_anulacao text
);

create index if not exists vouchers_estudio_idx on public.vouchers (estudio_id, data_venda desc);
create index if not exists vouchers_plano_idx on public.vouchers (plano_id);
create index if not exists vouchers_cliente_idx on public.vouchers (usado_cliente_id);
create index if not exists vouchers_pagamento_idx on public.vouchers (pagamento_id);
create index if not exists vouchers_receita_idx on public.vouchers (receita_id);

alter table public.vouchers enable row level security;

create policy ler_vouchers on public.vouchers for select to authenticated
  using ((select public.e_admin()) or public.tenho_estudio(estudio_id));
create policy vender_vouchers on public.vouchers for insert to authenticated
  with check ((select public.e_admin()) or public.tenho_estudio(estudio_id));
create policy mexer_vouchers on public.vouchers for update to authenticated
  using ((select public.e_admin()) or public.tenho_estudio(estudio_id))
  with check ((select public.e_admin()) or public.tenho_estudio(estudio_id));

grant select, insert, update on public.vouchers to authenticated;
grant usage on sequence public.vouchers_numero_seq to authenticated;

-- Vender: o voucher e a receita nascem juntos (ou nenhum dos dois).
create or replace function public.vender_voucher(
  p_estudio smallint,
  p_plano uuid,
  p_valor numeric,
  p_metodo text,
  p_comprador text,
  p_telefone text,
  p_beneficiario text,
  p_usar_ate date,
  p_nota text,
  p_quem_fez uuid
) returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_plano text;
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  v_id uuid;
  v_codigo text;
  v_receita uuid;
begin
  select nome into v_plano from planos where id = p_plano;
  if v_plano is null then
    raise exception 'Escolhe o plano que o voucher vale.';
  end if;
  if coalesce(btrim(p_comprador), '') = '' then
    raise exception 'Indica o nome de quem compra o voucher.';
  end if;
  if p_valor is null or p_valor < 0 then
    raise exception 'O valor do voucher não é válido.';
  end if;

  insert into vouchers (estudio_id, plano_id, valor, metodo, data_venda, comprador_nome, comprador_telefone,
                        beneficiario_nome, usar_ate, nota, registado_por, quem_fez)
  values (p_estudio, p_plano, p_valor, p_metodo, v_hoje, btrim(p_comprador), nullif(btrim(p_telefone), ''),
          nullif(btrim(p_beneficiario), ''), p_usar_ate, nullif(btrim(p_nota), ''), auth.uid(), p_quem_fez)
  returning id, codigo into v_id, v_codigo;

  insert into receitas_outras (estudio_id, data, categoria, descricao, valor, metodo, origem, registado_por)
  values (p_estudio, v_hoje, 'Voucher',
          v_codigo || ' · ' || v_plano || ' · comprado por ' || btrim(p_comprador),
          p_valor, p_metodo, 'venda', auth.uid())
  returning id into v_receita;

  update vouchers set receita_id = v_receita where id = v_id;
  return v_codigo;
end;
$$;

-- Usar: o cliente fica com um pagamento do plano a 0 € (o dinheiro já
-- contou no dia da venda) e o voucher fica gasto — tudo de uma vez, para
-- dois balcões nunca gastarem o mesmo voucher.
create or replace function public.usar_voucher(
  p_voucher uuid,
  p_cliente uuid,
  p_valido_ate date,
  p_quem_fez uuid
) returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v vouchers%rowtype;
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  v_pagamento uuid;
begin
  select * into v from vouchers where id = p_voucher for update;
  if not found then
    raise exception 'Voucher não encontrado.';
  end if;
  if v.anulado_em is not null then
    raise exception 'Este voucher foi anulado.';
  end if;
  if v.usado_em is not null then
    raise exception 'Este voucher já foi usado.';
  end if;
  if p_valido_ate is null then
    raise exception 'Indica até quando fica válido.';
  end if;

  insert into pagamentos (cliente_id, plano_id, valor, desconto, metodo, data_pagamento, valido_ate,
                          voucher, voucher_oferecido_por, nota, registado_por, quem_fez)
  values (p_cliente, v.plano_id, 0, 0, 'Voucher', v_hoje, p_valido_ate,
          true, v.comprador_nome,
          'Voucher ' || v.codigo || ' — pago em ' || to_char(v.data_venda, 'DD/MM/YYYY') || ' ('
            || replace(to_char(v.valor, 'FM999990.00'), '.', ',') || ' €)',
          auth.uid(), p_quem_fez)
  returning id into v_pagamento;

  update vouchers
     set usado_em = now(), usado_cliente_id = p_cliente, pagamento_id = v_pagamento
   where id = p_voucher;
  return v_pagamento;
end;
$$;

-- Anular um voucher ainda por usar: anula também a receita da venda.
create or replace function public.anular_voucher(p_voucher uuid, p_motivo text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v vouchers%rowtype;
begin
  select * into v from vouchers where id = p_voucher for update;
  if not found then
    raise exception 'Voucher não encontrado.';
  end if;
  if v.usado_em is not null then
    raise exception 'Este voucher já foi usado — anula primeiro o pagamento na ficha do cliente.';
  end if;
  if v.anulado_em is not null then
    return;
  end if;

  update vouchers
     set anulado_em = now(), anulado_por = auth.uid(), motivo_anulacao = nullif(btrim(p_motivo), '')
   where id = p_voucher;
  update receitas_outras
     set anulado_em = now(), anulado_por = auth.uid(),
         motivo_anulacao = coalesce(nullif(btrim(p_motivo), ''), 'Voucher anulado')
   where id = v.receita_id and anulado_em is null;
end;
$$;

-- Anular o pagamento que gastou um voucher devolve o voucher: volta a
-- ficar por usar (enganos ao escolher o cliente, por exemplo).
create or replace function public.devolver_voucher_do_pagamento()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.anulado_em is not null and old.anulado_em is null then
    update vouchers
       set usado_em = null, usado_cliente_id = null, pagamento_id = null
     where pagamento_id = new.id;
  end if;
  return new;
end;
$$;

create or replace trigger trg_devolver_voucher
  after update of anulado_em on public.pagamentos
  for each row execute function public.devolver_voucher_do_pagamento();
