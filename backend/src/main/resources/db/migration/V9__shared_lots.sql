create table shared_lots (
    id         bigserial primary key,
    user_id    bigint not null references users (id) on delete cascade,
    name       varchar(100) not null,
    address    varchar(200) not null,
    latitude   double precision not null,
    longitude  double precision not null,
    kind       varchar(10) not null check (kind in ('OUTDOOR', 'INDOOR', 'BASEMENT')),
    payment    varchar(10) not null check (payment in ('PER_VISIT', 'HOURLY', 'MONTHLY', 'FREE')),
    price      double precision,
    rating     int check (rating between 1 and 5),
    comment    varchar(500),
    approved   boolean not null default false,
    created_at timestamptz not null default now()
);
