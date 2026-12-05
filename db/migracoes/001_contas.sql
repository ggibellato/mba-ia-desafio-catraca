create table if not exists migracoes (
  nome text primary key,
  aplicada_em timestamptz not null default now()
);

create table contas (
  id bigint generated always as identity primary key,
  nome text not null check (btrim(nome) <> ''),
  email text not null,
  senha_hash text not null,
  papel text not null check (papel in ('participante', 'organizador')),
  criada_em timestamptz not null default now()
);

create unique index contas_email_unico on contas (lower(email));

create table sessoes (
  token text primary key,
  conta_id bigint not null references contas (id) on delete cascade,
  expira_em timestamptz not null
);

create table chaves_parceiro (
  chave text primary key,
  nome text not null
);
