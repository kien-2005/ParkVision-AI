create table camera_snapshots (
    camera_id bigint primary key references cameras on delete cascade,
    image bytea not null
);
