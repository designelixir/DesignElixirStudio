-- The "Bill to address" picked on the invoice (printed under "Please make all
-- checks payable to"). Null on older invoices, which show the default address.
alter table public.invoices
  add column if not exists from_address text;
