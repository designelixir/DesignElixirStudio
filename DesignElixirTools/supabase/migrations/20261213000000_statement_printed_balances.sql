-- The balances printed on a statement, read from its PDF. Only used to CHECK the
-- account: the account's balance still comes from its opening_balance +
-- transactions, never from these. Null when not read yet or not printed.
alter table public.statements
  add column if not exists previous_balance numeric(12, 2),
  add column if not exists new_balance numeric(12, 2);
