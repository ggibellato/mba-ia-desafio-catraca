create table eventos (
  id bigint generated always as identity primary key,
  organizador_id bigint not null references contas (id),
  nome text not null check (btrim(nome) <> ''),
  inicio timestamptz not null,
  local text not null check (btrim(local) <> ''),
  lotacao integer not null check (lotacao >= 1),
  preco integer not null check (preco > 0),
  status text not null default 'rascunho' check (status in ('rascunho', 'publicado', 'cancelado')),
  cancelado_em timestamptz,
  criado_em timestamptz not null default now(),
  check ((status = 'cancelado') = (cancelado_em is not null))
);

create index eventos_organizador on eventos (organizador_id);
create index eventos_status_inicio on eventos (status, inicio);
