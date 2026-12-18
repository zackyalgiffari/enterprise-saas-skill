CREATE TABLE orgs (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free'
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  tenant_id INT REFERENCES orgs(id),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member'
);

CREATE TABLE invoices (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES orgs(id),
  amount NUMERIC NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES orgs(id),
  total NUMERIC NOT NULL
);

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id = current_setting('app.tenant_id')::int);
