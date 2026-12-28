create table lot_info (
    lot_id bigint primary key references lots on delete cascade,
    latitude double precision,
    longitude double precision,
    price_per_hour double precision,
    opening_hours varchar(100)
);
create table lot_images (
    lot_id bigint primary key references lots on delete cascade,
    image bytea not null
);
