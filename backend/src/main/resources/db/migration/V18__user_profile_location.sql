alter table user_profiles
    add column if not exists region varchar(100);

alter table user_profiles
    add column if not exists postal_code varchar(32);
