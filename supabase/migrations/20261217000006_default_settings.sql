-- One settings row is required (terms, company name). Admin fills in the rest in Settings.
insert into public.settings (id, company_name) values (1, 'Terebra Agri Services Limited')
on conflict (id) do nothing;
