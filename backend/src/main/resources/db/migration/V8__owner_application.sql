-- suc chua va gia qua dem / theo thang, rieng o to va xe may
alter table lot_info add column car_slots int, add column moto_slots int,
    add column car_overnight double precision, add column car_monthly double precision,
    add column moto_overnight double precision, add column moto_monthly double precision;

-- ho so bai chu bai khai khi dang ky; admin duyet thi thanh bai that
create table owner_applications (
    user_id bigint primary key references users on delete cascade,
    name varchar(100) not null,
    address varchar(200) not null,
    latitude double precision,
    longitude double precision,
    car_slots int not null,
    moto_slots int not null,
    car_overnight double precision,
    car_monthly double precision,
    moto_overnight double precision,
    moto_monthly double precision
);
