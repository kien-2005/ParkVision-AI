-- dang ky tu trang khach: email la ten dang nhap, chu bai cho admin duyet
alter table users alter column username type varchar(100);
alter table users add column full_name varchar(100);
alter table users add column approved boolean not null default true;
alter table users drop constraint users_role_check;
alter table users add constraint users_role_check check (role in ('ADMIN','STAFF','MANAGER','DRIVER'));

create table favorites (
    user_id bigint not null references users on delete cascade,
    lot_id bigint not null references lots on delete cascade,
    primary key (user_id, lot_id)
);
