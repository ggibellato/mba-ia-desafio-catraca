alter table eventos
  add column vagas_ocupadas integer not null default 0,
  add constraint eventos_vagas_ocupadas check (vagas_ocupadas >= 0 and vagas_ocupadas <= lotacao);

create table ingressos (
  id bigint generated always as identity primary key,
  codigo text not null check (codigo ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$'),
  evento_id bigint not null references eventos (id),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  checked_in boolean not null default false,
  preco_pago integer not null check (preco_pago > 0),
  canal text not null check (canal in ('vitrine', 'api')),
  conta_id bigint references contas (id),
  email_comprador text not null,
  gateway_aprova boolean not null,
  gateway_responde_em timestamptz not null,
  criado_em timestamptz not null default now(),
  check ((canal = 'vitrine') = (conta_id is not null))
);

create unique index ingressos_codigo on ingressos (codigo);
create index ingressos_conta_criado on ingressos (conta_id, criado_em desc);
create index ingressos_pendentes_por_resposta on ingressos (gateway_responde_em) where status = 'pending';
create index ingressos_evento on ingressos (evento_id);
