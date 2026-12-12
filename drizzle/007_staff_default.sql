-- Preserve existing managers while restricting future invitations with no explicit role.
ALTER TABLE "MenuEditor" ALTER COLUMN role SET DEFAULT 'employee';
