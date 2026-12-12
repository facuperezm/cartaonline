-- Keep existing product editors' permissions when adding availability-only staff.
ALTER TABLE "MenuEditor" ADD COLUMN role text NOT NULL DEFAULT 'manager'
  CHECK (role IN ('manager', 'employee'));
